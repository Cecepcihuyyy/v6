import test from 'node:test';
import assert from 'node:assert/strict';
import { createClassHost } from './handler';
import { MemoryStore, UpstashStore, decodeRoom, normalizeRestUrl, storeFromEnv } from './store';
import { classApiStatus, handleClassRequest, resetClassHost, MISSING_STORE_MESSAGE } from './entry';
import { ClassClient } from '../../src/multiplayer/ClassClient';
import { PollingSocket } from '../../src/multiplayer/PollingSocket';
import type { LeaderboardEntry } from '../../src/multiplayer/protocol';

const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

function harness() {
  const clock = { t: 1_700_000_000_000 };
  const now = () => clock.t;
  const store = new MemoryStore(now);
  const host = createClassHost({ store, now, retryDelayMs: (n) => Math.random() * Math.min(20, 2 ** n), staleMs: 25_000, lobbyDropMs: 5 * 60_000 });
  const net = { down: false, failNext: 0, calls: 0 };
  const fetchFn = async (_u: string, init: any) => {
    net.calls++;
    if (net.down) throw new Error('offline');
    if (net.failNext > 0) { net.failNext--; throw new Error('flaky'); }
    const out = await host.handle(JSON.parse(init.body));
    return { status: out.status, json: async () => out.body };
  };
  let n = 0;
  const mk = () => {
    const token = `token-${++n}-`.padEnd(32, 'x');
    const s = new PollingSocket({ fetchFn, token, retryDelayMs: () => 0, firstPollDelayMs: 3_600_000, queueJitterMs: 0 });
    const c = new ClassClient(s as never, now);
    const log = { cutscene: [] as number[], force: 0, lb: [] as LeaderboardEntry[][], ended: 0, closed: [] as string[], poses: [] as any[] };
    c.on('cutscene', (x) => log.cutscene.push(x.startAtLocal));
    c.on('forceExam', () => log.force++);
    c.on('leaderboard', (l) => log.lb.push(l));
    c.on('ended', () => log.ended++);
    c.on('closed', (r) => log.closed.push(r));
    c.on('poses', (p) => log.poses.push(p));
    return { s, c, log, token };
  };
  type Actor = ReturnType<typeof mk>;
  const teacher = async (cfg?: any) => {
    const t = mk(); await t.s.probe();
    const { code } = await t.c.createRoom('Bu Guru', cfg);
    await t.s.pollNow();
    return { t, code };
  };
  const student = async (code: string, name: string, avatar: 'Student_Male' | 'Student_Female_Hijab' = 'Student_Male') => {
    const a: Actor = mk(); await a.s.probe();
    await a.c.join(code, name, avatar);
    await a.s.pollNow();
    return a;
  };
  const roomVer = async (code: string) => decodeRoom((await store.read(code, { wantLive: false })).room!)!.ver;
  return { clock, now, store, host, net, mk, teacher, student, roomVer };
}

test('full class flow over HTTP polling: lobby -> cutscene -> quests -> exam -> leaderboard', async () => {
  const h = harness();
  const { t, code } = await h.teacher({ examSeconds: 600 });
  assert.match(code, /^\d{6}$/);
  const [a, b, c] = [await h.student(code, 'Aisyah', 'Student_Female_Hijab'), await h.student(code, 'Budi'), await h.student(code, 'Citra')];
  await t.s.pollNow();
  assert.equal(t.c.snapshot?.players.length, 3);
  assert.equal(a.c.snapshot?.players.find((p) => p.id === a.c.playerId)?.name, 'Aisyah');

  const started = await t.c.start();
  for (const s of [a, b, c]) await s.s.pollNow();
  for (const s of [a, b, c]) {
    assert.equal(s.log.cutscene.length >= 1, true, 'every student gets the shared cutscene instant');
    assert.equal(s.log.cutscene[0], started.startAt);
  }
  assert.ok(started.startAt - h.now() >= 3000, 'lead time must exceed one poll interval');

  // Students finish the cutscene and the required quests.
  const required = a.c.snapshot!.config.requiredQuestIds;
  for (const s of [a, b, c]) { s.c.cutsceneDone(); await settle(); }
  for (const id of required) a.c.questComplete(id);
  await settle();
  await a.s.pollNow(); await t.s.pollNow();
  const meT = t.c.snapshot!.players.find((p) => p.id === a.c.playerId)!;
  assert.equal(meT.activity, 'QUEST_DONE');
  assert.equal(meT.space, 'BAGHDAD');

  // Quest-incomplete student cannot enter the exam; completed one can.
  await assert.rejects(b.c.enterExam(), /Quest wajib/);
  const entered = await a.c.enterExam();
  assert.equal(entered.endsAt - entered.startedAt, 600_000);
  h.clock.t += 90_000;
  for (const s of [a, b, c]) await s.s.pollNow(); // everybody keeps polling during the exam
  const res = await a.c.submitExam(Array(8).fill(0), 1);
  assert.equal(res.rank, 1);
  const again = await a.c.submitExam(Array(8).fill(1), 0); // lost-response retry returns the original
  assert.equal(again.breakdown.total, res.breakdown.total);

  await t.s.pollNow();
  assert.equal(t.log.lb.at(-1)?.length, 1);
  const rows = await t.c.results();
  assert.equal(rows.length, 3);
  assert.equal(rows.find((r) => r.name === 'Aisyah')?.status, 'Selesai ujian');

  await t.c.end();
  await b.s.pollNow();
  assert.equal(b.log.ended, 1);
  for (const s of [t, a, b, c]) s.s.disconnect();
});

