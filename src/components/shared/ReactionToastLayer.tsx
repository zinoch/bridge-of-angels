import React from 'react';
import type { DebateStanceEntry, PitchReactionEvent } from '@shared/types';
import { useI18n } from '../../lib/i18nContext';

interface ReactionToastLayerProps {
  reactions: PitchReactionEvent[];
  stanceToasts?: DebateStanceEntry[];
}

export const ReactionToastLayer: React.FC<ReactionToastLayerProps> = ({
  reactions,
  stanceToasts = [],
}) => {
  const { t } = useI18n();

  return (
    <div className="pointer-events-none absolute bottom-5 right-5 z-40 flex flex-col items-end gap-2 max-w-sm">
      {stanceToasts.map((stance) => {
        const meta = t.debate.stanceLabels[stance.kind];
        const isVeto = stance.kind === 'veto';
        return (
          <div
            key={`${stance.speakerId}-${stance.timestamp}`}
            className={`rounded-2xl border px-4 py-2.5 shadow-xl backdrop-blur-md max-w-xs sm:max-w-sm space-y-0.5 ${
              isVeto
                ? 'bg-[#fff7f4]/95 border-[#d96b43]/40'
                : 'bg-[#fffdf8]/95 border-[#c8963e]/45'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className={isVeto ? 'text-[#d96b43]' : 'text-[#a87b2d]'}>
                {meta.emoji} {meta.label} · {stance.speakerName}
              </span>
              <span className="font-mono-tabular text-[10.5px] text-[#6e675f] shrink-0">
                {stance.equityPercent.toFixed(1)}%
              </span>
            </div>
            <p className="text-xs font-semibold text-[#1c1917] leading-snug">
              {t.debate.stanceHeadline(stance.kind, stance.speakerName, stance.targetPlayerName)}
            </p>
          </div>
        );
      })}

      {reactions.map((item) => {
        const meta = t.reactions[item.reaction];
        return (
          <div
            key={item.id}
            className="reaction-float flex items-center gap-2 rounded-xl border border-[rgba(28,25,23,0.12)] bg-[#ffffff]/95 px-3.5 py-2 shadow-xl"
          >
            <span className="text-lg leading-none">{meta.emoji}</span>
            <span className="text-xs font-bold text-[#a87b2d]">{meta.label}</span>
            <span className="text-xs text-[#1c1917]/80 font-medium">· {item.playerName}</span>
          </div>
        );
      })}
    </div>
  );
};
