"""Modelos do Kliq Sense.

Empresa (Company) -> Usuários (User) e Modelos de pesquisa (Template).
Modelo -> Perguntas (Question, no máximo 10) e Respostas (Response).
Resposta -> Uma resposta por pergunta (Answer).
"""

import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .extensions import db

KINDS = ("nps", "csat")
QUESTION_TYPES = ("scale", "text", "boolean")
SCALE_ICONS = ("numbers", "stars", "emojis", "hearts")
SOURCES = ("link", "qr", "whatsapp", "email")
MAX_QUESTIONS = 10


def _uuid() -> str:
    return uuid.uuid4().hex


def _token() -> str:
    return secrets.token_urlsafe(8)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Company(db.Model):
    __tablename__ = "companies"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    # A logo vem de um link externo (logo_url) ou de um arquivo enviado, guardado no próprio banco
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    logo_data: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True, deferred=True)
    logo_mime: Mapped[str | None] = mapped_column(String(40), nullable=True)
    logo_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    users: Mapped[list["User"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    templates: Mapped[list["Template"]] = relationship(back_populates="company", cascade="all, delete-orphan")

    def logo_src(self) -> str | None:
        """Endereço que o frontend usa na <img>: o link externo ou a rota que serve o arquivo."""
        if self.logo_mime:
            stamp = int(self.logo_updated_at.timestamp()) if self.logo_updated_at else 0
            return f"/api/public/companies/{self.id}/logo?v={stamp}"
        return self.logo_url or None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description or "",
            "logoUrl": self.logo_src(),
            "logoSource": "file" if self.logo_mime else "url" if self.logo_url else None,
        }


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    company: Mapped[Company] = relationship(back_populates="users")

    def to_dict(self) -> dict:
        return {"id": self.id, "name": self.name, "email": self.email}


class Template(db.Model):
    """Modelo de pesquisa (o formulário que o cliente final vê)."""

    __tablename__ = "templates"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(8))  # nps | csat
    title: Mapped[str] = mapped_column(String(140))
    description: Mapped[str] = mapped_column(Text, default="")
    thank_you: Mapped[str] = mapped_column(Text, default="")
    scale_icon: Mapped[str] = mapped_column(String(16), default="stars")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    share_token: Mapped[str] = mapped_column(String(24), unique=True, index=True, default=_token)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    company: Mapped[Company] = relationship(back_populates="templates")
    questions: Mapped[list["Question"]] = relationship(
        back_populates="template", cascade="all, delete-orphan", order_by="Question.position"
    )
    responses: Mapped[list["Response"]] = relationship(back_populates="template", cascade="all, delete-orphan")

    @property
    def primary_question(self) -> "Question | None":
        return next((q for q in self.questions if q.is_primary), None)

    def to_dict(self, with_questions: bool = True) -> dict:
        data = {
            "id": self.id,
            "kind": self.kind,
            "title": self.title,
            "description": self.description,
            "thankYou": self.thank_you,
            "scaleIcon": self.scale_icon,
            "isActive": self.is_active,
            "shareToken": self.share_token,
            "createdAt": iso(self.created_at),
            "updatedAt": iso(self.updated_at),
        }
        if with_questions:
            data["questions"] = [q.to_dict() for q in self.questions]
        return data


class Question(db.Model):
    __tablename__ = "questions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    template_id: Mapped[str] = mapped_column(ForeignKey("templates.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    type: Mapped[str] = mapped_column(String(8))  # scale | text | boolean
    text: Mapped[str] = mapped_column(String(300))
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    # A pergunta principal define a nota do modelo (NPS 0–10 ou CSAT 1–5)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)

    template: Mapped[Template] = relationship(back_populates="questions")

    @property
    def scale_min(self) -> int | None:
        if self.type != "scale":
            return None
        return 0 if (self.is_primary and self.template.kind == "nps") else 1

    @property
    def scale_max(self) -> int | None:
        if self.type != "scale":
            return None
        return 10 if (self.is_primary and self.template.kind == "nps") else 5

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "position": self.position,
            "type": self.type,
            "text": self.text,
            "required": self.required,
            "isPrimary": self.is_primary,
            "scaleMin": self.scale_min,
            "scaleMax": self.scale_max,
        }


class Response(db.Model):
    __tablename__ = "responses"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    template_id: Mapped[str] = mapped_column(ForeignKey("templates.id", ondelete="CASCADE"), index=True)
    respondent_name: Mapped[str] = mapped_column(String(120))
    respondent_email: Mapped[str] = mapped_column(String(254))
    # Nota da pergunta principal, guardada aqui para os relatórios
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source: Mapped[str] = mapped_column(String(12), default="link")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    template: Mapped[Template] = relationship(back_populates="responses")
    answers: Mapped[list["Answer"]] = relationship(back_populates="response", cascade="all, delete-orphan")


class Answer(db.Model):
    __tablename__ = "answers"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    response_id: Mapped[str] = mapped_column(ForeignKey("responses.id", ondelete="CASCADE"), index=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), index=True)
    value_int: Mapped[int | None] = mapped_column(Integer, nullable=True)
    value_bool: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    value_text: Mapped[str | None] = mapped_column(Text, nullable=True)

    response: Mapped[Response] = relationship(back_populates="answers")
    question: Mapped[Question] = relationship()
