import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../../lib/i18nContext';
import { sfx } from '../../lib/audio';

interface ControlsBarProps {
  variant?: 'stage' | 'phone';
  showSound?: boolean;
}

export const ControlsBar: React.FC<ControlsBarProps> = ({
  variant = 'stage',
  showSound = true,
}) => {
  const { locale, toggleLocale, t } = useI18n();
  const [soundOn, setSoundOn] = useState(() => sfx.isEnabled());

  const handleToggleSound = () => {
    const next = !soundOn;
    sfx.setEnabled(next);
    setSoundOn(next);
    if (next) sfx.tick();
  };

  const baseClass =
    variant === 'stage'
      ? 'border border-[rgba(28,25,23,0.1)] bg-[#ffffff] text-[#1c1917] hover:border-[rgba(217,107,67,0.5)]'
      : 'border border-[rgba(28,25,23,0.12)] bg-white text-[#1c1917] hover:border-[rgba(217,107,67,0.5)]';

  return (
    <div className="flex items-center gap-2">
      {showSound && (
        <button
          id={`sound-toggle-${variant}`}
          type="button"
          onClick={handleToggleSound}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${baseClass}`}
          title={soundOn ? t.nav.soundOn : t.nav.soundOff}
        >
          {soundOn ? (
            <Volume2 className="w-3.5 h-3.5 text-[#d96b43]" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 opacity-50" />
          )}
          <span className="hidden sm:inline">{soundOn ? t.nav.soundOn : t.nav.soundOff}</span>
        </button>
      )}
      <button
        id={`lang-toggle-${variant}`}
        type="button"
        onClick={() => {
          sfx.tick();
          toggleLocale();
        }}
        className={`inline-flex items-center rounded-xl px-3 py-1.5 text-xs font-mono-tabular font-semibold tracking-wider transition cursor-pointer ${baseClass}`}
        aria-label="Toggle KR / EN language"
      >
        <span className={locale === 'ko' ? 'text-[#d96b43]' : 'opacity-45'}>KR</span>
        <span className="mx-1 opacity-30">/</span>
        <span className={locale === 'en' ? 'text-[#d96b43]' : 'opacity-45'}>EN</span>
      </button>
    </div>
  );
};
