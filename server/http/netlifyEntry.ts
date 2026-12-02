/**
 * Netlify Function (v2, Web API) -> bundled to `netlify/functions/class.mjs` by `npm run build:functions`.
 * Route: POST /api/class
 */
import { classApiStatus, handleClassRequest } from './entry';

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'GET') { const st = classApiStatus(); return json(st.status, st.body); }
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Gunakan metode POST.' });
  let body: unknown = null;
  try { body = await req.json(); } catch { /* invalid JSON -> handler answers 400 */ }
  const out = await handleClassRequest(body);
  return json(out.status, out.body);
}

export const config = { path: '/api/class' };
