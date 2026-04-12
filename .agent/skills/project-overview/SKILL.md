---
name: project-overview
description: Full project explanation, user types, tech stack, and non-negotiable rules.
  Load at the start of any task to understand what this codebase is and how it works.
---

# Project Overview

## What is this?

A **multi-tenant SaaS customer support platform**. Organisations subscribe, upload
knowledge-base documents, configure an AI chatbot widget and an FAQ widget for their
own website, and manage support tickets raised by their end customers.

## Two completely separate user types

| | Org staff | End customer |
|---|---|---|
| Who | Employees of the subscribing company | Visitors on that company's website |
| Auth | Email + password → JWT in dashboard | Anonymous — `visitor_id` UUID in widget localStorage |
| Surface | React dashboard (your domain) | Embedded chatbot / FAQ widget (org's website) |
| Tables they write | `org_users`, `documents`, `faqs`, `tickets`, `ticket_messages` | `chat_sessions`, `chat_messages` |

**Never conflate these two actors.** There is no shared `users` table.

## Tech stack

| Layer | Technology |
|---|---|
| Web framework | FastAPI |
| ORM | SQLAlchemy (async, `AsyncSession`) |
| Validation | Pydantic v2 |
| Relational DB | PostgreSQL |
| Vector DB | Qdrant |

## Non-negotiable rules (apply everywhere, always)

1. Never query Qdrant without `payload.org_id` filter
2. Never trust `org_id` from request body on authenticated routes — always use JWT
3. Never expose `ai_suggestion` ticket messages to customers
4. Never store raw file bytes in Postgres — only `storage_path`
5. Never delete a Postgres document row before deleting its Qdrant chunks
6. Never store customer PII beyond `visitor_id`
