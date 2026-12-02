/**
 * Shared entry for the serverless wrappers (Vercel / Netlify): picks the Redis from env vars once per
 * warm instance and delegates to the stateless host.
 */
import { createClassHost, type ClassHost, type HttpReply } from './handler';
import { storeFromEnv } from './store';

let host: ClassHost | null = null;

export const MISSING_STORE_MESSAGE =
  'Penyimpanan data kelas belum disetel. Tambahkan variabel UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN ' +
  '(lihat DEPLOY.md) lalu deploy ulang.';

export async function handleClassRequest(
  body: unknown,
  env: Record<string, string | undefined> = (globalThis as any).process?.env ?? {}
): Promise<HttpReply> {
  if (!host) {
    const store = storeFromEnv(env);
    if (!store) return { status: 503, body: { ok: false, error: MISSING_STORE_MESSAGE } };
    host = createClassHost({ store });
  }
  return host.handle(body);
}

/** GET /api/class: lets the teacher check in a browser that the function is alive AND the Redis is configured. */
export function classApiStatus(
  env: Record<string, string | undefined> = (globalThis as any).process?.env ?? {}
): HttpReply {
  return storeFromEnv(env)
    ? { status: 200, body: { ok: true, service: 'the-golden-age-class', storage: 'configured' } }
    : { status: 503, body: { ok: false, service: 'the-golden-age-class', error: MISSING_STORE_MESSAGE } };
}

/** Test hook: forget the cached host. */
export function resetClassHost(): void { host = null; }
