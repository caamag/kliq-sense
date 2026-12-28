import os


class Config:
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "postgresql+psycopg://localhost:5432/kliq_sense")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-troque")
    JWT_TTL_HOURS = int(os.getenv("JWT_TTL_HOURS", "168"))
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:4200")
    JSON_SORT_KEYS = False
    # Limite do corpo das requisições (a logo aceita até 2 MB; a folga cobre o envelope multipart)
    MAX_CONTENT_LENGTH = 3 * 1024 * 1024

    # Rate limit da pesquisa pública. Em memória vale por processo: com vários workers ou
    # servidores, use um armazenamento compartilhado (ex.: redis://localhost:6379).
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True
    # Por IP. Folgado o bastante para clientes no mesmo Wi-Fi (ex.: QR code no balcão de uma loja).
    RATELIMIT_SUBMIT = os.getenv("RATELIMIT_SUBMIT", "10 per minute;100 per hour")
    RATELIMIT_SURVEY_READ = os.getenv("RATELIMIT_SURVEY_READ", "60 per minute")
    # Teto de envios por pesquisa somando todos os IPs (protege contra ataques distribuídos)
    RATELIMIT_SUBMIT_PER_SURVEY = os.getenv("RATELIMIT_SUBMIT_PER_SURVEY", "120 per minute")
    # Login: por IP (todas as tentativas) e por conta (só as que erram a senha, contra tentativas
    # de vários IPs na mesma conta). Cadastro: por IP, contra criação de contas em massa.
    RATELIMIT_LOGIN = os.getenv("RATELIMIT_LOGIN", "10 per minute;50 per hour")
    RATELIMIT_LOGIN_PER_ACCOUNT = os.getenv("RATELIMIT_LOGIN_PER_ACCOUNT", "5 per minute;20 per hour")
    RATELIMIT_REGISTER = os.getenv("RATELIMIT_REGISTER", "5 per minute;20 per hour")
    # Quantos proxies confiáveis ficam na frente da API (0 = acesso direto). Sem isso, atrás de um
    # proxy todos os clientes teriam o IP do proxy e dividiriam o mesmo limite.
    TRUSTED_PROXIES = int(os.getenv("TRUSTED_PROXIES", "0"))


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET = "test-secret"
    RATELIMIT_STORAGE_URI = "memory://"
    RATELIMIT_REGISTER = "1000 per minute"
    TRUSTED_PROXIES = 0
