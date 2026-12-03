"""Firebase ID token verification and Role-Based Access Control (RBAC) dependencies."""

from typing import Callable, Tuple

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.config import AUTH_REQUIRED, DEV_FALLBACK_ROLE
from app.firebase_client import is_firebase_configured, verify_firebase_id_token


_bearer_scheme = HTTPBearer(auto_error=False)

VALID_ROLES = ("farmer", "agronomist", "operator", "admin")


class AuthenticatedUser(BaseModel):
    uid: str
    email: str = ""
    name: str = ""
    role: str = "farmer"
    email_verified: bool = False
    auth_mode: str = "firebase"


def _extract_role(claims: dict) -> str:
    explicit = str(claims.get("role", "")).strip().lower()
    if explicit in VALID_ROLES:
        return explicit
    if claims.get("admin") is True:
        return "admin"
    if claims.get("operator") is True:
        return "operator"
    if claims.get("agronomist") is True:
        return "agronomist"
    return "farmer"


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> AuthenticatedUser:
    """
    Verify Firebase Bearer ID token when AUTH_REQUIRED=true.
    Rejects missing/invalid/expired tokens with HTTP 401.
    """
    if not AUTH_REQUIRED:
        role = DEV_FALLBACK_ROLE if DEV_FALLBACK_ROLE in VALID_ROLES else "operator"
        return AuthenticatedUser(
            uid="local-dev-user",
            email="dev@smartfarm.local",
            name="Local Dev Operator",
            role=role,
            email_verified=True,
            auth_mode="dev_bypass",
        )

    if not is_firebase_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Firebase Authentication is enabled (AUTH_REQUIRED=true) but Firebase "
                "credentials are not configured on the server."
            ),
        )

    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()
    try:
        claims = verify_firebase_id_token(token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired Firebase ID token ({type(exc).__name__}).",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    uid = str(claims.get("uid") or claims.get("sub") or "").strip()
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token does not contain a valid Firebase UID.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return AuthenticatedUser(
        uid=uid,
        email=str(claims.get("email", "")),
        name=str(claims.get("name", "")),
        role=_extract_role(claims),
        email_verified=bool(claims.get("email_verified", False)),
        auth_mode="firebase",
    )


def require_roles(*allowed_roles: str) -> Callable[[AuthenticatedUser], AuthenticatedUser]:
    """Dependency factory enforcing RBAC role authorization (HTTP 403 on insufficient role)."""
    allowed: Tuple[str, ...] = tuple(r.lower() for r in allowed_roles)

    def _checker(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
        if user.role.lower() not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Role '{user.role}' is not authorized for this action. "
                    f"Required role(s): {', '.join(allowed)}."
                ),
            )
        return user

    return _checker
