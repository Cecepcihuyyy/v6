import test from 'node:test';
import assert from 'node:assert/strict';
import { ClassroomCore, type Sink } from './classroomCore';
import { CUTSCENE_LEAD_MS, type RoomSnapshot, type Telemetry } from '../src/multiplayer/protocol';
import { HOTS_QUESTIONS } from '../src/shared/hotsQuestions';

interface Msg { to: string; ev: string; args: any[] }
function setup(over: { random?: () => number } = {}) {
  const log: Msg[] = [];
  let t = 1_000_000;
  const sink: Sink = { send: (to, ev, ...args) => { log.push({ to, ev, args }); } };
  const core = new ClassroomCore(sink, { now: () => t, minTelemetryGapMs: 0, ...over });
  return { core, log, advance: (ms: number) => { t += ms; }, now: () => t };
}
const tel = (over: Partial<Telemetry> = {}): Telemetry =>
  ({ x: 1, y: 0, z: 2, yaw: 0.5, interiorId: null, district: 'kota_baghdad', activity: 'EXPLORING', ...over });
const last = (log: Msg[], to: string, ev: string) => [...log].reverse().find((m) => m.to === to && m.ev === ev);

function startedClass(n = 2, cfgQuests = ['q_ch1_main']) {
  const s = setup();
  const r = s.core.createRoom('T', 'Bu Guru', { requiredQuestIds: cfgQuests });
  assert.ok(r.ok);
  const code = r.ok ? r.data.code : '';
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = `S${i}`;
    const j = s.core.join(id, code, `Siswa${i}`, i % 2 ? 'Student_Female_Hijab' : 'Student_Male');
    assert.ok(j.ok, j.ok ? '' : j.error);
    ids.push(id);
  }
  return { ...s, code, ids };
}

test('room code is 6 digits, unique, validated on join', () => {
  const s = setup({ random: () => 0.000001 }); // -> "000001" then collides forever
  const a = s.core.createRoom('T1', 'A');
  assert.ok(a.ok && a.data.code === '000001');
  const b = s.core.createRoom('T2', 'B');
  assert.equal(b.ok, false, 'collision exhaustion fails gracefully');
  assert.equal(s.core.join('x', '12', 'Ani', 'Student_Male').ok, false);
  assert.equal(s.core.join('x', '999999', 'Ani', 'Student_Male').ok, false);
  assert.equal(s.core.join('x', '000001', '  ', 'Student_Male').ok, false);
  assert.equal(s.core.join('x', '000001', 'Ani', 'Hacker' as never).ok, false);
});

test('duplicate names are disambiguated; one connection one room', () => {
  const { core, code } = startedClass(0);
  const a = core.join('a', code, 'Ani', 'Student_Male');
  const b = core.join('b', code, 'ani', 'Student_Male');
  assert.ok(a.ok && b.ok);
  assert.notEqual(b.ok && b.data.snapshot.players.find((p) => p.id === 'b')!.name.toLowerCase(), 'ani');
  // Re-joining the SAME class is an idempotent retry: same player, name unchanged, no duplicate seat.
  const again = core.join('a', code, 'Lagi', 'Student_Male');
  assert.ok(again.ok);
  assert.equal(again.ok && again.data.snapshot.players.find((p) => p.id === 'a')!.name, 'Ani');
  assert.equal(again.ok && again.data.snapshot.players.filter((p) => p.id === 'a').length, 1);
  // ...but one connection can never be in a second class, nor create one while seated.
  assert.equal(core.createRoom('a', 'Bu Guru').ok, false);
});

test('stage 1: only teacher can start; all students get the same startAt', () => {
  const { core, log, ids, now } = startedClass(2);
  assert.equal(core.start('S0').ok, false);
  const r = core.start('T');
  assert.ok(r.ok && r.data.startAt === now() + CUTSCENE_LEAD_MS);
  const a = last(log, 'S0', 'session:cutscene')!.args[0];
  const b = last(log, 'S1', 'session:cutscene')!.args[0];
  assert.equal(a.startAt, b.startAt);
  assert.equal(core.start('T').ok, false, 'cannot start twice');
  assert.equal(ids.length, 2);
});

