import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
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
  const { t, locale } = useI18n();
  const targets = useMemo(() => startups.filter((s) => !s.isOwn), [startups]);
  const candidatePlayers = useMemo(() => players.filter((p) => p.id !== playerId), [players, playerId]);
  const playerMap = useMemo(() => new Map(candidatePlayers.map((p) => [p.id, p])), [candidatePlayers]);
  const startupMap = useMemo(() => new Map(targets.map((s) => [s.id, s])), [targets]);

  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const [openStartupId, setOpenStartupId] = useState<string | null>(() => targets[0]?.id ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Ensure initial open card if targets arrive after mount
  useEffect(() => {
    if (targets.length === 0) return;
    setOpenStartupId((curr) => {
      if (curr && targets.some((s) => s.id === curr)) return curr;
      const firstUnmatched = targets.find((s) => !guesses[s.id]);
      return firstUnmatched ? firstUnmatched.id : null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets.length]);

  const completedCount = targets.filter((st) => Boolean(guesses[st.id])).length;
  const allFilled = targets.length > 0 && completedCount === targets.length;
  const progressPct = targets.length > 0 ? Math.round((completedCount / targets.length) * 100) : 0;

  // Map playerId -> startupId where they are currently assigned
  const assignedByPlayer = useMemo(() => {
    const map = new Map<string, string>();
    for (const [sid, pid] of Object.entries(guesses)) {
      if (pid) map.set(pid, sid);
    }
    return map;
  }, [guesses]);

  const scrollCardIntoView = (startupId: string) => {
    setTimeout(() => {
      cardRefs.current[startupId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 140);
  };

  const handleSelectFounder = (startupId: string, founderId: string) => {
    sfx.tick();
    const currentIdx = targets.findIndex((s) => s.id === startupId);
    const startup = startupMap.get(startupId);
    const founder = playerMap.get(founderId);

    const next: Record<string, string> = { ...guesses };
    if (next[startupId] === founderId) {
      // Tapping the already-picked founder clears it and keeps this card open
      delete next[startupId];
      setGuesses(next);
      if (startup) {
        setAnnouncement(locale === 'ko' ? `${startup.name} 선택 해제됨` : `${startup.name} cleared`);
      }
      return;
    }

    // Remove this founder from any other startup so 1-to-1 matching stays strict
    for (const [otherSid, pid] of Object.entries(next)) {
      if (otherSid !== startupId && pid === founderId) {
        delete next[otherSid];
      }
    }
    next[startupId] = founderId;
    setGuesses(next);
    if (startup && founder) {
      setAnnouncement(
        locale === 'ko'
          ? `${startup.name}의 창업자로 ${founder.name} 선택됨`
          : `Matched ${startup.name} to ${founder.name}`,
      );
    }

    // Auto-advance to the next unmatched startup (scanning forward, then wrapping around)
    const after = targets.slice(currentIdx + 1).find((s) => !next[s.id]);
    const before = targets.slice(0, Math.max(0, currentIdx)).find((s) => !next[s.id]);
    const nextTarget = after ?? before ?? null;

    setOpenStartupId(nextTarget ? nextTarget.id : null);
    if (nextTarget) {
      scrollCardIntoView(nextTarget.id);
    }
  };

  const handleClearPick = (startupId: string) => {
    sfx.tick();
    setGuesses((prev) => {
      const next = { ...prev };
      delete next[startupId];
      return next;
    });
  };

  if (hasSubmitted) {
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-2xl p-6 text-center space-y-2.5">
        <CheckCircle2 aria-hidden="true" className="w-10 h-10 text-[#b84b24] mx-auto" />
        <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">{t.guess.submitted}</h3>
        <p className="text-xs text-[#5e5850]">{t.common.waitingOthers}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-24">
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Progress & quick instruction header */}
      <div className="bg-[#ebe6dc] rounded-2xl px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1c1917]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Search aria-hidden="true" className="w-3.5 h-3.5 text-[#a8411d] shrink-0" />
            <span className="truncate">
              {locale === 'ko'
                ? '이름표를 톡! 누르면 다음 카드로 자동 이동해요'
                : 'Tap a founder chip — next brand opens automatically'}
            </span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-tabular font-bold text-[#a8411d]">
              {completedCount} / {targets.length}
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  setGuesses({});
                  setOpenStartupId(targets[0]?.id ?? null);
                }}
                aria-label={locale === 'ko' ? '모든 선택 초기화' : 'Reset all matches'}
                className="inline-flex items-center justify-center min-h-[28px] min-w-[28px] rounded-lg text-[11px] font-semibold text-[#5e5850] hover:text-[#1c1917] cursor-pointer"
                title={locale === 'ko' ? '모두 초기화' : 'Reset all'}
              >
                <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 w-full rounded-full bg-white/70 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#c04d24] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Accordion list */}
      <div className="space-y-2">
        {targets.map((st, idx) => {
          const isOpen = openStartupId === st.id;
          const pickedId = guesses[st.id] ?? '';
          const pickedPlayer = pickedId ? playerMap.get(pickedId) : undefined;
          const panelId = `guess-panel-${st.id}`;

          const unassignedCandidates = candidatePlayers.filter((p) => !assignedByPlayer.has(p.id));
          const usedElsewhereCandidates = candidatePlayers.filter((p) => {
            const ownerSid = assignedByPlayer.get(p.id);
            return Boolean(ownerSid && ownerSid !== st.id);
          });
          const isLastCandidateOnly = !pickedPlayer && unassignedCandidates.length === 1;

          return (
            <div
              key={st.id}
              ref={(el) => {
                cardRefs.current[st.id] = el;
              }}
              className={`rounded-2xl border transition-all overflow-hidden ${
                isOpen
                  ? 'bg-[#ffffff] border-[#c04d24]/55 shadow-[0_14px_30px_-16px_rgba(192,77,36,0.28)]'
                  : pickedPlayer
                    ? 'bg-[#ffffff]/90 border-[rgba(28,25,23,0.1)]'
                    : 'bg-[#ffffff] border-[rgba(28,25,23,0.1)]'
              }`}
            >
              {/* Accordion Header Row */}
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  setOpenStartupId((curr) => (curr === st.id ? null : st.id));
                }}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="w-full p-3 flex items-center gap-2.5 text-left cursor-pointer hover:bg-[#faf8f5]/70 transition"
              >
                {pickedPlayer ? (
                  <span className="w-6 h-6 rounded-full bg-[#2f855a]/15 text-[#1f5c3e] flex items-center justify-center shrink-0">
                    <Check aria-hidden="true" className="w-3.5 h-3.5 stroke-[2.75]" />
                  </span>
                ) : (
                  <span
                    className={`w-6 h-6 rounded-full font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      isOpen
                        ? 'bg-[#c04d24] text-white'
                        : 'bg-[#ebe6dc] text-[#4a443d]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                )}

                <BrandLogoView
                  src={st.logoDataUrl}
                  alt={st.name}
                  className={`${isOpen ? 'w-14 h-11' : 'w-11 h-9'} shrink-0 transition-all`}
                />

                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#1c1917] truncate">{st.name}</p>
                  {!isOpen && st.tagline && (
                    <p className="text-[11px] text-[#5e5850] truncate">{st.tagline}</p>
                  )}
                  {isOpen && (
                    <p className="text-[11px] font-semibold text-[#8a631c]">{t.sectors[st.sector]}</p>
                  )}
                </div>

                {pickedPlayer ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf3e6] border border-[#c8963e]/40 px-2.5 py-1 text-xs font-bold text-[#1c1917] max-w-[120px] shrink-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: pickedPlayer.avatarColor }}
                    />
                    <span className="truncate">{pickedPlayer.name}</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-[#b84b24] bg-[#c04d24]/10 rounded-full px-2.5 py-1 shrink-0">
                    {locale === 'ko' ? '선택' : 'Pick'}
                  </span>
                )}

                <ChevronDown
                  aria-hidden="true"
                  className={`w-4 h-4 text-[#5e5850] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#b84b24]' : ''
                  }`}
                />
              </button>

              {/* Accordion Expanded Body */}
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-[rgba(28,25,23,0.06)] space-y-3 bg-[#faf8f5]/60">
                      {/* Full tagline clue */}
                      {st.tagline && (
                        <p className="text-xs text-[#595249] bg-white rounded-xl px-3 py-2 border border-[rgba(28,25,23,0.06)] leading-relaxed">
                          “{st.tagline}”
                        </p>
                      )}

                      {/* Currently selected founder pill */}
                      {pickedPlayer && (
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#faf3e6] border border-[#c8963e]/30 px-3 py-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: pickedPlayer.avatarColor }}
                            />
                            <span className="text-xs font-bold text-[#1c1917] truncate">
                              {locale === 'ko'
                                ? `현재 지목: ${pickedPlayer.name}`
                                : `Selected: ${pickedPlayer.name}`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleClearPick(st.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#b4532f] hover:underline cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                            {locale === 'ko' ? '해제' : 'Clear'}
                          </button>
                        </div>
                      )}

                      {/* Primary available (unassigned) founder chips */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold text-[#6e675f]">
                            {locale === 'ko'
                              ? '누가 만들었을까요? 이름을 눌러 주세요'
                              : 'Who built this? Tap a name'}
                          </p>
                          {isLastCandidateOnly && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#a87b2d]">
                              <Sparkles className="w-3 h-3" />
                              {locale === 'ko' ? '마지막 남은 후보!' : 'Last remaining!'}
                            </span>
                          )}
                        </div>

                        {unassignedCandidates.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {unassignedCandidates.map((p) => (
                              <motion.button
                                key={p.id}
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                onClick={() => handleSelectFounder(st.id, p.id)}
                                className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-[13.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition ${
                                  isLastCandidateOnly
                                    ? 'bg-[#faf3e6] border-[#c8963e] text-[#1c1917] shadow-[0_6px_16px_-8px_rgba(200,150,62,0.55)]'
                                    : 'bg-white border-[rgba(28,25,23,0.14)] hover:border-[#d96b43] hover:bg-[#fffaf7] text-[#1c1917] shadow-[0_3px_10px_-6px_rgba(28,25,23,0.18)]'
                                }`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: p.avatarColor }}
                                />
                                <span>{p.name}</span>
                              </motion.button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#6e675f] py-1">
                            {locale === 'ko'
                              ? '모든 후보가 배정되었습니다. 아래에서 자리를 바꿀 수 있어요.'
                              : 'Everyone is assigned. Tap a name below to move them here.'}
                          </p>
                        )}
                      </div>

                      {/* Secondary muted row: already assigned elsewhere (1-tap reassign/move!) */}
                      {usedElsewhereCandidates.length > 0 && (
                        <div className="pt-2 border-t border-[rgba(28,25,23,0.06)] space-y-1.5">
                          <p className="text-[10.5px] font-semibold text-[#8a8279] inline-flex items-center gap-1">
                            <ArrowRightLeft className="w-3 h-3" />
                            {locale === 'ko'
                              ? '이미 다른 회사에 지목한 친구 (누르면 이 회사로 이동)'
                              : 'Assigned elsewhere (tap to move here)'}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {usedElsewhereCandidates.map((p) => {
                              const prevSid = assignedByPlayer.get(p.id);
                              const prevName = prevSid ? startupMap.get(prevSid)?.name : '';
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => handleSelectFounder(st.id, p.id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-dashed border-[rgba(28,25,23,0.14)] bg-white/60 hover:bg-white text-[12px] font-semibold text-[#6e675f] hover:text-[#1c1917] inline-flex items-center gap-1.5 cursor-pointer transition"
                                >
                                  <span
                                    className="w-2 h-2 rounded-full opacity-60 shrink-0"
                                    style={{ backgroundColor: p.avatarColor }}
                                  />
                                  <span>{p.name}</span>
                                  {prevName && (
                                    <span className="text-[10px] text-[#9b9389] max-w-[78px] truncate">
                                      ({prevName})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* All matched celebratory hint */}
      {allFilled && (
        <div className="rounded-2xl bg-[#f4faf5] border border-[#2f855a]/25 px-3.5 py-2.5 text-xs font-semibold text-[#1f5c3e] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#2f855a] shrink-0" />
          <span>
            {locale === 'ko'
              ? '모든 브랜드 매칭 완료! 위에서 확인하거나 바로 제출하세요.'
              : 'All brands matched! Review above or submit now.'}
          </span>
        </div>
      )}

      {/* Sticky Submit Footer */}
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
