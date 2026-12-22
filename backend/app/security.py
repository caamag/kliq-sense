from datetime import timedelta
from functools import wraps

import jwt
from flask import current_app, g, request

from .errors import ApiError
from .extensions import db
from .models import User, utcnow


def create_token(user: User) -> str:
    payload = {
        "sub": user.id,
        "cid": user.company_id,
        "exp": utcnow() + timedelta(hours=current_app.config["JWT_TTL_HOURS"]),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET"], algorithm="HS256")


def login_required(fn):
    """Exige `Authorization: Bearer <token>`; deixa o usuário em `g.user`."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            raise ApiError(401, "unauthorized", "Faça login para continuar.")
        try:
            payload = jwt.decode(header[7:], current_app.config["JWT_SECRET"], algorithms=["HS256"])
        except jwt.PyJWTError:
            raise ApiError(401, "unauthorized", "Sessão expirada. Faça login novamente.")
        user = db.session.get(User, payload.get("sub"))
        if user is None:
            raise ApiError(401, "unauthorized", "Sessão expirada. Faça login novamente.")
        g.user = user
        return fn(*args, **kwargs)

    return wrapper
