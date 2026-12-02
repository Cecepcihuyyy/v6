import { useState } from 'react';
import { Download, Eye, LogOut, Pause, Play, Plane, Trophy, DoorOpen } from 'lucide-react';
import type { GameEngineApi } from '../game3d/core/GameEngine';
import type { ClassSessionState } from './useClassSession';
import { LeaderboardPanel } from './LeaderboardPanel';
import { TeacherTouchPad, useTouchViewport } from './ClassTouchControls';
import type { Activity, SpaceId } from '../multiplayer/protocol';
import { activityToStatus } from '../multiplayer/remoteMapping';
import { STATUS_COLORS, STATUS_LEGEND } from '../multiplayer/statusColors';

interface Props {
  state: ClassSessionState;
  getEngine: () => GameEngineApi | null;
  onStart: () => void;
  onEnd: () => void;
  onFreeze: (frozen: boolean) => void;
  onForceExam: (studentId?: string) => void;
  onExportCsv: () => void;
  onViewSpace: (s: SpaceId) => void;
  onLeave: () => void;
}

const ACT: Record<Activity, string> = {
  LOBBY: 'Lobby', EXPLORING: 'Menjelajah', DIALOGUE: 'Dialog', QUEST_DONE: 'Quest selesai', EXAM: 'Ujian', FINISHED: 'Selesai',
};
const SPACES: Array<[SpaceId, string]> = [['LOBBY', 'Lobby'], ['BAGHDAD', 'Kota Baghdad'], ['EXAM', 'Ruang Ujian']];
const btn = 'rounded-lg border border-[#2a3750] bg-[#111a2b] px-2.5 py-1.5 text-xs hover:border-[#D4A853] disabled:opacity-40';

