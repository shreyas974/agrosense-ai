"""JWT + PBKDF2-SHA256 authentication with persistent SQLite user storage.

Stores local user database under gitignored `checkpoints/kanmani_users.db` so
credentials and local user records are never committed to git.
Seeds one local demo operator account (`farmer@kanmani.ag` / `kanmani2026`)
on first startup for smooth dashboard evaluation.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field


DEMO_EMAIL = "farmer@kanmani.ag"
DEMO_PASSWORD = os.environ.get("KANMANI_DEMO_PASSWORD", "kanmani2026")
TOKEN_TTL_SECONDS = 24 * 60 * 60


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="Agronomist", max_length=40)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: int
    name: str
    email: str
    role: str
    createdAt: str


class AuthResponse(BaseModel):
    token: str
    tokenType: str = "Bearer"
    expiresIn: int = TOKEN_TTL_SECONDS
    user: UserProfile


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def _hash_password(password: str, salt: bytes | None = None) -> str:
    s = salt if salt is not None else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s, 120_000)
    return f"pbkdf2_sha256${s.hex()}${dk.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt_hex, dk_hex = stored.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        cand = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), 120_000)
        return hmac.compare_digest(cand.hex(), dk_hex)
    except Exception:
        return False


class AuthManager:
    def __init__(self, db_path: Path | None = None) -> None:
        if db_path is None:
            repo_root = Path(os.environ.get("AGROSENSE_REPO_ROOT") or Path(__file__).resolve().parents[3])
            db_path = repo_root / "checkpoints" / "kanmani_users.db"
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        # Keep secret server-side via env var or ephemeral local runtime secret (never committed).
        self._secret = (os.environ.get("KANMANI_JWT_SECRET") or self._load_or_create_local_secret()).encode("utf-8")
        self._init_db()
        self._ensure_demo_user()

    def _load_or_create_local_secret(self) -> str:
        secret_file = self.db_path.parent / ".jwt_local_secret"
        if secret_file.exists():
            return secret_file.read_text(encoding="utf-8").strip()
        val = secrets.token_urlsafe(48)
        secret_file.write_text(val, encoding="utf-8")
        try:
            os.chmod(secret_file, 0o600)
        except OSError:
            pass
        return val

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'Agronomist',
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def _ensure_demo_user(self) -> None:
        with self._connect() as conn:
            row = conn.execute("SELECT id FROM users WHERE email = ?", (DEMO_EMAIL,)).fetchone()
            if row is None:
                conn.execute(
                    "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                    (
                        "Kanmani Field Commander",
                        DEMO_EMAIL,
                        _hash_password(DEMO_PASSWORD),
                        "Field Commander",
                        datetime.now(timezone.utc).isoformat(),
                    ),
                )
                conn.commit()

    def _issue_jwt(self, user: UserProfile) -> str:
        now = int(time.time())
        header = {"alg": "HS256", "typ": "JWT"}
        payload = {
            "sub": str(user.id),
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "iat": now,
            "exp": now + TOKEN_TTL_SECONDS,
        }
        h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
        p_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        signing_input = f"{h_b64}.{p_b64}".encode("ascii")
        sig = hmac.new(self._secret, signing_input, hashlib.sha256).digest()
        return f"{h_b64}.{p_b64}.{_b64url_encode(sig)}"

    def verify_jwt(self, token: str) -> dict[str, Any]:
        parts = token.split(".")
        if len(parts) != 3:
            raise HTTPException(status_code=401, detail="Malformed authentication token.")
        h_b64, p_b64, s_b64 = parts
        signing_input = f"{h_b64}.{p_b64}".encode("ascii")
        expected_sig = _b64url_encode(hmac.new(self._secret, signing_input, hashlib.sha256).digest())
        if not hmac.compare_digest(expected_sig, s_b64):
            raise HTTPException(status_code=401, detail="Invalid token signature.")
        try:
            payload = json.loads(_b64url_decode(p_b64).decode("utf-8"))
        except Exception as exc:
            raise HTTPException(status_code=401, detail="Invalid token payload.") from exc
        if int(payload.get("exp", 0)) < int(time.time()):
            raise HTTPException(status_code=401, detail="Authentication token expired.")
        return payload

    def register(self, req: RegisterRequest) -> AuthResponse:
        email = req.email.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1]:
            raise HTTPException(status_code=422, detail="Please enter a valid email address.")
        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            with self._connect() as conn:
                cur = conn.execute(
                    "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                    (req.name.strip(), email, _hash_password(req.password), req.role.strip() or "Agronomist", now_iso),
                )
                user_id = int(cur.lastrowid)
                conn.commit()
        except sqlite3.IntegrityError as exc:
            raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc

        user = UserProfile(id=user_id, name=req.name.strip(), email=email, role=req.role.strip() or "Agronomist", createdAt=now_iso)
        return AuthResponse(token=self._issue_jwt(user), user=user)

    def login(self, req: LoginRequest) -> AuthResponse:
        email = req.email.strip().lower()
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if row is None or not _verify_password(req.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        user = UserProfile(
            id=int(row["id"]),
            name=str(row["name"]),
            email=str(row["email"]),
            role=str(row["role"]),
            createdAt=str(row["created_at"]),
        )
        return AuthResponse(token=self._issue_jwt(user), user=user)

    def get_user_from_header(self, authorization: str | None = Header(default=None)) -> UserProfile:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Missing Bearer authentication token.")
        token = authorization[len("Bearer ") :].strip()
        payload = self.verify_jwt(token)
        user_id = int(payload["sub"])
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=401, detail="User account no longer exists.")
        return UserProfile(
            id=int(row["id"]),
            name=str(row["name"]),
            email=str(row["email"]),
            role=str(row["role"]),
            createdAt=str(row["created_at"]),
        )

