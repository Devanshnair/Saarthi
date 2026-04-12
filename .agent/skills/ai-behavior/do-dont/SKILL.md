---
name: backend/do-dont
description: Explicit do/don't rules covering security, data handling, and architecture.
  Load for any task touching auth, Qdrant, file storage, or ticket messages.
---

# Do / Don't

## Never do these

1. **Never query Qdrant without `org_id` filter** — cross-tenant data leakage.
2. **Never trust `org_id` from request body** on authenticated routes — extract from JWT.
3. **Never expose `ai_suggestion` messages to customers** — internal agent UI only.
4. **Never store raw file bytes in Postgres** — store only `storage_path`.
5. **Never delete a Postgres document row before its Qdrant chunks** — clean Qdrant first.
6. **Never store customer PII** beyond `visitor_id`.
7. **Never put logic in route handlers** — route handlers validate input and call service functions; all business logic lives in `services/`.

_TODO: add frontend and general coding do/donts._
