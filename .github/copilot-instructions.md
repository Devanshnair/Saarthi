# Copilot instructions — SupportOS

This file is auto-loaded in every Copilot session.
Read all sections relevant to the file you are editing.
Full context files live in `ai-context/` — reference them for detail.

## Stack

- Backend: FastAPI + SQLAlchemy (async) + Pydantic v2 + PostgreSQL + Qdrant
- Frontend: React 18 + TypeScript + Tailwind CSS + TanStack Query + Axios
- Auth: JWT via python-jose, bcrypt via passlib
- LLM: Claude 3.5 Sonnet via Anthropic SDK
- Embeddings: OpenAI text-embedding-3-small (1536 dims)

## Two user types — never conflate

- **Org staff**: JWT-authenticated, use the React dashboard
- **End customers**: anonymous (visitor_id only), use the embedded widget

---

## Non-negotiable rules

1. Never query Qdrant without `payload.org_id` filter
2. Never trust `org_id` from request body on authenticated routes — use JWT
3. Never expose `ai_suggestion` ticket messages to customers
4. Never store raw file bytes in Postgres — only `storage_path`
5. Never delete a Postgres document row before its Qdrant chunks
6. Never store customer PII beyond `visitor_id`

---

## Design system

# SupportOS — Design System Reference

## Color Tokens

| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#0A0A0A` | Page background |
| `--color-surface` | `#111111` | Cards, panels |
| `--color-surface-2` | `#1A1A1A` | Elevated surfaces, inputs |
| `--color-border` | `#2A2A2A` | Subtle borders |
| `--color-border-2` | `#333333` | Stronger borders |
| `--color-text` | `#F5F5F5` | Primary text |
| `--color-text-muted` | `#888888` | Secondary text |
| `--color-text-faint` | `#444444` | Disabled text |
| `--color-pop` | `#C8FF00` | **Electric Lime** — primary accent |
| `--color-pop-muted` | `#9ECC00` | Hover state for pop |
| `--color-pop-faint` | `rgba(200,255,0,0.08)` | Background tint |

### Semantic Colors
- Success: `#22C55E`
- Warning: `#F59E0B`
- Danger: `#EF4444`
- Info: `#3B82F6`

## Typography

| Role | Font | Weight |
|---|---|---|
| Display/Headings | **Syne** | 600–800 |
| Body/UI | **DM Sans** | 400–600 |
| Code | **JetBrains Mono** | 400 |

Tailwind classes: `font-display`, `font-body`, `font-mono`

Font scale: xs(11px), sm(13px), base(15px), lg(17px), xl(20px), 2xl(24px), 3xl(30px), 4xl(38px), 5xl(48px), 6xl(60px)

## Pop Color Rules

✅ **DO use `#C8FF00` for:**
- Primary CTA buttons
- Active/selected nav states
- Focus rings
- Key metric highlights
- Progress bar fills
- Badge accents
- Star ratings

❌ **DON'T use for:**
- Large background fills
- Body text
- Multiple competing elements

## Component Patterns

### Buttons
- Primary: `bg-pop text-primary-foreground hover:bg-pop-muted active:scale-[0.97]`
- Ghost: `border border-[#333] text-foreground hover:bg-secondary`
- Danger: `bg-danger/20 text-danger hover:bg-danger/30`

### Cards
- Base: `bg-surface border border-[#2A2A2A] rounded-lg p-6`
- Hover: `hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200`

### Inputs
- `bg-surface-2 border border-[#2A2A2A] rounded-sm px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-pop transition-all`

### Badges/Status Pills
- `px-2 py-0.5 rounded-full text-xs font-medium`
- Use semantic color backgrounds at 20% opacity: `bg-success/20 text-success`

### Tables
- Header: `text-xs font-medium text-muted-foreground` on `border-b border-[#2A2A2A]`
- Row hover: `hover:bg-surface-2 transition-colors`
- Row border: `border-b border-[#1A1A1A]`

## Animation Standards

- Page entrance: `opacity: 0→1, y: 20→0, duration: 0.4s`
- Stagger: `delay: i * 0.06`
- Card hover: `translateY(-2px)` + shadow
- Button press: `scale(0.97)`
- Drawer: spring animation `damping: 25, stiffness: 200`
- Floating elements: `y: [-4, 4]` loop, 3s, easeInOut

## Spacing Conventions

- Page padding: `p-6`
- Section spacing: `py-20 md:py-32`
- Card padding: `p-6` (default), `p-8` (large)
- Gap: `gap-4` (tight), `gap-6` (default)
- Sidebar width: `w-60` (240px)
- Content max-width: `max-w-7xl mx-auto`

## SVG Style

- Colors only: `#1A1A1A`, `#222222`, `#333333` fills, `#C8FF00` accents
- Clean geometric linework
- No gradients (except very subtle dark-to-darker)
- strokeWidth: 1–2

---

## Database schema

# Database Schema

_TODO: fill this in._

---

## API guidelines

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

---

## Naming conventions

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

---

## AI behavior rules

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