test('many students joining at the same instant all get a seat (compare-and-set retries)', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const actors = Array.from({ length: 30 }, () => h.mk());
  await Promise.all(actors.map((a) => a.s.probe()));
  await Promise.all(actors.map((a, i) => a.c.join(code, `Siswa ${i}`, 'Student_Male')));
  await t.s.pollNow();
  assert.equal(t.c.snapshot!.players.length, 30);
  assert.equal(new Set(t.c.snapshot!.players.map((p) => p.id)).size, 30);
  // And 30 parallel polls never lose each other's structural changes.
  await Promise.all(actors.map((a) => a.s.pollNow()));
  await t.s.pollNow();
  assert.equal(t.c.snapshot!.players.filter((p) => p.connected).length, 30);
  [t, ...actors].forEach((x) => x.s.disconnect());
});

test('authority: students cannot run teacher actions; unknown tokens are rejected; tokens never stored', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  await assert.rejects(a.c.start(), /Hanya guru/);
  await assert.rejects(a.c.freeze(true), /Hanya guru/);
  await assert.rejects(a.c.results(), /Hanya guru/);
  const stranger = await h.host.handle({ a: 'poll', code, token: 'z'.repeat(32), ver: 0, cursor: 0 });
  assert.equal((stranger.body as any).gone, true);
  const raw = (await h.store.read(code, { wantLive: false })).room!;
  assert.equal(raw.includes(t.token) || raw.includes(a.token), false);
  assert.equal((await h.host.handle({ a: 'room:join', code: 'abc', token: a.token })).status, 200);
  assert.equal((await h.host.handle({ a: 'poll', code, token: 'short' })).status, 400);
  [t, a].forEach((x) => x.s.disconnect());
});

test('poses: telemetry never touches the room doc; students only see peers in lobby/exam; teacher sees all', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  const b = await h.student(code, 'Budi');
  const ver0 = await h.roomVer(code);
  a.c.sendTelemetry({ x: 1, y: 0, z: 2, yaw: 0.5, interiorId: null, district: '', activity: 'EXPLORING' });
  await a.s.pollNow();
  await b.s.pollNow();
  assert.equal(await h.roomVer(code), ver0, 'position updates must not write the room document');
  const seenByB = b.log.poses.at(-1).players.find((p: any) => p.id === a.c.playerId);
  assert.equal(seenByB?.pose.x, 1);
  // Out-of-range / NaN telemetry is ignored, never stored.
  a.c.sendTelemetry({ x: NaN, y: 0, z: 0, yaw: 0, interiorId: null, district: '', activity: 'EXPLORING' });
  await a.s.pollNow();
  await t.s.pollNow();
  assert.equal(Number.isFinite(t.log.poses.at(-1).players.find((p: any) => p.id === a.c.playerId).pose.x), true);

  await t.c.start();
  for (const s of [a, b]) { await s.s.pollNow(); s.c.cutsceneDone(); await settle(); }
  a.c.sendTelemetry({ x: 7, y: 0, z: 7, yaw: 0, interiorId: null, district: 'Karkh', activity: 'EXPLORING' });
  await a.s.pollNow(); await b.s.pollNow(); await a.s.pollNow(); // second poll knows it is in BAGHDAD
  assert.equal(b.log.poses.at(-1).players.length, 0, 'exploring students are invisible to each other');
  await t.s.pollNow(); await a.s.pollNow(); await t.s.pollNow();
  const seenByT = t.log.poses.at(-1).players.find((p: any) => p.id === a.c.playerId);
  assert.equal(seenByT?.pose.x, 7);
  assert.equal(seenByT?.district, 'Karkh');
  [t, a, b].forEach((x) => x.s.disconnect());
});

