import { Award, Play, RotateCcw, Settings, UserCog, Volume2, VolumeX, X } from 'lucide-react';
import type { AudioSettings, PlayerSaveData } from '../../types/game';

interface PauseModalProps {
  onResume: () => void;
  onEditCharacter: () => void;
  onOpenSettings: () => void;
  onReturnToTitle: () => void;
}

export function PauseModal({
  onResume,
  onEditCharacter,
  onOpenSettings,
  onReturnToTitle,
}: PauseModalProps) {
  return (
    <div
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl p-6 space-y-5">
        <div className="text-center space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#D4A853]">
            Menu Permainan
          </p>
          <h2 className="font-display text-2xl font-bold text-[#FAF6EE]">
            Permainan Dijeda
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Progresmu tersimpan otomatis di peramban.
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Lanjutkan Permainan</span>
          </button>

          <button
            type="button"
            data-testid="edit-character-btn"
            onClick={onEditCharacter}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#182235] border border-white/15 hover:border-[#D4A853] text-[#FAF6EE] font-medium text-sm transition-colors"
          >
            <UserCog className="w-4 h-4 text-[#5EEAD4]" />
            <span>Ubah Karakter &amp; Nama</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#182235] border border-white/15 hover:border-[#D4A853] text-[#FAF6EE] font-medium text-sm transition-colors"
          >
            <Settings className="w-4 h-4 text-[#D4A853]" />
            <span>Pengaturan Audio &amp; Teks</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0B101B] border border-white/15 hover:border-white/35 text-[#CBD5E1] font-medium text-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Kembali ke Layar Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  settings: AudioSettings;
  onUpdate: (next: AudioSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <h2 className="font-display text-lg font-bold text-[#FAF6EE]">
            Pengaturan Permainan
          </h2>
          <button
            type="button"
            aria-label="Tutup pengaturan"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm">
          {/* Mute */}
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#FAF6EE]">Status Suara</span>
            <button
              type="button"
              onClick={() => onUpdate({ ...settings, muted: !settings.muted })}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                settings.muted
                  ? 'bg-[#1E293B] border-white/15 text-[#94A3B8]'
                  : 'bg-[#14B8A6]/20 border-[#14B8A6] text-[#5EEAD4]'
              }`}
            >
              {settings.muted ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span>Bisukan</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Aktif</span>
                </>
              )}
            </button>
          </div>

          {/* BGM Volume */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
              <label htmlFor="bgm-vol">Volume Musik Latar</label>
              <span className="font-mono-num">{Math.round(settings.bgmVolume * 100)}%</span>
            </div>
            <input
              id="bgm-vol"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.bgmVolume * 100)}
              onChange={(e) =>
                onUpdate({ ...settings, bgmVolume: Number(e.target.value) / 100 })
              }
              className="w-full accent-[#D4A853]"
            />
          </div>

          {/* SFX Volume */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
              <label htmlFor="sfx-vol">Volume Efek Suara</label>
              <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              id="sfx-vol"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) =>
                onUpdate({ ...settings, sfxVolume: Number(e.target.value) / 100 })
              }
              className="w-full accent-[#D4A853]"
            />
          </div>

          {/* Text Speed */}
          <div className="space-y-2">
            <span className="block text-xs text-[#CBD5E1]">Kecepatan Teks Dialog</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'slow', label: 'Lambat' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'fast', label: 'Cepat' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, textSpeed: opt.id })}
                  className={`py-2 rounded-lg text-xs font-medium border ${
                    settings.textSpeed === opt.id
                      ? 'bg-[#D4A853] text-[#0B101B] border-[#D4A853] font-semibold'
                      : 'bg-[#182235] text-[#CBD5E1] border-white/15'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Virtual Controls */}
          <div className="space-y-2">
            <span className="block text-xs text-[#CBD5E1]">Kontrol Joystick Virtual</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', label: 'Otomatis' },
                  { id: 'always', label: 'Tampilkan' },
                  { id: 'off', label: 'Sembunyikan' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, showTouchControls: opt.id })}
                  className={`py-2 rounded-lg text-xs font-medium border ${
                    settings.showTouchControls === opt.id
                      ? 'bg-[#D4A853] text-[#0B101B] border-[#D4A853] font-semibold'
                      : 'bg-[#182235] text-[#CBD5E1] border-white/15'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#D4A853]/25 bg-[#0B101B] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm"
          >
            Simpan & Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  save: PlayerSaveData;
  onContinueExploring: () => void;
  onPlayAgain: () => void;
}

export function VictoryModal({
  save,
  onContinueExploring,
  onPlayAgain,
}: VictoryModalProps) {
  const finalScore = save.quizScores['chapter_0'];
  return (
    <div
      data-testid="victory-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#0F172A] border border-[#D4A853] shadow-2xl p-6 text-center space-y-5">
        <Award className="w-12 h-12 text-[#FBBF24] mx-auto" />
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-widest text-[#5EEAD4]">
            Petualangan Sejarah Selesai
          </p>
          <h2 className="font-display text-2xl font-bold text-[#FAF6EE]">
            Penjaga Ilmu Dinasti Abbasiyah
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Selamat! Kamu telah menuntaskan seluruh 5 Chapter Sejarah Dinasti Abbasiyah dan menyelesaikan Evaluasi Akhir.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-left">
          <div className="p-3 rounded-lg bg-[#182235] border border-white/10">
            <div className="text-[11px] text-[#94A3B8]">Total XP</div>
            <div className="font-mono-num text-lg font-bold text-[#FBBF24]">
              {Math.round(save.xp)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#182235] border border-white/10">
            <div className="text-[11px] text-[#94A3B8]">Evaluasi Akhir</div>
            <div className="font-mono-num text-lg font-bold text-[#5EEAD4]">
              {finalScore ? `${finalScore.score}/${finalScore.total}` : 'Selesai'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#182235] border border-white/10">
            <div className="text-[11px] text-[#94A3B8]">Lencana</div>
            <div className="font-mono-num text-lg font-bold text-[#FAF6EE]">
              {save.earnedBadgeIds.length}/5
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onContinueExploring}
            className="px-5 py-2.5 rounded-lg bg-[#182235] border border-[#D4A853]/50 hover:border-[#D4A853] text-[#FAF6EE] text-sm font-medium"
          >
            Jelajahi Baghdad Lagi
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] text-sm font-semibold"
          >
            Mainkan Ulang
          </button>
        </div>
      </div>
    </div>
  );
}
