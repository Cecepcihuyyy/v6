export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayerAvatarGender = 'boy' | 'girl';

export type DistrictId =
  | 'kota_baghdad'
  | 'istana_khalifah'
  | 'baitul_hikmah'
  | 'pasar_baghdad'
  | 'pusat_pendidikan';

export type ExpressionType = 'normal' | 'happy' | 'sad' | 'angry' | 'surprised';

export type MouthFrame = 'idle' | 'talk1' | 'talk2';

export type CharacterId =
  | 'player'
  | 'al_yaqubi'
  | 'wazir_fadl'
  | 'al_khawarizmi'
  | 'ibnu_sina'
  | 'ar_razi'
  | 'al_kindi'
  | 'al_farghani'
  | 'zayd_merchant'
  | 'ustadzah_salma'
  | 'ibn_kathir';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  era: string;
  district: DistrictId;
  x: number; // Tile X in world
  y: number; // Tile Y in world
  primaryColor: string;
  accentColor: string;
  turbanColor: string;
  skinTone: string;
  hasBeard: boolean;
  isFemale?: boolean;
  defaultDialogueId: string;
  greetingHint: string;
}

export interface DialogueChoice {
  label: string;
  nextSceneId?: string;
  jumpToIndex?: number;
  xpReward?: number;
  coinReward?: number;
  unlockEncyclopediaId?: string;
  triggerQuestId?: string;
  advanceQuestId?: string;
  openActivityId?: string;
  openQuizChapter?: number;
  responseNote?: string;
}

export interface DialogueLine {
  speaker: CharacterId;
  expression: ExpressionType;
  text: string;
  isHistoricalReconstruction?: boolean;
  sfx?: 'chime' | 'scroll' | 'alert';
  choices?: DialogueChoice[];
  onCompleteEvent?: {
    xpReward?: number;
    coinReward?: number;
    unlockEncyclopediaId?: string;
    triggerQuestId?: string;
    advanceQuestId?: string;
    completeObjectiveId?: string;
    openActivityId?: string;
    openQuizChapter?: number;
  };
}

export interface CustomNpcPortraitProfile {
  name: string;
  role: string;
  primaryColor: string;
  accentColor: string;
  turbanColor: string;
  skinTone: string;
  hasBeard: boolean;
  isFemale?: boolean;
}

export interface DialogueSceneData {
  scene_id: string;
  title: string;
  background: DistrictId;
  leftSpeaker: CharacterId;
  rightSpeaker: CharacterId;
  customNpcProfile?: CustomNpcPortraitProfile;
  dialogues: DialogueLine[];
}

export interface DialogueHistoryEntry {
  id: string;
  speakerId: CharacterId;
  speakerName: string;
  text: string;
  timestamp: number;
}

export type QuestType = 'main' | 'side';
export type QuestStatus = 'locked' | 'available' | 'active' | 'completed';

export interface QuestObjective {
  id: string;
  description: string;
  targetType: 'talk' | 'collect' | 'visit' | 'activity' | 'quiz';
  targetId: string;
  district: DistrictId;
  targetX: number;
  targetY: number;
  completed: boolean;
}

export interface QuestDef {
  id: string;
  chapter: number;
  type: QuestType;
  title: string;
  description: string;
  giverNpcId: CharacterId;
  district: DistrictId;
  prerequisiteQuestId?: string;
  objectives: QuestObjective[];
  rewards: {
    xp: number;
    coins: number;
    badgeId?: string;
    unlockEncyclopediaIds?: string[];
  };
}

export interface ChapterDef {
  number: number;
  title: string;
  subtitle: string;
  eraLabel: string;
  mainQuestId: string;
  district: DistrictId;
  summaryPoints: string[];
  ibrah: string;
  activityId: string;
}

export type ActivityType = 'timeline' | 'matching' | 'drag_category' | 'cause_effect';

export interface ActivityPairItem {
  id: string;
  left: string;
  right: string;
  explanation: string;
}

export interface TimelineItem {
  id: string;
  year: string;
  title: string;
  detail: string;
  orderIndex: number;
}

export interface CategoryDragItem {
  id: string;
  label: string;
  category: string;
  explanation: string;
}

export interface MiniGameActivity {
  id: string;
  chapter: number;
  title: string;
  instruction: string;
  type: ActivityType;
  xpReward: number;
  coinReward: number;
  timelineItems?: TimelineItem[];
  matchingPairs?: ActivityPairItem[];
  categories?: string[];
  dragItems?: CategoryDragItem[];
}

export interface QuizQuestion {
  id: string;
  chapter: number; // 1..5, or 0 for final comprehensive exam
  difficulty: 'dasar' | 'menengah' | 'analisis';
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface EncyclopediaEntry {
  id: string;
  category: 'Sejarah Berdiri' | 'Khalifah' | 'Ilmuwan Muslim' | 'Peradaban' | 'Kemunduran';
  title: string;
  period: string;
  summary: string;
  keyFacts: string[];
  historicalNote: string;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  criterion: string;
}

export interface AudioSettings {
  muted: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  textSpeed: 'slow' | 'normal' | 'fast';
  showTouchControls: 'auto' | 'always' | 'off';
}

export interface PlayerSaveData {
  version: number;
  playerName: string;
  playerGender: PlayerAvatarGender;
  xp: number;
  coins: number;
  playerX: number;
  playerY: number;
  visitedDistricts: DistrictId[];
  questStatuses: Record<string, QuestStatus>;
  completedObjectiveIds: string[];
  collectedRelicIds: string[];
  completedActivityIds: string[];
  quizScores: Record<string, { score: number; total: number; masteryLabel: string }>;
  unlockedEncyclopediaIds: string[];
  earnedBadgeIds: string[];
  settings: AudioSettings;
  lastSavedAt: number;
}
