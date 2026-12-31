import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { MatchResult, Status } from '@ja/core';

// Timestamps are ISO-8601 text and JSON is text, so the schema ports to Postgres (timestamptz / jsonb).
export const jobs = sqliteTable('jobs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  hash: text('hash').notNull().unique(),
  source: text('source').notNull(),
  externalId: text('external_id').notNull(),
  company: text('company').notNull(),
  title: text('title').notNull(),
  location: text('location').notNull(),
  remote: integer('remote', { mode: 'boolean' }).notNull(),
  url: text('url').notNull(),
  applyUrl: text('apply_url').notNull(),
  description: text('description').notNull(),
  salaryMin: integer('salary_min'),
  salaryMax: integer('salary_max'),
  currency: text('currency'),
  postedAt: text('posted_at'),
  discoveredAt: text('discovered_at').notNull(),
  score: integer('score').notNull(),
  match: text('match', { mode: 'json' }).$type<MatchResult>().notNull(),
  status: text('status').$type<Status>().notNull(),
  manualReason: text('manual_reason'),
  notes: text('notes'),
  followUpAt: text('follow_up_at'),
}, (t) => [uniqueIndex('jobs_source_ext').on(t.source, t.externalId)]);

export const history = sqliteTable('status_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  jobId: integer('job_id').notNull(),
  from: text('from_status'),
  to: text('to_status').notNull(),
  at: text('at').notNull(),
});

export const materials = sqliteTable('materials', {
  jobId: integer('job_id').primaryKey(),
  data: text('data').notNull(),
  createdAt: text('created_at').notNull(),
  approvedAt: text('approved_at'),
});

export const submissions = sqliteTable('submissions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  jobId: integer('job_id').notNull(),
  at: text('at').notNull(),
  trigger: text('trigger').notNull(),
  url: text('url').notNull(),
  outcome: text('outcome').notNull(),
  payload: text('payload').notNull(),
});

export const audit = sqliteTable('audit', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  at: text('at').notNull(),
  kind: text('kind').notNull(),
  source: text('source').notNull(),
  target: text('target').notNull(),
  detail: text('detail').notNull(),
});

export const tasks = sqliteTable('tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  type: text('type').notNull(),
  payload: text('payload').notNull(),
  runAt: text('run_at').notNull(),
  status: text('status').notNull(),
  attempts: integer('attempts').notNull(),
  error: text('error'),
});

export const kv = sqliteTable('kv', { key: text('key').primaryKey(), value: text('value').notNull() });

const DDL = `
CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, hash TEXT NOT NULL UNIQUE, source TEXT NOT NULL, external_id TEXT NOT NULL,
  company TEXT NOT NULL, title TEXT NOT NULL, location TEXT NOT NULL, remote INTEGER NOT NULL, url TEXT NOT NULL, apply_url TEXT NOT NULL,
  description TEXT NOT NULL, salary_min INTEGER, salary_max INTEGER, currency TEXT, posted_at TEXT, discovered_at TEXT NOT NULL,
  score INTEGER NOT NULL, match TEXT NOT NULL, status TEXT NOT NULL, manual_reason TEXT, notes TEXT, follow_up_at TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_ext ON jobs(source, external_id);
CREATE TABLE IF NOT EXISTS status_history (id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER NOT NULL, from_status TEXT, to_status TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS materials (job_id INTEGER PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL, approved_at TEXT);
CREATE TABLE IF NOT EXISTS submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER NOT NULL, at TEXT NOT NULL, trigger TEXT NOT NULL, url TEXT NOT NULL, outcome TEXT NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL, source TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, payload TEXT NOT NULL, run_at TEXT NOT NULL, status TEXT NOT NULL, attempts INTEGER NOT NULL, error TEXT);
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export function openDb(file: string) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const sqlite = new DatabaseSync(file);
  sqlite.exec(DDL);
  return drizzle(async (query, params, method) => {
    const stmt = sqlite.prepare(query);
    if (method === 'run') { stmt.run(...(params as any[])); return { rows: [] }; }
    stmt.setReturnArrays(true);
    return { rows: (method === 'get' ? stmt.get(...(params as any[])) : stmt.all(...(params as any[]))) as any };
  });
}
export type Db = ReturnType<typeof openDb>;
