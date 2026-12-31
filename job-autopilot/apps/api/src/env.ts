import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { appendFileSync, chmodSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export function loadEnv() {
  const file = `${ROOT}.env`;
  if (existsSync(file)) process.loadEnvFile(file);
  if (!process.env.ENCRYPTION_KEY) {
    const key = randomBytes(32).toString('hex');
    appendFileSync(file, `\nENCRYPTION_KEY=${key}\n`, { mode: 0o600 });
    chmodSync(file, 0o600);
    process.env.ENCRYPTION_KEY = key;
  }
}

/** AES-256-GCM for data at rest. */
export function createCipher(hexKey: string) {
  const key = Buffer.from(hexKey, 'hex');
  if (key.length !== 32) throw new Error('ENCRYPTION_KEY must be 64 hex characters');
  return {
    seal(value: unknown): string {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([c.update(JSON.stringify(value ?? null), 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
    },
    open<T>(sealed: string): T {
      const b = Buffer.from(sealed, 'base64');
      const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
      d.setAuthTag(b.subarray(12, 28));
      return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    },
  };
}
export type Cipher = ReturnType<typeof createCipher>;

/** Structured logs. Callers pass ids and counts only, never profile data, URLs with keys, or payloads. */
export const log = (msg: string, fields: Record<string, string | number | boolean> = {}) => {
  if (!process.env.QUIET) console.log(JSON.stringify({ at: new Date().toISOString(), msg, ...fields }));
};
