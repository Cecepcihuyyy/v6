import type { PlayerAvatarGender, PlayerSaveData } from '../types/game';
import { QUESTS } from '../data/quests';

const SAVE_KEY = 'golden_age_abbasiyah_save_v1';

export function createInitialSave(
  playerName = 'Tariq',
  playerGender: PlayerAvatarGender = 'boy'
): PlayerSaveData {
  const questStatuses: PlayerSaveData['questStatuses'] = {};
  for (const q of QUESTS) {
    if (q.id === 'q_ch1_main') {
      questStatuses[q.id] = 'active';
    } else if (!q.prerequisiteQuestId && q.type === 'side') {
      questStatuses[q.id] = 'available';
    } else {
      questStatuses[q.id] = 'locked';
    }
  }

  return {
    version: 1,
    playerName,
    playerGender,
    xp: 0,
    coins: 20,
    playerX: 24,
    playerY: 19,
    visitedDistricts: ['kota_baghdad'],
    questStatuses,
    completedObjectiveIds: [],
    collectedRelicIds: [],
    completedActivityIds: [],
    quizScores: {},
    unlockedEncyclopediaIds: ['enc_berdiri_abbasiyah'],
    earnedBadgeIds: [],
    settings: {
      muted: false,
      bgmVolume: 0.35,
      sfxVolume: 0.65,
      textSpeed: 'normal',
      showTouchControls: 'auto',
    },
    lastSavedAt: Date.now(),
  };
}

export const SaveManager = {
  hasSavedGame(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      return Boolean(raw);
    } catch {
      return false;
    }
  },

  load(): PlayerSaveData | null {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
      const gender: PlayerAvatarGender =
        parsed.playerGender === 'girl' ? 'girl' : 'boy';
      const base = createInitialSave(
        parsed.playerName || (gender === 'girl' ? 'Aisyah' : 'Tariq'),
        gender
      );
      return {
        ...base,
        ...parsed,
        playerGender: gender,
        questStatuses: { ...base.questStatuses, ...(parsed.questStatuses ?? {}) },
        settings: { ...base.settings, ...(parsed.settings ?? {}) },
      };
    } catch {
      return null;
    }
  },

  save(data: PlayerSaveData): void {
    try {
      const payload: PlayerSaveData = {
        ...data,
        lastSavedAt: Date.now(),
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors cleanly
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
  },
};
