import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import type { PlayerSummary, StartupView } from '@shared/types';
import { useI18n } from '../../lib/i18nContext';
import { BrandLogoView } from '../shared/BrandLogoView';
import { sfx } from '../../lib/audio';

interface GuessMatcherProps {
  playerId: string;
  startups: StartupView[];
  players: PlayerSummary[];
  hasSubmitted: boolean;
  onSubmit: (guesses: Record<string, string>) => Promise<void>;
}

export const GuessMatcher: React.FC<GuessMatcherProps> = ({
  playerId,
  startups,
  players,
  hasSubmitted,
  onSubmit,
}) => {
  const { t } = useI18n();
  const targets = useMemo(() => startups.filter((s) => !s.isOwn), [startups]);
  const candidatePlayers = useMemo(() => players.filter((p) => p.id !== playerId), [players, playerId]);

  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const completedCount = targets.filter((st) => Boolean(guesses[st.id])).length;
  const allFilled = targets.length > 0 && completedCount === targets.length;

  if (hasSubmitted) {
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-6 text-center space-y-2.5">
        <CheckCircle2 className="w-10 h-10 text-[#d96b43] mx-auto" />
        <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">{t.guess.submitted}</h3>
        <p className="text-xs text-[#6e675f]">{t.common.waitingOthers}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-20">
      <div className="bg-[#ebe6dc] rounded-xl px-3.5 py-2.5 space-y-1">
        <div className="flex items-center justify-between text-xs font-semibold text-[#595249]">
          <span className="inline-flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[#d96b43]" />
            {t.guess.subtitle}
          </span>
          <span className="font-mono-tabular font-bold text-[#d96b43]">
            {completedCount} / {targets.length}
          </span>
        </div>
        <p className="text-[11px] text-[#6e675f] inline-flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-[#a87b2d] shrink-0" />
          {t.guess.noDuplicateHint}
        </p>
      </div>

      <div className="space-y-2.5">
        {targets.map((st) => {
          const currentPick = guesses[st.id] ?? '';
          // Exclude founders already selected for OTHER startups so duplicates are impossible
          const usedElsewhere = new Set(
            Object.entries(guesses)
              .filter(([otherSid, pid]) => otherSid !== st.id && Boolean(pid))
              .map(([, pid]) => pid),
          );
          const availableCandidates = candidatePlayers.filter(
            (p) => p.id === currentPick || !usedElsewhere.has(p.id),
          );

          return (
            <div
              key={st.id}
              className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center gap-3">
                <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-14 h-11 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#1c1917] truncate">{st.name}</p>
                  {st.tagline && (
                    <p className="text-xs text-[#6e675f] line-clamp-1 mt-0.5">{st.tagline}</p>
                  )}
                </div>
              </div>

              <select
                aria-label={`Guess founder for ${st.name}`}
                value={currentPick}
                onChange={(e) => {
                  const val = e.target.value;
                  sfx.tick();
                  setGuesses((prev) => {
                    const next = { ...prev };
                    if (!val) {
                      delete next[st.id];
                    } else {
                      // Defensive: clear any stale duplicate if ever present
                      for (const [k, v] of Object.entries(next)) {
                        if (k !== st.id && v === val) delete next[k];
                      }
                      next[st.id] = val;
                    }
                    return next;
                  });
                }}
                className="touch-target w-full rounded-xl border border-[rgba(28,25,23,0.14)] bg-[#f3efe8] px-3.5 text-sm font-semibold text-[#1c1917] focus:outline-none focus:border-[#d96b43]"
              >
                <option value="">{t.guess.selectFounder}</option>
                {availableCandidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-3 pt-2">
        <button
          id="submit-guesses-btn"
          type="button"
          disabled={!allFilled || submitting}
          onClick={async () => {
            setSubmitting(true);
            sfx.tick();
            try {
              await onSubmit(guesses);
            } finally {
              setSubmitting(false);
            }
          }}
          className="btn-terracotta touch-target w-full py-3.5 px-5 text-sm cursor-pointer"
        >
          {allFilled
            ? t.guess.submitGuesses
            : `${t.guess.allMustMatch} (${completedCount}/${targets.length})`}
        </button>
      </div>
    </div>
  );
};
