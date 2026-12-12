import sys
import os
import json
import bcrypt
import jwt as pyjwt
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Dict, Any

from fastapi import FastAPI, Request, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lib.db import get_connection, init_db
from lib.auth_utils import create_token, verify_token

app = FastAPI(title="SIP Calculator API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

JWT_SECRET = os.environ.get("JWT_SECRET", "super-secret-development-key")

# Determine project root (two levels up from api/)
PROJECT_ROOT = os.path.join(os.path.dirname(__file__), '..')
PUBLIC_DIR = os.path.join(PROJECT_ROOT, 'public')

# Mount static files (CSS, JS) for local development
if os.path.isdir(PUBLIC_DIR):
    app.mount('/css', StaticFiles(directory=os.path.join(PUBLIC_DIR, 'css')), name='css')
    app.mount('/js', StaticFiles(directory=os.path.join(PUBLIC_DIR, 'js')), name='js')

# HTML page routes for local development
@app.get('/', response_class=HTMLResponse)
async def serve_index():
    with open(os.path.join(PUBLIC_DIR, 'index.html'), encoding='utf-8') as f:
        return f.read()

@app.get('/register', response_class=HTMLResponse)
async def serve_register():
    with open(os.path.join(PUBLIC_DIR, 'register.html'), encoding='utf-8') as f:
        return f.read()

@app.get('/calculator', response_class=HTMLResponse)
async def serve_calculator():
    with open(os.path.join(PUBLIC_DIR, 'calculator.html'), encoding='utf-8') as f:
        return f.read()


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

class CalculationSaveRequest(BaseModel):
    type: str
    inputs: Dict[str, Any]
    total_value: float
    total_invested: float
    returns: float

def get_current_user_id(request: Request) -> int:
    token = request.cookies.get("sip_auth")
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    payload = verify_token(token, JWT_SECRET)
    if not payload or "user_id" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload["user_id"]

@app.on_event("startup")
async def startup_event():
    init_db()

@app.post("/api/auth/register")
async def register(req: RegisterRequest, response: Response):
    conn = get_connection()
    try:
        cur = conn.execute("SELECT id FROM users WHERE email = ?", (req.email,))
        if cur.fetchone():
            raise HTTPException(status_code=409, detail="Email already registered")
        
        hashed = bcrypt.hashpw(req.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        cur = conn.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            (req.name, req.email, hashed)
        )
        user_id = cur.lastrowid
        conn.commit()
        
        token = create_token({"user_id": user_id, "email": req.email}, JWT_SECRET)
        response.set_cookie(
            key="sip_auth",
            value=token,
            httponly=True,
            samesite="lax",
            max_age=7 * 24 * 3600
        )
        return {"message": "Registered successfully"}
    finally:
        conn.close()

@app.post("/api/auth/login")
async def login(req: LoginRequest, response: Response):
    conn = get_connection()
    try:
        cur = conn.execute("SELECT id, password FROM users WHERE email = ?", (req.email,))
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        user_id, hashed = user
        if not bcrypt.checkpw(req.password.encode('utf-8'), hashed.encode('utf-8')):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        token = create_token({"user_id": user_id, "email": req.email}, JWT_SECRET)
        response.set_cookie(
            key="sip_auth",
            value=token,
            httponly=True,
            samesite="lax",
            max_age=7 * 24 * 3600
        )
        return {"message": "Logged in successfully"}
    finally:
        conn.close()

@app.post("/api/auth/logout")
async def logout(response: Response):
    response.delete_cookie("sip_auth")
    return {"message": "Logged out successfully"}

@app.get("/api/user/me")
async def get_me(request: Request):
    user_id = get_current_user_id(request)
    conn = get_connection()
    try:
        cur = conn.execute("SELECT id, name, email, created_at FROM users WHERE id = ?", (user_id,))
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return {
            "id": user[0],
            "name": user[1],
            "email": user[2],
            "created_at": user[3]
        }
    finally:
        conn.close()

@app.post("/api/calculations/save")
async def save_calculation(req: CalculationSaveRequest, request: Request):
    user_id = get_current_user_id(request)
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO calculations 
               (user_id, type, inputs, total_value, total_invested, returns) 
               VALUES (?, ?, ?, ?, ?, ?)""",
            (user_id, req.type, json.dumps(req.inputs), req.total_value, req.total_invested, req.returns)
        )
        conn.commit()
        return {"message": "Calculation saved successfully"}
    finally:
        conn.close()

@app.delete("/api/calculations/{calc_id}")
async def delete_calculation(calc_id: int, request: Request):
    user_id = get_current_user_id(request)
    conn = get_connection()
    try:
        # Verify ownership
        cur = conn.execute("SELECT id FROM calculations WHERE id = ? AND user_id = ?", (calc_id, user_id))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Calculation not found or unauthorized")
        
        conn.execute("DELETE FROM calculations WHERE id = ? AND user_id = ?", (calc_id, user_id))
        conn.commit()
        return {"message": "Deleted successfully"}
    finally:
        conn.close()

@app.get("/api/user/history")
async def get_history(request: Request):
    user_id = get_current_user_id(request)
    conn = get_connection()
    try:
        cur = conn.execute(
            """SELECT id, type, inputs, total_value, total_invested, returns, created_at 
               FROM calculations WHERE user_id = ? 
               ORDER BY created_at DESC LIMIT 10""",
            (user_id,)
        )
        history = []
        for row in cur.fetchall():
            history.append({
                "id": row[0],
                "type": row[1],
                "inputs": json.loads(row[2]),
                "total_value": row[3],
                "total_invested": row[4],
                "returns": row[5],
                "created_at": row[6]
            })
        return history
    finally:
        conn.close()
