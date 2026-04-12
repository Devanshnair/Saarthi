---
name: backend/naming-conventions
description: Naming rules for tables, columns, Pydantic schemas, routers, and service
  functions. Load when naming any new file, class, function, or database column.
---

# Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| Table names | `snake_case`, plural | `chat_messages` |
| Column names | `snake_case` | `org_id`, `created_at` |
| FK columns | `{referenced_singular}_id` | `org_id`, `ticket_id` |
| Pydantic schemas | `PascalCase` + suffix | `TicketMessageCreate` |
| FastAPI routers | one file per domain | `routers/tickets.py` |
| Service functions | `verb_noun` | `create_ticket`, `get_org_by_slug` |
| Qdrant collection | `document_chunks` | single collection, never per-tenant |

_TODO: add frontend naming conventions (components, hooks, files)._
