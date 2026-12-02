import { Award, CheckCircle2, FileText, GraduationCap, ScrollText, X } from 'lucide-react';
import { BADGES, CHAPTERS } from '../../data/quests';
import { calculateLevelFromXp } from '../../shared/rules';
import { WORLD_RELICS } from '../../shared/worldMapData';
import type { PlayerSaveData } from '../../types/game';

interface AchievementsModalProps {
  save: PlayerSaveData;
  onClose: () => void;
  onStartFinalExam: () => void;
}

export function AchievementsModal({
  save,
  onClose,
  onStartFinalExam,
}: AchievementsModalProps) {
  const levelInfo = calculateLevelFromXp(save.xp);

  return (
    <div
      data-testid="achievements-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <div>
            <p className="text-xs text-[#D4A853]">Dasbor Belajar & Koleksi</p>
            <h2 className="font-display text-lg font-bold text-[#FAF6EE]">
              Progres, Inventori & Lencana Prestasi
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup dasbor pencapaian"
            onClick={onClose}
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto abbasid-scroll p-5 space-y-6">
          {/* Player Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#182235] border border-white/10">
              <div className="text-xs text-[#94A3B8]">Level & Pangkat</div>
              <div className="font-mono-num text-xl font-bold text-[#FAF6EE] mt-1">
                Lv.{levelInfo.level}
              </div>
              <div className="text-xs text-[#D4A853]">{levelInfo.rankTitle}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#182235] border border-white/10">
              <div className="text-xs text-[#94A3B8]">Total XP</div>
              <div className="font-mono-num text-xl font-bold text-[#FBBF24] mt-1">
                {Math.round(save.xp)}
              </div>
              <div className="text-xs text-[#CBD5E1]">Koin Ilmu: {Math.round(save.coins)}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#182235] border border-white/10">
              <div className="text-xs text-[#94A3B8]">Wilayah Dijelajahi</div>
              <div className="font-mono-num text-xl font-bold text-[#5EEAD4] mt-1">
                {save.visitedDistricts.length}/5
              </div>
              <div className="text-xs text-[#CBD5E1]">Distrik Baghdad</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#182235] border border-white/10">
              <div className="text-xs text-[#94A3B8]">Lencana Diraih</div>
              <div className="font-mono-num text-xl font-bold text-[#FAF6EE] mt-1">
                {save.earnedBadgeIds.length}/{BADGES.length}
              </div>
              <div className="text-xs text-[#CBD5E1]">Penghargaan SKI</div>
            </div>
          </div>

          {/* Badges */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853] mb-3 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>Lencana Prestasi</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BADGES.map((badge) => {
                const earned = save.earnedBadgeIds.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`p-3.5 rounded-lg border flex items-start gap-3 ${
                      earned
                        ? 'bg-[#182235] border-[#D4A853]/60'
                        : 'bg-[#0B101B]/60 border-white/10 opacity-65'
                    }`}
                  >
                    <Award
                      className={`w-6 h-6 shrink-0 mt-0.5 ${
                        earned ? 'text-[#FBBF24]' : 'text-[#64748B]'
                      }`}
                    />
                    <div>
                      <div className="text-sm font-bold text-[#FAF6EE] flex items-center gap-2">
                        <span>{badge.name}</span>
                        {earned && <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6]" />}
                      </div>
                      <p className="text-xs text-[#CBD5E1] mt-0.5">{badge.description}</p>
                      <p className="text-[11px] text-[#94A3B8] mt-1">Syarat: {badge.criterion}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inventory (Collected Historical Relics) */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853] mb-3 flex items-center gap-1.5">
              <ScrollText className="w-4 h-4" />
              <span>Inventori Manuskrip & Prasasti ({save.collectedRelicIds.length}/{WORLD_RELICS.length})</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WORLD_RELICS.map((relic) => {
                const owned = save.collectedRelicIds.includes(relic.id);
                return (
                  <div
                    key={relic.id}
                    className={`p-3.5 rounded-lg border ${
                      owned
                        ? 'bg-[#182235] border-[#14B8A6]/45'
                        : 'bg-[#0B101B]/60 border-white/10 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#FAF6EE]">
                      <FileText className="w-4 h-4 text-[#D4A853] shrink-0" />
                      <span>{owned ? relic.title : 'Artefak Belum Ditemukan'}</span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-1">
                      {owned
                        ? relic.summary
                        : 'Jelajahi peta Kota Baghdad untuk menemukan peninggalan sejarah ini.'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Assessment Scores & Comprehensive Final Exam CTA */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                <span>Rekapitulasi Asesmen SKI</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartFinalExam();
                }}
                className="px-4 py-2 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] text-xs font-bold transition-colors"
              >
                Kerjakan Evaluasi Akhir (10 Soal)
              </button>
            </div>

            <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0B101B]">
              {CHAPTERS.map((ch) => {
                const record = save.quizScores[`chapter_${ch.number}`];
                return (
                  <div
                    key={ch.number}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <span className="text-[#E2E8F0]">
                      Chapter {ch.number}: {ch.title}
                    </span>
                    <span className="font-mono-num text-xs">
                      {record ? (
                        <span className="text-[#5EEAD4]">
                          {record.score}/{record.total} · {record.masteryLabel}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">Belum dikerjakan</span>
                      )}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between px-4 py-3 text-sm bg-[#182235]/50">
                <span className="font-semibold text-[#FDE68A]">
                  Evaluasi Akhir Komprehensif (10 Soal)
                </span>
                <span className="font-mono-num text-xs">
                  {save.quizScores['chapter_0'] ? (
                    <span className="text-[#FBBF24] font-bold">
                      {save.quizScores['chapter_0'].score}/
                      {save.quizScores['chapter_0'].total} ·{' '}
                      {save.quizScores['chapter_0'].masteryLabel}
                    </span>
                  ) : (
                    <span className="text-[#94A3B8]">Belum dikerjakan</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
