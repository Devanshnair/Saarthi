---
name: backend/db-schema
description: Database schema — SQLAlchemy models, Pydantic schemas, Postgres table
  definitions, Qdrant collection structure, FK rules, and naming conventions.
  Load when writing or editing any model, migration, query, or endpoint that touches the DB.
---

# SCHEMA.md — Database Reference for AI Coding Assistants

> Read this file before writing any model, query, migration, endpoint, or Pydantic schema.
> It is the single source of truth for how data is shaped, named, and related in this project.

---

## Project in one sentence

A **multi-tenant SaaS customer support platform** where organisations upload knowledge-base documents, configure an AI chatbot widget and FAQ widget for their own website, and manage support tickets raised by their end customers.

---

## Two completely separate user types

This distinction must be respected in every piece of code you write.

| | Org (platform user) | End customer |
|---|---|---|
| Who they are | A company that subscribes to this platform | Visitors on that company's own website |
| How they authenticate | Username + password → JWT stored in dashboard | Anonymous — identified only by a `visitor_id` UUID stored in the widget's `localStorage` |
| What surface they use | The React dashboard at your domain | The embedded chatbot / FAQ widget injected into the org's website |
| Which tables they write to | `users`, `documents`, `faqs`, `tickets` | `chat_sessions`, `chat_messages` (indirectly via FastAPI) |
| Do they ever query Qdrant directly? | No — only indirectly when the upload pipeline chunks documents | No — FastAPI does the Qdrant query on their behalf |

**Never conflate these two actors.** Orgs are registered accounts in the `users` table. Customers are anonymous; the only handle on them is `visitor_id`.

---

## Tech stack

| Layer | Technology |
|---|---|
| Web framework | FastAPI |
| ORM | SQLAlchemy (async, with `AsyncSession`) |
| Validation / serialisation | Pydantic v2 |
| Relational database | PostgreSQL |
| Vector database | Qdrant |
| Embeddings | OpenAI `text-embedding-3-small` (1536 dims) or Cohere equivalent |
| LLM | Configurable — default Claude 3.5 Sonnet via Anthropic SDK |
| File storage | Local filesystem in dev; S3-compatible bucket in prod |

---

## Postgres — full schema

### Table: `users`

The root tenant entity. Every other table has a `user_id` column that foreign-keys here.
Each row represents one organisation (company) that has signed up to the platform.

```python
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    company_name = Column(String, unique=True, index=True)
    domain = Column(String)
    website_url = Column(String, unique=True)
    api_key = Column(String, unique=True, index=True, default=lambda: str(uuid.uuid4()))
```

**Notes:**
- `username` is used for dashboard login. Unique across all orgs.
- `company_name` is the display name shown in the dashboard and injected into LLM system prompts (e.g. "You are a support agent for {company_name}").
- `domain` is the org's website domain (e.g. `acme.com`). Used for widget origin validation.
- `website_url` is the full URL of the org's website. Unique — one account per website.
- `api_key` is auto-generated on registration as a UUID v4. It is included in the widget embed script so the public chatbot endpoint can identify the org without exposing the internal `id`. Treat it like a secret — do not log it.
- Passwords are hashed with `bcrypt` via `passlib`. Never store or log plaintext passwords.
- On login, return a JWT containing `{ sub: user.id, company_name: user.company_name }`. All protected dashboard routes extract `user_id` from this token — never trust a `user_id` passed in the request body for authenticated endpoints.

---

### Table: `documents`

Files uploaded by org users to build the knowledge base. The actual file bytes live in object storage; this table holds metadata and processing state.

```python
class Document(Base):
    __tablename__ = "documents"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    file_name: str    # original filename e.g. "refund-policy.pdf"
    file_type: str    # "pdf" | "docx" | "txt" | "csv" | "md"
    storage_path: str # path in S3 / local filesystem
    status: str       # "pending" | "processing" | "active" | "error"
    error_message: str | None  # populated when status = "error"
    uploaded_at: datetime
```

**Processing lifecycle:**
1. Upload endpoint saves the file to storage, inserts a row with `status = "pending"`, returns immediately.
2. A background task (FastAPI `BackgroundTasks` or Celery) picks it up, sets `status = "processing"`.
3. Task parses the file, splits into chunks, embeds each chunk, upserts into Qdrant with `payload.document_id = document.id` and `payload.user_id = document.user_id`.
4. On success: `status = "active"`. On failure: `status = "error"`, `error_message` set.

