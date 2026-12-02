/** CSV export of class results. Names are user-supplied, so cells that could run as spreadsheet formulas are neutralised. */
export interface ResultRow {
  rank: number | null;
  name: string;
  avatar: string;
  questsDone: number;
  questsRequired: number;
  quest: number | null;
  hots: number | null;
  speed: number | null;
  total: number | null;
  tabSwitches: number | null;
  submittedAtIso: string | null;
  status: string;
}

const HEADER = ['Peringkat', 'Nama', 'Avatar', 'Quest selesai', 'Skor Quest', 'Skor HOTS', 'Skor Kecepatan', 'Nilai Akhir', 'Pindah Tab', 'Waktu Kirim', 'Status'];

export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildResultsCsv(rows: ResultRow[]): string {
  const lines = [HEADER.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push([
      r.rank, r.name, r.avatar, `${r.questsDone}/${r.questsRequired}`, r.quest, r.hots, r.speed, r.total,
      r.tabSwitches, r.submittedAtIso, r.status,
    ].map(csvCell).join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`; // BOM so Excel reads UTF-8 names correctly
}
