import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUp, CheckCircle2 } from 'lucide-react';
import type { StartupView } from '@shared/types';
import { useI18n } from '../../lib/i18nContext';
import { BrandLogoView } from '../shared/BrandLogoView';
import { sfx } from '../../lib/audio';

interface RankBallotProps {
  mode: 'brand' | 'pitch';
  startups: StartupView[];
  hasSubmitted: boolean;
  onSubmit: (orderedStartupIds: string[]) => Promise<void>;
}

export const RankBallot: React.FC<RankBallotProps> = ({
  mode,
  startups,
  hasSubmitted,
  onSubmit,
}) => {
  const { t } = useI18n();
  const eligible = useMemo(() => startups.filter((s) => !s.isOwn), [startups]);
  const [order, setOrder] = useState<string[]>(() => eligible.map((s) => s.id));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const ids = eligible.map((s) => s.id);
    setOrder((prev) => {
      const validPrev = prev.filter((id) => ids.includes(id));
      const missing = ids.filter((id) => !validPrev.includes(id));
      return [...validPrev, ...missing];
    });
  }, [eligible]);

  const startupMap = useMemo(() => new Map(eligible.map((s) => [s.id, s])), [eligible]);

  const moveItem = (index: number, targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= order.length || index === targetIndex) return;
    sfx.tick();
    setOrder((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  };

  if (hasSubmitted) {
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-6 text-center space-y-2.5">
        <CheckCircle2 className="w-10 h-10 text-[#d96b43] mx-auto" />
        <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
          {t.ranking.ballotSubmitted}
        </h3>
        <p className="text-xs text-[#6e675f]">{t.common.waitingOthers}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-20">
      <div className="bg-[#ebe6dc] rounded-xl px-3.5 py-2.5 text-xs text-[#595249] font-medium">
        {t.ranking.ownExcludedNote} (<span className="font-mono-tabular font-bold">{order.length}</span>)
      </div>

      <div className="space-y-2">
        {order.map((sid, idx) => {
          const st = startupMap.get(sid);
          if (!st) return null;
          return (
            <div
              key={sid}
              className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-2.5 flex items-center gap-2.5"
            >
              <div
                className={`w-8 h-8 rounded-lg font-mono-tabular font-bold text-xs flex items-center justify-center shrink-0 ${
                  idx === 0
                    ? 'bg-[#c8963e] text-white'
                    : idx === 1
                      ? 'bg-[#1c1917] text-white'
                      : 'bg-[#ebe6dc] text-[#595249]'
                }`}
              >
                #{idx + 1}
              </div>

              <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-12 h-10 shrink-0" />

              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm text-[#1c1917] truncate">{st.name}</p>
                <p className="text-[11px] text-[#6e675f] truncate">
                  {t.sectors[st.sector]}
                  {mode === 'pitch' && st.founderName ? ` · ${st.founderName}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveItem(idx, 0)}
                  disabled={idx === 0}
                  className="w-8 h-9 rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#f3efe8] flex items-center justify-center text-[#d96b43] disabled:opacity-25 cursor-pointer"
                  title={t.ranking.moveTop}
                >
                  <ChevronsUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, idx - 1)}
                  disabled={idx === 0}
                  className="w-8 h-9 rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#f3efe8] flex items-center justify-center text-[#1c1917] disabled:opacity-25 cursor-pointer"
                  title={t.ranking.moveUp}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, idx + 1)}
                  disabled={idx === order.length - 1}
                  className="w-8 h-9 rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#f3efe8] flex items-center justify-center text-[#1c1917] disabled:opacity-25 cursor-pointer"
                  title={t.ranking.moveDown}
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-3 pt-2">
        <button
          id={`submit-${mode}-ballot-btn`}
          type="button"
          disabled={submitting || order.length === 0}
          onClick={async () => {
            setSubmitting(true);
            sfx.tick();
            try {
              await onSubmit(order);
            } finally {
              setSubmitting(false);
            }
          }}
          className="btn-terracotta touch-target w-full py-3.5 px-5 text-sm cursor-pointer"
        >
          {t.ranking.submitBallot}
        </button>
      </div>
    </div>
  );
};