**When a document is deleted:**
- Delete all Qdrant points with `payload.document_id == document.id` AND `payload.user_id == user.id` first.
- Then delete the Postgres row.
- Then delete the file from storage.
- Do all three or none — wrap in a cleanup function, not scattered across routes.

---

### Table: `faqs`

Hand-written Q&A pairs managed by org users via the dashboard. Served by the embeddable FAQ widget and used as a fast-path lookup before the RAG pipeline.

```python
class FAQ(Base):
    __tablename__ = "faqs"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    question: str
    answer: str       # markdown supported
    category: str     # e.g. "Orders", "Returns", "Account"
    created_at: datetime
    updated_at: datetime
```

**Notes:**
- FAQs are **not** stored in Qdrant. They are queried via Postgres full-text search (`to_tsvector` / `plainto_tsquery`) or simple `ILIKE` for quick lookups.
- When a customer sends a message to the chatbot, run the FAQ lookup first. If confidence is high (exact or near-exact match), return the FAQ answer directly — skip the Qdrant + LLM pipeline entirely. This is faster and gives the org direct control over canonical answers.
- The FAQ embeddable widget calls a public endpoint `/api/public/faqs/{api_key}` — no auth required, cached aggressively.

---

### Table: `chat_sessions`

Created the moment a customer opens the chatbot widget. Represents one continuous conversation.

```python
class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    visitor_id: str   # opaque UUID generated by the widget, stored in localStorage
    channel: str      # "chat" | "voice"
    started_at: datetime
    ended_at: datetime | None
```

**Notes:**
- `visitor_id` is generated client-side by the widget on first visit and persisted in `localStorage`. It is not a user account — it is just a stable handle to group sessions from the same browser.
- A session becomes a ticket when: (a) the AI explicitly decides it cannot resolve the issue, or (b) the customer types a trigger phrase like "speak to a human". At that point a `tickets` row is created with `session_id` pointing here.
- `channel = "voice"` is used when the customer interacts via the voice agent. The underlying session model is identical; only the message serialisation differs.

---

### Table: `chat_messages`

Every message in a customer chat session. This is the customer-facing conversation thread.

```python
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: UUID
    session_id: UUID  # FK → chat_sessions.id  ON DELETE CASCADE
    role: str         # "user" | "assistant"
    content: str
    sent_at: datetime
```

**Notes:**
- `role = "user"` is the customer's message.
- `role = "assistant"` is the AI's response.
- There is no `role = "system"` row — the system prompt is constructed at runtime in Python, never persisted.
- When building the LLM prompt, fetch the last N messages from this table ordered by `sent_at ASC` to reconstruct the conversation history. N should be configurable (default 10).
- This table is never directly exposed to org users in raw form. They see a summarised view in the ticket detail panel on the dashboard.

---

### Table: `tickets`

Created when a chat session escalates beyond what the AI can handle. Represents a support task raised for the org to handle externally. Once raised, ticket resolution happens entirely outside this platform — we simply surface the ticket and the chat history that created it.

```python
class Ticket(Base):
    __tablename__ = "tickets"

    id: UUID
    user_id: int          # FK → users.id  ON DELETE CASCADE
    session_id: UUID      # FK → chat_sessions.id  — the conversation that spawned this
    status: str           # "open" | "resolved"
    priority: str         # "low" | "medium" | "high"
    created_at: datetime
    updated_at: datetime
```

**Status transitions:**
```
open → resolved    (org marks it resolved from the dashboard)
```

**Notes:**
- `session_id` links to `chat_sessions`. From a ticket you can always reconstruct the full chat history that led to it by joining through `chat_sessions → chat_messages`.
- There is no `assigned_to` field. Ticket assignment and internal routing are the org's responsibility in their own tooling. This platform only raises the ticket and displays it.
- There are no `ticket_messages`. Once a ticket is raised, the conversation on this platform ends. The org handles resolution externally.
- The dashboard shows `open` tickets in a queue. The org can mark them `resolved` — that is the only action available.
- When a ticket is created, store a snapshot of the last AI message as `context` (a plain string field, not a related table) on the ticket row so the org immediately has the relevant context without needing to trace back through chat history. *(Add a `context: str | None` column if your implementation needs this.)*

---

## Qdrant — vector store

