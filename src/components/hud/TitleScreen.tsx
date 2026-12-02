import { useEffect } from 'react';
import { GraduationCap, Play, RotateCcw, Settings, Users } from 'lucide-react';
// Imported (not a '/src/...' URL) so Vite bundles it: '/src' does not exist after `npm run build`.
import titleBg from '../../assets/images/title_bg_1794791442295.jpg';

interface TitleScreenProps {
  hasSave: boolean;
  modalOpen?: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
  /** Multiplayer Kelas (optional): join with a 6-digit class code / open the teacher console. */
  onJoinClass?: () => void;
  onTeacherMode?: () => void;
}

export function TitleScreen({
  hasSave,
  modalOpen = false,
  onContinue,
  onNewGame,
  onOpenSettings,
  onJoinClass,
  onTeacherMode,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSave) {
          onContinue();
        } else {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSave, modalOpen, onContinue, onNewGame]);

  return (
    <div
      data-testid="title-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0B101B]"
    >
      {/* Illustrated Key-Art Backdrop */}
      <img
        src={titleBg}
        alt="Kota Bundar Baghdad pada masa Keemasan Dinasti Abbasiyah"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover"
      />
      {/* Measured scrim over left negative space for high contrast typography */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/92 via-[#070B14]/65 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/90 via-transparent to-[#070B14]/40" />

      {/* Main Content anchored in left negative space */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-16">
        <div className="max-w-xl space-y-6">
          {/* Bespoke Inline SVG Abbasid Astrolabe Emblem */}
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 64 64"
              className="w-12 h-12 shrink-0 text-[#D4A853]"
              aria-hidden="true"
            >
              <circle cx="32" cy="34" r="24" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="32" cy="34" r="18" fill="none" stroke="#14B8A6" strokeWidth="1.5" strokeDasharray="3 3" />
              <polygon
                points="32,14 37,29 52,34 37,39 32,54 27,39 12,34 27,29"
                fill="rgba(212,168,83,0.18)"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="32" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <div className="text-xs tracking-widest uppercase text-[#D4A853] font-medium">
              Petualangan Sejarah Kebudayaan Islam · MTs VIII
            </div>
          </div>

          <h1
            className="font-display text-3xl sm:text-5xl font-bold leading-tight text-[#FAF6EE]"
            style={{ textWrap: 'balance' }}
          >
            The Golden Age: Jejak Peradaban Dinasti Abbasiyah
          </h1>

          <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-lg">
            Jelajahi Kota Bundar Baghdad, temui para ilmuwan Baitul Hikmah, selesaikan misi sejarah dari tahun 750 M hingga 1258 M, dan taklukkan tantangan pembelajaran interaktif.
          </p>

          {/* <= 3 focused menu actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {hasSave ? (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm sm:text-base shadow-lg transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Lanjutkan Petualangan</span>
                </button>
                <button
                  type="button"
                  onClick={onNewGame}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#151F33]/90 border border-[#D4A853]/45 hover:border-[#D4A853] text-[#F5EFE6] font-medium text-sm transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 text-[#D4A853]" />
                  <span>Permainan Baru</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onNewGame}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm sm:text-base shadow-lg transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Mulai Petualangan</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#151F33]/90 border border-white/15 hover:border-[#D4A853]/60 text-[#E2E8F0] font-medium text-sm transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-[#D4A853]" />
              <span>Pengaturan</span>
            </button>
          </div>

          {(onJoinClass || onTeacherMode) && (
            <div className="flex flex-wrap items-center gap-3">
              {onJoinClass && (
                <button
                  type="button"
                  data-testid="join-class"
                  onClick={onJoinClass}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#14B8A6]/90 hover:bg-[#14B8A6] text-[#06201d] font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4" />
                  <span>Masuk Kelas</span>
                </button>
              )}
              {onTeacherMode && (
                <button
                  type="button"
                  data-testid="teacher-mode"
                  onClick={onTeacherMode}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#151F33]/90 border border-[#14B8A6]/50 hover:border-[#14B8A6] text-[#E2E8F0] font-medium text-sm transition-colors whitespace-nowrap"
                >
                  <GraduationCap className="w-4 h-4 text-[#14B8A6]" />
                  <span>Mode Guru</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Single flat control hint line in bottom safe margin */}
      <div className="relative z-10 px-6 sm:px-12 lg:px-16 pb-5 text-xs text-[#94A3B8]">
        WASD / Panah Gerak · E Interaksi · Spasi / Enter Lanjut Dialog · ESC Menu Jeda
      </div>
    </div>
  );
}
