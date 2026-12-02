import test from 'node:test';
import assert from 'node:assert/strict';
import { ClassClient, type ClientSocketLike } from './ClassClient';
import { ClassNetworkBridge, type BridgeDeps } from './ClassNetworkBridge';
import { activityToStatus, selectRenderable, toRemoteState } from './remoteMapping';
import type { PlayerPublic, RoomSnapshot } from './protocol';

class FakeSock implements ClientSocketLike {
  connected = true;
  h = new Map<string, (...a: any[]) => void>();
  sent: Array<{ ev: string; args: any[] }> = [];
  responders = new Map<string, (...a: any[]) => any>();
  on(e: string, f: (...a: any[]) => void) { this.h.set(e, f); }
  emit(e: string, ...args: any[]) {
    this.sent.push({ ev: e, args });
    const r = this.responders.get(e);
    const ack = args[args.length - 1];
    if (r && typeof ack === 'function') ack(r(...args.slice(0, -1)));
  }
  disconnect() { this.connected = false; }
  fire(e: string, ...a: any[]) { this.h.get(e)!(...a); }
}

const pose = { x: 1, y: 0, z: 2, yaw: 0, interiorId: null };
const pp = (id: string, space: PlayerPublic['space'], activity: PlayerPublic['activity'] = 'EXPLORING'): PlayerPublic =>
  ({ id, name: id, avatar: 'Student_Female_Hijab', space, activity, district: '', pose, questsDone: 0, examEndsAt: null, total: null, connected: true });
const snap = (players: PlayerPublic[]): RoomSnapshot => ({
  code: '123456', phase: 'ADVENTURE', config: { requiredQuestIds: ['a'], examSeconds: 600, hotsQuestionIds: [] },
  cutsceneStartAt: null, adventureStartedAt: null, teacherConnected: true, frozenAt: null, players, leaderboard: [],
});

test('mapping', () => {
  assert.equal(activityToStatus('DIALOGUE'), 'in_dialogue');
  assert.equal(activityToStatus('EXAM'), 'in_exam');
  assert.equal(activityToStatus('FINISHED'), 'finished');
  assert.equal(activityToStatus('EXPLORING', false), 'disconnected');
  assert.equal(toRemoteState(pp('a', 'LOBBY')).gender, 'girl');
  const all = [pp('a', 'LOBBY'), pp('b', 'EXAM'), pp('c', 'CUTSCENE')];
  assert.deepEqual(selectRenderable(all, 'EXAM').map((p) => p.id), ['b']);
  assert.deepEqual(selectRenderable(all, null).map((p) => p.id), ['a', 'b']);
});

test('ClassClient: clock calibration converts server startAt to local time; acks reject on error', async () => {
  const sock = new FakeSock();
  let local = 1000;
  sock.responders.set('clock:ping', () => local + 5000); // server is 5000 ms ahead
  const c = new ClassClient(sock, () => local);
  await c.calibrateClock(3);
  assert.equal(c.offsetMs, 5000);
  const got: number[] = [];
  c.on('cutscene', (e) => got.push(e.startAtLocal));
  sock.fire('session:cutscene', { startAt: 9000, serverNow: 0 });
  assert.deepEqual(got, [4000]);
  sock.responders.set('room:join', () => ({ ok: false, error: 'Kode kelas tidak ditemukan.' }));
  await assert.rejects(c.join('000000', 'A', 'Student_Male'), /tidak ditemukan/);
  sock.responders.set('room:join', () => ({ ok: true, data: { playerId: 'p', snapshot: snap([]) } }));
  await c.join('123456', 'A', 'Student_Male');
  assert.equal(c.playerId, 'p');
});

function fakeEngine() {
  const calls: string[] = [];
  const applied: string[][] = [];
  let portalDone: (() => void) | null = null;
  const engine: any = {
    remotePlayers: { applySnapshot: (l: any[]) => applied.push(l.map((x) => x.id)), clear: () => calls.push('clear') },
    enterSpace: (s: string) => calls.push(`space:${s}`),
    getLocalPlayerState: () => ({ x: 3, y: 0, z: 4, yaw: 1, speed: 0, interiorId: null }),
    playExamPortal: (d: () => void) => { calls.push('portal'); portalDone = d; },
    setLeaderboard: () => calls.push('lb'),
  };
  return { engine, calls, applied, finishPortal: () => portalDone?.() };
}
function fakeDeps() {
  const timeouts: Array<{ fn: () => void; ms: number }> = [];
  const intervals: Array<() => void> = [];
  let t = 0;
  const deps: BridgeDeps = {
    setTimeout: (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; },
    clearTimeout: () => {}, setInterval: (fn) => { intervals.push(fn); return 1; }, clearInterval: () => {},
    now: () => t,
  };
  return { deps, timeouts, intervals, setNow: (n: number) => { t = n; } };
}

