import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceTime,
  DAY_LENGTH_SECONDS,
  formatClock,
  getPeriodLabel,
  getSkyState,
  getSunDirection,
  lerpColor,
  wrap01,
} from './dayNight.ts';

test('clock formatting and wrapping', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(0.25), '06:00');
  assert.equal(formatClock(0.5), '12:00');
  assert.equal(formatClock(0.75), '18:00');
  assert.equal(formatClock(1.25), '06:00');
  assert.equal(wrap01(-0.25), 0.75);
});

test('a full day of game time wraps back to the start', () => {
  const t = advanceTime(0.4, DAY_LENGTH_SECONDS);
  assert.ok(Math.abs(t - 0.4) < 1e-9);
});

test('noon is bright, midnight is dark and lanterns glow only at night', () => {
  const noon = getSkyState(0.5);
  const midnight = getSkyState(0);
  assert.ok(noon.sunIntensity > 1.8);
  assert.ok(midnight.sunIntensity < 0.5);
  assert.ok(noon.night < 0.01);
  assert.ok(midnight.night > 0.95);
  assert.ok(getSkyState(0.76).night > 0.2 && getSkyState(0.76).night < 1);
});

test('sky state is continuous across the whole day (no visible jumps)', () => {
  let prev = getSkyState(0);
  for (let i = 1; i <= 2000; i += 1) {
    const cur = getSkyState(i / 2000);
    assert.ok(Math.abs(cur.sunIntensity - prev.sunIntensity) < 0.05, `intensity jump at ${i}`);
    assert.ok(Math.abs(cur.hemiIntensity - prev.hemiIntensity) < 0.05, `hemi jump at ${i}`);
    assert.ok(Math.abs(cur.night - prev.night) < 0.05, `night jump at ${i}`);
    prev = cur;
  }
});

test('sun direction is a unit vector that stays above the horizon', () => {
  for (let i = 0; i < 100; i += 1) {
    const s = getSkyState(i / 100);
    const d = getSunDirection(s);
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9);
    assert.ok(d[1] > 0.1, 'light never comes from below the ground');
  }
});

test('period labels cover the day and colour lerp is exact at the ends', () => {
  assert.equal(getPeriodLabel(0.35), 'Pagi');
  assert.equal(getPeriodLabel(0.5), 'Siang');
  assert.equal(getPeriodLabel(0.95), 'Malam');
  assert.equal(lerpColor(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(lerpColor(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(lerpColor(0xff0000, 0x0000ff, 0.5), 0x800080);
});
