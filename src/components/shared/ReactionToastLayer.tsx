import React from 'react';
import type { PitchReactionEvent } from '@shared/types';
import { useI18n } from '../../lib/i18nContext';

interface ReactionToastLayerProps {
  reactions: PitchReactionEvent[];
}

export const ReactionToastLayer: React.FC<ReactionToastLayerProps> = ({ reactions }) => {
  const { t } = useI18n();

  return (
    <div className="pointer-events-none absolute bottom-6 right-6 z-40 flex flex-col items-end gap-2 max-w-xs">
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
