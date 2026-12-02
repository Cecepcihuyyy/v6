import type {
  DistrictId,
  PlayerSaveData,
  QuestDef,
  QuestStatus,
  QuizQuestion,
} from '../types/game';

export const XP_PER_LEVEL_BASE = 120;

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressRatio: number;
  rankTitle: string;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  let remaining = safeXp;
  let required = XP_PER_LEVEL_BASE;

  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = Math.round(XP_PER_LEVEL_BASE * (1 + (level - 1) * 0.35));
  }

  const rankTitles = [
    'Pelajar Baghdad',
    'Pencari Hikmah',
    'Peneliti Manuskrip',
    'Cendekiawan Muda',
    'Sejarawan Abbasiyah',
    'Mufti Peradaban',
  ];

  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: required,
    progressRatio: required > 0 ? Math.min(1, remaining / required) : 0,
    rankTitle: rankTitles[Math.min(level - 1, rankTitles.length - 1)],
  };
}

export function evaluateQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, number>
): {
  correctCount: number;
  totalCount: number;
  percentage: number;
  passed: boolean;
  masteryLabel: 'Perlu Pendalaman' | 'Cukup Baik' | 'Sangat Menguasai';
  topicBreakdown: Array<{ topic: string; correct: number; total: number }>;
} {
  const totalCount = questions.length;
  if (totalCount === 0) {
    return {
      correctCount: 0,
      totalCount: 0,
      percentage: 0,
      passed: false,
      masteryLabel: 'Perlu Pendalaman',
      topicBreakdown: [],
    };
  }

  let correctCount = 0;
  const topicMap = new Map<string, { correct: number; total: number }>();

  for (const q of questions) {
    const entry = topicMap.get(q.topic) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (selectedAnswers[q.id] === q.correctIndex) {
      correctCount += 1;
      entry.correct += 1;
    }
    topicMap.set(q.topic, entry);
  }

  const percentage = Math.round((correctCount / totalCount) * 100);
  const masteryLabel =
    percentage >= 80
      ? 'Sangat Menguasai'
      : percentage >= 60
        ? 'Cukup Baik'
        : 'Perlu Pendalaman';

  return {
    correctCount,
    totalCount,
    percentage,
    passed: percentage >= 60,
    masteryLabel,
    topicBreakdown: Array.from(topicMap.entries()).map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
    })),
  };
}

export function computeQuestStatuses(
  quests: QuestDef[],
  currentStatuses: Record<string, QuestStatus>,
  completedObjectiveIds: string[]
): Record<string, QuestStatus> {
  const next: Record<string, QuestStatus> = { ...currentStatuses };

  for (const quest of quests) {
    const status = next[quest.id] ?? 'locked';
    if (status === 'completed') continue;

    if (status === 'active') {
      const allDone = quest.objectives.every((obj) =>
        completedObjectiveIds.includes(obj.id)
      );
      if (allDone && quest.objectives.length > 0) {
        next[quest.id] = 'completed';
      }
      continue;
    }

    if (status === 'locked') {
      if (!quest.prerequisiteQuestId) {
        next[quest.id] = 'available';
      } else if (next[quest.prerequisiteQuestId] === 'completed') {
        next[quest.id] = 'available';
      }
    }
  }

  return next;
}

export function computeCompassDirection(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): {
  angleDeg: number;
  cardinal: 'Utara' | 'Timur Laut' | 'Timur' | 'Tenggara' | 'Selatan' | 'Barat Daya' | 'Barat' | 'Barat Laut';
  distanceTiles: number;
} {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const distanceTiles = Math.round(Math.hypot(dx, dy));
  // 0 deg = North (negative Y), 90 = East (positive X)
  const rad = Math.atan2(dx, -dy);
  const angleDeg = (rad * 180) / Math.PI;
  const normalized = ((angleDeg % 360) + 360) % 360;

  const directions: Array<
    'Utara' | 'Timur Laut' | 'Timur' | 'Tenggara' | 'Selatan' | 'Barat Daya' | 'Barat' | 'Barat Laut'
  > = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];

  const idx = Math.round(normalized / 45) % 8;
  return {
    angleDeg: Math.round(normalized),
    cardinal: directions[idx],
    distanceTiles,
  };
}

export function getDistrictAtTile(tileX: number, tileY: number): DistrictId {
  if (tileY < 11 && tileX >= 14 && tileX <= 33) {
    return 'istana_khalifah';
  }
  if (tileX >= 32 && tileY >= 8 && tileY <= 24) {
    return 'baitul_hikmah';
  }
  if (tileX <= 15 && tileY >= 10 && tileY <= 25) {
    return 'pasar_baghdad';
  }
  if (tileX >= 27 && tileY >= 24) {
    return 'pusat_pendidikan';
  }
  return 'kota_baghdad';
}

export function getDistrictDisplayName(district: DistrictId): string {
  switch (district) {
    case 'kota_baghdad':
      return 'Kota Bundar Baghdad';
    case 'istana_khalifah':
      return 'Istana Khalifah';
    case 'baitul_hikmah':
      return 'Baitul Hikmah';
    case 'pasar_baghdad':
      return 'Pasar Baghdad';
    case 'pusat_pendidikan':
      return 'Pusat Pendidikan & Arsip';
  }
}

export function evaluateEarnedBadges(save: PlayerSaveData, quests: QuestDef[]): string[] {
  const badges = new Set<string>(save.earnedBadgeIds);

  if (save.questStatuses['q_ch1_main'] === 'completed') {
    badges.add('badge_sejarawan_pemula');
  }
  if (save.visitedDistricts.length >= 5) {
    badges.add('badge_penjelajah_baghdad');
  }
  if (
    save.questStatuses['q_ch3_main'] === 'completed' ||
    save.completedActivityIds.includes('act_ch3_scientists')
  ) {
    badges.add('badge_sahabat_baitul_hikmah');
  }
  if (
    save.unlockedEncyclopediaIds.length >= 10 &&
    save.questStatuses['q_ch4_main'] === 'completed'
  ) {
    badges.add('badge_peneliti_peradaban');
  }

  const allMainCompleted = quests
    .filter((q) => q.type === 'main')
    .every((q) => save.questStatuses[q.id] === 'completed');
  const finalQuiz = save.quizScores['chapter_0'];
  if (allMainCompleted && finalQuiz && finalQuiz.total > 0 && finalQuiz.score / finalQuiz.total >= 0.8) {
    badges.add('badge_ahli_abbasiyah');
  }

  return Array.from(badges);
}