### Collection: `document_chunks`

One collection for the entire platform. Tenant isolation is enforced at query time via payload filtering.

```python
# Qdrant point structure (not a SQLAlchemy model — constructed manually)
{
    "id": str,          # UUID string — unique point ID
    "vector": list[float],   # float32[1536] — the embedding

    "payload": {
        "user_id": int,       # FK back to Postgres users.id — ALWAYS filter by this on every query
        "document_id": str,   # UUID string — FK back to Postgres documents.id
        "text": str,          # raw chunk text — this is injected into the LLM prompt
        "chunk_index": int,   # position within the source document (0-indexed)
        "file_name": str,     # denormalised from documents.file_name for display
    }
}
```

**Chunking strategy:**
- Split documents into chunks of ~500 tokens with a 50-token overlap between adjacent chunks.
- Use `langchain.text_splitter.RecursiveCharacterTextSplitter` or equivalent.
- Each chunk becomes one Qdrant point.
- Store `chunk_index` so you can reconstruct document order if needed.

**Querying — always include the user filter:**
```python
from qdrant_client.models import Filter, FieldCondition, MatchValue

results = qdrant_client.search(
    collection_name="document_chunks",
    query_vector=query_embedding,
    query_filter=Filter(
        must=[FieldCondition(key="user_id", match=MatchValue(value=user.id))]
    ),
    limit=3,
)
# Each result.payload["text"] is a chunk to inject into the LLM context
```

**Deleting an org's data (e.g. on account deletion):**
```python
qdrant_client.delete(
    collection_name="document_chunks",
    points_selector=Filter(
        must=[FieldCondition(key="user_id", match=MatchValue(value=user.id))]
    ),
)
```

**Deleting a single document's chunks:**
```python
qdrant_client.delete(
    collection_name="document_chunks",
    points_selector=Filter(
        must=[
            FieldCondition(key="user_id", match=MatchValue(value=user.id)),
            FieldCondition(key="document_id", match=MatchValue(value=str(document.id))),
        ]
    ),
)
```

---

## The RAG pipeline (customer chatbot flow)

This is the core runtime path. Follow it exactly.

```
Customer message
      │
      ▼
POST /api/public/chat/{api_key}
      │
      ├─ 1. Look up org by api_key in Postgres → get user.id, company_name, widget_config
      │
      ├─ 2. Look up or create chat_session (by visitor_id + user_id)
      │
      ├─ 3. Save customer message → chat_messages (role="user")
      │
      ├─ 4. FAQ fast-path: ILIKE search on faqs WHERE user_id = user.id
      │       └─ If match found with high confidence → return FAQ answer directly
      │           (skip steps 5–7, still save assistant message)
      │
      ├─ 5. Embed the customer message → float32[1536]
      │
      ├─ 6. Qdrant search (filter by user_id, top-3 chunks)
      │
      ├─ 7. Build LLM prompt:
      │       system: "You are a support agent for {user.company_name}. Answer only using
      │                the following context. If unsure, say so and offer to escalate.
      │                Context: {chunk_texts joined}"
      │       messages: last 10 chat_messages for this session
      │       user: current message
      │
      ├─ 8. Call LLM → stream response back to customer via SSE
      │
      ├─ 9. Save full assistant response → chat_messages (role="assistant")
      │
      └─ 10. If LLM response contains escalation signal → auto-create ticket
```

**Escalation detection:** After saving the assistant message, check if the LLM response includes a structured escalation marker (e.g. `[ESCALATE]` appended to the response when the LLM determines it cannot help). Strip the marker before sending to the customer. Create a `tickets` row with `status = "open"` and `session_id`. The customer's widget transitions to a "ticket created" state. No further conversation happens on this platform — the ticket is now in the org's queue.

---

## FastAPI route groups

Keep these route prefixes strictly separated:

| Prefix | Auth | Who calls it | What it does |
|---|---|---|---|
| `/api/auth/...` | None | Org users (login/register) | Issue JWTs |
| `/api/dashboard/...` | JWT (org user) | React dashboard | All CRUD for org users |
| `/api/public/chat/{api_key}` | None (visitor_id) | Customer widget | Chatbot conversation |
| `/api/public/faqs/{api_key}` | None | Customer widget | Read FAQs |
| `/api/public/tickets/{api_key}` | None (visitor_id) | Customer widget | Raise a ticket |

