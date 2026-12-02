import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, FastForward, History, Play, Pause, X } from 'lucide-react';
import { CHARACTERS } from '../../data/characters';
import { DialogueManager, type DialogueSnapshot } from '../../dialogue/DialogueManager';
import type { DistrictId, PlayerAvatarGender } from '../../types/game';
import { CharacterPortrait2D } from './CharacterPortrait2D';
// Imported so Vite bundles them: '/src/...' URLs only work in `npm run dev`, not on Vercel/Netlify.
import bgKota from '../../assets/images/title_bg_1794791442295.jpg';
import bgIstana from '../../assets/images/bg_istana_khalifah_1794791442848.jpg';
import bgBaitulHikmah from '../../assets/images/bg_baitul_hikmah_1794791442908.jpg';
import bgPasar from '../../assets/images/bg_pasar_baghdad_1794791442249.jpg';

const BACKGROUND_IMAGES: Record<DistrictId, string> = {
  kota_baghdad: bgKota,
  istana_khalifah: bgIstana,
  baitul_hikmah: bgBaitulHikmah,
  pasar_baghdad: bgPasar,
  pusat_pendidikan: bgBaitulHikmah,
};

interface DialogueOverlayProps {
  playerGender?: PlayerAvatarGender;
  playerName?: string;
}

