# Uses: pip install libsql
import libsql
import os
import tempfile

def get_connection():
    """Create a new Turso database connection."""
    url = os.environ.get("TURSO_DATABASE_URL", "")
    token = os.environ.get("TURSO_AUTH_TOKEN", "")
    
    if not url or not token:
        # Fallback to local SQLite for development (or /tmp on Vercel)
        if os.environ.get("VERCEL"):
            db_path = os.path.join(tempfile.gettempdir(), "sip_calculator.db")
        else:
            db_path = "sip_calculator.db"
        conn = libsql.connect(db_path)
    else:
        conn = libsql.connect(database=url, auth_token=token)
    
    return conn

def init_db():
    """Initialize the database schema."""
    conn = get_connection()
    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                name       TEXT    NOT NULL,
                email      TEXT    NOT NULL UNIQUE,
                password   TEXT    NOT NULL,
                created_at TEXT    DEFAULT (datetime('now'))
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS calculations (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                type           TEXT    NOT NULL,
                inputs         TEXT    NOT NULL,
                total_value    REAL    NOT NULL,
                total_invested REAL    NOT NULL,
                returns        REAL    NOT NULL,
                created_at     TEXT    DEFAULT (datetime('now'))
            )
        """)
        conn.commit()
    finally:
        conn.close()
