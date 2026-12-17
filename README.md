# Saarthi (सारथी)

> **Multi-tenant AI Customer Support, Hybrid RAG & Voice Platform**
>
> *सारथी (Saarthi — "charioteer / trusted guide")* enables organizations to ingest knowledge-base documents, deploy grounded AI chat and FAQ widgets on their websites, handle voice support calls over Twilio, and escalate unresolved queries into a real-time support ticket dashboard.

---

## Core Capabilities

* **Multi-Tenant Organization Dashboard:** JWT-authenticated portal for managing knowledge documents, FAQs, support tickets, widget styling, and live voice call logs.
* **5-Phase Hybrid RAG Pipeline:** Modular retrieval and generation built with Qdrant, BM25, Reciprocal Rank Fusion (RRF), confidence gating, and claim verification with grounded citations.
* **Asynchronous Document Ingestion:** PDF/document uploads are stored on Cloudinary and chunked/embedded into Qdrant via Celery workers backed by Redis, with strict per-tenant metadata filtering.
* **Embeddable Chat & FAQ Widgets:** Anonymous customer chat (`visitor_id`) and customizable FAQ embeds served via public API endpoints.
* **Server-Driven FAQ Generator Wizard:** Interactive multi-step AI wizard that generates editable FAQ pairs from uploaded documents or topics.
* **Twilio Voice Agent:** Inbound/outbound voice support powered by the RAG pipeline with real-time WebSocket transcript streaming to the dashboard.
* **Human Escalation & Ticketing:** Automatically detects when a query needs human follow-up or falls below confidence thresholds, collects customer email, and creates a dashboard ticket.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2, Python |
| **ORM & Relational DB** | SQLAlchemy, PostgreSQL (`psycopg2-binary`) |
| **Vector Store** | Qdrant (`qdrant-client`, `langchain-qdrant`) |
| **LLM & Embeddings** | Google Gemini (`google-genai`, `langchain-google-genai`) |
| **Background Queue** | Celery + Redis |
| **File Storage** | Cloudinary (stores `storage_path` only; no raw bytes in Postgres) |
| **Voice Telephony** | Twilio Voice + WebSockets |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS |
| **State & Data** | TanStack Query, Redux Toolkit, Axios |
| **Evaluation** | RAGAS (`backend/chatbot_eval.py`) |

---

## User & Tenant Isolation Model

| Actor | Authentication | Surface | Data Ownership |
| :--- | :--- | :--- | :--- |
| **Org Staff** | Username/password → JWT (`Authorization: Bearer`) | React Dashboard (`/dashboard/*`) | `users`, `documents`, `faqs`, `tickets`, `widget_configs` |
| **End Customer** | Anonymous (`visitor_id` UUID in browser storage) | Embedded Chat & FAQ Widget (`/embed/*`) | `chat_sessions`, `chat_messages` |

---

## RAG Pipeline Phases

Configured via `RAG_PHASE` in `backend/.env` (defaults to `phase4` in production):

| Phase | Retrieval & Verification | Key Flags (`RagConfig`) |
| :--- | :--- | :--- |
| `baseline` | Top-3 dense Qdrant similarity search | `candidate_k=3`, `final_k=3` |
| `phase1` | Top-10 candidates + Reciprocal Rank Fusion | `enable_rrf=True`, `rrf_k=60` |
| `phase2` | + Hybrid BM25 sparse + dense retrieval | `enable_hybrid_bm25=True` |
| `phase3` | + Confidence threshold gating & abstention | `enable_confidence=True`, `confidence_threshold=0.38` |
| `phase4` *(default)* | + Claim verification & grounded citations | `enable_claim_verify=True`, `enable_citations=True` |

---

