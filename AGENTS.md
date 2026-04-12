# AGENTS.md — cross-tool baseline

Read the relevant context file before writing code for this project.

## Stack

Backend: FastAPI · SQLAlchemy async · Pydantic v2 · PostgreSQL · Qdrant
Frontend: React 18 · TypeScript · Tailwind CSS · TanStack Query · Axios

## Two user types — never conflate

- **Org staff**: JWT-authenticated, React dashboard
- **End customers**: anonymous (visitor_id), embedded widget

## Context reference

| Task | Read this file |
|---|---|
| Understand the project | ai-context/project-overview.md |
| Any model, migration, or query | ai-context/backend/db-schema.md |
| Any FastAPI route or service | ai-context/backend/api-guidelines.md |
| Any React component or page | ai-context/design/design-system.md |
| Naming anything | ai-context/backend/naming-conventions.md |
| LLM prompt or RAG pipeline | ai-context/ai-behavior/prompting-rules.md |

## Non-negotiable rules (apply everywhere, always)

1. Never query Qdrant without `payload.org_id` filter
2. Never trust `org_id` from request body on authenticated routes — use JWT
3. Never expose `ai_suggestion` ticket messages to customers
4. Never store raw file bytes in Postgres — only `storage_path`
5. Never delete a Postgres document row before deleting its Qdrant chunks
6. Never store customer PII beyond `visitor_id`
