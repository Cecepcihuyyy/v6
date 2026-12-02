import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Sparkles, X, AlertCircle } from 'lucide-react';
import { ACTIVITIES } from '../../data/activities';
import { AudioManager } from '../../systems/AudioManager';
import type { TimelineItem } from '../../types/game';

interface ActivityModalProps {
  activityId: string;
  alreadyCompleted: boolean;
  onComplete: (activityId: string, xp: number, coins: number) => void;
  onClose: () => void;
}

export function ActivityModal({
  activityId,
  alreadyCompleted,
  onComplete,
  onClose,
}: ActivityModalProps) {
  const activity = ACTIVITIES[activityId];
  const [submitted, setSubmitted] = useState(false);
  const [isPerfect, setIsPerfect] = useState(false);

  // Timeline state (deterministically shuffled initial order)
  const initialTimeline = useMemo<TimelineItem[]>(() => {
    if (!activity?.timelineItems) return [];
    const items = [...activity.timelineItems];
    // Deterministic swap so it starts scrambled
    if (items.length >= 4) {
      return [items[2], items[0], items[3], items[1]];
    }
    return items.reverse();
  }, [activity]);
  const [timelineOrder, setTimelineOrder] = useState<TimelineItem[]>(initialTimeline);

  // Matching state
  const shuffledRight = useMemo(() => {
    if (!activity?.matchingPairs) return [];
    const rights = activity.matchingPairs.map((p) => ({ id: p.id, text: p.right }));
    if (rights.length >= 4) {
      return [rights[2], rights[0], rights[rights.length - 1], ...rights.slice(3, -1), rights[1]];
    }
    return rights.reverse();
  }, [activity]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});

  // Category classification state
  const [categoryAssignments, setCategoryAssignments] = useState<Record<string, string>>({});

  if (!activity) return null;

  const moveTimelineItem = (idx: number, delta: -1 | 1) => {
    if (submitted) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= timelineOrder.length) return;
    AudioManager.playClick();
    const copy = [...timelineOrder];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setTimelineOrder(copy);
  };

  const handleCheck = () => {
    let correct = false;

    if (activity.type === 'timeline') {
      correct = timelineOrder.every((item, idx) => item.orderIndex === idx);
    } else if (activity.type === 'matching' && activity.matchingPairs) {
      correct = activity.matchingPairs.every((pair) => matchedPairs[pair.id] === pair.id);
    } else if (
      (activity.type === 'drag_category' || activity.type === 'cause_effect') &&
      activity.dragItems
    ) {
      correct = activity.dragItems.every(
        (item) => categoryAssignments[item.id] === item.category
      );
    }

    setSubmitted(true);
    setIsPerfect(correct);
    if (correct) {
      AudioManager.playSuccess();
      onComplete(activity.id, alreadyCompleted ? 15 : activity.xpReward, alreadyCompleted ? 5 : activity.coinReward);
    } else {
      AudioManager.playError();
    }
  };

  const handleRetry = () => {
    setSubmitted(false);
    setIsPerfect(false);
  };

  const allAssigned =
    activity.type === 'timeline'
      ? true
      : activity.type === 'matching'
        ? Boolean(
            activity.matchingPairs &&
              activity.matchingPairs.every((p) => Boolean(matchedPairs[p.id]))
          )
        : Boolean(
            activity.dragItems &&
              activity.dragItems.every((d) => Boolean(categoryAssignments[d.id]))
          );

  return (
    <div
      data-testid="activity-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <div>
            <p className="text-xs text-[#D4A853] font-medium mb-0.5">
              Aktivitas Pembelajaran · Chapter {activity.chapter}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#FAF6EE]">
              {activity.title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup aktivitas"
            onClick={onClose}
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto abbasid-scroll p-5 space-y-5">
          <p className="text-sm text-[#CBD5E1] leading-relaxed">{activity.instruction}</p>

          {/* 1. TIMELINE ORDERING */}
          {activity.type === 'timeline' && (
            <div className="space-y-2.5">
              {timelineOrder.map((item, idx) => {
                const isRightSpot = submitted && item.orderIndex === idx;
                const isWrongSpot = submitted && item.orderIndex !== idx;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-lg border transition-colors ${
                      isRightSpot
                        ? 'bg-[#064E3B]/40 border-[#14B8A6]'
                        : isWrongSpot
                          ? 'bg-[#7F1D1D]/40 border-[#EF4444]'
                          : 'bg-[#182235] border-white/10'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="font-mono-num text-sm font-bold text-[#FBBF24] pt-0.5">
                        {idx + 1}.
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#FAF6EE]">{item.title}</p>
                        <p className="text-xs text-[#CBD5E1] mt-0.5">{item.detail}</p>
                        {submitted && (
                          <p className="text-[11px] text-[#5EEAD4] mt-1">
                            Periode sejarah: {item.year}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={submitted || idx === 0}
                        aria-label={`Naikkan ${item.title}`}
                        onClick={() => moveTimelineItem(idx, -1)}
                        className="p-2 rounded bg-[#0B101B] border border-white/15 text-[#F5EFE6] disabled:opacity-35 hover:border-[#D4A853]"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={submitted || idx === timelineOrder.length - 1}
                        aria-label={`Turunkan ${item.title}`}
                        onClick={() => moveTimelineItem(idx, 1)}
                        className="p-2 rounded bg-[#0B101B] border border-white/15 text-[#F5EFE6] disabled:opacity-35 hover:border-[#D4A853]"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. MATCHING GAME */}
          {activity.type === 'matching' && activity.matchingPairs && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#D4A853]">1. Pilih Tokoh / Konsep:</p>
                {activity.matchingPairs.map((pair) => {
                  const chosenRightId = matchedPairs[pair.id];
                  const chosenRightObj = activity.matchingPairs?.find(
                    (x) => x.id === chosenRightId
                  );
                  const isCorrect = submitted && chosenRightId === pair.id;
                  const isWrong = submitted && chosenRightId !== pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={submitted}
                      onClick={() => {
                        AudioManager.playClick();
                        setSelectedLeftId(pair.id);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        isCorrect
                          ? 'bg-[#064E3B]/45 border-[#14B8A6]'
                          : isWrong
                            ? 'bg-[#7F1D1D]/45 border-[#EF4444]'
                            : selectedLeftId === pair.id
                              ? 'bg-[#1E293B] border-[#FBBF24]'
                              : 'bg-[#182235] border-white/15 hover:border-[#D4A853]/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#FAF6EE]">{pair.left}</div>
                      {chosenRightObj && (
                        <div className="text-xs text-[#5EEAD4] mt-1">
                          Dipasangkan: {chosenRightObj.right}
                        </div>
                      )}
                      {submitted && (
                        <div className="text-[11px] text-[#CBD5E1] mt-1.5 pt-1.5 border-t border-white/10">
                          {pair.explanation}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#D4A853]">
                  2. Klik Pasangan Kontribusi yang Tepat:
                </p>
                {shuffledRight.map((rightItem) => {
                  const assignedTo = Object.entries(matchedPairs).find(
                    ([, rId]) => rId === rightItem.id
                  )?.[0];
                  return (
                    <button
                      key={rightItem.id}
                      type="button"
                      disabled={submitted || !selectedLeftId}
                      onClick={() => {
                        if (!selectedLeftId) return;
                        AudioManager.playClick();
                        setMatchedPairs((prev) => ({
                          ...prev,
                          [selectedLeftId]: rightItem.id,
                        }));
                        setSelectedLeftId(null);
                      }}
                      className={`w-full text-left p-3 rounded-lg border text-xs sm:text-sm transition-colors ${
                        assignedTo
                          ? 'bg-[#134E4A]/35 border-[#14B8A6]/60 text-[#FAF6EE]'
                          : selectedLeftId
                            ? 'bg-[#182235] border-[#D4A853]/50 hover:bg-[#1E293B] text-[#FAF6EE]'
                            : 'bg-[#182235]/60 border-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {rightItem.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. DRAG / CLICK CATEGORY & CAUSE-EFFECT */}
          {(activity.type === 'drag_category' || activity.type === 'cause_effect') &&
            activity.dragItems &&
            activity.categories && (
              <div className="space-y-3">
                {activity.dragItems.map((item) => {
                  const chosen = categoryAssignments[item.id];
                  const isCorrect = submitted && chosen === item.category;
                  const isWrong = submitted && chosen !== item.category;
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-lg border ${
                        isCorrect
                          ? 'bg-[#064E3B]/40 border-[#14B8A6]'
                          : isWrong
                            ? 'bg-[#7F1D1D]/40 border-[#EF4444]'
                            : 'bg-[#182235] border-white/10'
                      }`}
                    >
                      <p className="text-sm font-medium text-[#FAF6EE] mb-2.5">{item.label}</p>
                      <div className="flex flex-wrap gap-2">
                        {activity.categories!.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            disabled={submitted}
                            onClick={() => {
                              AudioManager.playClick();
                              setCategoryAssignments((prev) => ({
                                ...prev,
                                [item.id]: cat,
                              }));
                            }}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                              chosen === cat
                                ? 'bg-[#D4A853] text-[#0B101B] border-[#D4A853] font-semibold'
                                : 'bg-[#0B101B] text-[#CBD5E1] border-white/15 hover:border-[#D4A853]/60'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      {submitted && (
                        <p className="text-xs text-[#CBD5E1] mt-2 pt-2 border-t border-white/10">
                          <span className="font-semibold text-[#5EEAD4]">
                            Jawaban tepat ({item.category}):
                          </span>{' '}
                          {item.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          {/* Result Banner */}
          {submitted && (
            <div
              className={`p-4 rounded-lg border flex items-start gap-3 ${
                isPerfect
                  ? 'bg-[#064E3B]/50 border-[#14B8A6] text-[#ECFDF5]'
                  : 'bg-[#7F1D1D]/45 border-[#EF4444] text-[#FEF2F2]'
              }`}
            >
              {isPerfect ? (
                <CheckCircle2 className="w-5 h-5 text-[#5EEAD4] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-[#FCA5A5] shrink-0 mt-0.5" />
              )}
              <div className="text-sm">
                {isPerfect ? (
                  <>
                    <p className="font-bold">Luar Biasa! Tantangan Terselesaikan.</p>
                    <p className="text-xs mt-1 text-[#A7F3D0]">
                      Kamu memperoleh +{alreadyCompleted ? 15 : activity.xpReward} XP dan +
                      {alreadyCompleted ? 5 : activity.coinReward} Koin Ilmu.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold">Masih ada beberapa jawaban yang perlu diperbaiki.</p>
                    <p className="text-xs mt-1 text-[#FECACA]">
                      Perhatikan catatan sejarah di atas, lalu klik Coba Lagi untuk menyempurnakan jawabanmu!
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-[#D4A853]/25 bg-[#0B101B]">
          {!submitted ? (
            <button
              type="button"
              disabled={!allAssigned}
              onClick={handleCheck}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] disabled:opacity-45 text-[#0B101B] font-semibold text-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Periksa Jawaban</span>
            </button>
          ) : isPerfect ? (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg bg-[#14B8A6] hover:bg-[#0D9488] text-[#0B101B] font-semibold text-sm transition-colors"
            >
              Selesai & Lanjutkan
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRetry}
              className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm transition-colors"
            >
              Coba Lagi
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