Never mix public and dashboard routes. A route that requires a JWT should never be reachable from the customer widget, and vice versa.

---

## Pydantic conventions

- Every SQLAlchemy model has a corresponding Pydantic schema in `schemas/`.
- Use the suffix convention: `UserCreate`, `UserRead`, `UserUpdate`.
- `Read` schemas always include `id` and `created_at`. `Create` schemas never do.
- Use `model_config = ConfigDict(from_attributes=True)` on all `Read` schemas to support ORM mode.
- Never return SQLAlchemy model instances directly from routes — always call `.model_validate(orm_obj)` first.
- `widget_config` (if stored on the user row or a related config table) is validated by a dedicated `WidgetConfig` Pydantic model before being stored as JSONB.

---

## Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Table names | `snake_case`, plural | `chat_messages` |
| Column names | `snake_case` | `user_id`, `created_at` |
| FK columns | `{referenced_table_singular}_id` | `user_id`, `ticket_id` |
| Pydantic schemas | `PascalCase` + suffix | `TicketCreate`, `UserRead` |
| FastAPI routers | one file per domain | `routers/tickets.py` |
| Service functions | `verb_noun` | `create_ticket`, `get_user_by_api_key` |
| Qdrant collection | `document_chunks` | (single collection, never per-tenant) |

---

## Things that must never happen

- **Never store customer PII** beyond `visitor_id` (an opaque UUID). Do not collect names, emails, or phone numbers unless the widget config explicitly enables a pre-chat form — and even then, store it only on the `chat_sessions` row in a nullable `customer_email` column.
- **Never query Qdrant without a `user_id` filter.** Every single Qdrant search must include `payload.user_id == user.id`. Without it, Org A's documents leak into Org B's chatbot.
- **Never trust `user_id` from the request body on authenticated routes.** Always extract it from the JWT. The request body `user_id` should be ignored or validated against the JWT value.
- **Never delete a document from Postgres before deleting its Qdrant chunks.** The Qdrant cleanup must happen first; if it fails, abort — do not leave orphaned chunks with no corresponding Postgres row.
- **Never store the raw file content in Postgres.** Only `storage_path`. Raw bytes go to object storage.
- **Never continue a ticket conversation in this platform.** Once a ticket is raised, the chat ends. Ticket resolution is the org's responsibility in their own tools.re writing any model, query, migration, endpoint, or Pydantic schema.
> It is the single source of truth for how data is shaped, named, and related in this project.

---

## Project in one sentence

A **multi-tenant SaaS customer support platform** where organisations upload knowledge-base documents, configure an AI chatbot widget and FAQ widget for their own website, and manage support tickets raised by their end customers.

---

## Two completely separate user types

This distinction must be respected in every piece of code you write.

| | Org (platform user) | End customer |
|---|---|---|
| Who they are | A company that subscribes to this platform | Visitors on that company's own website |
| How they authenticate | Username + password → JWT stored in dashboard | Anonymous — identified only by a `visitor_id` UUID stored in the widget's `localStorage` |
| What surface they use | The React dashboard at your domain | The embedded chatbot / FAQ widget injected into the org's website |
| Which tables they write to | `users`, `documents`, `faqs`, `tickets` | `chat_sessions`, `chat_messages` (indirectly via FastAPI) |
| Do they ever query Qdrant directly? | No — only indirectly when the upload pipeline chunks documents | No — FastAPI does the Qdrant query on their behalf |

**Never conflate these two actors.** Orgs are registered accounts in the `users` table. Customers are anonymous; the only handle on them is `visitor_id`.

---

## Tech stack

| Layer | Technology |
|---|---|
| Web framework | FastAPI |
| ORM | SQLAlchemy (async, with `AsyncSession`) |
| Validation / serialisation | Pydantic v2 |
| Relational database | PostgreSQL |
| Vector database | Qdrant |
| Embeddings | OpenAI `text-embedding-3-small` (1536 dims) or Cohere equivalent |
| LLM | Configurable — default Claude 3.5 Sonnet via Anthropic SDK |
| File storage | Local filesystem in dev; S3-compatible bucket in prod |

---

## Postgres — full schema

### Table: `users`

The root tenant entity. Every other table has a `user_id` column that foreign-keys here.
Each row represents one organisation (company) that has signed up to the platform.

