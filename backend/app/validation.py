import re

from .errors import ApiError
from .models import KINDS, MAX_QUESTIONS, QUESTION_TYPES, SCALE_ICONS

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def text_field(data: dict, key: str, *, max_len: int, required: bool = True, label: str | None = None) -> str:
    value = data.get(key, "")
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise ApiError(422, "invalid_field", f"Campo inválido: {label or key}.", key)
    value = value.strip()
    if required and not value:
        raise ApiError(422, "required_field", f"Preencha o campo {label or key}.", key)
    if len(value) > max_len:
        raise ApiError(422, "too_long", f"O campo {label or key} passou de {max_len} caracteres.", key)
    return value


def email_field(data: dict, key: str = "email") -> str:
    value = text_field(data, key, max_len=254, label="e-mail").lower()
    if not EMAIL_RE.match(value):
        raise ApiError(422, "invalid_email", "Informe um e-mail válido.", key)
    return value


def template_payload(data: dict, *, creating: bool) -> dict:
    """Valida o corpo de criação/edição de um modelo e devolve os dados limpos."""
    if not isinstance(data, dict):
        raise ApiError(400, "invalid_body", "Corpo da requisição inválido.")

    out: dict = {
        "title": text_field(data, "title", max_len=140, label="título"),
        "description": text_field(data, "description", max_len=600, required=False),
        "thank_you": text_field(data, "thankYou", max_len=300, required=False),
    }

    if creating:
        kind = data.get("kind")
        if kind not in KINDS:
            raise ApiError(422, "invalid_kind", "Escolha o tipo do modelo: NPS ou CSAT.", "kind")
        out["kind"] = kind

    icon = data.get("scaleIcon", "stars")
    if icon not in SCALE_ICONS:
        raise ApiError(422, "invalid_icon", "Ícone de escala inválido.", "scaleIcon")
    out["scale_icon"] = icon

    if "isActive" in data:
        out["is_active"] = bool(data["isActive"])

    questions = data.get("questions")
    if not isinstance(questions, list) or not questions:
        raise ApiError(422, "no_questions", "Adicione pelo menos uma pergunta.", "questions")
    if len(questions) > MAX_QUESTIONS:
        raise ApiError(422, "too_many_questions", f"Cada modelo aceita no máximo {MAX_QUESTIONS} perguntas.", "questions")

    clean = []
    for i, q in enumerate(questions):
        if not isinstance(q, dict):
            raise ApiError(422, "invalid_question", "Pergunta inválida.", "questions")
        qtype = q.get("type")
        if qtype not in QUESTION_TYPES:
            raise ApiError(422, "invalid_question_type", f"Tipo inválido na pergunta {i + 1}.", "questions")
        text = q.get("text")
        if not isinstance(text, str) or not text.strip():
            raise ApiError(422, "question_text_required", f"Escreva o texto da pergunta {i + 1}.", "questions")
        if len(text.strip()) > 300:
            raise ApiError(422, "question_too_long", f"A pergunta {i + 1} passou de 300 caracteres.", "questions")
        clean.append(
            {
                "id": q.get("id") if isinstance(q.get("id"), str) else None,
                "type": qtype,
                "text": text.strip(),
                "required": bool(q.get("required", True)),
                "is_primary": bool(q.get("isPrimary", False)),
                "position": i,
            }
        )

    primaries = [q for q in clean if q["is_primary"]]
    if len(primaries) != 1 or primaries[0]["type"] != "scale":
        raise ApiError(
            422,
            "primary_required",
            "O modelo precisa de exatamente uma pergunta principal de escala.",
            "questions",
        )
    primaries[0]["required"] = True
    out["questions"] = clean
    return out
