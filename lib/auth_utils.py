# Uses: pip install PyJWT
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

def create_token(payload: Dict[str, Any], secret: str, expires_days: int = 7) -> str:
    """Create a JWT token with expiry."""
    data = payload.copy()
    data["exp"] = datetime.now(timezone.utc) + timedelta(days=expires_days)
    data["iat"] = datetime.now(timezone.utc)
    return jwt.encode(data, secret, algorithm="HS256")

def verify_token(token: str, secret: str) -> Optional[Dict[str, Any]]:
    """Verify and decode a JWT token. Returns None if invalid."""
    try:
        return jwt.decode(token, secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None
