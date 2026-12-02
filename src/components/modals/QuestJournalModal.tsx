import { CheckCircle2, Circle, Compass, Lock, Navigation, X } from 'lucide-react';
import { CHAPTERS, QUESTS } from '../../data/quests';
import { getDistrictDisplayName } from '../../shared/rules';
import { EventManager } from '../../systems/EventManager';
import type { DistrictId, PlayerSaveData } from '../../types/game';

interface QuestJournalModalProps {
  save: PlayerSaveData;
  onClose: () => void;
  onOpenActivity: (activityId: string) => void;
  onOpenQuiz: (chapter: number) => void;
}

const DISTRICTS: DistrictId[] = [
  'kota_baghdad',
  'istana_khalifah',
  'baitul_hikmah',
  'pasar_baghdad',
  'pusat_pendidikan',
];

export function QuestJournalModal({
  save,
  onClose,
  onOpenActivity,
  onOpenQuiz,
}: QuestJournalModalProps) {
  const handleTeleport = (district: DistrictId) => {
    EventManager.emit('world:teleportDistrict', { district });
    onClose();
  };

  return (
    <div
      data-testid="quest-journal-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <div>
            <p className="text-xs text-[#D4A853]">Navigasi & Daftar Misi</p>
            <h2 className="font-display text-lg font-bold text-[#FAF6EE]">
              Jurnal Perjalanan & Peta Baghdad
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup jurnal misi"
            onClick={onClose}
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto abbasid-scroll p-5 space-y-6">
          {/* Quick Travel across 5 Districts */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853] mb-2.5 flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              <span>Pindah Cepat Wilayah Baghdad</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DISTRICTS.map((dist) => {
                const visited = save.visitedDistricts.includes(dist);
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => handleTeleport(dist)}
                    className="p-2.5 rounded-lg bg-[#182235] border border-white/15 hover:border-[#D4A853] text-left transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <Navigation className="w-3.5 h-3.5 text-[#14B8A6]" />
                      <span className="text-[10px] text-[#94A3B8]">
                        {visited ? 'Dikunjungi' : 'Baru'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#FAF6EE] leading-snug">
                      {getDistrictDisplayName(dist)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 Chapters + Quests */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853]">
              Alur Pembelajaran (Chapter 1 – 5 & Misi Tambahan)
            </h3>

            {QUESTS.map((quest) => {
              const status = save.questStatuses[quest.id] ?? 'locked';
              const chapterInfo = CHAPTERS.find((c) => c.number === quest.chapter);

              return (
                <div
                  key={quest.id}
                  className={`p-4 rounded-xl border ${
                    status === 'completed'
                      ? 'bg-[#064E3B]/25 border-[#14B8A6]/45'
                      : status === 'active' || status === 'available'
                        ? 'bg-[#182235] border-[#D4A853]/45'
                        : 'bg-[#0B101B]/60 border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#94A3B8] mb-0.5">
                        {quest.type === 'main'
                          ? `Chapter ${quest.chapter} · ${chapterInfo?.eraLabel ?? ''}`
                          : 'Misi Tambahan'}{' '}
                        · {getDistrictDisplayName(quest.district)}
                      </div>
                      <h4 className="font-display text-base font-bold text-[#FAF6EE]">
                        {quest.title}
                      </h4>
                    </div>

                    <div className="text-xs font-semibold px-2.5 py-1 rounded bg-[#0B101B] border border-white/10">
                      {status === 'completed' && (
                        <span className="text-[#5EEAD4]">Selesai</span>
                      )}
                      {status === 'active' && (
                        <span className="text-[#FBBF24]">Sedang Berjalan</span>
                      )}
                      {status === 'available' && (
                        <span className="text-[#93C5FD]">Tersedia</span>
                      )}
                      {status === 'locked' && (
                        <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                          <Lock className="w-3 h-3" /> Terkunci
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-[#CBD5E1] mt-2 leading-relaxed">
                    {quest.description}
                  </p>

                  {status !== 'locked' && (
                    <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5">
                      {quest.objectives.map((obj) => {
                        const done = save.completedObjectiveIds.includes(obj.id);
                        return (
                          <div
                            key={obj.id}
                            className={`flex items-center gap-2 text-xs ${
                              done ? 'text-[#94A3B8] line-through' : 'text-[#E2E8F0]'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-[#D4A853] shrink-0" />
                            )}
                            <span>{obj.description}</span>
                          </div>
                        );
                      })}

                      {quest.type === 'main' && chapterInfo && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleTeleport(quest.district)}
                            className="px-3 py-1.5 rounded-lg bg-[#0B101B] border border-[#D4A853]/40 hover:border-[#D4A853] text-xs font-medium text-[#FDE68A]"
                          >
                            Pergi ke Lokasi
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenActivity(chapterInfo.activityId);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/50 hover:bg-[#14B8A6]/30 text-xs font-medium text-[#5EEAD4]"
                          >
                            Tantangan Bab {quest.chapter}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenQuiz(quest.chapter);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-xs font-semibold text-[#0B101B]"
                          >
                            Evaluasi Bab {quest.chapter}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
