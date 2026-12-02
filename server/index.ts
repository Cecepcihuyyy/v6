/**
 * Standalone class server for LAPTOP / LAN mode:  `npm run server`  (default port 3001, override with PORT).
 *  - POST /api/class : the same stateless HTTP API that runs on Vercel/Netlify, backed by memory here
 *  - Socket.io       : optional faster transport (set VITE_CLASS_TRANSPORT=socket on the client)
 * In dev the Vite client proxies /api and /socket.io to this server (see vite.config.ts).
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Server } from 'socket.io';
import { attachClassroom } from './socketAdapter';
import { createClassHost } from './http/handler';
import { MemoryStore } from './http/store';

const port = Number(process.env.PORT ?? 3001);
const origins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim().replace(/\/+$/, ''))
  : null;
const origin = origins ?? true;

const classApi = createClassHost({ store: new MemoryStore() });

const cors = (req: IncomingMessage, res: ServerResponse) => {
  const o = req.headers.origin;
  if (o && (!origins || origins.includes(o))) res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
};

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > 64 * 1024) { req.destroy(); resolve(null); return; }
      chunks.push(c);
    });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

const http = createServer(async (req, res) => {
  const url = (req.url ?? '').split('?')[0];
  if (url === '/api/class') {
    cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
    const out = await classApi.handle(await readJson(req));
    res.writeHead(out.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(out.body));
    return;
  }
  if (url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  // Friendly landing text so opening the server URL in a browser confirms it is alive.
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Server kelas The Golden Age aktif. Buka alamat game untuk bermain.');
});
const io = new Server(http, { cors: { origin }, maxHttpBufferSize: 64 * 1024 });
const { core } = attachClassroom(io as never);

http.listen(port, '0.0.0.0', () =>
  console.log(`[classroom] HTTP /api/class + Socket.io listening on :${port} (socket rooms: ${core.roomCount})`));
