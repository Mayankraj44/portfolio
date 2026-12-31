# Architecture
```mermaid
flowchart TB
  web[apps/web: React] -->|/api| api[apps/api: Express]
  api --> svc[service.ts]
  svc --> core[packages/core: types, scoring, dedup, truth guard, submit gate]
  svc --> ad[packages/adapters: sources, polite HTTP]
  svc --> db[(SQLite)]
  svc --> llm[LlmProvider: Claude or template]
  svc --> fill[filler.ts: Playwright]
```
| Module | Responsibility |
|---|---|
| `core` | Pure logic. `decideSubmission` is the single gate for every submission. |
| `adapters` | Fetch and normalize. `http.ts`: robots.txt, per-host interval (2s or crawl-delay), retry with backoff, 30-min cache. |
| `api/service.ts` | Ingest, tailor, apply, tracker, stats, notifications, task queue. Submissions are serialized. |
| `api/claude.ts` | Claude provider (structured outputs, refusal fallback). Any failure falls back to the template. |

Scheduling: cron enqueues `fetch` and `digest` tasks; a 5s worker runs them. Fetches retry twice with backoff; `auto_apply` is spaced 1-9 minutes apart and never retried.

Truth guard: generated text introducing a skill, number or name absent from your profile is rejected; a rewritten bullet is checked against its own original. It is lexical and can miss overstatements ("helped" → "led"), so read the claims before approving.
