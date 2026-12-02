import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFinalScore, computeQuestScore, computeSpeedScore, gradeHotsExam, rankEntries,
} from './classScoring';
import { HOTS_QUESTIONS } from './hotsQuestions';
import { visiblePeersForStudent, visiblePeersForTeacher } from '../multiplayer/visibility';
import { estimateClockOffset } from '../multiplayer/clockSync';
import type { PlayerPublic } from '../multiplayer/protocol';

const pose = { x: 0, y: 0, z: 0, yaw: 0, interiorId: null };
const P = (id: string, space: PlayerPublic['space'], connected = true): PlayerPublic => ({
  id, name: id, avatar: 'Student_Male', space, activity: 'LOBBY', district: '', pose,
  questsDone: 0, total: null, connected,
});

test('hots bank is well-formed', () => {
  const ids = new Set(HOTS_QUESTIONS.map((q) => q.id));
  assert.equal(ids.size, HOTS_QUESTIONS.length);
  for (const q of HOTS_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.caseText.length > 20);
  }
});

test('gradeHotsExam', () => {
  const all = HOTS_QUESTIONS.map((q) => q.correctIndex);
  assert.equal(gradeHotsExam(all).score, 100);
  assert.equal(gradeHotsExam([]).score, 0);
  const g = gradeHotsExam([all[0], null, 99, -1, 1.5, all[5], all[6], all[7]]);
  assert.equal(g.correct, 4);
  assert.equal(g.score, 50);
});

test('quest + speed + final', () => {
  assert.equal(computeQuestScore(['a'], ['a', 'b']), 50);
  assert.equal(computeQuestScore([], []), 100);
  assert.equal(computeSpeedScore(0, 600, 100), 100);
  assert.equal(computeSpeedScore(600, 600, 100), 0);
  assert.equal(computeSpeedScore(0, 600, 0), 0, 'fast but wrong earns nothing');
  assert.equal(computeSpeedScore(300, 600, 100), 50);
  assert.equal(computeFinalScore(100, 100, 100).total, 100);
  assert.equal(computeFinalScore(100, 50, 0).total, 60);
  assert.equal(computeFinalScore(0, 0, 0).total, 0);
});

test('rankEntries ties share rank, earlier wins', () => {
  const r = rankEntries([
    { id: 'a', total: 80, hots: 80, submittedAtMs: 5 },
    { id: 'b', total: 90, hots: 90, submittedAtMs: 9 },
    { id: 'c', total: 80, hots: 80, submittedAtMs: 1 },
  ]);
  assert.deepEqual(r.map((e) => [e.id, e.rank]), [['b', 1], ['c', 2], ['a', 2]]);
});

test('visibility: baghdad hides peers for students, teacher sees all', () => {
  const all = [P('a', 'BAGHDAD'), P('b', 'BAGHDAD'), P('c', 'EXAM'), P('d', 'EXAM'), P('e', 'EXAM', false), P('f', 'LOBBY')];
  assert.equal(visiblePeersForStudent(all[0], all).length, 0);
  assert.deepEqual(visiblePeersForStudent(all[2], all).map((p) => p.id), ['d']);
  assert.deepEqual(visiblePeersForStudent(all[5], all).map((p) => p.id), []);
  assert.equal(visiblePeersForTeacher(all).length, 5);
});

test('clock offset picks the lowest-rtt sample', () => {
  // true offset +1000 (server ahead)
  const good = { sentAt: 0, serverNow: 1010, receivedAt: 20 }; // rtt 20 -> 1000
  const bad = { sentAt: 100, serverNow: 1400, receivedAt: 500 }; // rtt 400, skewed
  assert.equal(estimateClockOffset([bad, good]), 1000);
  assert.equal(estimateClockOffset([]), 0);
});
