/**
 * Opening cutscene director (pure data + math, no Three.js).
 *
 * Structure (about 31 seconds, skippable at any time):
 *   Phase "classroom"  0.0 – 23.6 s   MTs classroom, SKI lesson, artifact awakens, portal opens
 *   Phase "arrival"   23.6 – 31.0 s   white-out, aerial fly-in over the Round City of Baghdad
 */

export type CutscenePhase = 'classroom' | 'arrival';
export type Vec3 = [number, number, number];

export interface CutsceneBeat {
  id: string;
  start: number;
  end: number;
  speaker: string;
  /** `{name}` is replaced with the player's name. */
  text: string;
  chapterTag?: string;
}

export const CLASSROOM_END = 23.6;
export const FLASH_START = 21.8;
export const CUTSCENE_DURATION = 31.0;

export const CUTSCENE_BEATS: CutsceneBeat[] = [
  {
    id: 'morning',
    start: 0,
    end: 4.6,
    speaker: 'Narator',
    text: 'Pagi di ruang kelas VIII MTs. Hari ini pelajaran SKI: Dinasti Abbasiyah, masa keemasan Islam.',
    chapterTag: 'Prolog · Ruang Kelas MTs',
  },
  {
    id: 'lesson',
    start: 4.6,
    end: 9.8,
    speaker: 'Ustadzah Salma',
    text: 'Anak-anak, tahun 750 M Dinasti Abbasiyah berdiri. {name}, coba perhatikan papan tulis ya.',
    chapterTag: 'Prolog · Ruang Kelas MTs',
  },
  {
    id: 'notice',
    start: 9.8,
    end: 14.2,
    speaker: '{name}',
    text: 'Kenapa manuskrip dan astrolab di mejaku terasa hangat? Cahayanya semakin terang!',
    chapterTag: 'Prolog · Ruang Kelas MTs',
  },
  {
    id: 'awaken',
    start: 14.2,
    end: 18.6,
    speaker: 'Peristiwa Ajaib',
    text: 'Cahaya keemasan memenuhi kelas. Waktu seakan berhenti, hanya kamu yang masih bisa bergerak!',
    chapterTag: 'Prolog · Ruang Kelas MTs',
  },
  {
    id: 'portal',
    start: 18.6,
    end: CLASSROOM_END,
    speaker: 'Gerbang Waktu',
    text: 'Gerbang cahaya terbuka di hadapanmu. Bersiaplah menembus waktu menuju Kota Bundar Baghdad!',
    chapterTag: 'Prolog · Gerbang Waktu',
  },
  {
    id: 'arrival',
    start: CLASSROOM_END,
    end: CUTSCENE_DURATION,
    speaker: 'Madinat as-Salam · 762 M',
    text: 'Kamu tiba di Kota Bundar Baghdad yang baru dibangun Khalifah Al-Manshur. Jelajahi kota dan temukan jejak peradaban Abbasiyah!',
    chapterTag: 'Bab 1 · Kota Bundar Baghdad',
  },
];

export function getPhase(t: number): CutscenePhase {
  return t < CLASSROOM_END ? 'classroom' : 'arrival';
}

export function getBeatIndexAt(t: number): number {
  for (let i = 0; i < CUTSCENE_BEATS.length; i += 1) {
    if (t >= CUTSCENE_BEATS[i].start && t < CUTSCENE_BEATS[i].end) return i;
  }
  return CUTSCENE_BEATS.length - 1;
}

export function resolveText(template: string, playerName: string): string {
  return template.replace(/\{name\}/g, playerName.trim() || 'Penjelajah');
}

/** Time at which the next beat starts, or null if we are already in the final beat. */
export function getNextBeatStart(t: number): number | null {
  const idx = getBeatIndexAt(t);
  const next = CUTSCENE_BEATS[idx + 1];
  return next ? next.start : null;
}

/** Number of caption characters visible, typewriter style. */
export function getVisibleChars(t: number, text: string, charsPerSecond = 46): number {
  const idx = getBeatIndexAt(t);
  const beat = CUTSCENE_BEATS[idx];
  const elapsed = Math.max(0, t - beat.start - 0.18);
  return Math.min(text.length, Math.floor(elapsed * charsPerSecond));
}

// ---------------------------------------------------------------------------
// Easing helpers
// ---------------------------------------------------------------------------

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(a: number, b: number, v: number): number {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
}

