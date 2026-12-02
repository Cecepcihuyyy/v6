import { useMemo, useState } from 'react';
import { Award, CheckCircle2, ChevronRight, RotateCcw, X, XCircle } from 'lucide-react';
import { QUIZ_QUESTIONS } from '../../data/questions';
import { evaluateQuizAttempt } from '../../shared/rules';
import { AudioManager } from '../../systems/AudioManager';

interface QuizModalProps {
  chapter: number; // 1..5 or 0 for comprehensive final exam
  onComplete: (
    chapter: number,
    score: number,
    total: number,
    masteryLabel: string
  ) => void;
  onClose: () => void;
}

export function QuizModal({ chapter, onComplete, onClose }: QuizModalProps) {
  const questions = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => q.chapter === chapter),
    [chapter]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  const currentQuestion = questions[currentIdx];
  const chosenOption = currentQuestion ? selectedAnswers[currentQuestion.id] : undefined;
  const isConfirmed = currentQuestion ? Boolean(confirmedIds[currentQuestion.id]) : false;

  const result = useMemo(
    () => evaluateQuizAttempt(questions, selectedAnswers),
    [questions, selectedAnswers]
  );

  const handleConfirmAnswer = () => {
    if (!currentQuestion || chosenOption === undefined || isConfirmed) return;
    setConfirmedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
    if (chosenOption === currentQuestion.correctIndex) {
      AudioManager.playSuccess();
    } else {
      AudioManager.playError();
    }
  };

  const handleNext = () => {
    AudioManager.playClick();
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
    } else {
      setFinished(true);
      onComplete(chapter, result.correctCount, result.totalCount, result.masteryLabel);
    }
  };

  const handleRetry = () => {
    AudioManager.playClick();
    setCurrentIdx(0);
    setSelectedAnswers({});
    setConfirmedIds({});
    setFinished(false);
  };

  const title =
    chapter === 0
      ? 'Evaluasi Akhir: Sejarah Dinasti Abbasiyah (10 Soal)'
      : `Evaluasi Chapter ${chapter} (5 Soal)`;

  return (
    <div
      data-testid="quiz-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <div>
            <p className="text-xs text-[#D4A853] font-medium">
              Asesmen SKI MTs Kelas VIII
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#FAF6EE]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup evaluasi"
            onClick={onClose}
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto abbasid-scroll p-5">
          {!finished && currentQuestion ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span className="font-mono-num">
                  Soal {currentIdx + 1} / {questions.length} · Topik: {currentQuestion.topic}
                </span>
                <span className="capitalize">Tingkat: {currentQuestion.difficulty}</span>
              </div>

              <p className="text-base font-semibold text-[#FAF6EE] leading-relaxed">
                {currentQuestion.question}
              </p>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isChosen = chosenOption === idx;
                  const isCorrectOpt = idx === currentQuestion.correctIndex;

                  let styleClass =
                    'bg-[#182235] border-white/15 text-[#E2E8F0] hover:border-[#D4A853]/60';
                  if (!isConfirmed && isChosen) {
                    styleClass = 'bg-[#1E293B] border-[#D4A853] text-[#FAF6EE]';
                  } else if (isConfirmed) {
                    if (isCorrectOpt) {
                      styleClass = 'bg-[#064E3B]/55 border-[#14B8A6] text-[#ECFDF5]';
                    } else if (isChosen && !isCorrectOpt) {
                      styleClass = 'bg-[#7F1D1D]/55 border-[#EF4444] text-[#FEF2F2]';
                    } else {
                      styleClass = 'bg-[#182235]/50 border-white/10 text-[#94A3B8]';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => {
                        AudioManager.playClick();
                        setSelectedAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: idx,
                        }));
                      }}
                      className={`w-full text-left px-4 py-3 rounded-lg border text-sm flex items-start justify-between gap-3 transition-colors ${styleClass}`}
                    >
                      <span>
                        <span className="font-mono-num font-bold mr-2">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </span>
                      {isConfirmed && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                      )}
                      {isConfirmed && isChosen && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation shown ONLY after confirming answer */}
              {isConfirmed && (
                <div className="p-4 rounded-lg bg-[#182235] border border-[#D4A853]/35 text-sm space-y-1">
                  <p className="font-semibold text-[#FBBF24]">
                    {chosenOption === currentQuestion.correctIndex
                      ? 'Jawaban Tepat!'
                      : 'Pembahasan Sejarah:'}
                  </p>
                  <p className="text-[#CBD5E1] leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-[#182235] border border-[#D4A853]/40 text-center space-y-2">
                <Award className="w-10 h-10 text-[#FBBF24] mx-auto" />
                <div className="font-mono-num text-3xl font-bold text-[#FAF6EE]">
                  {result.percentage}%
                </div>
                <p className="text-sm text-[#CBD5E1] font-mono-num">
                  {result.correctCount} benar dari {result.totalCount} soal · Status:{' '}
                  <span className="text-[#5EEAD4] font-semibold">
                    {result.masteryLabel}
                  </span>
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D4A853]">
                  Ringkasan Penguasaan Topik
                </h3>
                <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0B101B]">
                  {result.topicBreakdown.map((item) => (
                    <div
                      key={item.topic}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="text-[#E2E8F0]">{item.topic}</span>
                      <span className="font-mono-num text-[#FBBF24]">
                        {item.correct}/{item.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-[#D4A853]/25 bg-[#0B101B]">
          {!finished ? (
            <>
              <span className="text-xs text-[#94A3B8]">
                Pilih jawaban lalu klik Periksa.
              </span>
              {!isConfirmed ? (
                <button
                  type="button"
                  disabled={chosenOption === undefined}
                  onClick={handleConfirmAnswer}
                  className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] disabled:opacity-45 text-[#0B101B] font-semibold text-sm transition-colors"
                >
                  Periksa Jawaban
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#14B8A6] hover:bg-[#0D9488] text-[#0B101B] font-semibold text-sm transition-colors"
                >
                  <span>
                    {currentIdx + 1 < questions.length
                      ? 'Soal Berikutnya'
                      : 'Lihat Hasil'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#182235] border border-white/15 hover:border-[#D4A853] text-sm font-medium text-[#F5EFE6]"
              >
                <RotateCcw className="w-4 h-4 text-[#D4A853]" />
                <span>Ulangi Evaluasi</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-semibold text-sm"
              >
                Tutup & Lanjutkan
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