test('presence: silent students show as disconnected, resume on the next poll, lobby no-shows are dropped', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  const b = await h.student(code, 'Budi');
  h.clock.t += 30_000;
  await t.s.pollNow();
  assert.deepEqual(t.c.snapshot!.players.map((p) => p.connected), [false, false]);
  await a.s.pollNow();
  await t.s.pollNow();
  assert.equal(t.c.snapshot!.players.find((p) => p.id === a.c.playerId)!.connected, true);
  assert.equal(t.c.snapshot!.players.find((p) => p.id === b.c.playerId)!.connected, false);
  // Budi never comes back: removed from the lobby after the drop delay (needs two sweeps: stale, then drop).
  h.clock.t += 6 * 60_000;
  await a.s.pollNow(); await t.s.pollNow(); await t.s.pollNow();
  assert.deepEqual(t.c.snapshot!.players.map((p) => p.name), ['Ani']);
  await b.s.pollNow();
  assert.equal(b.log.closed.length, 1, 'removed student is told to rejoin');
  [t, a, b].forEach((x) => x.s.disconnect());
});

test('a student who was away during the cutscene gets their own on return; teacher can force the exam', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  const b = await h.student(code, 'Budi');
  await t.c.start();
  await a.s.pollNow();
  h.clock.t += 40_000; // Budi's phone slept through the start
  await t.s.pollNow();
  assert.equal(t.c.snapshot!.players.find((p) => p.id === b.c.playerId)!.connected, false);
  await b.s.pollNow();
  assert.equal(b.log.cutscene.length >= 1, true);
  a.c.cutsceneDone(); await settle();
  const forced = await t.c.forceExam(a.c.playerId!);
  assert.equal(forced.count, 1);
  await a.s.pollNow();
  assert.equal(a.log.force, 1);
  await a.s.pollNow();
  assert.equal(a.log.force, 1, 'one-off event is not repeated on the next poll');
  const entered = await a.c.enterExam(); // forced: no quest requirement
  assert.ok(entered.endsAt > entered.startedAt);
  [t, a, b].forEach((x) => x.s.disconnect());
});

test('freeze shifts exam deadlines; exam can run far longer than 15 minutes (no connection cut-off)', async () => {
  const h = harness();
  const { t, code } = await h.teacher({ examSeconds: 3600 });
  const a = await h.student(code, 'Ani');
  await t.c.start(); await a.s.pollNow(); a.c.cutsceneDone(); await settle();
  const e = await (async () => { await t.c.forceExam(); await a.s.pollNow(); return a.c.enterExam(); })();
  assert.equal(e.endsAt - e.startedAt, 3_600_000);
  h.clock.t += 20 * 60_000; // 20 minutes of exam: more than any websocket cut-off
  await a.s.pollNow();
  await t.c.freeze(true);
  h.clock.t += 5 * 60_000;
  await t.c.freeze(false);
  await a.s.pollNow();
  const me = a.c.snapshot!.players.find((p) => p.id === a.c.playerId)!;
  assert.equal(me.examEndsAt, e.endsAt + 5 * 60_000);
  const r = await a.c.submitExam(Array(8).fill(0), 0);
  assert.ok(r.breakdown.total >= 0);
  [t, a].forEach((x) => x.s.disconnect());
});

test('flaky network: acked requests retry, queued events are re-sent in order, state resumes', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  await t.c.start(); await a.s.pollNow();
  h.net.failNext = 2;
  a.c.cutsceneDone();
  await new Promise((r) => setTimeout(r, 120));
  await a.s.pollNow(); await t.s.pollNow();
  assert.equal(t.c.snapshot!.players[0].space, 'BAGHDAD', 'queued cutsceneDone was delivered after failures');

  const quest = a.c.snapshot!.config.requiredQuestIds[0];
  h.net.down = true;
  a.c.questComplete(quest);
  await new Promise((r) => setTimeout(r, 120));
  await a.s.pollNow(); // fails silently while offline
  h.net.down = false;
  await new Promise((r) => setTimeout(r, 120));
  await a.s.pollNow(); await t.s.pollNow();
  assert.equal(t.c.snapshot!.players[0].questsDone, 1);

  h.net.failNext = 2;
  await t.c.freeze(true); // acked request survives two dropped attempts
  assert.ok((await h.store.read(code, { wantLive: false })).room!.includes('"frozenAt":'));
  [t, a].forEach((x) => x.s.disconnect());
});

test('expired room: clients are told to leave instead of polling forever', async () => {
  const h = harness();
  const { t, code } = await h.teacher();
  const a = await h.student(code, 'Ani');
  h.clock.t += 13 * 3600_000; // beyond the 12 h room lifetime
  await a.s.pollNow();
  assert.equal(a.log.closed.length, 1);
  assert.equal((await h.host.handle({ a: 'room:join', code, token: 'q'.repeat(32), p: { name: 'X', avatar: 'Student_Male' } })).status, 200);
  [t, a].forEach((x) => x.s.disconnect());
});

