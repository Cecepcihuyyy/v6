import { useState } from 'react';
import { Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../multiplayer/protocol';

interface Props {
  entries: LeaderboardEntry[];
  meId: string | null;
  /** HUD mini version: top 5 only, no breakdown. */
  compact?: boolean;
  className?: string;
}

export function LeaderboardPanel({ entries, meId, compact = false, className = '' }: Props) {
  const rows = [...entries].sort((a, b) => a.rank - b.rank || a.submittedAtMs - b.submittedAtMs).slice(0, compact ? 5 : 20);
  return (
    <aside
      data-testid={compact ? 'leaderboard-hud' : 'leaderboard-panel'}
      className={`pointer-events-auto rounded-xl border border-[#D4A853]/50 bg-[#0B101B]/90 p-3 text-[#F5ECD7] shadow-xl ${className}`}
    >
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#FDE68A]">
        <Trophy className="h-4 w-4" /> Peringkat Live
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs italic text-[#9fb3c8]">Menunggu jawaban pertama…</p>
      ) : (
        <ol className="space-y-1 text-xs">
          {rows.map((e) => (
            <li key={e.id} className={`flex items-center gap-2 rounded px-2 py-1 ${e.id === meId ? 'bg-[#14B8A6]/20 ring-1 ring-[#14B8A6]' : 'bg-white/5'}`}>
              <span className="w-5 text-right font-bold text-[#FBBF24]">{e.rank}</span>
              <span className="flex-1 truncate">{e.name}</span>
              {!compact && <span className="text-[#9fb3c8]">Q{e.quest} H{e.hots} K{e.speed}</span>}
              <span className="font-bold text-[#5eead4]">{e.total}</span>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

/** Leaderboard that starts collapsed on phones so it never covers the 3D view / joystick. */
export function CollapsibleLeaderboard(props: Props) {
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 640);
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <button
        type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-[#D4A853]/60 bg-[#0B101B]/90 px-3 py-2 text-xs font-bold text-[#FDE68A]"
      >
        <Trophy className="h-4 w-4" /> {open ? 'Sembunyikan' : 'Peringkat'}
      </button>
      {open && <LeaderboardPanel {...props} className={`max-h-[55dvh] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto ${props.className ?? ''}`} />}
    </div>
  );
}
