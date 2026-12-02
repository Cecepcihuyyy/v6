/** Pure scoring for the class exam. Weights: 30% quest, 60% HOTS, 10% speed (speed only counts when accurate). */
import type { ScoreBreakdown } from '../multiplayer/protocol';
import { HOTS_QUESTIONS, type HotsQuestion } from './hotsQuestions';

export const SCORE_WEIGHTS = { quest: 0.3, hots: 0.6, speed: 0.1 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function computeQuestScore(completed: string[], required: string[]): number {
  if (required.length === 0) return 100;
  const done = new Set(completed);
  return Math.round((required.filter((id) => done.has(id)).length / required.length) * 100);
}

export interface HotsGrade {
  correct: number;
  total: number;
  /** 0..100 */
  score: number;
  perQuestion: boolean[];
}

/** Grades answers against the question keys. Out-of-range / null answers count as wrong. */
export function gradeHotsExam(
  answers: Array<number | null>,
  questions: HotsQuestion[] = HOTS_QUESTIONS
): HotsGrade {
  const perQuestion = questions.map((q, i) => {
    const a = answers[i];
    return typeof a === 'number' && Number.isInteger(a) && a === q.correctIndex;
  });
  const correct = perQuestion.filter(Boolean).length;
  const total = questions.length;
  return { correct, total, score: total ? Math.round((correct / total) * 100) : 0, perQuestion };
}

/**
 * Speed score: 100 when finished instantly, 0 at/after the time limit; scaled by accuracy so
 * guessing quickly is never rewarded.
 */
export function computeSpeedScore(elapsedSec: number, limitSec: number, hotsScore: number): number {
  if (limitSec <= 0) return 0;
  const timeFactor = 1 - clamp(elapsedSec / limitSec, 0, 1);
  return Math.round(100 * timeFactor * (hotsScore / 100));
}

export function computeFinalScore(quest: number, hots: number, speed: number): ScoreBreakdown {
  const total = Math.round(
    clamp(quest, 0, 100) * SCORE_WEIGHTS.quest +
      clamp(hots, 0, 100) * SCORE_WEIGHTS.hots +
      clamp(speed, 0, 100) * SCORE_WEIGHTS.speed
  );
  return { quest, hots, speed, total };
}

/** Sort: total desc, then hots desc, then earlier submission first. Assigns dense-by-position ranks (ties share rank). */
export function rankEntries<T extends { total: number; hots: number; submittedAtMs: number }>(
  entries: T[]
): Array<T & { rank: number }> {
  const sorted = [...entries].sort(
    (a, b) => b.total - a.total || b.hots - a.hots || a.submittedAtMs - b.submittedAtMs
  );
  let prev: T | null = null;
  let rank = 0;
  return sorted.map((e, i) => {
    if (!prev || prev.total !== e.total || prev.hots !== e.hots) rank = i + 1;
    prev = e;
    return { ...e, rank };
  });
}
