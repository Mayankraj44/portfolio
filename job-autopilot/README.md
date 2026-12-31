# Job Autopilot

Finds senior frontend / React / React Native / full-stack roles (India and remote), scores them against your profile, prepares tailored materials, and submits only when you allow it.

## Start
Needs Node >= 22.19 and Google Chrome (or `npm run browsers` and `BROWSER_CHANNEL=chromium`).

```bash
npm install
npm run demo     # offline sample data, local demo application form
npm run dev      # your data
```
Open http://localhost:5173. Production: `npm run build && npm start`, then http://localhost:3001. Docker: `docker compose up --build` (not tested).

First real run:
1. **Profile**: upload your resume (PDF/DOCX), correct the result, add target titles, locations, salary floor and answers, then Save.
2. **Settings**: enable sources and add targets (e.g. Greenhouse `gitlab`, Lever `palantir`, or `slug|Display Name`). All are off by default.
3. **Jobs → Fetch now**. Open a job → Prepare → check the diff and claims → Approve.
4. Dry run is **on** by default: the form is filled and not sent. Turn it off in Settings to submit.

| Command | Purpose |
|---|---|
| `npm test` / `npm run typecheck` | unit and service tests / types |
| `npm run e2e` | demo-mode end to end, in a throwaway data directory |
| `npm run check:sources -- greenhouse:gitlab` | read-only check of a real feed |

## Sources

| Source | Discovery | Applying |
|---|---|---|
| Greenhouse, Lever, Ashby, Workable | public board APIs | **Automatable** by form filling (review or auto), or assisted |
| RemoteOK, We Work Remotely | public API / RSS | manual (opens the link) |
| Adzuna | official API, needs key | manual |
| Career pages | JSON-LD, robots-permitted | manual |
| LinkedIn, Naukri, Indeed | paste only; never fetched or automated | manual |

These ATS vendors' application APIs need the *employer's* key, so submission drives the hosted form. Many such forms use CAPTCHA, custom widgets or extra required questions; those stop as **needs manual action**. Expect auto mode to complete only simple forms. Form filling has been tested only against the bundled demo form. Check each site's terms before enabling auto mode.

## Modes (per source, overridable per company)
- **review** (default): nothing is sent until you approve.
- **assisted**: a visible browser is prefilled; you press submit. Not available in Docker.
- **auto**: score ≥ threshold, no deal-breakers, under the daily cap, on the allowlist if one is set, no CAPTCHA/login, every required field answered from your profile. Uses template materials only, never LLM text, since you don't review it.

## Pipeline
```mermaid
flowchart LR
  F[fetch] --> D[dedupe] --> S[score] --> T[tailor] --> R{review}
  R -- approve --> A[apply]
  S -- auto mode --> G{gate}
  G --> A
  R -- assisted --> P[prefill, you submit]
  A --> K[track]
  P --> K
  A -- CAPTCHA / login / unknown field --> M[needs manual action]
```

## Adding a source
1. In `packages/adapters/src/index.ts`, implement `SourceAdapter` (`fetchJobs`, `normalize`, capability flags, optional `apply`) and add it to the `adapters` list. Fetch only through the supplied `http` so robots.txt, rate limits and audit apply.
2. Add a sample response and target to `packages/adapters/src/demo.ts`; the normalization test picks it up.
3. `apply()` replaces form filling for sources with a candidate-facing API. It runs behind the same gate and is never retried.

## Assumptions
- One user on their own machine; no login, bound to 127.0.0.1.
- Zero infrastructure: SQLite (`node:sqlite` + Drizzle) and node-cron with a task table, not Redis/BullMQ.
- Express, not Fastify; hand-written DDL, not drizzle-kit (packages unavailable on the build registry).
- Notifications are webhook/Telegram; no SMTP. Follow-ups are drafts you send.
- Application answers come from your profile, not the LLM. Consent checkboxes and radio choices are always left to you.
- Salary deal-breakers apply only when the posting's currency matches yours.

Docs: [architecture](docs/architecture.md) · [data model](docs/data-model.md) · [compliance](docs/compliance.md) · [troubleshooting](docs/troubleshooting.md)
