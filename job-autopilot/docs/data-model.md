# Data model
```mermaid
erDiagram
  jobs ||--o{ status_history : has
  jobs ||--o| materials : has
  jobs ||--o{ submissions : has
  jobs { int id PK
    text hash UK
    text source
    text external_id
    text company
    text title
    text status
    int score
    json match
    text notes "encrypted"
    text follow_up_at }
  status_history { int job_id FK
    text from_status
    text to_status
    text at }
  materials { int job_id PK
    text data "encrypted"
    text approved_at }
  submissions { int job_id FK
    text trigger
    text url
    text outcome
    text payload "encrypted" }
  audit { text kind
    text source
    text target
    text detail "encrypted" }
  tasks { text type
    text run_at
    text status
    int attempts }
  kv { text key PK
    text value "profile encrypted" }
```
Postgres: change `apps/api/src/db.ts` to `pg-core` and the driver; map ISO text to `timestamptz`, JSON text to `jsonb`.
