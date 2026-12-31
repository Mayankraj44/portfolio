import { useCallback, useEffect, useState } from 'react';

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'content-type': raw ? 'application/octet-stream' : 'application/json' } : undefined,
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export function useLoad<T = any>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const reload = useCallback(() => api<T>(path).then((d) => { setData(d); setError(''); }, (e) => setError(e.message)), [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, setData, error, reload };
}

/** runs a mutation and keeps a status message for a live region */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    setMessage('');
    try { setMessage((await fn()) || 'Done'); } catch (e) { setMessage((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, message, run };
}
