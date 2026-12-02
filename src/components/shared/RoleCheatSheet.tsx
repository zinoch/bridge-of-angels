import React from 'react';
import { Briefcase, Crown, Gift, HandHeart, Landmark, ShieldAlert, Sparkles } from 'lucide-react';
import { useI18n } from '../../lib/i18nContext';

const ICONS = {
  angel: Sparkles,
  founder: Briefcase,
  board: Landmark,
  ceo: Crown,
};

export const RoleCheatSheet: React.FC = () => {
  const { t } = useI18n();

  return (
    <section className="w-full space-y-6">
      {/* Special Edition Motivation & Rewards Banner (Disclosed upfront on Game Intro) */}
      <div
        id="special-edition-rewards"
        className="ceramic-card rounded-[26px] p-6 border-[#c8963e]/35 bg-gradient-to-br from-white via-white to-[#faf3e6]/70 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-[#a87b2d]">
              <Gift className="w-3.5 h-3.5 text-[#d96b43]" />
              {t.rewards.eyebrow}
            </span>
            <h2 className="font-editorial text-xl font-extrabold text-[#1c1917]">
              {t.rewards.title}
            </h2>
          </div>
          <p className="text-xs text-[#6e675f] max-w-md">{t.rewards.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#faf8f5] border border-[#c8963e]/30 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#a87b2d]">{t.rewards.topThreeLabel}</span>
              <Crown className="w-4 h-4 text-[#c8963e]" />
            </div>
            <p className="font-editorial text-[15px] font-extrabold text-[#1c1917]">
              {t.rewards.topThreeValue}
            </p>
          </div>

          <div className="rounded-2xl bg-[#faf8f5] border border-[#d96b43]/25 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#d96b43]">{t.rewards.mentorLabel}</span>
              <HandHeart className="w-4 h-4 text-[#d96b43]" />
            </div>
            <p className="font-editorial text-[15px] font-extrabold text-[#1c1917]">
              {t.rewards.mentorValue}
            </p>
            <p className="text-[11.5px] text-[#6e675f] leading-relaxed">{t.rewards.mentorRule}</p>
          </div>

          <div className="rounded-2xl bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#595249]">{t.rewards.auditorLabel}</span>
              <ShieldAlert className="w-4 h-4 text-[#6e675f]" />
            </div>
            <p className="font-editorial text-[15px] font-extrabold text-[#1c1917]">
              {t.rewards.auditorValue}
            </p>
            <p className="text-[11.5px] text-[#6e675f] leading-relaxed">{t.rewards.auditorRule}</p>
          </div>
        </div>
      </div>

      {/* Core 4 Governance Titles */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <h2 className="font-editorial text-lg font-extrabold text-[#1c1917]">
            {t.cheatSheetTitle}
          </h2>
          <p className="text-xs text-[#6e675f]">{t.cheatSheetSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {t.roles.map((role) => {
            const Icon = ICONS[role.key];
            const isHighlight = role.key === 'board' || role.key === 'ceo';
            return (
              <div
                key={role.key}
                className="boardroom-panel rounded-2xl p-4 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg ${
                      isHighlight
                        ? 'bg-[#c8963e]/15 text-[#a87b2d]'
                        : 'bg-[#d96b43]/15 text-[#d96b43]'
                    }`}
                  >
                    {role.badge}
                  </span>
                  <Icon
                    className={`w-4 h-4 ${isHighlight ? 'text-[#a87b2d]' : 'text-[#d96b43]'}`}
                  />
                </div>

                <div>
                  <h3 className="font-editorial text-base font-extrabold text-[#1c1917]">
                    {role.title}
                  </h3>
                  <p className="text-xs font-medium text-[#a87b2d] mt-0.5">{role.subtitle}</p>
                  <p className="text-xs text-[#6e675f] leading-relaxed mt-2">{role.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