export function DialogueOverlay({
  playerGender = 'boy',
  playerName,
}: DialogueOverlayProps) {
  const [snap, setSnap] = useState<DialogueSnapshot>(() => DialogueManager.getSnapshot());
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    return DialogueManager.subscribe(setSnap);
  }, []);

  useEffect(() => {
    if (!snap.isActive) {
      setHistoryOpen(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (!historyOpen && snap.choices.length === 0) {
          e.preventDefault();
          DialogueManager.next();
        }
      } else if (e.key === 'Escape') {
        if (historyOpen) {
          e.preventDefault();
          setHistoryOpen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snap.isActive, snap.choices.length, historyOpen]);

  if (!snap.isActive) return null;

  const baseChar = CHARACTERS[snap.activeSpeaker] ?? CHARACTERS.al_khawarizmi;
  const activeChar =
    snap.activeSpeaker !== 'player' && snap.customNpcProfile
      ? { ...baseChar, name: snap.customNpcProfile.name, role: snap.customNpcProfile.role }
      : baseChar;
  const bgUrl = BACKGROUND_IMAGES[snap.background];

  return (
    <div
      data-testid="dialogue-overlay"
      className="fixed inset-0 z-40 flex flex-col justify-end overflow-hidden"
    >
      {/* Dimmed scenic illustration backdrop keeping game context atmospheric */}
      <div className="absolute inset-0 bg-[#070B14]/80">
        <img
          src={bgUrl}
          alt={snap.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-[#070B14]/70" />
      </div>

      {/* Top scene header */}
      <div className="relative z-20 flex items-center justify-between px-4 sm:px-8 pt-3 sm:pt-5">
        <div className="bg-[#0B101B]/85 border border-[#D4A853]/35 rounded-lg px-3.5 py-1.5">
          <p className="font-display text-xs sm:text-sm text-[#FDE68A] tracking-wide">
            {snap.title}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 text-xs font-medium text-[#F5EFE6] hover:border-[#D4A853] transition-colors whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5 text-[#D4A853]" />
            <span>Riwayat</span>
          </button>
          <button
            type="button"
            onClick={() => DialogueManager.toggleAuto()}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              snap.autoMode
                ? 'bg-[#D4A853] text-[#0B101B] border-[#D4A853]'
                : 'bg-[#0B101B]/90 border-[#D4A853]/35 text-[#F5EFE6] hover:border-[#D4A853]'
            }`}
          >
            {snap.autoMode ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[#D4A853]" />}
            <span>Auto</span>
          </button>
          <button
            type="button"
            onClick={() => DialogueManager.skip()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 text-xs font-medium text-[#F5EFE6] hover:border-[#D4A853] transition-colors whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5 text-[#D4A853]" />
            <span>Lewati</span>
          </button>
        </div>
      </div>

      {/* 2D Character Stage (Left = Player, Right = NPC) */}
      <div className="relative z-10 flex-1 flex items-end justify-between max-w-5xl w-full mx-auto px-3 sm:px-10 pb-1 pointer-events-none">
        <CharacterPortrait2D
          characterId={snap.leftSpeaker}
          side="left"
          isSpeaking={snap.activeSpeaker === snap.leftSpeaker}
          expression={snap.leftExpression}
          mouthFrame={snap.leftMouthFrame}
          playerGender={playerGender}
        />
        <CharacterPortrait2D
          characterId={snap.rightSpeaker}
          side="right"
          isSpeaking={snap.activeSpeaker === snap.rightSpeaker}
          expression={snap.rightExpression}
          mouthFrame={snap.rightMouthFrame}
          playerGender={playerGender}
          customProfile={snap.customNpcProfile}
        />
      </div>

      {/* Dialogue Box & Choices */}
      <div className="relative z-30 w-full max-w-4xl mx-auto px-3 sm:px-6 pb-4 sm:pb-6">
        {snap.choices.length > 0 && (
          <div className="mb-3 flex flex-col gap-2">
            {snap.choices.map((choice, idx) => (
              <button
                key={`${choice.label}_${idx}`}
                type="button"
                onClick={() => DialogueManager.selectChoice(idx)}
                className="w-full text-left px-4 py-2.5 rounded-lg bg-[#11192A]/95 border border-[#D4A853]/55 hover:bg-[#1E2A42] hover:border-[#FBBF24] text-sm font-medium text-[#F5EFE6] flex items-center justify-between transition-colors shadow-lg"
              >
                <span>{choice.label}</span>
                <ChevronRight className="w-4 h-4 text-[#D4A853] shrink-0" />
              </button>
            ))}
          </div>
        )}

        <div
          onClick={() => {
            if (snap.choices.length === 0) DialogueManager.next();
          }}
          role="button"
          tabIndex={0}
          aria-label="Lanjutkan dialog"
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && snap.choices.length === 0) {
              e.preventDefault();
              DialogueManager.next();
            }
          }}
          className="cursor-pointer rounded-xl bg-[#0D1422]/95 border border-[#D4A853]/55 shadow-[0_12px_40px_rgba(0,0,0,0.75)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-[#D4A853]/20">
            <div className="flex items-center gap-2.5">
              <span className="font-display text-sm sm:text-base font-bold text-[#FBBF24]">
                {snap.activeSpeaker === 'player' && playerName
                  ? playerName
                  : activeChar.name}
              </span>
              <span aria-hidden="true" className="text-[#94A3B8]">
                ·
              </span>
              <span className="text-xs text-[#CBD5E1]">{activeChar.role}</span>
            </div>

            {snap.isHistoricalReconstruction && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
                <BookOpen className="w-3 h-3 text-[#14B8A6]" />
                Rekonstruksi Dialog Edukatif
              </span>
            )}
          </div>

          <p
            data-testid="dialogue-text"
            className="text-sm sm:text-base leading-relaxed text-[#F5EFE6] min-h-[3.5rem]"
          >
            {snap.visibleText}
          </p>

          <div className="mt-3 flex items-center justify-between text-xs text-[#94A3B8]">
            <span className="font-mono-num">
              Baris {snap.lineIndex + 1} / {snap.totalLines}
            </span>

            {snap.choices.length === 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  DialogueManager.next();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4A853] text-[#0B101B] font-semibold hover:bg-[#E5BA66] transition-colors"
              >
                <span>{snap.isTyping ? 'Selesaikan Teks' : 'Lanjut'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dialogue History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#D4A853]/25">
              <h2 className="font-display text-base font-bold text-[#FDE68A]">
                Riwayat Percakapan
              </h2>
              <button
                type="button"
                aria-label="Tutup riwayat percakapan"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto abbasid-scroll p-5 space-y-3">
              {snap.history.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">Belum ada riwayat percakapan.</p>
              ) : (
                snap.history.map((item) => (
                  <div
                    key={item.id}
                    className="pb-3 border-b border-white/10 last:border-b-0"
                  >
                    <p className="text-xs font-semibold text-[#FBBF24] mb-1">
                      {item.speakerName}
                    </p>
                    <p className="text-sm text-[#E2E8F0] leading-relaxed">{item.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