```python
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    company_name = Column(String, unique=True, index=True)
    domain = Column(String)
    website_url = Column(String, unique=True)
    api_key = Column(String, unique=True, index=True, default=lambda: str(uuid.uuid4()))
```

**Notes:**
- `username` is used for dashboard login. Unique across all orgs.
- `company_name` is the display name shown in the dashboard and injected into LLM system prompts (e.g. "You are a support agent for {company_name}").
- `domain` is the org's website domain (e.g. `acme.com`). Used for widget origin validation.
- `website_url` is the full URL of the org's website. Unique — one account per website.
- `api_key` is auto-generated on registration as a UUID v4. It is included in the widget embed script so the public chatbot endpoint can identify the org without exposing the internal `id`. Treat it like a secret — do not log it.
- Passwords are hashed with `bcrypt` via `passlib`. Never store or log plaintext passwords.
- On login, return a JWT containing `{ sub: user.id, company_name: user.company_name }`. All protected dashboard routes extract `user_id` from this token — never trust a `user_id` passed in the request body for authenticated endpoints.

---

### Table: `documents`

Files uploaded by org users to build the knowledge base. The actual file bytes live in object storage; this table holds metadata and processing state.

```python
class Document(Base):
    __tablename__ = "documents"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    file_name: str    # original filename e.g. "refund-policy.pdf"
    file_type: str    # "pdf" | "docx" | "txt" | "csv" | "md"
    storage_path: str # path in S3 / local filesystem
    status: str       # "pending" | "processing" | "active" | "error"
    error_message: str | None  # populated when status = "error"
    uploaded_at: datetime
```

**Processing lifecycle:**
1. Upload endpoint saves the file to storage, inserts a row with `status = "pending"`, returns immediately.
2. A background task (FastAPI `BackgroundTasks` or Celery) picks it up, sets `status = "processing"`.
3. Task parses the file, splits into chunks, embeds each chunk, upserts into Qdrant with `payload.document_id = document.id` and `payload.user_id = document.user_id`.
4. On success: `status = "active"`. On failure: `status = "error"`, `error_message` set.

**When a document is deleted:**
- Delete all Qdrant points with `payload.document_id == document.id` AND `payload.user_id == user.id` first.
- Then delete the Postgres row.
- Then delete the file from storage.
- Do all three or none — wrap in a cleanup function, not scattered across routes.

---

### Table: `faqs`

Hand-written Q&A pairs managed by org users via the dashboard. Served by the embeddable FAQ widget and used as a fast-path lookup before the RAG pipeline.

```python
class FAQ(Base):
    __tablename__ = "faqs"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    question: str
    answer: str       # markdown supported
    category: str     # e.g. "Orders", "Returns", "Account"
    created_at: datetime
    updated_at: datetime
```

**Notes:**
- FAQs are **not** stored in Qdrant. They are queried via Postgres full-text search (`to_tsvector` / `plainto_tsquery`) or simple `ILIKE` for quick lookups.
- When a customer sends a message to the chatbot, run the FAQ lookup first. If confidence is high (exact or near-exact match), return the FAQ answer directly — skip the Qdrant + LLM pipeline entirely. This is faster and gives the org direct control over canonical answers.
- The FAQ embeddable widget calls a public endpoint `/api/public/faqs/{api_key}` — no auth required, cached aggressively.

---

### Table: `chat_sessions`

Created the moment a customer opens the chatbot widget. Represents one continuous conversation.

```python
class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id: UUID
    user_id: int      # FK → users.id  ON DELETE CASCADE
    visitor_id: str   # opaque UUID generated by the widget, stored in localStorage
    channel: str      # "chat" | "voice"
    started_at: datetime
    ended_at: datetime | None
```

**Notes:**
- `visitor_id` is generated client-side by the widget on first visit and persisted in `localStorage`. It is not a user account — it is just a stable handle to group sessions from the same browser.
- A session becomes a ticket when: (a) the AI explicitly decides it cannot resolve the issue, or (b) the customer types a trigger phrase like "speak to a human". At that point a `tickets` row is created with `session_id` pointing here.
- `channel = "voice"` is used when the customer interacts via the voice agent. The underlying session model is identical; only the message serialisation differs.

---

### Table: `chat_messages`

Every message in a customer chat session. This is the customer-facing conversation thread.

