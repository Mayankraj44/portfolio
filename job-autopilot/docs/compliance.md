# Compliance notes
- **robots.txt** is checked before every fetch and before opening an application page. Unreachable or 5xx means do not proceed. It is not a licence: you are responsible for each site's Terms of Service; disable any source that forbids automation.
- **Attribution**: RemoteOK asks for a link back; jobs keep their source link.
- **No bypassing**: CAPTCHA, bot checks and logins stop the job. No stealth plugins or solvers. The fetcher identifies itself; the browser is unmodified.
- **Limits**: dry run on by default, daily cap, randomized delays, kill switch (also checked immediately before the click), no automatic resubmission after an unconfirmed attempt.
- **Data**: stored locally. Profile, materials, notes, submission payloads and audit details are AES-256-GCM encrypted; job postings, scores and match reasons are not. The key sits in `.env` beside the data, so this protects a copied database, not a compromised machine. Logs carry ids and counts only.
- **What leaves your machine**: feed requests; applications you allow; if a Claude key is set, your headline, summary, skills, experience, education, notice period and job text (name, email and phone omitted; resume parsing sends the resume text with email and phone redacted); if configured, digests (job titles and companies) to your webhook or Telegram.
