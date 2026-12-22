from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from ..errors import ApiError
from ..extensions import db
from ..models import Company, User
from ..security import create_token, login_required
from ..validation import email_field, text_field

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _session(user: User) -> dict:
    return {
        "token": create_token(user),
        "user": user.to_dict(),
        "company": {"id": user.company.id, "name": user.company.name},
    }


@bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    company_name = text_field(data, "companyName", max_len=120, label="nome da empresa")
    name = text_field(data, "name", max_len=120, label="nome")
    email = email_field(data)
    password = data.get("password") or ""
    if not isinstance(password, str) or len(password) < 8:
        raise ApiError(422, "weak_password", "A senha precisa ter pelo menos 8 caracteres.", "password")
    if db.session.scalar(db.select(User).filter_by(email=email)):
        raise ApiError(409, "email_taken", "Este e-mail já tem uma conta.", "email")

    company = Company(name=company_name)
    user = User(company=company, name=name, email=email, password_hash=generate_password_hash(password))
    db.session.add_all([company, user])
    db.session.commit()
    return jsonify(_session(user)), 201


@bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = db.session.scalar(db.select(User).filter_by(email=email)) if email else None
    if user is None or not check_password_hash(user.password_hash, password):
        raise ApiError(401, "invalid_credentials", "E-mail ou senha incorretos.")
    return jsonify(_session(user))


@bp.get("/me")
@login_required
def me():
    user: User = g.user
    return jsonify({"user": user.to_dict(), "company": {"id": user.company.id, "name": user.company.name}})
