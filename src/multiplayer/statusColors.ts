/** Teacher-facing status palette (shared by 3D labels/beacons, the roster and the legend). */
export type StatusKey = 'online' | 'idle' | 'in_dialogue' | 'in_quiz' | 'in_exam' | 'finished' | 'disconnected';

export const STATUS_COLORS: Record<StatusKey, string> = {
  online: '#22c55e', // hijau  – eksplorasi
  in_dialogue: '#facc15', // kuning – dialog / NPC
  in_exam: '#3b82f6', // biru   – ujian HOTS
  finished: '#a855f7', // ungu   – selesai
  in_quiz: '#38bdf8',
  idle: '#f97316',
  disconnected: '#9ca3af',
};

export const STATUS_LEGEND: Array<{ key: StatusKey; label: string }> = [
  { key: 'online', label: 'Eksplorasi' },
  { key: 'in_dialogue', label: 'Dialog / NPC' },
  { key: 'in_exam', label: 'Ujian HOTS' },
  { key: 'finished', label: 'Selesai' },
];

export const statusColor = (s: StatusKey): string => STATUS_COLORS[s];