test('bridge (student): telemetry, synced cutscene, remotes hidden in Baghdad, portal on QUEST_DONE', async () => {
  const sock = new FakeSock();
  sock.responders.set('student:enterExam', () => ({ ok: true, data: { startedAt: 1, endsAt: 2 } }));
  const client = new ClassClient(sock, () => 0);
  client.playerId = 'me';
  const { deps, timeouts, intervals, setNow } = fakeDeps();
  const fe = fakeEngine();
  let cutsceneStarts = 0; let examInfo: any = null; let busy = false;
  const b = new ClassNetworkBridge(client, 'STUDENT', {
    onCutsceneStart: () => cutsceneStarts++, onExamEntered: (i) => (examInfo = i),
    onError: () => {}, isBusy: () => busy,
  }, deps);
  b.attachEngine(fe.engine);
  assert.equal(fe.calls[0], 'space:LOBBY');

  // lobby: peers rendered
  sock.fire('room:poses', { t: 1, players: [pp('x', 'LOBBY')] });
  assert.deepEqual(fe.applied.at(-1), ['x']);

  // telemetry every tick
  intervals[0]();
  const tel = sock.sent.find((m) => m.ev === 'student:telemetry')!;
  assert.equal(tel.args[0].x, 3);

  // cutscene scheduled at the shared instant
  setNow(100);
  sock.fire('session:cutscene', { startAt: 1600, serverNow: 100 });
  assert.equal(timeouts.at(-1)!.ms, 1500);
  assert.equal(cutsceneStarts, 0);
  timeouts.at(-1)!.fn();
  assert.equal(cutsceneStarts, 1);
  const n = fe.applied.length;
  sock.fire('room:poses', { t: 2, players: [pp('x', 'LOBBY')] });
  assert.equal(fe.applied.length, n, 'no remote rendering during cutscene');

  // finishing the cutscene -> BAGHDAD + server notified
  b.cutsceneFinished();
  assert.equal(b.getSpace(), 'BAGHDAD');
  assert.ok(sock.sent.some((m) => m.ev === 'student:cutsceneDone'));
  sock.fire('room:poses', { t: 3, players: [pp('x', 'BAGHDAD')] });
  assert.equal(fe.applied.length, n, 'remote players hidden during quests');

  // quest done while busy: waits; then portal
  busy = true;
  sock.fire('room:state', snap([pp('me', 'BAGHDAD', 'QUEST_DONE')]));
  const t0 = timeouts.length;
  assert.ok(!fe.calls.includes('portal'));
  busy = false;
  timeouts.at(-1)!.fn();
  await Promise.resolve(); await Promise.resolve();
  assert.ok(fe.calls.includes('portal'));
  fe.finishPortal();
  assert.deepEqual(examInfo, { startedAt: 1, endsAt: 2 });
  assert.equal(b.getSpace(), 'EXAM');
  // exam: peers visible again
  sock.fire('room:poses', { t: 4, players: [pp('y', 'EXAM')] });
  assert.deepEqual(fe.applied.at(-1), ['y']);
  // portal triggers once
  sock.fire('room:state', snap([pp('me', 'EXAM', 'QUEST_DONE')]));
  void t0;
  b.dispose();
});

test('bridge (teacher): shows only the viewed space', () => {
  const sock = new FakeSock();
  const client = new ClassClient(sock, () => 0);
  const { deps } = fakeDeps();
  const fe = fakeEngine();
  const b = new ClassNetworkBridge(client, 'TEACHER', { onCutsceneStart() {}, onExamEntered() {}, onError() {}, isBusy: () => false }, deps);
  b.attachEngine(fe.engine);
  sock.fire('room:poses', { t: 1, players: [pp('a', 'LOBBY'), pp('b', 'BAGHDAD'), pp('c', 'EXAM')] });
  assert.deepEqual(fe.applied.at(-1), ['a']);
  b.setTeacherViewSpace('EXAM');
  assert.ok(fe.calls.includes('space:EXAM'));
  sock.fire('room:poses', { t: 2, players: [pp('a', 'LOBBY'), pp('c', 'EXAM')] });
  assert.deepEqual(fe.applied.at(-1), ['c']);
});

import { placeAtDoorWhenIndoors } from './remoteMapping';

test('teacher city view: indoor students are shown at the building door', () => {
  const inside: PlayerPublic = { ...pp('a', 'BAGHDAD'), pose: { x: 2, y: 0, z: 3, yaw: 0, interiorId: 'palace' } };
  const door = (id: string) => (id === 'palace' ? { x: 40, z: -12 } : null);
  const m = placeAtDoorWhenIndoors(inside, door);
  assert.deepEqual([m.pose.x, m.pose.z, m.pose.interiorId], [40, -12, null]);
  assert.equal(placeAtDoorWhenIndoors(inside, () => null), inside, 'unknown building: unchanged');
  const lobby = { ...inside, space: 'LOBBY' as const };
  assert.equal(placeAtDoorWhenIndoors(lobby, door), lobby, 'only Baghdad students are remapped');
});

test('bridge: forced exam runs the portal (immediately in Baghdad, after the cutscene otherwise)', async () => {
  const sock = new FakeSock();
  sock.responders.set('student:enterExam', () => ({ ok: true, data: { startedAt: 1, endsAt: 2 } }));
  const client = new ClassClient(sock, () => 0);
  client.playerId = 'me';
  const { deps, setNow } = fakeDeps();
  const fe = fakeEngine();
  let entered = 0;
  const b = new ClassNetworkBridge(client, 'STUDENT', { onCutsceneStart() {}, onExamEntered: () => entered++, onError() {}, isBusy: () => false }, deps);
  b.attachEngine(fe.engine);
  setNow(0);
  sock.fire('session:cutscene', { startAt: 10, serverNow: 0 });
  sock.fire('exam:force'); // still in the cutscene -> deferred
  await Promise.resolve();
  assert.ok(!fe.calls.includes('portal'));
  b.cutsceneFinished();
  await Promise.resolve(); await Promise.resolve();
  assert.ok(fe.calls.includes('portal'));
  fe.finishPortal();
  assert.equal(entered, 1);
  assert.equal(b.getSpace(), 'EXAM');
  sock.fire('exam:force'); // already in exam: ignored
  await Promise.resolve();
  assert.equal(fe.calls.filter((c) => c === 'portal').length, 1);
});