test('cannot start an empty class; config only in lobby and validated', () => {
  const s = setup();
  const r = s.core.createRoom('T', 'G');
  assert.ok(r.ok);
  assert.equal(s.core.start('T').ok, false);
  assert.ok(s.core.configure('T', { examSeconds: 5 }).ok);
  assert.equal(s.core.snapshotOf(r.ok ? r.data.code : '')!.config.examSeconds, 60, 'clamped to >= 60s');
  s.core.configure('T', { requiredQuestIds: ['bogus'] });
  assert.ok(s.core.snapshotOf(r.ok ? r.data.code : '')!.config.requiredQuestIds.length > 0, 'bogus ids ignored');
});

test('stage 2: telemetry is kept, but students never receive each other during BAGHDAD', () => {
  const { core, log, now } = startedClass(2);
  core.start('T');
  core.cutsceneDone('S0'); core.cutsceneDone('S1');
  core.telemetry('S0', tel({ x: 10 }));
  core.telemetry('S1', tel({ x: 20, activity: 'DIALOGUE' }));
  log.length = 0;
  core.tick();
  assert.equal(last(log, 'S0', 'room:poses')!.args[0].players.length, 0);
  assert.equal(last(log, 'S1', 'room:poses')!.args[0].players.length, 0);
  const teacher = last(log, 'T', 'room:poses')!.args[0].players;
  assert.equal(teacher.length, 2);
  assert.equal(teacher.find((p: any) => p.id === 'S0').pose.x, 10);
  assert.equal(teacher.find((p: any) => p.id === 'S1').activity, 'DIALOGUE');
  assert.equal(core.snapshotOf(core['rooms'].keys().next().value as string)!.phase, 'ADVENTURE');
  void now;
});

test('telemetry validation: NaN, huge values, rate limit', () => {
  const s = setup();
  const r = s.core.createRoom('T', 'G'); const code = r.ok ? r.data.code : '';
  s.core.join('S', code, 'Ani', 'Student_Male');
  s.core.start('T'); s.core.cutsceneDone('S');
  s.core.telemetry('S', tel({ x: NaN }));
  s.core.telemetry('S', tel({ x: 1e9 }));
  s.core.telemetry('S', tel({ x: 7 }));
  s.log.length = 0; s.core.tick();
  assert.equal(last(s.log, 'T', 'room:poses')!.args[0].players[0].pose.x, 7);

  const g = setup();
  const gc = new ClassroomCore({ send: () => {} }, { now: () => 5, minTelemetryGapMs: 100 });
  const rr = gc.createRoom('T', 'G'); const c2 = rr.ok ? rr.data.code : '';
  gc.join('S', c2, 'Ani', 'Student_Male'); gc.start('T'); gc.cutsceneDone('S');
  gc.telemetry('S', tel({ x: 1 })); gc.telemetry('S', tel({ x: 2 }));
  assert.equal(gc.snapshotOf(c2)!.players.length, 1);
  void g;
});

test('students cannot spoof QUEST_DONE / EXAM via telemetry', () => {
  const s = startedClass(1);
  s.core.start('T'); s.core.cutsceneDone('S0');
  s.core.telemetry('S0', tel({ activity: 'QUEST_DONE' }));
  s.core.telemetry('S0', tel({ activity: 'FINISHED' }));
  s.log.length = 0; s.core.tick();
  assert.equal(last(s.log, 'T', 'room:poses')!.args[0].players[0].activity, 'EXPLORING');
});

test('stage 3: exam portal needs required quests; EXAM space is social', () => {
  const s = startedClass(3);
  s.core.start('T'); s.ids.forEach((id) => s.core.cutsceneDone(id));
  assert.equal(s.core.enterExam('S0').ok, false, 'quests missing');
  s.core.questComplete('S0', 'q_ch2_main'); // not required -> ignored
  assert.equal(s.core.enterExam('S0').ok, false);
  s.core.questComplete('S0', 'q_ch1_main');
  s.core.questComplete('S1', 'q_ch1_main');
  const e0 = s.core.enterExam('S0'); const e1 = s.core.enterExam('S1');
  assert.ok(e0.ok && e1.ok);
  assert.ok(e0.ok && e0.data.endsAt - e0.data.startedAt === 15 * 60_000);
  s.core.telemetry('S0', tel({ x: 3 })); s.core.telemetry('S1', tel({ x: 4 })); s.core.telemetry('S2', tel({ x: 9 }));
  s.log.length = 0; s.core.tick();
  assert.deepEqual(last(s.log, 'S0', 'room:poses')!.args[0].players.map((p: any) => p.id), ['S1']);
  assert.deepEqual(last(s.log, 'S1', 'room:poses')!.args[0].players.map((p: any) => p.id), ['S0']);
  assert.equal(last(s.log, 'S2', 'room:poses')!.args[0].players.length, 0, 'S2 still in Baghdad');
});

