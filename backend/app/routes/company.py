"""Dados da empresa: nome, descrição e logo (link ou arquivo)."""

from flask import Blueprint, Response, g, jsonify, request

from ..errors import ApiError
from ..extensions import db
from ..models import Company, utcnow
from ..security import login_required
from ..validation import text_field

bp = Blueprint("company", __name__, url_prefix="/api/company")
public_bp = Blueprint("company_public", __name__, url_prefix="/api/public/companies")

MAX_LOGO_BYTES = 2 * 1024 * 1024


def sniff_image(data: bytes) -> str | None:
    """Tipo da imagem pelo conteúdo do arquivo, não pelo nome nem pelo cabeçalho enviado."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    head = data[:4096].lstrip().lower()
    if head.startswith((b"<?xml", b"<svg", b"<!--")) and b"<svg" in head:
        return "image/svg+xml"
    return None


def _clear_logo(company: Company) -> None:
    company.logo_url = None
    company.logo_data = None
    company.logo_mime = None
    company.logo_updated_at = utcnow()


@bp.get("")
@login_required
def get_company():
    return jsonify(g.user.company.to_dict())


@bp.put("")
@login_required
def update_company():
    company: Company = g.user.company
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "invalid_body", "Corpo da requisição inválido.")
    company.name = text_field(data, "name", max_len=120, label="nome da empresa")
    company.description = text_field(data, "description", max_len=600, required=False)
    if "logoUrl" in data:
        url = text_field(data, "logoUrl", max_len=500, required=False)
        if url:
            if not url.lower().startswith(("https://", "http://")):
                raise ApiError(422, "invalid_logo_url", "O link da logo precisa começar com http:// ou https://.", "logoUrl")
            if url != company.logo_url:
                _clear_logo(company)
                company.logo_url = url
        elif company.logo_url:
            # Link apagado no formulário: remove a logo por link (um arquivo enviado continua)
            _clear_logo(company)
    db.session.commit()
    return jsonify(company.to_dict())


@bp.post("/logo")
@login_required
def upload_logo():
    file = request.files.get("file")
    if file is None:
        raise ApiError(422, "logo_required", "Escolha uma imagem.", "file")
    data = file.read(MAX_LOGO_BYTES + 1)
    if len(data) > MAX_LOGO_BYTES:
        raise ApiError(413, "logo_too_large", "A imagem passou de 2 MB.", "file")
    mime = sniff_image(data)
    if mime is None:
        raise ApiError(422, "logo_invalid_type", "Use uma imagem PNG, JPG, SVG ou WebP.", "file")
    company: Company = g.user.company
    _clear_logo(company)
    company.logo_data = data
    company.logo_mime = mime
    db.session.commit()
    return jsonify(company.to_dict())


@bp.delete("/logo")
@login_required
def delete_logo():
    company: Company = g.user.company
    _clear_logo(company)
    db.session.commit()
    return jsonify(company.to_dict())


@public_bp.get("/<company_id>/logo")
def serve_logo(company_id):
    company = db.session.get(Company, company_id)
    if company is None or not company.logo_mime:
        raise ApiError(404, "logo_not_found", "Logo não encontrada.")
    res = Response(company.logo_data, mimetype=company.logo_mime)
    res.headers["Cache-Control"] = "public, max-age=86400"
    res.headers["X-Content-Type-Options"] = "nosniff"
    # Um SVG aberto direto no navegador não pode executar scripts
    res.headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"
    return res