```python
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: UUID
    session_id: UUID  # FK → chat_sessions.id  ON DELETE CASCADE
    role: str         # "user" | "assistant"
    content: str
    sent_at: datetime
```

**Notes:**
- `role = "user"` is the customer's message.
- `role = "assistant"` is the AI's response.
- There is no `role = "system"` row — the system prompt is constructed at runtime in Python, never persisted.
- When building the LLM prompt, fetch the last N messages from this table ordered by `sent_at ASC` to reconstruct the conversation history. N should be configurable (default 10).
- This table is never directly exposed to org users in raw form. They see a summarised view in the ticket detail panel on the dashboard.

---

### Table: `tickets`

Created when a chat session escalates beyond what the AI can handle. Represents a support task raised for the org to handle externally. Once raised, ticket resolution happens entirely outside this platform — we simply surface the ticket and the chat history that created it.

```python
class Ticket(Base):
    __tablename__ = "tickets"

    id: UUID
    user_id: int          # FK → users.id  ON DELETE CASCADE
    session_id: UUID      # FK → chat_sessions.id  — the conversation that spawned this
    status: str           # "open" | "resolved"
    priority: str         # "low" | "medium" | "high"
    created_at: datetime
    updated_at: datetime
```

**Status transitions:**
```
open → resolved    (org marks it resolved from the dashboard)
```

**Notes:**
- `session_id` links to `chat_sessions`. From a ticket you can always reconstruct the full chat history that led to it by joining through `chat_sessions → chat_messages`.
- There is no `assigned_to` field. Ticket assignment and internal routing are the org's responsibility in their own tooling. This platform only raises the ticket and displays it.
- There are no `ticket_messages`. Once a ticket is raised, the conversation on this platform ends. The org handles resolution externally.
- The dashboard shows `open` tickets in a queue. The org can mark them `resolved` — that is the only action available.
- When a ticket is created, store a snapshot of the last AI message as `context` (a plain string field, not a related table) on the ticket row so the org immediately has the relevant context without needing to trace back through chat history. *(Add a `context: str | None` column if your implementation needs this.)*

---

## Qdrant — vector store

### Collection: `document_chunks`

One collection for the entire platform. Tenant isolation is enforced at query time via payload filtering.

```python
# Qdrant point structure (not a SQLAlchemy model — constructed manually)
{
    "id": str,          # UUID string — unique point ID
    "vector": list[float],   # float32[1536] — the embedding

    "payload": {
        "user_id": int,       # FK back to Postgres users.id — ALWAYS filter by this on every query
        "document_id": str,   # UUID string — FK back to Postgres documents.id
        "text": str,          # raw chunk text — this is injected into the LLM prompt
        "chunk_index": int,   # position within the source document (0-indexed)
        "file_name": str,     # denormalised from documents.file_name for display
    }
}
```

**Chunking strategy:**
- Split documents into chunks of ~500 tokens with a 50-token overlap between adjacent chunks.
- Use `langchain.text_splitter.RecursiveCharacterTextSplitter` or equivalent.
- Each chunk becomes one Qdrant point.
- Store `chunk_index` so you can reconstruct document order if needed.

**Querying — always include the user filter:**
```python
from qdrant_client.models import Filter, FieldCondition, MatchValue

results = qdrant_client.search(
    collection_name="document_chunks",
    query_vector=query_embedding,
    query_filter=Filter(
        must=[FieldCondition(key="user_id", match=MatchValue(value=user.id))]
    ),
    limit=3,
)
# Each result.payload["text"] is a chunk to inject into the LLM context
```

**Deleting an org's data (e.g. on account deletion):**
```python
qdrant_client.delete(
    collection_name="document_chunks",
    points_selector=Filter(
        must=[FieldCondition(key="user_id", match=MatchValue(value=user.id))]
    ),
)
```

**Deleting a single document's chunks:**
```python
qdrant_client.delete(
    collection_name="document_chunks",
    points_selector=Filter(
        must=[
            FieldCondition(key="user_id", match=MatchValue(value=user.id)),
            FieldCondition(key="document_id", match=MatchValue(value=str(document.id))),
        ]
    ),
)
```

---

## The RAG pipeline (customer chatbot flow)

This is the core runtime path. Follow it exactly.

