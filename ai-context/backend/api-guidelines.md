# API Guidelines

## Route prefix conventions

| Prefix | Auth | Caller | Purpose |
|---|---|---|---|
| `/api/auth/...` | None | Org staff | Issue JWTs |
| `/api/dashboard/...` | JWT (org staff) | React dashboard | All staff CRUD |
| `/api/public/chat/{org_slug}` | None (visitor_id) | Customer widget | Chatbot |
| `/api/public/faqs/{org_slug}` | None | Customer widget | Read FAQs |
| `/api/public/tickets/{org_slug}` | None (visitor_id) | Customer widget | Ticket ops |

Never mix public and dashboard routes.

_TODO: expand with FastAPI dependency injection patterns, service layer conventions,
error handling, response model rules._
