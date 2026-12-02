import type { MouthFrame } from '../types/game';

export type TextSpeed = 'slow' | 'normal' | 'fast';

const SPEED_MS: Record<TextSpeed, number> = {
  slow: 42,
  normal: 25,
  fast: 12,
};

export function getCharDelayMs(char: string, speed: TextSpeed): number {
  const base = SPEED_MS[speed];
  if (char === '.' || char === '!' || char === '?') return base * 6;
  if (char === ',' || char === ';' || char === ':') return base * 3;
  return base;
}

export interface TypewriterState {
  fullText: string;
  visibleCount: number;
  isTyping: boolean;
  elapsedMs: number;
  nextCharDelayMs: number;
}

export function createTypewriterState(fullText: string, speed: TextSpeed = 'normal'): TypewriterState {
  const cleanText = fullText ?? '';
  if (cleanText.length === 0) {
    return {
      fullText: '',
      visibleCount: 0,
      isTyping: false,
      elapsedMs: 0,
      nextCharDelayMs: 0,
    };
  }
  return {
    fullText: cleanText,
    visibleCount: 0,
    isTyping: true,
    elapsedMs: 0,
    nextCharDelayMs: SPEED_MS[speed],
  };
}

export function stepTypewriter(
  state: TypewriterState,
  deltaMs: number,
  speed: TextSpeed = 'normal'
): TypewriterState {
  if (!state.isTyping || state.visibleCount >= state.fullText.length) {
    return { ...state, isTyping: false };
  }

  let elapsed = state.elapsedMs + Math.max(0, deltaMs);
  let visible = state.visibleCount;
  let delay = state.nextCharDelayMs;

  while (elapsed >= delay && visible < state.fullText.length) {
    elapsed -= delay;
    const ch = state.fullText[visible];
    visible += 1;
    delay = getCharDelayMs(ch, speed);
  }

  const finished = visible >= state.fullText.length;
  return {
    fullText: state.fullText,
    visibleCount: visible,
    isTyping: !finished,
    elapsedMs: finished ? 0 : elapsed,
    nextCharDelayMs: finished ? 0 : delay,
  };
}

export function completeTypewriterImmediately(state: TypewriterState): TypewriterState {
  return {
    fullText: state.fullText,
    visibleCount: state.fullText.length,
    isTyping: false,
    elapsedMs: 0,
    nextCharDelayMs: 0,
  };
}

export interface MouthAnimState {
  active: boolean;
  frame: MouthFrame;
  elapsedMs: number;
  cycleIndex: number;
}

const MOUTH_SEQUENCE: MouthFrame[] = ['talk1', 'talk2', 'talk1', 'idle'];
const MOUTH_FRAME_MS = 140;

export function createMouthAnimState(): MouthAnimState {
  return {
    active: false,
    frame: 'idle',
    elapsedMs: 0,
    cycleIndex: 0,
  };
}

export function setMouthAnimActive(state: MouthAnimState, active: boolean): MouthAnimState {
  if (!active) {
    return {
      active: false,
      frame: 'idle',
      elapsedMs: 0,
      cycleIndex: 0,
    };
  }
  if (state.active) return state;
  return {
    active: true,
    frame: 'talk1',
    elapsedMs: 0,
    cycleIndex: 0,
  };
}

export function stepMouthAnim(state: MouthAnimState, deltaMs: number): MouthAnimState {
  if (!state.active) {
    return state.frame === 'idle' ? state : { ...state, frame: 'idle', elapsedMs: 0 };
  }

  let elapsed = state.elapsedMs + Math.max(0, deltaMs);
  let cycleIndex = state.cycleIndex;

  while (elapsed >= MOUTH_FRAME_MS) {
    elapsed -= MOUTH_FRAME_MS;
    cycleIndex = (cycleIndex + 1) % MOUTH_SEQUENCE.length;
  }

  return {
    active: true,
    frame: MOUTH_SEQUENCE[cycleIndex],
    elapsedMs: elapsed,
    cycleIndex,
  };
}
