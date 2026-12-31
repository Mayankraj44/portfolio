# Troubleshooting
| Symptom | Fix |
|---|---|
| `robots.txt unreachable (SELF_SIGNED_CERT_IN_CHAIN)` | Corporate TLS proxy. The npm scripts pass `--use-system-ca`; for other CAs set `NODE_EXTRA_CA_CERTS`. Never disable TLS verification. |
| `Browser automation failed: ... chrome is not found` | Install Chrome, or `npm run browsers` and set `BROWSER_CHANNEL=chromium`. |
| `npm install` 404s | Your registry mirror blocks a package or version; ask its admin. The lockfile records the registry used to build it. |
| `Unsupported state or unable to authenticate data` | `ENCRYPTION_KEY` changed. Restore it, or move `data/` aside and start over. |
| Port in use | Stop the other process (3001 API, 5173 web). |
| Job stuck "needs manual action" | Read the reason, apply yourself or add the missing answer, then "I resolved it". After an unconfirmed submit, check your email, then "Mark as applied". |
| No jobs | Enable a source with a target; titles/skills in Profile drive the relevance filter. |
| 403 from API | Open via `localhost` or `127.0.0.1`. |