```
Customer message
      │
      ▼
POST /api/public/chat/{api_key}
      │
      ├─ 1. Look up org by api_key in Postgres → get user.id, company_name, widget_config
      │
      ├─ 2. Look up or create chat_session (by visitor_id + user_id)
      │
      ├─ 3. Save customer message → chat_messages (role="user")
      │
      ├─ 4. FAQ fast-path: ILIKE search on faqs WHERE user_id = user.id
      │       └─ If match found with high confidence → return FAQ answer directly
      │           (skip steps 5–7, still save assistant message)
      │
      ├─ 5. Embed the customer message → float32[1536]
      │
      ├─ 6. Qdrant search (filter by user_id, top-3 chunks)
      │
      ├─ 7. Build LLM prompt:
      │       system: "You are a support agent for {user.company_name}. Answer only using
      │                the following context. If unsure, say so and offer to escalate.
      │                Context: {chunk_texts joined}"
      │       messages: last 10 chat_messages for this session
      │       user: current message
      │
      ├─ 8. Call LLM → stream response back to customer via SSE
      │
      ├─ 9. Save full assistant response → chat_messages (role="assistant")
      │
      └─ 10. If LLM response contains escalation signal → auto-create ticket
```

**Escalation detection:** After saving the assistant message, check if the LLM response includes a structured escalation marker (e.g. `[ESCALATE]` appended to the response when the LLM determines it cannot help). Strip the marker before sending to the customer. Create a `tickets` row with `status = "open"` and `session_id`. The customer's widget transitions to a "ticket created" state. No further conversation happens on this platform — the ticket is now in the org's queue.

---

## FastAPI route groups

Keep these route prefixes strictly separated:

| Prefix | Auth | Who calls it | What it does |
|---|---|---|---|
| `/api/auth/...` | None | Org users (login/register) | Issue JWTs |
| `/api/dashboard/...` | JWT (org user) | React dashboard | All CRUD for org users |
| `/api/public/chat/{api_key}` | None (visitor_id) | Customer widget | Chatbot conversation |
| `/api/public/faqs/{api_key}` | None | Customer widget | Read FAQs |
| `/api/public/tickets/{api_key}` | None (visitor_id) | Customer widget | Raise a ticket |

Never mix public and dashboard routes. A route that requires a JWT should never be reachable from the customer widget, and vice versa.

---

## Pydantic conventions

- Every SQLAlchemy model has a corresponding Pydantic schema in `schemas/`.
- Use the suffix convention: `UserCreate`, `UserRead`, `UserUpdate`.
- `Read` schemas always include `id` and `created_at`. `Create` schemas never do.
- Use `model_config = ConfigDict(from_attributes=True)` on all `Read` schemas to support ORM mode.
- Never return SQLAlchemy model instances directly from routes — always call `.model_validate(orm_obj)` first.
- `widget_config` (if stored on the user row or a related config table) is validated by a dedicated `WidgetConfig` Pydantic model before being stored as JSONB.

---

## Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Table names | `snake_case`, plural | `chat_messages` |
| Column names | `snake_case` | `user_id`, `created_at` |
| FK columns | `{referenced_table_singular}_id` | `user_id`, `ticket_id` |
| Pydantic schemas | `PascalCase` + suffix | `TicketCreate`, `UserRead` |
| FastAPI routers | one file per domain | `routers/tickets.py` |
| Service functions | `verb_noun` | `create_ticket`, `get_user_by_api_key` |
| Qdrant collection | `document_chunks` | (single collection, never per-tenant) |

---

## Things that must never happen

- **Never store customer PII** beyond `visitor_id` (an opaque UUID). Do not collect names, emails, or phone numbers unless the widget config explicitly enables a pre-chat form — and even then, store it only on the `chat_sessions` row in a nullable `customer_email` column.
- **Never query Qdrant without a `user_id` filter.** Every single Qdrant search must include `payload.user_id == user.id`. Without it, Org A's documents leak into Org B's chatbot.
- **Never trust `user_id` from the request body on authenticated routes.** Always extract it from the JWT. The request body `user_id` should be ignored or validated against the JWT value.
- **Never delete a document from Postgres before deleting its Qdrant chunks.** The Qdrant cleanup must happen first; if it fails, abort — do not leave orphaned chunks with no corresponding Postgres row.
- **Never store the raw file content in Postgres.** Only `storage_path`. Raw bytes go to object storage.
- **Never continue a ticket conversation in this platform.** Once a ticket is raised, the chat ends. Ticket resolution is the org's responsibility in their own tools.
