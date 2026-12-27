import { useMemo, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import {
  DIFFICULTY_CONFIGS,
  DIFFICULTY_ORDER,
  LAST_ORDER_DIALOGUES,
  type LastOrderDifficulty,
} from '../data/lastOrderDialogues';

interface LastOrderGlossaryProps {
  seenIds: string[];
  playingAudioId: string | null;
  onPlayLine: (playId: string, text: string, slow: boolean) => void;
  onClose: () => void;
}

export function LastOrderGlossary({
  seenIds,
  playingAudioId,
  onPlayLine,
  onClose,
}: LastOrderGlossaryProps) {
  const [filter, setFilter] = useState<'all' | LastOrderDifficulty>('all');

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);
  const entries = useMemo(() => {
    const discovered = LAST_ORDER_DIALOGUES.filter((item) => seenSet.has(item.id));
    if (filter === 'all') return discovered;
    return discovered.filter((item) => item.difficulty === filter);
  }, [seenSet, filter]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Glosario de frases descubiertas"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-[20px] bg-white dark:bg-[#1B211D] border border-[#DCE5DA] dark:border-[#2E3831] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEEB] dark:border-[#2B332E] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#191C1B] dark:text-[#F4F8F5]">
              Glosario de frases
            </h2>
            <p className="text-xs text-[#717970] dark:text-[#A4B0A7] tabular-nums">
              {seenSet.size} / {LAST_ORDER_DIALOGUES.length} expresiones descubiertas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar glosario"
            className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#C0C9BE] dark:border-[#39453D] text-[#414941] dark:text-[#CBD5CD] hover:bg-[#F2F4F1] dark:hover:bg-[#27302A] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#ECEEEB] dark:border-[#2B332E] flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              filter === 'all'
                ? 'bg-[#003E1C] text-white'
                : 'bg-[#F2F4F1] dark:bg-[#252D28] text-[#414941] dark:text-[#C5CFC7] hover:bg-[#E7ECE6] dark:hover:bg-[#2F3933]'
            }`}
          >
            Todas
          </button>
          {DIFFICULTY_ORDER.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setFilter(diff)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                filter === diff
                  ? 'bg-[#003E1C] text-white'
                  : 'bg-[#F2F4F1] dark:bg-[#252D28] text-[#414941] dark:text-[#C5CFC7] hover:bg-[#E7ECE6] dark:hover:bg-[#2F3933]'
              }`}
            >
              {DIFFICULTY_CONFIGS[diff].shortLabel}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {entries.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-[#191C1B] dark:text-[#E8EFEA]">
                Aún no has descubierto frases en este nivel.
              </p>
              <p className="mt-1 text-xs text-[#717970] dark:text-[#9CA89F]">
                Cada cliente que atiendas en un turno se guarda aquí para repasarlo cuando quieras.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEEEB] dark:divide-[#2A322D]">
              {entries.map((item) => {
                const playId = `lo-gloss-${item.id}`;
                const isPlaying = playingAudioId === playId;
                return (
                  <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-semibold text-[#003E1C] dark:text-[#7DD69A]">
                          {item.focusExpression}
                        </span>
                        <span className="text-xs font-mono text-[#7A4100] dark:text-[#EAB476]">
                          {item.focusIpa}
                        </span>
                        <span className="text-xs text-[#717970] dark:text-[#96A299]">
                          · {DIFFICULTY_CONFIGS[item.difficulty].shortLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#414941] dark:text-[#CBD5CD] leading-relaxed">
                        {item.explanationEs}
                      </p>
                      <p className="mt-1 text-xs italic text-[#717970] dark:text-[#9AA69D]">
                        “{item.line}”
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPlayLine(playId, item.line, false)}
                      aria-label={`Escuchar ${item.focusExpression}`}
                      className={`h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-xl border transition-colors ${
                        isPlaying
                          ? 'bg-[#003E1C] border-[#003E1C] text-white'
                          : 'bg-[#F2F4F1] dark:bg-[#252D28] border-[#C0C9BE] dark:border-[#3A463E] text-[#191C1B] dark:text-[#E6EEE8] hover:bg-[#E7ECE6] dark:hover:bg-[#2F3933]'
                      }`}
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
