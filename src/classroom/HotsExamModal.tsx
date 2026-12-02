import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Clock, Send } from 'lucide-react';
import { getHotsQuestions } from '../shared/hotsQuestions';
import type { ScoreBreakdown } from '../multiplayer/protocol';

interface Props {
  questionIds: string[];
  /** Server timestamp (ms) at which the exam ends. */
  endsAt: number;
  serverNow: () => number;
  /** Server time the teacher paused the class (timer stops, answers locked); null when running. */
  frozenAt: number | null;
  result: { breakdown: ScoreBreakdown; rank: number } | null;
  onSubmit: (answers: Array<number | null>, tabSwitches: number) => Promise<unknown>;
  onClose: () => void;
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function HotsExamModal({ questionIds, endsAt, serverNow, frozenAt, result, onSubmit, onClose }: Props) {
  const questions = useMemo(() => getHotsQuestions(questionIds), [questionIds]);
  const [answers, setAnswers] = useState<Array<number | null>>(() => questions.map(() => null));
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(() => endsAt - (frozenAt ?? serverNow()));
  const [tabSwitches, setTabSwitches] = useState(0);
  const [warn, setWarn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitted = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const switchesRef = useRef(0);
  const frozenRef = useRef(frozenAt !== null);
  frozenRef.current = frozenAt !== null;

  const doSubmit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    const r = await onSubmit(answersRef.current, switchesRef.current);
    if (!r) { submitted.current = false; } // network error: allow retry
    setSubmitting(false);
  }, [onSubmit]);

  useEffect(() => {
    if (result) return;
    const tick = () => setRemaining(endsAt - (frozenAt ?? serverNow()));
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [endsAt, serverNow, frozenAt, result]);

  useEffect(() => { if (!result && frozenAt === null && remaining <= 0) void doSubmit(); }, [remaining, result, frozenAt, doSubmit]);

  // Anti tab-switch: counted and shown to the student; the teacher sees it only through the final result.
  useEffect(() => {
    if (result) return;
    const hit = () => {
      if (frozenRef.current) return; // the teacher paused the class: leaving the tab is not a violation
      switchesRef.current += 1;
      setTabSwitches(switchesRef.current);
      setWarn(true);
    };
    const onVis = () => { if (document.hidden) hit(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [result]);

  if (result) {
    const b = result.breakdown;
    return (
      <Shell>
        <h2 className="text-2xl font-bold text-[#FDE68A]">Ujian Terkirim</h2>
        <p className="mt-1 text-sm text-[#9fb3c8]">Peringkat sementara kamu: <b className="text-[#5eead4]">#{result.rank}</b></p>
        <dl className="my-4 grid grid-cols-2 gap-2 text-sm">
          <Stat label="Skor Quest (30%)" v={b.quest} /><Stat label="Skor HOTS (60%)" v={b.hots} />
          <Stat label="Kecepatan (10%)" v={b.speed} /><Stat label="Nilai Akhir" v={b.total} strong />
        </dl>
        <button onClick={onClose} className="w-full rounded-lg bg-[#D4A853] py-2 font-bold text-[#0B101B]">Lihat Papan Peringkat</button>
      </Shell>
    );
  }

  const q = questions[idx];
  if (!q) return null;
  const answered = answers.filter((a) => a !== null).length;
  const low = remaining < 60_000;

  return (
    <Shell wide>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#9fb3c8]">Ujian HOTS · {q.level}</p>
          <h2 className="text-lg font-bold text-[#FDE68A]">Soal {idx + 1} / {questions.length} — {q.topic}</h2>
        </div>
        <div className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-lg ${low ? 'bg-red-900/50 text-red-200' : 'bg-white/10'}`} role="timer">
          <Clock className="h-4 w-4" /> {fmt(remaining)}
        </div>
      </div>

      {frozenAt !== null && (
        <div role="status" className="mb-3 rounded-lg bg-amber-500/20 p-2 text-center text-sm font-semibold text-amber-100">
          Ujian dijeda oleh guru — waktu berhenti. Tunggu guru melanjutkan.
        </div>
      )}

      {warn && (
        <div role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-amber-900/50 p-2 text-xs text-amber-100">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Kamu meninggalkan tab ujian ({tabSwitches}×). Tetap di halaman ini; perpindahan tab dicatat dan dapat dilihat guru.</span>
          <button className="ml-auto underline" onClick={() => setWarn(false)}>Mengerti</button>
        </div>
      )}

      <blockquote className="mb-3 rounded-lg border-l-4 border-[#D4A853] bg-white/5 p-3 text-sm italic">{q.caseText}</blockquote>
      <p className="mb-3 font-semibold">{q.question}</p>
      <div className="space-y-2">
        {q.options.map((o, i) => (
          <button key={i} disabled={frozenAt !== null} onClick={() => setAnswers((a) => a.map((v, k) => (k === idx ? i : v)))} aria-pressed={answers[idx] === i}
            className={`block w-full rounded-lg border px-3 py-3 text-left text-sm sm:py-2 ${answers[idx] === i ? 'border-[#14B8A6] bg-[#14B8A6]/20' : 'border-[#2a3750] hover:border-[#D4A853]'}`}>
            <b className="mr-2">{String.fromCharCode(65 + i)}.</b>{o}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1" aria-label="Navigasi soal">
        {questions.map((_, i) => (
          <button key={i} onClick={() => setIdx(i)}
            className={`h-9 w-9 rounded text-sm sm:h-7 sm:w-7 sm:text-xs ${i === idx ? 'ring-2 ring-[#D4A853]' : ''} ${answers[i] !== null ? 'bg-[#14B8A6]/40' : 'bg-white/10'}`}>{i + 1}</button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button disabled={idx === 0} onClick={() => setIdx((i) => i - 1)} className="flex items-center gap-1 rounded-lg border border-[#2a3750] px-3 py-1.5 text-sm disabled:opacity-30"><ChevronLeft className="h-4 w-4" />Sebelumnya</button>
        {idx < questions.length - 1 ? (
          <button onClick={() => setIdx((i) => i + 1)} className="flex items-center gap-1 rounded-lg border border-[#2a3750] px-3 py-1.5 text-sm">Berikutnya<ChevronRight className="h-4 w-4" /></button>
        ) : (
          <button disabled={submitting || frozenAt !== null}
            onClick={() => { if (answered === questions.length || window.confirm(`Masih ${questions.length - answered} soal belum dijawab. Kirim sekarang?`)) void doSubmit(); }}
            className="flex items-center gap-2 rounded-lg bg-[#D4A853] px-4 py-1.5 text-sm font-bold text-[#0B101B] disabled:opacity-50"><Send className="h-4 w-4" />{submitting ? 'Mengirim…' : 'Kirim Jawaban'}</button>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[58] flex items-start justify-center overflow-y-auto bg-black/60 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} my-auto rounded-2xl border border-[#D4A853]/60 bg-[#111a2b] p-3 text-[#F5ECD7] shadow-2xl sm:p-5`}>{children}</div>
    </div>
  );
}
const Stat = ({ label, v, strong }: { label: string; v: number; strong?: boolean }) => (
  <div className={`rounded-lg bg-white/5 p-2 ${strong ? 'col-span-2 text-center ring-1 ring-[#D4A853]' : ''}`}>
    <dt className="text-xs text-[#9fb3c8]">{label}</dt><dd className={strong ? 'text-3xl font-bold text-[#5eead4]' : 'text-lg font-bold'}>{v}</dd>
  </div>
);
