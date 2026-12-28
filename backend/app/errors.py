from flask import jsonify


class ApiError(Exception):
    """Erro de API com código estável (o frontend traduz pelo `code`)."""

    def __init__(self, status: int, code: str, message: str, field: str | None = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.field = field


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def _api_error(err: ApiError):
        body = {"error": {"code": err.code, "message": err.message}}
        if err.field:
            body["error"]["field"] = err.field
        return jsonify(body), err.status

    @app.errorhandler(404)
    def _not_found(_):
        return jsonify({"error": {"code": "not_found", "message": "Não encontrado."}}), 404

    @app.errorhandler(413)
    def _too_large(_):
        return jsonify({"error": {"code": "logo_too_large", "message": "A imagem passou de 2 MB."}}), 413

    @app.errorhandler(429)
    def _rate_limited(_):
        message = "Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo."
        return jsonify({"error": {"code": "rate_limited", "message": message}}), 429

    @app.errorhandler(405)
    def _method(_):
        return jsonify({"error": {"code": "method_not_allowed", "message": "Método não permitido."}}), 405
