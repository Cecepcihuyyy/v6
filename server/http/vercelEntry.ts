/**
 * Vercel Function (Node runtime) -> bundled to `api/class.js` by `npm run build:functions`.
 * Route: POST /api/class
 */
import { classApiStatus, handleClassRequest } from './entry';

interface Req { method?: string; body?: unknown; on?(ev: string, cb: (...a: any[]) => void): void }
interface Res {
  setHeader(k: string, v: string): void;
  status(n: number): Res;
  json(b: unknown): void;
  end(b?: string): void;
}

async function readBody(req: Req): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return null; } }
    return req.body;
  }
  if (typeof req.on !== 'function') return null;
  const chunks: string[] = [];
  await new Promise<void>((resolve) => {
    req.on!('data', (c: unknown) => chunks.push(String(c)));
    req.on!('end', () => resolve());
    req.on!('error', () => resolve());
  });
  try { return JSON.parse(chunks.join('')); } catch { return null; }
}

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const st = classApiStatus();
    res.status(st.status).json(st.body);
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Gunakan metode POST.' });
    return;
  }
  const out = await handleClassRequest(await readBody(req));
  res.status(out.status).json(out.body);
}
