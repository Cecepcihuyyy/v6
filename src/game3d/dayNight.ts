/**
 * Day / night cycle for the Baghdad world (port of AbbasiyahDayNightCycle.cs from the
 * 3D World Production Upgrade pack). Pure functions: no Three.js import so it can be tested.
 *
 * Time of day is a number in [0, 1): 0 = midnight, 0.25 = 06:00, 0.5 = noon, 0.75 = 18:00.
 */

export const DAY_LENGTH_SECONDS = 600; // one in-game day = 10 real minutes
export const START_TIME_OF_DAY = 0.3; // 07:12, early morning light

export interface SkyState {
  /** Sun elevation in radians (negative = below horizon). */
  sunElevation: number;
  /** Sun azimuth in radians. */
  sunAzimuth: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  exposure: number;
  envIntensity: number;
  /** 0 (day) .. 1 (full night): drives lantern glow. */
  night: number;
}

interface SkyKey {
  t: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  exposure: number;
  envIntensity: number;
}

const KEYS: SkyKey[] = [
  { t: 0.0, sunColor: 0x7f95d6, sunIntensity: 0.32, hemiSky: 0x1b2a55, hemiGround: 0x1a1612, hemiIntensity: 0.42, fogColor: 0x0f1630, exposure: 0.9, envIntensity: 0.18 },
  { t: 0.21, sunColor: 0x8d9bd0, sunIntensity: 0.34, hemiSky: 0x2b3a6a, hemiGround: 0x241c18, hemiIntensity: 0.46, fogColor: 0x1d2442, exposure: 0.92, envIntensity: 0.22 },
  { t: 0.27, sunColor: 0xffb070, sunIntensity: 1.25, hemiSky: 0xf2b88a, hemiGround: 0x9a7352, hemiIntensity: 0.78, fogColor: 0xe0b08a, exposure: 1.0, envIntensity: 0.42 },
  { t: 0.36, sunColor: 0xffe3b8, sunIntensity: 1.9, hemiSky: 0xaad4f5, hemiGround: 0xc79b6b, hemiIntensity: 0.92, fogColor: 0xd7c3a3, exposure: 1.05, envIntensity: 0.52 },
  { t: 0.5, sunColor: 0xfff3dc, sunIntensity: 2.15, hemiSky: 0xaad4f5, hemiGround: 0xc79b6b, hemiIntensity: 0.95, fogColor: 0xd7c3a3, exposure: 1.06, envIntensity: 0.55 },
  { t: 0.66, sunColor: 0xffe0a8, sunIntensity: 1.9, hemiSky: 0xb8cde8, hemiGround: 0xc29566, hemiIntensity: 0.9, fogColor: 0xd9bf9a, exposure: 1.05, envIntensity: 0.5 },
  { t: 0.74, sunColor: 0xff9650, sunIntensity: 1.3, hemiSky: 0xf0a070, hemiGround: 0x8a5e44, hemiIntensity: 0.74, fogColor: 0xd9906a, exposure: 1.0, envIntensity: 0.4 },
  { t: 0.8, sunColor: 0xc86a6a, sunIntensity: 0.6, hemiSky: 0x5a4a7a, hemiGround: 0x3a2a2a, hemiIntensity: 0.55, fogColor: 0x6a4a5e, exposure: 0.95, envIntensity: 0.3 },
  { t: 0.88, sunColor: 0x7f95d6, sunIntensity: 0.34, hemiSky: 0x24315f, hemiGround: 0x1d1814, hemiIntensity: 0.44, fogColor: 0x151c3a, exposure: 0.9, envIntensity: 0.2 },
  { t: 1.0, sunColor: 0x7f95d6, sunIntensity: 0.32, hemiSky: 0x1b2a55, hemiGround: 0x1a1612, hemiIntensity: 0.42, fogColor: 0x0f1630, exposure: 0.9, envIntensity: 0.18 },
];

export function wrap01(t: number): number {
  const w = t % 1;
  return w < 0 ? w + 1 : w;
}

export function lerpColor(a: number, b: number, k: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function getSkyState(timeOfDay: number): SkyState {
  const t = wrap01(timeOfDay);
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i += 1;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const span = Math.max(1e-6, b.t - a.t);
  const k = Math.min(1, Math.max(0, (t - a.t) / span));
  const s = k * k * (3 - 2 * k); // smoothstep

  // Sun path: rises at 0.25 (east), peaks at 0.5, sets at 0.75 (west).
  const angle = (t - 0.25) * Math.PI * 2;
  const elevation = Math.sin(angle) * 1.05; // max about 60 degrees
  const azimuth = Math.cos(angle) * 1.1;

  // Night factor: full when sun is well below horizon.
  const night = Math.min(1, Math.max(0, (0.12 - Math.sin(angle)) / 0.3));

  return {
    // Below the horizon the same light acts as a dim "moon" from above, so shadows stay sane.
    sunElevation: Math.max(0.3, Math.abs(elevation)),
    sunAzimuth: azimuth,
    sunColor: lerpColor(a.sunColor, b.sunColor, s),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, s),
    hemiSky: lerpColor(a.hemiSky, b.hemiSky, s),
    hemiGround: lerpColor(a.hemiGround, b.hemiGround, s),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, s),
    fogColor: lerpColor(a.fogColor, b.fogColor, s),
    exposure: lerp(a.exposure, b.exposure, s),
    envIntensity: lerp(a.envIntensity, b.envIntensity, s),
    night,
  };
}

/** Direction from the origin to the sun (unit vector, Y up). */
export function getSunDirection(state: SkyState): [number, number, number] {
  const cosE = Math.cos(state.sunElevation);
  const x = Math.sin(state.sunAzimuth) * cosE;
  const y = Math.sin(state.sunElevation);
  const z = Math.cos(state.sunAzimuth) * cosE + 0.35;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function formatClock(timeOfDay: number): string {
  const totalMinutes = Math.floor(wrap01(timeOfDay) * 24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getPeriodLabel(timeOfDay: number): string {
  const t = wrap01(timeOfDay);
  if (t < 0.2 || t >= 0.85) return 'Malam';
  if (t < 0.3) return 'Subuh';
  if (t < 0.45) return 'Pagi';
  if (t < 0.6) return 'Siang';
  if (t < 0.72) return 'Sore';
  if (t < 0.85) return 'Senja';
  return 'Malam';
}

export function advanceTime(timeOfDay: number, dtSeconds: number): number {
  return wrap01(timeOfDay + dtSeconds / DAY_LENGTH_SECONDS);
}