test('room:state never leaks peers\' poses to students', () => {
  const s = startedClass(2);
  s.core.start('T'); s.core.cutsceneDone('S0'); s.core.cutsceneDone('S1');
  s.core.telemetry('S1', tel({ x: 77 }));
  s.core.questComplete('S1', 'q_ch1_main'); // triggers pushState
  const snap = last(s.log, 'S0', 'room:state')!.args[0] as RoomSnapshot;
  assert.ok(snap.players.every((p) => p.pose.x === 0));
  const tsnap = last(s.log, 'T', 'room:state')!.args[0] as RoomSnapshot;
  assert.equal(tsnap.players.find((p) => p.id === 'S1')!.pose.x, 77);
});

test('stage 4: server-side grading, idempotent submit, leaderboard broadcast', () => {
  const s = startedClass(2);
  s.core.start('T'); s.ids.forEach((id) => { s.core.cutsceneDone(id); s.core.questComplete(id, 'q_ch1_main'); s.core.enterExam(id); });
  assert.equal(s.core.submitExam('S0', 'x' as never, 0).ok, false);
  const keys = HOTS_QUESTIONS.map((q) => q.correctIndex);
  s.advance(60_000);
  const r0 = s.core.submitExam('S0', keys, 2);
  assert.ok(r0.ok);
  assert.equal(r0.ok && r0.data.breakdown.hots, 100);
  assert.equal(r0.ok && r0.data.breakdown.quest, 100);
  assert.ok(r0.ok && r0.data.breakdown.speed > 90);
  assert.equal(r0.ok && r0.data.rank, 1);
  // client cannot fake a score: only answers are accepted
  s.advance(30_000);
  const r1 = s.core.submitExam('S1', keys.map(() => 0), 0);
  assert.ok(r1.ok && r1.data.breakdown.hots < 100 && r1.data.rank === 2);
  // idempotent
  const again = s.core.submitExam('S0', keys.map(() => 0), 0);
  assert.ok(again.ok && again.data.breakdown.total === (r0.ok ? r0.data.breakdown.total : -1));
  const lb = last(s.log, 'T', 'leaderboard:update')!.args[0];
  assert.deepEqual(lb.map((e: any) => e.id), ['S0', 'S1']);
  assert.ok(last(s.log, 'S1', 'leaderboard:update'));
});

test('exam deadline: grace accepted, after that rejected', () => {
  const s = startedClass(2);
  s.core.start('T'); s.ids.forEach((id) => { s.core.cutsceneDone(id); s.core.questComplete(id, 'q_ch1_main'); s.core.enterExam(id); });
  s.advance(15 * 60_000 + 4_000);
  const late = s.core.submitExam('S0', [], 0);
  assert.ok(late.ok && late.data.breakdown.speed === 0);
  s.advance(2_000);
  assert.equal(s.core.submitExam('S1', [], 0).ok, false);
});

test('disconnect handling, late join, end session, sweep', () => {
  const s = startedClass(2);
  s.core.disconnect('S1');
  assert.equal(s.core.snapshotOf(s.code)!.players.length, 1, 'lobby leavers are removed');
  s.core.start('T');
  const late = s.core.join('L', s.code, 'Telat', 'Student_Male');
  assert.ok(late.ok);
  assert.ok(last(s.log, 'L', 'session:cutscene'));
  s.core.cutsceneDone('S0');
  s.core.disconnect('S0');
  assert.equal(s.core.snapshotOf(s.code)!.players.find((p) => p.id === 'S0')!.connected, false);
  assert.equal(s.core.end('S0').ok, false);
  assert.ok(s.core.end('T').ok);
  assert.equal(s.core.join('N', s.code, 'Baru', 'Student_Male').ok, false);
  s.core.disconnect('L'); s.core.disconnect('T');
  s.advance(11 * 60_000);
  assert.equal(s.core.sweep(), 1);
  assert.equal(s.core.roomCount, 0);
});

test('capacity limit', () => {
  const s = startedClass(0);
  for (let i = 0; i < 40; i++) assert.ok(s.core.join(`c${i}`, s.code, `N${i}`, 'Student_Male').ok);
  assert.equal(s.core.join('over', s.code, 'Over', 'Student_Male').ok, false);
});

