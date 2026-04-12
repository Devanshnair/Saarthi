# ai-context — canonical AI context store

This folder is the single source of truth for all AI context in this project.
Do not edit content in tool-specific folders directly. Edit here, then sync.

## Structure

| Path | Purpose |
|---|---|
| `project-overview.md` | Full project description — read this first |
| `architecture.md` | System design and component relationships |
| `features.md` | Feature breakdown by surface area |
| `design/design-system.md` | Color tokens, typography, component patterns |
| `design/ui-patterns.md` | Reusable UI patterns and interaction rules |
| `design/spacing-typography.md` | Spacing conventions and type scale |
| `backend/db-schema.md` | Postgres tables, Qdrant collection, naming rules |
| `backend/api-guidelines.md` | FastAPI conventions, route structure, service layer |
| `backend/naming-conventions.md` | Naming rules across the codebase |
| `ai-behavior/prompting-rules.md` | How to construct LLM prompts in this codebase |
| `ai-behavior/coding-style.md` | Coding style preferences for AI tools |
| `ai-behavior/do-dont.md` | Explicit do/don't rules (security, data, architecture) |

## Sync targets

When you update any file here, propagate to:
- `.agent/skills/<domain>/<file>/SKILL.md`         (Antigravity)
- `.cursor/rules/<domain>-<file>.mdc`               (Cursor)
- `.github/copilot-instructions.md`                 (Copilot — update the relevant section)

## How each tool loads context

| Tool | Loading behaviour |
|---|---|
| Antigravity | On-demand — reads SKILL.md when task matches description |
| Cursor | Glob-scoped — rule fires when a matching file is open |
| Copilot | Always-loaded — everything injected into every session |
| Generic / Claude | Manual — paste or @-reference the relevant file |
