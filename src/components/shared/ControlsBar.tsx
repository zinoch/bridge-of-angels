import React, { useEffect, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../../lib/i18nContext';
import { sfx } from '../../lib/audio';

interface ControlsBarProps {
  variant?: 'stage' | 'phone';
  showSound?: boolean;
  /** Hide BGM/SFX icons on <640px phones (used on TitlePage so mobile header stays crisp 1-line). */
  hideAudioOnMobile?: boolean;
}

export const ControlsBar: React.FC<ControlsBarProps> = ({
  variant = 'stage',
  showSound = true,
  hideAudioOnMobile = false,
}) => {
  const { locale, toggleLocale, t } = useI18n();
  const [soundOn, setSoundOn] = useState(() => sfx.isEnabled());
  const [bgmOn, setBgmOn] = useState(() => sfx.isBgmEnabled());
  const [bgmPlaying, setBgmPlaying] = useState(() => sfx.isBgmPlaying());

  useEffect(() => {
    return sfx.subscribe(() => {
      setSoundOn(sfx.isEnabled());
      setBgmOn(sfx.isBgmEnabled());
      setBgmPlaying(sfx.isBgmPlaying());
    });
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    sfx.setEnabled(next);
    if (next) sfx.tick();
  };

  const handleToggleBgm = () => {
    const next = !bgmOn;
    if (next && !soundOn) {
      sfx.setEnabled(true);
    }
    sfx.setBgmEnabled(next);
    if (next) sfx.tick();
  };

  const baseClass =
    variant === 'stage'
      ? 'border border-[rgba(28,25,23,0.1)] bg-[#ffffff] text-[#1c1917] hover:border-[rgba(217,107,67,0.5)]'
      : 'border border-[rgba(28,25,23,0.12)] bg-white text-[#1c1917] hover:border-[rgba(217,107,67,0.5)]';

  const bgmActive = soundOn && bgmOn;
  const audioDisplayClass = hideAudioOnMobile ? 'hidden sm:inline-flex' : 'inline-flex';

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {showSound && (
        <button
          id={`bgm-toggle-${variant}`}
          type="button"
          onClick={handleToggleBgm}
          aria-pressed={bgmActive}
          aria-label={bgmActive ? t.nav.bgmOn : t.nav.bgmOff}
          className={`${audioDisplayClass} items-center justify-center gap-1.5 rounded-xl min-h-[36px] min-w-[36px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${baseClass}`}
          title={bgmActive ? t.nav.bgmOn : t.nav.bgmOff}
        >
          <Music
            aria-hidden="true"
            className={`w-3.5 h-3.5 ${
              bgmActive ? 'text-[#b84b24]' : 'opacity-45'
            } ${bgmPlaying ? 'animate-pulse' : ''}`}
          />
          <span className="hidden sm:inline">{bgmActive ? t.nav.bgmOn : t.nav.bgmOff}</span>
        </button>
      )}
      {showSound && (
        <button
          id={`sound-toggle-${variant}`}
          type="button"
          onClick={handleToggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? t.nav.soundOn : t.nav.soundOff}
          className={`${audioDisplayClass} items-center justify-center gap-1.5 rounded-xl min-h-[36px] min-w-[36px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${baseClass}`}
          title={soundOn ? t.nav.soundOn : t.nav.soundOff}
        >
          {soundOn ? (
            <Volume2 aria-hidden="true" className="w-3.5 h-3.5 text-[#b84b24]" />
          ) : (
            <VolumeX aria-hidden="true" className="w-3.5 h-3.5 opacity-50" />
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
        className={`inline-flex items-center justify-center rounded-xl min-h-[36px] px-2.5 sm:px-3 py-1.5 text-xs font-mono-tabular font-semibold tracking-wider whitespace-nowrap shrink-0 transition cursor-pointer ${baseClass}`}
        aria-label={locale === 'ko' ? 'Switch language to English' : '한국어로 언어 전환'}
      >
        <span className={locale === 'ko' ? 'text-[#b84b24]' : 'text-[#5e5850]/65'}>KR</span>
        <span className="mx-1 text-[#5e5850]/45" aria-hidden="true">/</span>
        <span className={locale === 'en' ? 'text-[#b84b24]' : 'text-[#5e5850]/65'}>EN</span>
      </button>
    </div>
  );
};
