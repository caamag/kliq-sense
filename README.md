# kliq sense

**Opiniões que fazem sentido.** Pesquisas NPS e CSAT para empresas: crie o modelo, compartilhe por link ou QR code e acompanhe os resultados.

| Pasta | O que tem |
|---|---|
| `frontend/` | Angular 21 (standalone, signals), SCSS com a identidade Kliq, PT/EN/ES |
| `backend/` | Flask 3 + SQLAlchemy + Alembic, PostgreSQL, JWT |

## Primeira vez

Pré-requisitos: Node 20+, Python 3.12+ e PostgreSQL local.

1. Crie o banco `kliq_sense` no Postgres (pelo pgAdmin ou `createdb kliq_sense`).
2. Copie `backend/.env.example` para `backend/.env` e preencha usuário, senha e um `JWT_SECRET` longo.
3. Instale as dependências, crie as tabelas e carregue os dados de demonstração:

```powershell
npm run setup
npm run db:upgrade
npm run db:seed
```

O `db:seed` cria a empresa "Café Aurora" com duas pesquisas e respostas dos últimos 120 dias. O login fica em `backend/app/cli.py`.

## Rodando

Em dois terminais:

```powershell
npm run api
```

```powershell
npm run web
```

Abra http://localhost:4200. O Angular repassa `/api` para o Flask em `localhost:5000`.

## Outros comandos

- `npm test`: todos os testes, com cobertura mínima de 80% (o comando falha abaixo disso)
  - `npm run test:api`: API com pytest e SQLite em memória (`backend/tests/`)
  - `npm run test:web`: frontend com Vitest e jsdom (`*.spec.ts` ao lado de cada arquivo). Relatório HTML em `frontend/coverage/`
- `npm run build`: build de produção do frontend
- Nova migração depois de mudar `backend/app/models.py`: `cd backend` e `.venv\Scripts\flask --app wsgi db migrate -m "descricao"`

## Telas

- **Entrar / Criar conta**: cada empresa tem sua conta e seus dados.
- **Modelos**: lista das pesquisas, com nota, respostas e ativar/pausar.
- **Editor**: tipo NPS ou CSAT, até 10 perguntas (escala, texto aberto, sim/não), ícone das escalas e prévia ao vivo.
- **Compartilhar**: link, QR code (PNG), WhatsApp, e-mail e outros canais. O canal de origem entra nos relatórios.
- **Pesquisa pública** (`/p/:token`): o cliente informa nome e e-mail e responde.
- **Relatórios**: nota e evolução, promotores/neutros/detratores, pictograma, distribuição, pergunta a pergunta, comentários, canais, dias da semana e exportação CSV.

## NPS e CSAT

- **NPS**: "de 0 a 10, quanto você recomendaria…". Promotores 9–10, neutros 7–8, detratores 0–6. NPS = % promotores − % detratores (de −100 a +100).
- **CSAT**: nota de 1 a 5. Satisfeitos 4–5, neutros 3, insatisfeitos 1–2. CSAT = % de satisfeitos.