// ------------------------------------------------------------------ Phase 4: teacher controls
function inExam(n = 2) {
  const s = startedClass(n);
  s.core.start('T');
  s.ids.forEach((id) => { s.core.cutsceneDone(id); s.core.questComplete(id, 'q_ch1_main'); s.core.enterExam(id); });
  return s;
}

test('freeze: only teacher; blocks submit/enterExam; resume extends exam deadlines by the paused time', () => {
  const s = inExam(2);
  const before = s.core.snapshotOf(s.code)!.players[0].examEndsAt!;
  assert.equal(s.core.freeze('S0', true).ok, false);
  assert.ok(s.core.freeze('T', true).ok);
  assert.ok(s.core.freeze('T', true).ok, 'idempotent');
  assert.equal(s.core.snapshotOf(s.code)!.frozenAt, s.now());
  assert.equal(s.core.submitExam('S0', [], 0).ok, false);
  const keys = HOTS_QUESTIONS.map((q) => q.correctIndex);
  s.advance(90_000);
  assert.ok(s.core.freeze('T', false).ok);
  const after = s.core.snapshotOf(s.code)!.players[0].examEndsAt!;
  assert.equal(after - before, 90_000);
  assert.equal(s.core.snapshotOf(s.code)!.frozenAt, null);
  // paused time is not counted as "slow": speed stays ~100 right after resume
  const r = s.core.submitExam('S0', keys, 0);
  assert.ok(r.ok && r.data.breakdown.speed >= 99);
  // students receive the new state
  assert.equal((last(s.log, 'S1', 'room:state')!.args[0] as RoomSnapshot).frozenAt, null);
});

test('force exam: one student or all; skips quest requirement; only teacher; validates state', () => {
  const s = startedClass(3, ['q_ch1_main', 'q_ch2_main']);
  assert.equal(s.core.forceExam('T').ok, false, 'lobby phase');
  s.core.start('T');
  s.ids.forEach((id) => s.core.cutsceneDone(id));
  assert.equal(s.core.forceExam('S0').ok, false, 'student cannot force');
  assert.equal(s.core.enterExam('S0').ok, false, 'still blocked without force');
  const one = s.core.forceExam('T', 'S0');
  assert.ok(one.ok && one.data.count === 1);
  assert.ok(last(s.log, 'S0', 'exam:force'));
  assert.ok(!last(s.log, 'S1', 'exam:force'));
  assert.ok(s.core.enterExam('S0').ok);
  s.core.questComplete('S1', 'q_ch1_main');
  const all = s.core.forceExam('T');
  assert.ok(all.ok && all.data.count === 2, 'S0 already in exam, others forced');
  assert.ok(s.core.enterExam('S1').ok && s.core.enterExam('S2').ok);
  // partial quest progress is reflected in the quest score
  const keys = HOTS_QUESTIONS.map((q) => q.correctIndex);
  const r = s.core.submitExam('S1', keys, 0);
  assert.ok(r.ok && r.data.breakdown.quest === 50);
  const r2 = s.core.submitExam('S2', keys, 0);
  assert.ok(r2.ok && r2.data.breakdown.quest === 0);
  assert.equal(s.core.forceExam('T').ok, false, 'nobody left to force except S0 (in exam) -> none');
});

test('force exam is not possible while frozen', () => {
  const s = startedClass(1);
  s.core.start('T'); s.core.cutsceneDone('S0');
  s.core.forceExam('T');
  s.core.freeze('T', true);
  assert.equal(s.core.enterExam('S0').ok, false);
  s.core.freeze('T', false);
  assert.ok(s.core.enterExam('S0').ok);
});

test('results: teacher-only, includes unsubmitted students, ranked first', () => {
  const s = inExam(3);
  const keys = HOTS_QUESTIONS.map((q) => q.correctIndex);
  s.core.submitExam('S1', keys, 3);
  assert.equal(s.core.results('S0').ok, false);
  const r = s.core.results('T');
  assert.ok(r.ok);
  const rows = r.ok ? r.data : [];
  assert.equal(rows.length, 3);
  assert.equal(rows[0].name, 'Siswa1');
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[0].tabSwitches, 3);
  assert.equal(rows[1].rank, null);
  assert.equal(rows[1].status, 'Sedang ujian');
});