## Repository Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app, CORS, auth & document endpoints
│   │   ├── auth.py               # Argon2 password hashing & JWT verification
│   │   ├── database.py           # SQLAlchemy engine & session dependency
│   │   ├── models.py             # ORM models
│   │   ├── celery_app.py         # Celery + Redis configuration
│   │   ├── tasks.py              # Async document chunking & Qdrant indexing
│   │   ├── routers/              # chat, faqs, faq_generator, tickets, voice, widget_config, public_*
│   │   ├── schemas/              # Pydantic v2 request/response schemas
│   │   └── services/
│   │       ├── rag/              # Modular hybrid RAG (BM25, RRF, confidence, verify, citations)
│   │       └── ...               # LLM, retrieval, FAQ generation, voice config
│   ├── evaluation_data/          # 400-question RAGAS ground-truth dataset & results
│   ├── chatbot_eval.py           # CLI runner for RAGAS evaluation across phases
│   ├── Procfile                  # Production web + worker processes
│   ├── .env.example              # Backend environment variable template
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/                # Landing, Auth, Dashboard (Overview, Docs, FAQs, Tickets, LiveCalls, Settings)
│   │   ├── components/           # Dashboard, widget, layout, UI components
│   │   └── store/                # Auth hook & Redux FAQ generation slice
│   ├── vercel.json               # SPA rewrite rules for Vercel
│   ├── vite.config.ts            # Dev server on port 8080
│   └── package.json
└── package.json                  # Root unified dev runner (concurrently via pnpm)
```

---

## Getting Started

### Prerequisites

* **Python** 3.10+ (Conda or `venv`)
* **Node.js** 18+ and **pnpm** (`npm i -g pnpm` or `corepack enable`)
* Running instances / accounts for **PostgreSQL**, **Qdrant**, **Redis**, **Google Gemini API**, **Cloudinary**, and optionally **Twilio**

### 1. Install Dependencies

```powershell
# Root dev runner (installs concurrently)
pnpm install

# Frontend dependencies
pnpm install:frontend

# Backend dependencies
pip install -r backend/requirements.txt
```

### 2. Configure Environment Variables

**Backend** — copy the template and fill in your credentials:

```powershell
cp backend/.env.example backend/.env
```

Generate a strong JWT `SECRET_KEY`:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis broker/backend URL for Celery |
| `SECRET_KEY` | Random hex secret for signing staff JWT tokens |
| `QDRANT_URL`, `QDRANT_API_KEY` | Qdrant cluster endpoint and API key |
| `GOOGLE_API_KEY` | Gemini API key for chat, embeddings, and FAQ generation |
| `CLOUDINARY_*` | Cloudinary credentials for document storage |
| `TWILIO_*`, `VOICE_*` | Optional Twilio credentials and webhook URLs for voice support |
| `RAG_PHASE` | Optional override (`baseline`, `phase1`–`phase4`; default `phase4`) |

**Frontend** — create `frontend/.env.local` (or edit `frontend/.env`):

```env
VITE_BACKEND_URL="http://localhost:8000"
VITE_FRONTEND_URL="http://localhost:8080"
```

---

## Running Locally

### Single Command (Recommended)

Start FastAPI (`:8000`), Celery worker (`--pool=solo`), and Vite frontend (`:8080`) together from the repository root:

```powershell
pnpm dev
```

### Individual Services

| Command | Service | URL / Role |
| :--- | :--- | :--- |
| `pnpm dev:api` | FastAPI backend (`uvicorn --reload`) | `http://localhost:8000` (Docs at `/docs`) |
| `pnpm dev:worker` | Celery worker (`--pool=solo`) | Processes queued document embeddings |
| `pnpm dev:web` | Vite React frontend | `http://localhost:8080` |

---

## RAG Evaluation

Run the RAGAS evaluation suite from `backend/`:

```powershell
cd backend
python chatbot_eval.py --phase baseline
python chatbot_eval.py --phase phase4
python chatbot_eval.py --phase all
python chatbot_eval.py --phase baseline --limit 2 --sleep 0
```

See [backend/evaluation_data/README.md](backend/evaluation_data/README.md) for dataset details.

---

## Deployment

| Component | Host | Entry / Config |
| :--- | :--- | :--- |
| **Frontend** | Vercel | Root Directory: `frontend`, SPA rewrites in [frontend/vercel.json](frontend/vercel.json) |
| **Backend API (`web`)** | Railway / PaaS | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` ([backend/Procfile](backend/Procfile)) |
| **Background Worker (`worker`)** | Railway / PaaS | `celery -A app.celery_app worker --loglevel=info -c 2` ([backend/Procfile](backend/Procfile)) |
