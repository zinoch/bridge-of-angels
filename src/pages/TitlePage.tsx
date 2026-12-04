import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BookOpen, Gift, KeyRound, Monitor, Sparkles, X } from 'lucide-react';
import { useI18n } from '../lib/i18nContext';
import { sfx } from '../lib/audio';
import { ControlsBar } from '../components/shared/ControlsBar';
import { RoleCheatSheet } from '../components/shared/RoleCheatSheet';
import { BrandEmblem } from '../components/shared/BrandEmblem';
import { AngelBridgeMascot } from '../components/shared/AngelBridgeMascot';

interface TitlePageProps {
  onNavigate: (path: string) => void;
}

const ease = [0.22, 1, 0.36, 1] as const;

export const TitlePage: React.FC<TitlePageProps> = ({ onNavigate }) => {
  const { t, locale } = useI18n();
  const [joinCode, setJoinCode] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const isLargeScreen = typeof window !== 'undefined' && window.innerWidth >= 768;
    sfx.setBgmMood(isLargeScreen ? 'garage' : 'off');
  }, []);

  const [leadMain, leadSub] = t.hero.lead.split(' — ');

  const go = (path: string) => {
    sfx.tick();
    onNavigate(path);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    go(clean ? `/play?code=${clean}` : '/play');
  };

  const cards = [
    {
      id: 'title-open-host',
      path: '/host',
      icon: Monitor,
      title: t.nav.openHost,
      desc: t.nav.openHostDesc,
      tag: locale === 'ko' ? '호스트' : 'Host',
      accent: '#d96b43',
    },
    {
      id: 'title-join-play',
      path: '/play',
      icon: KeyRound,
      title: t.nav.joinPhone,
      desc: t.nav.joinPhoneDesc,
      tag: locale === 'ko' ? '참가자' : 'Players',
      accent: '#1c1917',
    },
    {
      id: 'title-open-sim',
      path: '/sim',
      icon: Sparkles,
      title: t.nav.openSim,
      desc: t.nav.openSimDesc,
      tag: '/sim',
      accent: '#c8963e',
    },
  ];

  return (
    <div className="canvas-ambient min-h-screen flex flex-col">
      {/* Compact Header */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BrandEmblem size={26} />
          <span className="font-editorial text-[13.5px] sm:text-[14px] text-[#1c1917] whitespace-nowrap truncate">
            {t.appName}
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            id="title-guide-btn"
            type="button"
            onClick={() => {
              sfx.tick();
              setShowGuide(true);
            }}
            className="btn-ghost inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d96b43] shrink-0" />
            <span className="hidden sm:inline">{t.hero.guideToggle}</span>
            <span className="sm:hidden">{locale === 'ko' ? '규칙' : 'Rules'}</span>
          </button>
          <ControlsBar variant="stage" hideAudioOnMobile />
        </div>
      </div>

      {/* Single-Viewport Above-the-Fold Launchpad */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-col justify-center gap-5">
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease }}
          className="text-center flex flex-col items-center gap-2"
        >
          <AngelBridgeMascot />
          <p className="text-[10.5px] font-semibold tracking-[0.22em] text-[#d96b43]">{t.hero.eyebrow}</p>
          <h1
            id="title-heading"
            className="font-editorial text-[36px] sm:text-[50px] leading-[1.04] text-[#1c1917]"
          >
            {t.appName}
          </h1>
          <p className="text-[13.5px] sm:text-[15px] text-[#6e675f] max-w-2xl leading-relaxed break-keep">
            <span>{leadMain}</span>
            {leadSub && (
              <>
                <br />
                <span className="text-[#57514a] font-medium">— {leadSub}</span>
              </>
            )}
          </p>
        </motion.header>

        {/* 3 Launch Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {cards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.id}
                id={card.id}
                type="button"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.06 + idx * 0.06, ease }}
                onClick={() => go(card.path)}
                className="group ceramic-card interactive-card rounded-[22px] p-5 text-left flex flex-col gap-3.5 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${card.accent}14` }}
                  >
                    <Icon className="w-5 h-5" style={{ color: card.accent }} />
                  </span>
                  <span className="text-[11px] font-semibold text-[#6e675f] rounded-full border border-[rgba(28,25,23,0.08)] px-2.5 py-0.5">
                    {card.tag}
                  </span>
                </div>
                <div className="space-y-1">
                  <h2 className="font-editorial text-[17px] leading-snug text-[#1c1917]">{card.title}</h2>
                  <p className="text-[12.5px] text-[#6e675f] leading-relaxed">{card.desc}</p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#d96b43]">
                  {locale === 'ko' ? '시작하기' : 'Open'}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </motion.button>
            );
          })}
        </section>

        {/* Compact 1-Glance 5-Step Flow + Quick Deal Code + Special Edition Gifts */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <div className="lg:col-span-8 ceramic-card rounded-[22px] p-4 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {t.hero.quickFlow.map((step) => (
                <div
                  key={step.num}
                  className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] px-2.5 py-2"
                >
                  <p className="font-mono-tabular text-[10px] font-bold text-[#d96b43]">{step.num}</p>
                  <p className="font-bold text-[12px] text-[#1c1917] mt-0.5 leading-tight">{step.label}</p>
                  <p className="text-[10.5px] text-[#6e675f] mt-0.5 leading-snug">{step.tip}</p>
                </div>
              ))}
            </div>

            <div
              id="special-edition-rewards"
              className="rounded-xl bg-[#faf3e6]/85 border border-[#c8963e]/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            >
              <span className="inline-flex items-center gap-1.5 font-bold text-[#a87b2d]">
                <Gift className="w-3.5 h-3.5 text-[#d96b43] shrink-0" />
                {t.rewards.topThreeLabel}:{' '}
                <span className="text-[#1c1917]">{t.rewards.topThreeValue}</span>
              </span>
              <span className="text-[#6e675f] font-medium">
                {t.rewards.mentorLabel}: <strong className="text-[#1c1917]">CEO</strong> ·{' '}
                {t.rewards.auditorLabel}: <strong className="text-[#1c1917]">{t.rewards.auditorValue}</strong>
              </span>
            </div>
          </div>

          <form
            onSubmit={handleJoinSubmit}
            className="lg:col-span-4 ceramic-card rounded-[22px] p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <h3 className="font-editorial text-[14.5px] text-[#1c1917]">
                {locale === 'ko' ? '딜 코드를 받으셨나요?' : 'Got a deal code?'}
              </h3>
              <p className="text-[11.5px] text-[#6e675f] mt-0.5">
                {locale === 'ko'
                  ? '보드룸 스크린 상단의 4자리 코드 입력'
                  : 'Enter the 4 letters from the boardroom screen'}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                id="title-join-code"
                value={joinCode}
                maxLength={4}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder={t.nav.roomCodePlaceholder}
                className="min-w-0 flex-1 font-mono-tabular rounded-xl border border-[rgba(28,25,23,0.12)] bg-[#faf8f5] px-3 py-2.5 text-center text-[16px] font-bold tracking-[0.22em] uppercase text-[#1c1917] placeholder:text-[12px] placeholder:tracking-normal placeholder:font-sans placeholder:font-medium placeholder:text-[#6e675f]/60 focus:outline-none focus:border-[#d96b43]"
              />
              <button type="submit" className="btn-terracotta px-4 text-[13px] cursor-pointer">
                {t.nav.enterRoom}
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* Expandable Full Guide & Rewards Modal (keeps main screen zero-scroll) */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowGuide(false)}
            className="fixed inset-0 z-50 bg-[#1c1917]/35 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#faf8f5] border border-[rgba(28,25,23,0.12)] rounded-[28px] max-w-5xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BrandEmblem size={26} />
                  <span className="font-editorial text-base text-[#1c1917]">{t.hero.guideToggle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="btn-ghost p-1.5 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <RoleCheatSheet />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
