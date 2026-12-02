import { ChevronsRight, FastForward, Sparkles } from 'lucide-react';

export interface CutsceneUiState {
  speaker: string;
  chapterTag: string;
  /** Caption text revealed so far (typewriter). */
  visibleText: string;
  fullText: string;
  black: number;
  flash: number;
  letterbox: number;
  titleCard: number;
  /** 0..1 overall cutscene progress. */
  progress: number;
  isLastBeat: boolean;
}

interface CutsceneOverlayProps {
  ui: CutsceneUiState;
  onSkip: () => void;
  onNext: () => void;
}

/** Cinematic overlay: letterbox bars, fade/flash, title card, typewriter caption and controls. */
export function CutsceneOverlay({ ui, onSkip, onNext }: CutsceneOverlayProps) {
  const barHeight = `${(ui.letterbox * 9).toFixed(2)}vh`;
  const done = ui.visibleText.length >= ui.fullText.length;

  return (
    <>
      {/* Black fade (opening) */}
      {ui.black > 0.005 && (
        <div
          className="fixed inset-0 z-40 pointer-events-none bg-black"
          style={{ opacity: ui.black }}
        />
      )}

      {/* White-out (portal) */}
      {ui.flash > 0.005 && (
        <div
          className="fixed inset-0 z-40 pointer-events-none bg-[#FEF3C7]"
          style={{ opacity: ui.flash }}
        />
      )}

      <div
        data-testid="cutscene-overlay"
        className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between"
      >
        {/* Top letterbox + controls */}
        <div
          className="relative bg-black/95 flex items-end justify-between px-4 sm:px-8 pb-2"
          style={{ height: barHeight, minHeight: ui.letterbox > 0.05 ? '38px' : 0 }}
        >
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-medium text-[#FDE68A] pointer-events-none">
            <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
            <span className="tracking-wide">{ui.chapterTag}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="next-cutscene-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onNext();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B101B] border border-[#D4A853]/50 hover:bg-[#1E293B] text-[11px] sm:text-xs font-semibold text-[#FAF6EE] transition-colors"
            >
              <ChevronsRight className="w-3.5 h-3.5 text-[#5EEAD4]" />
              <span>{ui.isLastBeat ? 'Mulai' : 'Lanjut'}</span>
              <span className="hidden sm:inline text-[10px] text-[#94A3B8]">[Spasi]</span>
            </button>
            <button
              type="button"
              data-testid="skip-cutscene-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkip();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B101B] border border-[#D4A853]/60 hover:bg-[#1E293B] text-[11px] sm:text-xs font-semibold text-[#FAF6EE] transition-colors"
            >
              <FastForward className="w-3.5 h-3.5 text-[#D4A853]" />
              <span>Lewati</span>
              <span className="hidden sm:inline text-[10px] text-[#94A3B8]">[Esc]</span>
            </button>
          </div>
        </div>

        {/* Title card */}
        {ui.titleCard > 0.01 && (
          <div
            className="absolute inset-x-0 top-[28%] flex flex-col items-center text-center px-6 pointer-events-none"
            style={{ opacity: ui.titleCard, transform: `translateY(${(1 - ui.titleCard) * 10}px)` }}
          >
            <p className="font-display text-[11px] sm:text-sm tracking-[0.35em] text-[#D4A853] uppercase">
              Sejarah Kebudayaan Islam · Kelas VIII
            </p>
            <h1 className="mt-2 font-display text-2xl sm:text-5xl font-bold text-[#FFF4D6] drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)]">
              The Golden Age
            </h1>
            <p className="mt-1 text-xs sm:text-base text-[#F5EFE6]/90">
              Jejak Peradaban Dinasti Abbasiyah
            </p>
          </div>
        )}

        {/* Bottom caption + bottom bar */}
        <div className="flex flex-col">
          <div className="max-w-3xl w-full mx-auto px-3 sm:px-0 pb-3">
            <div className="rounded-xl bg-[#0D1422]/93 border border-[#D4A853]/55 px-5 py-3.5 shadow-2xl backdrop-blur-sm">
              <p className="font-display text-xs sm:text-sm font-bold text-[#FBBF24] mb-1">
                {ui.speaker}
              </p>
              <p
                data-testid="cutscene-caption"
                className="text-sm sm:text-base text-[#FAF6EE] leading-relaxed min-h-[3.1em]"
              >
                {ui.visibleText}
                {!done && <span className="inline-block w-[2px] h-[1em] align-[-0.15em] ml-0.5 bg-[#FBBF24] animate-pulse" />}
              </p>
            </div>
          </div>
          <div
            className="relative bg-black/95"
            style={{ height: barHeight, minHeight: ui.letterbox > 0.05 ? '22px' : 0 }}
          >
            <div
              className="absolute left-0 top-0 h-[3px] bg-gradient-to-r from-[#D4A853] to-[#5EEAD4]"
              style={{ width: `${Math.min(100, ui.progress * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