test('Upstash REST store: same behaviour through the real request format', async () => {
  // Minimal Upstash REST emulator (SET NX / GET / HSET / HGETALL / EXPIRE / EVAL compare-and-set / pipeline).
  const kv = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const exec = (cmd: any[]): unknown => {
    const [op, ...a] = cmd.map((x) => (typeof x === 'string' ? x : String(x)));
    switch (op.toUpperCase()) {
      case 'SET': { if (a.includes('NX') && kv.has(a[0])) return null; kv.set(a[0], a[1]); return 'OK'; }
      case 'GET': return kv.get(a[0]) ?? null;
      case 'HSET': { let m = hashes.get(a[0]); if (!m) hashes.set(a[0], (m = new Map())); m.set(a[1], a[2]); return 1; }
      case 'HGETALL': return [...(hashes.get(a[0]) ?? new Map())].flat();
      case 'EXPIRE': return 1;
      case 'EVAL': {
        const [, , key, , ver, val] = a; const cur = kv.get(key);
        if (cur === undefined) return -1;
        if (new RegExp('^(\\d+)\\|').exec(cur)?.[1] !== ver) return 0;
        kv.set(key, val); return 1;
      }
      default: throw new Error('unsupported ' + op);
    }
  };
  let commands = 0;
  const fetchFn = async (url: string, init: any) => {
    assert.equal(init.headers.Authorization, 'Bearer secret');
    const body = JSON.parse(init.body);
    const out = url.endsWith('/pipeline') ? body.map((c: any[]) => ({ result: exec(c) })) : { result: exec(body) };
    commands += url.endsWith('/pipeline') ? body.length : 1;
    return { ok: true, status: 200, json: async () => out };
  };
  const store = new UpstashStore('https://x.upstash.io/', 'secret', fetchFn as never, () => 1);
  const clock = { t: 1_700_000_000_000 };
  const host = createClassHost({ store, now: () => clock.t, retryDelayMs: () => 0 });
  const created = (await host.handle({ a: 'room:create', token: 'T'.repeat(32), p: { teacherName: 'Guru' } })).body as any;
  assert.equal(created.ok, true);
  const code = created.data.code as string;
  const joined = (await host.handle({ a: 'room:join', code, token: 'S'.repeat(32), p: { name: 'Ani', avatar: 'Student_Male' } })).body as any;
  assert.equal(joined.ok, true);
  const before = commands;
  const poll = (await host.handle({ a: 'poll', code, token: 'T'.repeat(32), ver: 0, cursor: 0 })).body as any;
  assert.equal(poll.data.state.players.length, 1);
  assert.equal(commands - before, 3, 'a teacher poll costs 3 Redis commands (HSET, GET, HGETALL)');
  const b2 = commands;
  await host.handle({ a: 'poll', code, token: 'S'.repeat(32), ver: poll.data.ver, cursor: 0, np: true, sp: 'BAGHDAD' });
  assert.equal(commands - b2, 2, 'an exploring student poll costs only 2 commands');
});

test('configuration: without a Redis the API explains exactly what to set; env var names are accepted', async () => {
  resetClassHost();
  const miss = await handleClassRequest({ a: 'clock:ping' }, {});
  assert.equal(miss.status, 503);
  assert.equal((miss.body as any).error, MISSING_STORE_MESSAGE);
  assert.ok(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'https://a', UPSTASH_REDIS_REST_TOKEN: 't' }));
  assert.ok(storeFromEnv({ KV_REST_API_URL: 'https://a', KV_REST_API_TOKEN: 't' }));
  assert.equal(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'https://a' }), null);
  // Common copy/paste mistakes are repaired instead of failing with a vague network error.
  assert.equal(normalizeRestUrl('abc-123.upstash.io'), 'https://abc-123.upstash.io');
  assert.equal(normalizeRestUrl(' https://abc-123.upstash.io/ '), 'https://abc-123.upstash.io');
  assert.equal(normalizeRestUrl('rediss://default:pw@abc-123.upstash.io:6379'), 'https://abc-123.upstash.io');
  assert.ok(storeFromEnv({ UPSTASH_REDIS_REST_URL: '"abc.upstash.io"', UPSTASH_REDIS_REST_TOKEN: ' "tok" ' }));
  assert.equal(classApiStatus({}).status, 503);
  assert.equal(classApiStatus({ UPSTASH_REDIS_REST_URL: 'https://a', UPSTASH_REDIS_REST_TOKEN: 't' }).status, 200);
  resetClassHost();
});