export function TeacherDashboard({ state, getEngine, onStart, onEnd, onFreeze, onForceExam, onExportCsv, onViewSpace, onLeave }: Props) {
  const [showBoard, setShowBoard] = useState(true);
  // Phones: only one side panel at a time so the 3D view stays visible.
  const [mobilePanel, setMobilePanel] = useState<'roster' | 'board' | null>(null);
  const touch = useTouchViewport();
  const snap = state.snapshot;
  const players = snap?.players ?? [];
  const phase = snap?.phase;
  const lobby = phase === 'LOBBY';
  const running = phase === 'CUTSCENE' || phase === 'ADVENTURE';
  const frozen = !!snap && snap.frozenAt !== null;
  const drone = () => getEngine()?.drone;

  // Click a name: switch to that student's space, then lock the drone on them (avatars appear on the next pose packet).
  const follow = (id: string, space: SpaceId) => {
    if (state.viewSpace !== space) onViewSpace(space);
    const tryFollow = (left: number) => {
      if (drone()?.followStudent(id) || left <= 0) return;
      window.setTimeout(() => tryFollow(left - 1), 150);
    };
    window.setTimeout(() => tryFollow(6), 150);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-3 text-[#F5ECD7]" data-testid="teacher-dashboard">
      <header className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-[#D4A853]/60 bg-[#0B101B]/92 px-4 py-2">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[#9fb3c8]">Kode Kelas</p>
          <p className="font-mono text-2xl font-bold tracking-[0.3em] text-[#FDE68A]">{snap?.code ?? '······'}</p>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs">Tahap: {phase ?? '-'}</span>
        {frozen && <span className="rounded-full bg-amber-500/30 px-3 py-1 text-xs font-bold text-amber-200">KELAS DIJEDA</span>}
        {!state.connected && <span className="text-xs text-red-300">Terputus…</span>}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {lobby && (
            <button onClick={onStart} disabled={players.length === 0}
              className="flex items-center gap-2 rounded-lg bg-[#D4A853] px-4 py-2 text-sm font-bold text-[#0B101B] disabled:opacity-40">
              <Play className="h-4 w-4" /> Mulai Cutscene Teleport
            </button>
          )}
          {phase && phase !== 'ENDED' && (
            <button onClick={() => onFreeze(!frozen)} aria-pressed={frozen}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${frozen ? 'border-amber-400 bg-amber-500/20' : 'border-[#2a3750] bg-[#111a2b]'}`}>
              {frozen ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {frozen ? 'Lanjutkan Semua Siswa' : 'Pause / Freeze Semua Siswa'}
            </button>
          )}
          {running && (
            <button onClick={() => { if (window.confirm('Paksa semua siswa yang belum selesai masuk ke Ruang Ujian? Quest yang belum selesai dihitung apa adanya.')) onForceExam(); }}
              disabled={frozen} className="flex items-center gap-1.5 rounded-lg border border-[#3b82f6] bg-[#3b82f6]/15 px-3 py-2 text-xs font-semibold disabled:opacity-40">
              <DoorOpen className="h-3.5 w-3.5" /> Paksa Masuk Ruang Ujian
            </button>
          )}
          <button onClick={() => { if (window.innerWidth < 640) setMobilePanel((p) => (p === 'board' ? null : 'board')); else setShowBoard((v) => !v); }} aria-pressed={showBoard} className={btn}><Trophy className="mr-1 inline h-3.5 w-3.5" />Leaderboard</button>
          <button onClick={onExportCsv} className={btn}><Download className="mr-1 inline h-3.5 w-3.5" />Export CSV</button>
          {phase && phase !== 'ENDED' && (
            <button onClick={() => { if (window.confirm('Akhiri sesi kelas untuk semua siswa?')) onEnd(); }} className={btn}>Akhiri Sesi</button>
          )}
          <button onClick={onLeave} className={btn} aria-label="Keluar"><LogOut className="h-3.5 w-3.5" /></button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 items-stretch justify-between gap-3 py-3">
        <section className={`pointer-events-auto w-80 max-w-full overflow-y-auto rounded-xl sm:max-w-[48vw] sm:block ${mobilePanel === 'roster' ? 'block' : 'hidden'} border border-[#2a3750] bg-[#0B101B]/92 p-3`}>
          <h3 className="mb-2 text-sm font-bold text-[#FDE68A]">Siswa ({players.length})</h3>
          {players.length === 0 && <p className="text-xs italic text-[#9fb3c8]">Belum ada siswa. Bagikan kode kelas.</p>}
          <ul className="space-y-1 text-xs">
            {players.map((p) => {
              const color = STATUS_COLORS[activityToStatus(p.activity, p.connected)];
              const canForce = running && p.connected && p.space !== 'EXAM' && p.total === null;
              return (
                <li key={p.id} className="flex items-center gap-1">
                  <button
                    onClick={() => follow(p.id, p.space === 'CUTSCENE' ? 'BAGHDAD' : p.space)}
                    disabled={!p.connected || p.space === 'CUTSCENE'}
                    title="Arahkan drone ke siswa ini"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded bg-white/5 px-2 py-1.5 text-left hover:bg-white/10 disabled:opacity-50"
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
                    <span className="flex-1 truncate font-semibold">{p.name}</span>
                    <span className="text-[#9fb3c8]">{p.space === 'CUTSCENE' ? 'Cutscene' : ACT[p.activity]}</span>
                    <span className="w-8 text-right text-[#5eead4]">{p.total ?? `${p.questsDone}/${snap?.config.requiredQuestIds.length ?? 0}`}</span>
                  </button>
                  {canForce && (
                    <button onClick={() => onForceExam(p.id)} disabled={frozen} title="Paksa siswa ini ke ruang ujian" className={`${btn} !px-1.5`}>
                      <DoorOpen className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Phones: joystick + up/down for the drone live in the free middle area. */}
        {touch && mobilePanel === null && (
          <div className="pointer-events-none flex flex-1 items-end"><TeacherTouchPad getEngine={getEngine} /></div>
        )}

        {showBoard && (
          <LeaderboardPanel entries={state.leaderboard} meId={null}
            className={`w-72 max-w-full self-start overflow-y-auto sm:max-w-[40vw] sm:block ${mobilePanel === 'board' ? 'block' : 'hidden'}`} />
        )}
      </div>

      <footer className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-[#2a3750] bg-[#0B101B]/92 px-3 py-2 text-xs">
        <button className={`${btn} sm:hidden`} onClick={() => setMobilePanel((p) => (p === 'roster' ? null : 'roster'))} aria-pressed={mobilePanel === 'roster'}>
          Siswa ({players.length})
        </button>
        <Eye className="h-4 w-4 text-[#9fb3c8]" /> Lihat:
        {SPACES.map(([id, label]) => (
          <button key={id} onClick={() => onViewSpace(id)} aria-pressed={state.viewSpace === id}
            className={`${btn} ${state.viewSpace === id ? '!border-[#D4A853] bg-[#D4A853]/20' : ''}`}>{label}</button>
        ))}
        <span className="mx-2 h-4 w-px bg-white/20" />
        <Plane className="h-4 w-4 text-[#9fb3c8]" /> Drone:
        <button className={btn} onClick={() => drone()?.setMode('free')}>Bebas<span className="hidden md:inline"> (WASD, Spasi/Shift)</span></button>
        <button className={btn} onClick={() => drone()?.setMode('overview')}>Burung (Overview)</button>
        <button className={btn} onClick={() => drone()?.cycleTarget(-1)}>◀ Siswa</button>
        <button className={btn} onClick={() => drone()?.cycleTarget(1)}>Siswa ▶</button>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:ml-auto" aria-label="Legenda warna">
          {STATUS_LEGEND.map((l) => (
            <span key={l.key} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[l.key] }} />{l.label}</span>
          ))}
        </span>
      </footer>
    </div>
  );
}
