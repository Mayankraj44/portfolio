import { createHash } from 'node:crypto';
import { norm } from './text';

export function jobHash(j: { company: string; title: string; location: string; description: string }): string {
  const key = [j.company, j.title, j.location, j.description].map(norm).join('|');
  return createHash('sha256').update(key).digest('hex');
}