export function easeInOutCubic(k: number): number {
  const x = clamp01(k);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// ---------------------------------------------------------------------------
// Overlay state (fade / flash / letterbox)
// ---------------------------------------------------------------------------

export interface OverlayState {
  /** Black fade opacity (opening fade-in). */
  black: number;
  /** White flash opacity (portal transition). */
  flash: number;
  /** Cinematic bars height, 0..1 of their full size. */
  letterbox: number;
  /** Title card visibility 0..1 (first seconds). */
  titleCard: number;
}

export function getOverlay(t: number): OverlayState {
  const black = 1 - smoothstep(0, 1.5, t);
  // White-out ramps up before the classroom ends, holds, then clears during the arrival shot.
  const flashIn = smoothstep(FLASH_START, CLASSROOM_END - 0.2, t);
  const flashOut = 1 - smoothstep(CLASSROOM_END + 0.5, CLASSROOM_END + 2.4, t);
  const flash = t < CLASSROOM_END ? flashIn : flashOut;
  const letterbox =
    smoothstep(0.2, 1.4, t) * (1 - smoothstep(CUTSCENE_DURATION - 1.2, CUTSCENE_DURATION, t));
  const titleCard = smoothstep(0.5, 1.2, t) * (1 - smoothstep(3.0, 3.8, t));
  return { black, flash, letterbox, titleCard };
}

// ---------------------------------------------------------------------------
// Camera shots
// ---------------------------------------------------------------------------

export interface ShotKey {
  t: number;
  pos: Vec3;
  look: Vec3;
  fov: number;
}

export interface Shot {
  pos: Vec3;
  look: Vec3;
  fov: number;
}

/** Classroom layout (see createClassroomSceneGroup): board z=-5, student z=-0.58, artifact (0,0.94,-1.2). */
export const CLASSROOM_KEYS: ShotKey[] = [
  { t: 0.0, pos: [-5.4, 2.7, 4.8], look: [0, 1.6, -3.4], fov: 54 },
  { t: 4.6, pos: [-3.0, 2.2, 1.8], look: [-1.4, 1.55, -4.0], fov: 48 },
  { t: 9.8, pos: [-1.1, 1.8, 1.7], look: [0, 1.15, -1.0], fov: 44 },
  { t: 14.2, pos: [0.95, 1.4, 0.35], look: [0, 1.0, -1.2], fov: 38 },
  { t: 18.6, pos: [2.7, 1.75, 0.2], look: [0, 1.3, -0.8], fov: 42 },
  { t: 21.8, pos: [0.4, 1.9, 3.5], look: [0, 1.35, -0.6], fov: 50 },
  { t: CLASSROOM_END, pos: [0.0, 2.3, 4.6], look: [0, 1.4, -0.6], fov: 56 },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, k: number): number {
  const k2 = k * k;
  const k3 = k2 * k;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * k +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * k3)
  );
}

function crVec(a: Vec3, b: Vec3, c: Vec3, d: Vec3, k: number): Vec3 {
  return [
    catmullRom(a[0], b[0], c[0], d[0], k),
    catmullRom(a[1], b[1], c[1], d[1], k),
    catmullRom(a[2], b[2], c[2], d[2], k),
  ];
}

/** Smooth camera path through keyframes (Catmull-Rom with eased segment time). */
export function sampleKeys(keys: ShotKey[], t: number): Shot {
  if (t <= keys[0].t) return { pos: keys[0].pos, look: keys[0].look, fov: keys[0].fov };
  const last = keys[keys.length - 1];
  if (t >= last.t) return { pos: last.pos, look: last.look, fov: last.fov };

  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i += 1;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k3 = keys[Math.min(keys.length - 1, i + 2)];
  const raw = (t - k1.t) / (k2.t - k1.t);
  const k = raw * raw * (3 - 2 * raw);
  return {
    pos: crVec(k0.pos, k1.pos, k2.pos, k3.pos, k),
    look: crVec(k0.look, k1.look, k2.look, k3.look, k),
    fov: k1.fov + (k2.fov - k1.fov) * k,
  };
}

export function getClassroomShot(t: number): Shot {
  const s = sampleKeys(CLASSROOM_KEYS, Math.min(t, CLASSROOM_END));
  // Subtle handheld sway so the shot never feels frozen.
  const sway = Math.sin(t * 1.3) * 0.035;
  const sway2 = Math.cos(t * 0.9) * 0.025;
  return {
    pos: [s.pos[0] + sway, s.pos[1] + sway2, s.pos[2]],
    look: s.look,
    fov: s.fov,
  };
}

/**
 * Arrival fly-in. `end` is the resting third-person camera pose (position / look) computed
 * from the player's spawn so the cutscene hands over to gameplay without a jump.
 */
export function getArrivalShot(t: number, endPos: Vec3, endLook: Vec3): Shot {
  const dur = CUTSCENE_DURATION - CLASSROOM_END;
  const p = clamp01((t - CLASSROOM_END) / dur);
  const e = easeInOutCubic(p);

  const startPos: Vec3 = [endPos[0] - 26, endPos[1] + 42, endPos[2] + 30];
  const midPos: Vec3 = [endPos[0] + 16, endPos[1] + 22, endPos[2] + 24];
  // Quadratic Bezier through a swoop point for a curved flight.
  const a = (1 - e) * (1 - e);
  const b = 2 * (1 - e) * e;
  const c = e * e;
  const pos: Vec3 = [
    a * startPos[0] + b * midPos[0] + c * endPos[0],
    a * startPos[1] + b * midPos[1] + c * endPos[1],
    a * startPos[2] + b * midPos[2] + c * endPos[2],
  ];
  const startLook: Vec3 = [endLook[0], 0, endLook[2] - 6];
  const look: Vec3 = [
    startLook[0] + (endLook[0] - startLook[0]) * e,
    startLook[1] + (endLook[1] - startLook[1]) * e,
    startLook[2] + (endLook[2] - startLook[2]) * e,
  ];
  return { pos, look, fov: 62 - 14 * e };
}
