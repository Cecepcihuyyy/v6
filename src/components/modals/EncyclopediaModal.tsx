import { useState } from 'react';
import { BookOpen, Lock, X } from 'lucide-react';
import { ENCYCLOPEDIA_ENTRIES } from '../../data/encyclopedia';
import type { EncyclopediaEntry } from '../../types/game';

interface EncyclopediaModalProps {
  unlockedIds: string[];
  onClose: () => void;
}

const CATEGORIES: Array<'Semua' | EncyclopediaEntry['category']> = [
  'Semua',
  'Sejarah Berdiri',
  'Khalifah',
  'Ilmuwan Muslim',
  'Peradaban',
  'Kemunduran',
];

export function EncyclopediaModal({ unlockedIds, onClose }: EncyclopediaModalProps) {
  const [filter, setFilter] = useState<'Semua' | EncyclopediaEntry['category']>('Semua');

  const filtered =
    filter === 'Semua'
      ? ENCYCLOPEDIA_ENTRIES
      : ENCYCLOPEDIA_ENTRIES.filter((e) => e.category === filter);

  return (
    <div
      data-testid="encyclopedia-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#0F172A] border border-[#D4A853]/50 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D4A853]/25 bg-[#0B101B]">
          <div>
            <p className="text-xs text-[#14B8A6] font-mono-num">
              Terbuka {unlockedIds.length} / {ENCYCLOPEDIA_ENTRIES.length} Entri Sejarah
            </p>
            <h2 className="font-display text-lg font-bold text-[#FAF6EE]">
              Ensiklopedia Peradaban Dinasti Abbasiyah
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup ensiklopedia"
            onClick={onClose}
            className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#0B101B]/60 flex items-center gap-1.5 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === cat
                  ? 'bg-[#D4A853] text-[#0B101B] font-semibold'
                  : 'bg-[#182235] text-[#CBD5E1] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto abbasid-scroll p-5 space-y-4">
          {filtered.map((entry) => {
            const isUnlocked = unlockedIds.includes(entry.id);
            return (
              <article
                key={entry.id}
                className={`p-4 rounded-xl border ${
                  isUnlocked
                    ? 'bg-[#182235] border-[#D4A853]/35'
                    : 'bg-[#0B101B]/65 border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#94A3B8] mb-0.5">
                      {entry.category} · {entry.period}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#FAF6EE]">
                      {entry.title}
                    </h3>
                  </div>
                  {isUnlocked ? (
                    <BookOpen className="w-4 h-4 text-[#14B8A6] shrink-0 mt-1" />
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                      <Lock className="w-3.5 h-3.5" /> Terkunci
                    </span>
                  )}
                </div>

                {isUnlocked ? (
                  <div className="mt-2.5 space-y-2.5 text-sm text-[#E2E8F0]">
                    <p className="leading-relaxed">{entry.summary}</p>
                    <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-[#CBD5E1]">
                      {entry.keyFacts.map((fact) => (
                        <li key={fact}>{fact}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-[#5EEAD4] pt-2 border-t border-white/10">
                      Catatan Sejarah: {entry.historicalNote}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#94A3B8]">
                    Berdialog dengan tokoh sejarah terkait atau temukan manuskrip di Baghdad untuk membuka catatan ini.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
