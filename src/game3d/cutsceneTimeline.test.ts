import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLASSROOM_END,
  CUTSCENE_BEATS,
  CUTSCENE_DURATION,
  getArrivalShot,
  getBeatIndexAt,
  getClassroomShot,
  getNextBeatStart,
  getOverlay,
  getPhase,
  getVisibleChars,
  resolveText,
} from './cutsceneTimeline.ts';

test('beats are contiguous, ordered and cover the whole cutscene', () => {
  assert.equal(CUTSCENE_BEATS[0].start, 0);
  for (let i = 1; i < CUTSCENE_BEATS.length; i += 1) {
    assert.equal(CUTSCENE_BEATS[i].start, CUTSCENE_BEATS[i - 1].end);
  }
  assert.equal(CUTSCENE_BEATS[CUTSCENE_BEATS.length - 1].end, CUTSCENE_DURATION);
});

test('every beat is long enough to read its caption (max ~21 characters per second)', () => {
  for (const beat of CUTSCENE_BEATS) {
    const dur = beat.end - beat.start;
    const cps = beat.text.length / dur;
    assert.ok(cps < 21, `${beat.id} text is too long for ${dur}s (${cps.toFixed(1)} cps)`);
  }
});

test('phase switches from classroom to arrival at CLASSROOM_END', () => {
  assert.equal(getPhase(0), 'classroom');
  assert.equal(getPhase(CLASSROOM_END - 0.01), 'classroom');
  assert.equal(getPhase(CLASSROOM_END), 'arrival');
  assert.equal(getBeatIndexAt(CLASSROOM_END), CUTSCENE_BEATS.length - 1);
});

test('getNextBeatStart supports tap-to-advance and ends on the final beat', () => {
  assert.equal(getNextBeatStart(0.5), CUTSCENE_BEATS[1].start);
  assert.equal(getNextBeatStart(CUTSCENE_DURATION - 0.1), null);
});

test('player name is injected into captions', () => {
  assert.equal(resolveText('Halo {name}!', 'Aisyah'), 'Halo Aisyah!');
  assert.equal(resolveText('Halo {name}!', '  '), 'Halo Penjelajah!');
});

test('typewriter never exceeds text length and grows over time', () => {
  const text = resolveText(CUTSCENE_BEATS[1].text, 'Tariq');
  const a = getVisibleChars(CUTSCENE_BEATS[1].start + 0.2, text);
  const b = getVisibleChars(CUTSCENE_BEATS[1].start + 2, text);
  const c = getVisibleChars(CUTSCENE_BEATS[1].end - 0.01, text);
  assert.ok(a <= b && b <= c);
  assert.equal(c, text.length, 'text fully shown before the beat ends');
});

test('overlay: starts black, flashes white into the arrival, ends clean', () => {
  assert.ok(getOverlay(0).black > 0.99);
  assert.ok(getOverlay(3).black < 0.01);
  assert.ok(getOverlay(CLASSROOM_END - 0.2).flash > 0.95);
  assert.ok(getOverlay(CLASSROOM_END + 3).flash < 0.4);
  assert.ok(getOverlay(CUTSCENE_DURATION).flash < 0.001);
  assert.ok(getOverlay(CUTSCENE_DURATION).letterbox < 0.001);
});

test('classroom camera stays inside the room and is continuous', () => {
  let prev = getClassroomShot(0);
  for (let i = 1; i <= 1180; i += 1) {
    const t = i / 50;
    const s = getClassroomShot(t);
    assert.ok(s.pos[0] > -6.5 && s.pos[0] < 6.5, `x inside walls at ${t}`);
    assert.ok(s.pos[2] > -4.6 && s.pos[2] < 5.4, `z inside walls at ${t}`);
    assert.ok(s.pos[1] > 0.8 && s.pos[1] < 4.0, `y between floor and ceiling at ${t}`);
    const jump = Math.hypot(s.pos[0] - prev.pos[0], s.pos[1] - prev.pos[1], s.pos[2] - prev.pos[2]);
    assert.ok(jump < 0.35, `camera jump ${jump.toFixed(2)} at ${t}`);
    prev = s;
  }
});

test('arrival camera lands exactly on the gameplay camera pose', () => {
  const endPos: [number, number, number] = [0.5, 5.0, 12];
  const endLook: [number, number, number] = [0, 1.55, 2];
  const start = getArrivalShot(CLASSROOM_END, endPos, endLook);
  const end = getArrivalShot(CUTSCENE_DURATION, endPos, endLook);
  assert.ok(start.pos[1] > endPos[1] + 30, 'starts high above the city');
  for (let k = 0; k < 3; k += 1) {
    assert.ok(Math.abs(end.pos[k] - endPos[k]) < 1e-6);
    assert.ok(Math.abs(end.look[k] - endLook[k]) < 1e-6);
  }
  assert.ok(Math.abs(end.fov - 48) < 1e-6, 'ends on gameplay fov');
});
