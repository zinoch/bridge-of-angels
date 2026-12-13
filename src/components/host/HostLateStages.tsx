import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Download,
  FileText,
  Gift,
  HandHeart,
  Landmark,
  Megaphone,
  Mic,
  Palette,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Vote,
  X,
} from 'lucide-react';
import {
  PITCH_DURATION_OPTIONS,
  type DebateControlPayload,
  type HostRoomView,
  type PitchControlPayload,
  type PitchDurationOption,
} from '@shared/types';
import { useI18n } from '../../lib/i18nContext';
import { sfx } from '../../lib/audio';
import { exportFullSessionReportPng, exportPressReleaseCardPng } from '../../lib/pressCardExport';
import { BrandLogoView } from '../shared/BrandLogoView';
import { AngelAvatarBadge } from '../shared/AngelAvatarBadge';

interface HostLateStagesProps {
  state: HostRoomView;
  onPitchControl: (payload: Omit<PitchControlPayload, 'roomCode'>) => void;
  onDrawVcQuestion: (clear?: boolean) => void;
  onDebateControl: (payload: Omit<DebateControlPayload, 'roomCode'>) => void;
  onAdvancePhase: () => void;
  onPlayAgain: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const HostLateStages: React.FC<HostLateStagesProps> = ({
  state,
  onPitchControl,
  onDrawVcQuestion,
  onDebateControl,
  onAdvancePhase,
  onPlayAgain,
}) => {
  const { t, locale } = useI18n();
  const prevRemRef = useRef<number>(state.pitchTimer.remainingSeconds);
  const prevDebateRemRef = useRef<number>(state.debateTimer.remainingSeconds);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);

  useEffect(() => {
    if (state.phase !== 'PITCHING') return;
    const rem = state.pitchTimer.remainingSeconds;
    const prev = prevRemRef.current;
    prevRemRef.current = rem;

    if (state.pitchTimer.running && rem === 30 && prev === 31) {
      sfx.warning30s();
    } else if (state.pitchTimer.running && rem > 0 && rem < prev) {
      if (rem <= 10) {
        sfx.tickTock(rem % 2 === 0);
      } else if (rem % 2 === 0) {
        sfx.tickTock(rem % 4 === 0);
      }
    } else if (rem === 0 && prev > 0) {
      sfx.buzzer();
    }
  }, [state.phase, state.pitchTimer.remainingSeconds, state.pitchTimer.running]);

  useEffect(() => {
    if (state.phase !== 'BOARD_DEBATE') return;
    const rem = state.debateTimer.remainingSeconds;
    const prev = prevDebateRemRef.current;
    prevDebateRemRef.current = rem;

    if (state.debateTimer.running && rem === 10 && prev === 11) {
      sfx.warning30s();
    } else if (state.debateTimer.running && rem > 0 && rem < prev) {
      if (rem <= 5) {
        sfx.tickTock(rem % 2 === 0);
      }
    } else if (rem === 0 && prev > 0) {
      sfx.buzzer();
    }
  }, [state.phase, state.debateTimer.remainingSeconds, state.debateTimer.running]);

  // 7. PITCHING
  if (state.phase === 'PITCHING') {
    const timer = state.pitchTimer;
    const current = state.startups.find((s) => s.id === timer.currentStartupId) ?? state.startups[0];
    const isUrgent = timer.remainingSeconds <= 30 && timer.remainingSeconds > 0;
    const isOver = timer.remainingSeconds === 0;
    const progressPct =
      timer.durationSeconds > 0
        ? Math.min(100, Math.max(0, (timer.remainingSeconds / timer.durationSeconds) * 100))
        : 0;

    return (
      <div className="space-y-4">
        <div className="boardroom-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left 7 cols: Clean Venture Slide */}
          <div className="lg:col-span-7 rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#d96b43]/15 text-[#d96b43]">
                {t.pitching.stageBadge}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[#6e675f]">
                {timer.currentIndex + 1} / {timer.totalDecks}
              </span>
            </div>

            {current && (
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <BrandLogoView
                  src={current.logoDataUrl}
                  alt={current.name}
                  className="w-40 h-32 sm:w-44 sm:h-34 shrink-0"
                />
                <div className="space-y-2 text-center sm:text-left min-w-0">
                  <span className="text-xs font-semibold text-[#a87b2d]">
                    {t.sectors[current.sector]}
                  </span>
                  <h2 className="font-editorial text-3xl font-extrabold text-[#1c1917] leading-tight">
                    {current.name}
                  </h2>
                  {current.tagline && (
                    <p className="text-sm text-[#6e675f] leading-relaxed">{current.tagline}</p>
                  )}
                  <div className="pt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ffffff] border border-[rgba(28,25,23,0.08)] text-xs font-semibold text-[#1c1917]">
                    <Briefcase className="w-3.5 h-3.5 text-[#d96b43]" />
                    {locale === 'ko' ? '창업자' : 'Founder'} · {current.founderName}
                  </div>
                </div>
              </div>
            )}

            {/* VC Wildcard Q&A Ice-Breaker Card */}
            <div className="pt-2 border-t border-[rgba(28,25,23,0.07)]">
              {state.activeVcQuestion ? (
                <motion.div
                  key={state.activeVcQuestion.ko}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-[#faf3e6] border border-[#c8963e]/40 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#a87b2d]">
                      <Dices className="w-3.5 h-3.5 text-[#d96b43]" />
                      {t.pitching.vcQuestionBadge}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.tick();
                          onDrawVcQuestion(false);
                        }}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-[rgba(28,25,23,0.1)] text-[#1c1917] hover:border-[#d96b43] cursor-pointer"
                      >
                        {t.pitching.vcQuestionNext}
                      </button>
                      <button
                        type="button"
                        aria-label={t.pitching.vcQuestionClear}
                        onClick={() => {
                          sfx.tick();
                          onDrawVcQuestion(true);
                        }}
                        className="p-1 rounded-lg bg-white border border-[rgba(28,25,23,0.1)] text-[#6e675f] hover:text-[#d96b43] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="font-editorial text-sm sm:text-[15px] font-bold text-[#1c1917] leading-snug">
                    “{locale === 'ko' ? state.activeVcQuestion.ko : state.activeVcQuestion.en}”
                  </p>
                </motion.div>
              ) : (
                <div className="flex justify-end">
                  <button
                    id="pitch-vc-question-btn"
                    type="button"
                    onClick={() => {
                      sfx.joinChime();
                      onDrawVcQuestion(false);
                    }}
                    className="rounded-xl px-3.5 py-2 bg-white border border-[#c8963e]/40 hover:border-[#d96b43] text-xs font-semibold text-[#1c1917] inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 text-[#d96b43]" />
                    {t.pitching.vcQuestionBtn}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right 5 cols: Minimal Timer Console */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-5 text-center space-y-3">
              <div
                className={`font-mono-tabular text-6xl font-bold tracking-tight ${
                  isOver
                    ? 'text-[#d96b43]'
                    : isUrgent
                      ? 'text-[#a87b2d]'
                      : 'text-[#1c1917]'
                }`}
              >
                {formatClock(timer.remainingSeconds)}
              </div>

              <div className="h-1.5 rounded-full bg-[#ffffff] overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    isOver || isUrgent ? 'bg-[#d96b43]' : 'bg-[#c8963e]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {isOver && <p className="text-xs font-bold text-[#d96b43]">{t.pitching.timeUp}</p>}
              {isUrgent && (
                <p className="text-xs font-bold text-[#a87b2d]">{t.pitching.thirtySecWarning}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                id="pitch-toggle-btn"
                type="button"
                onClick={() => {
                  sfx.tick();
                  onPitchControl({ action: timer.running ? 'pause' : 'start' });
                }}
                className={`${timer.running ? 'btn-sand' : 'btn-terracotta'} py-2.5 px-3 text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2`}
              >
                {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                {timer.running ? t.pitching.pause : t.pitching.start}
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  onPitchControl({ action: 'reset' });
                }}
                className="rounded-xl py-2.5 px-3 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-sm font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.pitching.reset}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {([-15, 15, 30] as const).map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onPitchControl({ action: 'adjust', deltaSeconds: delta });
                  }}
                  className="font-mono-tabular rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] hover:border-[#d96b43] text-xs font-semibold text-[#1c1917] cursor-pointer"
                >
                  {delta > 0 ? `+${delta}s` : `${delta}s`}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PITCH_DURATION_OPTIONS.map((sec: PitchDurationOption) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onPitchControl({ action: 'set_duration', durationSeconds: sec });
                  }}
                  className={`font-mono-tabular rounded-xl py-1.5 text-xs font-semibold border cursor-pointer ${
                    timer.durationSeconds === sec
                      ? 'bg-[#d96b43] text-white border-[#d96b43]'
                      : 'bg-[#faf8f5] text-[#6e675f] border-[rgba(28,25,23,0.08)]'
                  }`}
                >
                  {formatClock(sec)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={timer.currentIndex <= 0}
                onClick={() => {
                  sfx.tick();
                  onPitchControl({ action: 'prev' });
                }}
                className="rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-xs font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.pitching.prevDeck}
              </button>
              <button
                id="pitch-next-deck-btn"
                type="button"
                disabled={timer.currentIndex >= timer.totalDecks - 1}
                onClick={() => {
                  sfx.tick();
                  onPitchControl({ action: 'next' });
                }}
                className="rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-xs font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                {t.pitching.nextDeck}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="boardroom-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {state.startups.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  sfx.tick();
                  onPitchControl({ action: 'goto', index: idx });
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  idx === timer.currentIndex
                    ? 'bg-[#d96b43] text-white border-[#d96b43]'
                    : 'bg-[#faf8f5] text-[#6e675f] border-[rgba(28,25,23,0.08)] hover:text-[#1c1917] hover:border-[rgba(217,107,67,0.4)]'
                }`}
              >
                <span className="font-mono-tabular mr-1">{idx + 1}.</span>
                {st.name}
              </button>
            ))}
          </div>

          <button
            id="host-advance-btn"
            type="button"
            onClick={() => {
              sfx.phaseAdvance();
              onAdvancePhase();
            }}
            className="btn-terracotta px-5 py-2.5 text-sm cursor-pointer"
          >
            {t.pitching.proceedToPitchRanking} →
          </button>
        </div>
      </div>
    );
  }

  // 8. PITCH_RANKING
  if (state.phase === 'PITCH_RANKING') {
    const allDone = state.submittedCount >= state.totalPlayers && state.totalPlayers > 0;
    return (
      <div className="space-y-4">
        <div className="boardroom-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#1c1917]">{t.ranking.pitchSubtitle}</p>
            <p className="text-xs text-[#6e675f] mt-0.5">{t.phases.PITCH_RANKING.hostHint}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-sm font-bold text-[#a87b2d]">
              {state.submittedCount} / {state.totalPlayers} {t.ranking.ballotsCast}
            </span>
            <button
              id="host-advance-btn"
              type="button"
              onClick={() => {
                sfx.fanfare();
                onAdvancePhase();
              }}
              className={`${allDone ? 'btn-terracotta' : 'btn-sand'} px-5 py-2.5 text-sm cursor-pointer`}
            >
              {t.ranking.revealResults} →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {state.startups.map((st) => (
            <div key={st.id} className="boardroom-panel rounded-xl p-3.5 space-y-2">
              <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-full aspect-[4/3]" />
              <h4 className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                {st.name}
              </h4>
              <p className="text-xs font-semibold text-[#d96b43]">창업자 · {st.founderName}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 9. BOARD_REVEAL
  if (state.phase === 'BOARD_REVEAL') {
    const winner = state.winningStartup;
    const chairman = state.capTable.find((c) => c.isChairman);
    const totalPct = (state.capTable.reduce((acc, c) => acc + c.equityTenths, 0) / 10).toFixed(1);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {winner && (
            <div className="boardroom-panel rounded-xl p-5 flex items-center gap-4 border-[#d96b43]/35">
              <BrandLogoView
                src={winner.logoDataUrl}
                alt={winner.name}
                className="w-20 h-16 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#d96b43]">{t.board.founderTitle}</p>
                <h3 className="font-editorial text-2xl font-extrabold text-[#1c1917] truncate mt-0.5">
                  {winner.name}
                </h3>
                <p className="text-sm font-semibold text-[#1c1917]/90 mt-0.5">
                  창업자 · <span className="text-[#a87b2d]">{winner.founderName}</span>
                </p>
                <p className="font-mono-tabular text-xs text-[#6e675f] mt-1">
                  {t.ranking.brandScoreLabel} {winner.brandScore.toFixed(1)} +{' '}
                  {t.ranking.pitchScoreLabel} {winner.pitchScore.toFixed(1)} ={' '}
                  <strong className="text-[#1c1917]">{winner.totalScore.toFixed(1)}</strong>
                </p>
              </div>
            </div>
          )}

          {chairman && (
            <div className="boardroom-panel rounded-xl p-5 border-[#c8963e]/40 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#a87b2d]">
                  <Crown className="w-4 h-4" />
                  {t.board.chairmanTitle}
                </div>
                <h3 className="font-editorial text-2xl font-extrabold text-[#1c1917]">
                  {chairman.playerName}
                </h3>
                <p className="text-xs text-[#6e675f]">{t.board.chairmanSub}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono-tabular text-3xl font-bold text-[#a87b2d]">
                  {chairman.equityPercent.toFixed(1)}%
                </span>
                <p className="text-[11px] text-[#6e675f]">{t.board.votingPower}</p>
              </div>
            </div>
          )}
        </div>

        {/* Cap Table */}
        <div className="boardroom-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-editorial text-lg font-extrabold text-[#1c1917] flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#a87b2d]" />
                {t.board.capTableTitle}
              </h3>
              <p className="text-xs text-[#6e675f] mt-0.5">{t.board.capTableNote}</p>
            </div>
            <div className="flex items-center gap-3">
              <span
                id="captable-total-badge"
                className="font-mono-tabular text-xs font-bold px-3 py-1.5 rounded-lg bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-[#a87b2d]"
              >
                TOTAL: {totalPct}%
              </span>
              <button
                id="host-advance-btn"
                type="button"
                onClick={() => {
                  sfx.phaseAdvance();
                  onAdvancePhase();
                }}
                className="btn-terracotta px-5 py-2.5 text-sm cursor-pointer"
              >
                {t.board.openCeoVote} →
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {state.capTable.map((row, idx) => (
              <div
                key={row.playerId}
                className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] p-3 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-2.5 sm:w-72 shrink-0">
                  <span
                    className={`font-mono-tabular text-xs font-bold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      row.isChairman
                        ? 'bg-[#c8963e] text-white'
                        : 'bg-[#ffffff] text-[#6e675f]'
                    }`}
                  >
                    #{row.boardRank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-[#1c1917]">{row.playerName}</span>
                      {row.isChairman && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#c8963e]/20 text-[#a87b2d]">
                          의장
                        </span>
                      )}
                      {row.isFounder && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#d96b43]/20 text-[#d96b43]">
                          창업자
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tabular text-[10px] text-[#6e675f]">
                      {t.board.brandAcc} {row.brandAccuracy.toFixed(0)} · {t.board.guessAcc}{' '}
                      {row.guessAccuracy.toFixed(0)} · {t.board.pitchAcc}{' '}
                      {row.pitchAccuracy.toFixed(0)}
                    </p>
                  </div>
                </div>

                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 h-2.5 rounded-full bg-[#ffffff] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, row.equityPercent * 2)}%` }}
                      transition={{ duration: 0.55, delay: 0.05 + idx * 0.05 }}
                      className={`h-full rounded-full ${
                        row.isChairman ? 'bg-[#c8963e]' : 'bg-[#d96b43]'
                      }`}
                    />
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-[#1c1917] w-14 text-right shrink-0">
                    {row.equityPercent.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 10. BOARD_DEBATE (30s Boardroom CEO Pitch)
  if (state.phase === 'BOARD_DEBATE') {
    const timer = state.debateTimer;
    const capMap = new Map(state.capTable.map((c) => [c.playerId, c]));
    const playerMap = new Map(state.players.map((p) => [p.id, p]));
    const orderedIds =
      timer.speakerOrder.length > 0
        ? timer.speakerOrder
        : state.capTable.map((c) => c.playerId);
    const currentId = timer.currentSpeakerId ?? orderedIds[0] ?? null;
    const currentCap = currentId ? capMap.get(currentId) : undefined;
    const currentPlayer = currentId ? playerMap.get(currentId) : undefined;
    const currentStance = currentId ? state.debateStances[currentId] : undefined;
    const winning = state.winningStartup;

    const isUrgent = timer.remainingSeconds <= 10 && timer.remainingSeconds > 0;
    const isOver = timer.remainingSeconds === 0;
    const progressPct =
      timer.durationSeconds > 0
        ? Math.min(100, Math.max(0, (timer.remainingSeconds / timer.durationSeconds) * 100))
        : 0;

    return (
      <div className="space-y-4">
        {winning && (
          <div className="boardroom-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border-[#c8963e]/30">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogoView src={winning.logoDataUrl} alt={winning.name} className="w-11 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#a87b2d]">
                  {t.final.appointedCeo(winning.name)}
                </p>
                <p className="text-xs text-[#6e675f] truncate">
                  {t.final.originalFounder}: <strong className="text-[#1c1917]">{winning.founderName}</strong>
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#6e675f]">{t.debate.orderNote}</span>
          </div>
        )}

        <div className="boardroom-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left 7 cols: Speaker Spotlight + Live Stance + Ice-Breaker Prompts */}
          <div className="lg:col-span-7 rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#d96b43]/15 text-[#d96b43]">
                <Megaphone className="w-3.5 h-3.5" />
                {t.debate.stageBadge}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[#6e675f]">
                {timer.currentIndex + 1} / {Math.max(1, timer.totalSpeakers)}
              </span>
            </div>

            {currentCap && (
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <AngelAvatarBadge
                  name={currentCap.playerName}
                  seed={currentPlayer?.joinedOrder ?? currentCap.boardRank}
                  isBot={currentCap.isBot}
                  size="lg"
                />
                <div className="space-y-1.5 text-center sm:text-left min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                    <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-lg bg-white border border-[rgba(28,25,23,0.1)] text-[#1c1917]">
                      #{currentCap.boardRank}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-lg bg-[#c8963e]/15 text-[#a87b2d]">
                      {currentCap.equityPercent.toFixed(1)}% {t.board.votingPower}
                    </span>
                    {currentCap.isChairman && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#c8963e] text-white">
                        {t.ceo.chairmanBadge}
                      </span>
                    )}
                    {currentCap.isFounder && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#d96b43]/15 text-[#d96b43]">
                        {t.ceo.founderBadge}
                      </span>
                    )}
                  </div>
                  <h2 id="debate-speaker-name" className="font-editorial text-3xl font-extrabold text-[#1c1917] leading-tight">
                    {currentCap.playerName}
                  </h2>
                </div>
              </div>
            )}

            {/* Live Stance Breaking Ticker (when speaker taps stance on their phone) */}
            {currentStance ? (
              <motion.div
                key={`${currentStance.speakerId}-${currentStance.timestamp}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-xl p-4 border space-y-1 ${
                  currentStance.kind === 'veto'
                    ? 'bg-[#d96b43]/10 border-[#d96b43]/35'
                    : 'bg-[#faf3e6] border-[#c8963e]/40'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#a87b2d]">
                  <span>{t.debate.stanceLabels[currentStance.kind].emoji}</span>
                  <span>{t.debate.stanceLabels[currentStance.kind].label}</span>
                </span>
                <p
                  id="debate-stance-headline"
                  className="font-editorial text-base sm:text-lg font-extrabold text-[#1c1917] leading-snug"
                >
                  {t.debate.stanceHeadline(
                    currentStance.kind,
                    currentStance.speakerName,
                    currentStance.targetPlayerName,
                  )}
                </p>
              </motion.div>
            ) : (
              <div className="space-y-2 pt-1 border-t border-[rgba(28,25,23,0.06)]">
                <p className="text-[11px] font-bold text-[#6e675f]">{t.debate.promptGuideTitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {t.debate.prompts.map((prompt, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-white border border-[rgba(28,25,23,0.07)] px-3 py-2 text-xs font-medium text-[#4a443d]"
                    >
                      “{prompt}”
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: 30s Countdown Console */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-5 text-center space-y-3">
              <div
                id="debate-timer-clock"
                className={`font-mono-tabular text-6xl font-bold tracking-tight ${
                  isOver
                    ? 'text-[#d96b43]'
                    : isUrgent
                      ? 'text-[#a87b2d]'
                      : 'text-[#1c1917]'
                }`}
              >
                {formatClock(timer.remainingSeconds)}
              </div>

              <div className="h-1.5 rounded-full bg-[#ffffff] overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    isOver || isUrgent ? 'bg-[#d96b43]' : 'bg-[#c8963e]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {isOver && <p className="text-xs font-bold text-[#d96b43]">{t.debate.timeUp}</p>}
              {isUrgent && (
                <p className="text-xs font-bold text-[#a87b2d]">{t.debate.tenSecWarning}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                id="debate-toggle-btn"
                type="button"
                onClick={() => {
                  sfx.tick();
                  onDebateControl({ action: timer.running ? 'pause' : 'start' });
                }}
                className={`${timer.running ? 'btn-sand' : 'btn-terracotta'} py-2.5 px-3 text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2`}
              >
                {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                {timer.running ? t.pitching.pause : t.pitching.start}
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  onDebateControl({ action: 'reset' });
                }}
                className="rounded-xl py-2.5 px-3 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-sm font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.pitching.reset}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {([-10, 15, 30] as const).map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onDebateControl({ action: 'adjust', deltaSeconds: delta });
                  }}
                  className="font-mono-tabular rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] hover:border-[#d96b43] text-xs font-semibold text-[#1c1917] cursor-pointer"
                >
                  {delta > 0 ? `+${delta}s` : `${delta}s`}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={timer.currentIndex <= 0}
                onClick={() => {
                  sfx.tick();
                  onDebateControl({ action: 'prev' });
                }}
                className="rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-xs font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.debate.prevSpeaker}
              </button>
              <button
                id="debate-next-speaker-btn"
                type="button"
                disabled={timer.currentIndex >= timer.totalSpeakers - 1}
                onClick={() => {
                  sfx.tick();
                  onDebateControl({ action: 'next' });
                }}
                className="rounded-xl py-2 bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] text-xs font-semibold text-[#1c1917] inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                {t.debate.nextSpeaker}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Speaker Queue Chips + Advance to CEO Vote */}
        <div className="boardroom-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {orderedIds.map((pid, idx) => {
              const c = capMap.get(pid);
              const stance = state.debateStances[pid];
              if (!c) return null;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onDebateControl({ action: 'goto', index: idx });
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    idx === timer.currentIndex
                      ? 'bg-[#d96b43] text-white border-[#d96b43]'
                      : 'bg-[#faf8f5] text-[#6e675f] border-[rgba(28,25,23,0.08)] hover:text-[#1c1917] hover:border-[rgba(217,107,67,0.4)]'
                  }`}
                >
                  <span className="font-mono-tabular opacity-75">{idx + 1}.</span>
                  <span>{c.playerName}</span>
                  <span className="font-mono-tabular text-[10px] opacity-80">
                    {c.equityPercent.toFixed(1)}%
                  </span>
                  {stance && (
                    <span title={t.debate.stanceLabels[stance.kind].label}>
                      {t.debate.stanceLabels[stance.kind].emoji}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            id="host-advance-btn"
            type="button"
            onClick={() => {
              sfx.phaseAdvance();
              onAdvancePhase();
            }}
            className="btn-terracotta px-5 py-2.5 text-sm cursor-pointer"
          >
            {t.debate.proceedToCeoVote} →
          </button>
        </div>
      </div>
    );
  }

  // 11. CEO_VOTE
  if (state.phase === 'CEO_VOTE') {
    const winningBrand = state.winningStartup?.name ?? 'Venture';
    const allCast = state.ceoVotesCastTenths >= 1000;

    return (
      <div className="boardroom-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#a87b2d]">
              <Vote className="w-4 h-4" />
              {t.final.appointedCeo(winningBrand)}
            </div>
            <h2 className="font-editorial text-2xl font-extrabold text-[#1c1917]">
              {t.ceo.voteTitle}
            </h2>
            <p className="text-xs text-[#6e675f]">{t.phases.CEO_VOTE.hostHint}</p>
          </div>

          <div className="text-right">
            <p className="font-mono-tabular text-3xl font-bold text-[#a87b2d]">
              {state.ceoVotesCastPercent.toFixed(1)}%{' '}
              <span className="text-base text-[#6e675f]">/ 100.0%</span>
            </p>
            <p className="text-xs text-[#6e675f]">
              {t.ceo.equityExercised} ({state.ceoVotedCount}/{state.totalPlayers})
            </p>
          </div>
        </div>

        <div className="h-2.5 rounded-full bg-[#faf8f5] overflow-hidden">
          <motion.div
            animate={{ width: `${Math.min(100, state.ceoVotesCastPercent)}%` }}
            transition={{ duration: 0.35 }}
            className="h-full rounded-full bg-[#d96b43]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {state.capTable.map((member) => {
            const p = state.players.find((pl) => pl.id === member.playerId);
            const voted = Boolean(p?.hasSubmitted);
            return (
              <div
                key={member.playerId}
                className={`rounded-xl p-3.5 border flex items-center justify-between gap-2 transition ${
                  voted
                    ? 'bg-[#faf8f5] border-[#d96b43]/45 text-[#1c1917]'
                    : 'bg-[#faf8f5]/60 border-[rgba(28,25,23,0.06)] text-[#6e675f]'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{member.playerName}</p>
                  <p className="font-mono-tabular text-xs font-semibold text-[#a87b2d]">
                    {member.equityPercent.toFixed(1)}%
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                    voted ? 'bg-[#d96b43]/15 text-[#d96b43]' : 'bg-[#ffffff] text-[#6e675f]'
                  }`}
                >
                  {voted ? '완료' : '대기'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            id="host-advance-btn"
            type="button"
            onClick={() => {
              sfx.fanfare();
              onAdvancePhase();
            }}
            className={`${allCast ? 'btn-terracotta' : 'btn-sand'} px-6 py-3 text-sm cursor-pointer`}
          >
            {t.ceo.revealFinalPress} →
          </button>
        </div>
      </div>
    );
  }

  // 11. FINAL_RESULTS
  const outcome = state.finalOutcome;
  if (!outcome) return null;
  const archetype = t.final.archetypes[outcome.archetype];

  return (
    <div className="space-y-4">
      <div className="boardroom-panel rounded-xl p-6 space-y-5 border-[#c8963e]/35">
        <div className="border-b border-[rgba(28,25,23,0.08)] pb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#a87b2d]">{t.final.pressReleaseHeader}</p>
            <h2 className="font-editorial text-3xl font-extrabold text-[#1c1917] mt-1">
              {outcome.winningStartup.name}
            </h2>
            <p className="text-xs text-[#6e675f] mt-0.5">{t.final.seriesABanner}</p>
          </div>
          <BrandLogoView
            src={outcome.winningStartup.logoDataUrl}
            alt={outcome.winningStartup.name}
            className="w-20 h-16 shrink-0"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-xl bg-[#d96b43] text-white p-4 space-y-1 shadow-[0_10px_24px_-8px_rgba(217,107,67,0.45)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/90">
                {t.final.appointedCeo(outcome.winningStartup.name)}
              </span>
              <Award className="w-4 h-4 text-white" />
            </div>
            <p id="final-ceo-name" className="font-editorial text-2xl font-extrabold text-white">
              {outcome.ceoName}
            </p>
          </div>

          <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6e675f]">
                {t.final.originalFounder}
              </span>
              <Briefcase className="w-4 h-4 text-[#d96b43]" />
            </div>
            <p className="font-editorial text-2xl font-extrabold text-[#1c1917]">
              {outcome.founderName}
            </p>
          </div>

          <div className="rounded-xl bg-[#faf8f5] border border-[#c8963e]/30 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#a87b2d]">
                {t.final.boardChairman}
              </span>
              <Crown className="w-4 h-4 text-[#a87b2d]" />
            </div>
            <p className="font-editorial text-2xl font-extrabold text-[#1c1917]">
              {outcome.chairmanName}
            </p>
          </div>
        </div>

        {(outcome.mentor || outcome.auditor) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {outcome.mentor && (
              <div
                id="final-mentor-card"
                className="rounded-xl bg-[#faf8f5] border border-[#d96b43]/30 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#d96b43]">{t.final.mentorTitle}</span>
                  <HandHeart className="w-4 h-4 text-[#d96b43]" />
                </div>
                <p id="final-mentor-name" className="font-editorial text-xl font-extrabold text-[#1c1917]">
                  {outcome.mentor.playerName}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#6e675f]">
                  {t.final.mentorSub(outcome.mentor.scoreGivenToCeo.toFixed(1), outcome.mentor.boardRank)}
                </p>
                <p className="text-xs font-semibold text-[#a87b2d] pt-0.5">
                  {t.final.mentorGiftNote}
                </p>
              </div>
            )}

            {outcome.auditor && (
              <div
                id="final-auditor-card"
                className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.12)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#595249]">{t.final.auditorTitle}</span>
                  <ShieldAlert className="w-4 h-4 text-[#6e675f]" />
                </div>
                <p id="final-auditor-name" className="font-editorial text-xl font-extrabold text-[#1c1917]">
                  {outcome.auditor.playerName}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#6e675f]">
                  {t.final.auditorSub(outcome.auditor.scoreGivenToCeo.toFixed(1), outcome.auditor.boardRank)}
                </p>
                <p className="text-xs font-semibold text-[#595249] pt-0.5">
                  {t.final.auditorMissionNote}
                </p>
              </div>
            )}
          </div>
        )}

        {(outcome.brandWinner || outcome.pitchWinner) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {outcome.brandWinner && (
              <div
                id="final-brand-winner-card"
                className="rounded-xl bg-white border border-[rgba(28,25,23,0.08)] p-3.5 flex items-center gap-3"
              >
                <BrandLogoView
                  src={outcome.brandWinner.logoDataUrl}
                  alt={outcome.brandWinner.startupName}
                  className="w-12 h-9 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#d96b43]">
                    <Palette className="w-3.5 h-3.5" />
                    {t.final.brandWinnerTitle}
                  </p>
                  <p className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                    {outcome.brandWinner.startupName}{' '}
                    <span className="font-sans font-semibold text-xs text-[#6e675f]">
                      · {outcome.brandWinner.founderName}
                    </span>
                  </p>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[#d96b43] shrink-0">
                  {outcome.brandWinner.score.toFixed(1)}
                </span>
              </div>
            )}

            {outcome.pitchWinner && (
              <div
                id="final-pitch-winner-card"
                className="rounded-xl bg-white border border-[rgba(28,25,23,0.08)] p-3.5 flex items-center gap-3"
              >
                <BrandLogoView
                  src={outcome.pitchWinner.logoDataUrl}
                  alt={outcome.pitchWinner.startupName}
                  className="w-12 h-9 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#a87b2d]">
                    <Mic className="w-3.5 h-3.5" />
                    {t.final.pitchWinnerTitle}
                  </p>
                  <p className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                    {outcome.pitchWinner.startupName}{' '}
                    <span className="font-sans font-semibold text-xs text-[#6e675f]">
                      · {outcome.pitchWinner.founderName}
                    </span>
                  </p>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[#a87b2d] shrink-0">
                  {outcome.pitchWinner.score.toFixed(1)}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl bg-[#faf3e6]/80 border border-[#c8963e]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#a87b2d]">
            <Gift className="w-3.5 h-3.5 text-[#d96b43]" />
            {t.rewards.topThreeLabel}
          </span>
          <span className="font-semibold text-[#1c1917]">{t.rewards.topThreeValue}</span>
        </div>

        <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#a87b2d]">
            <Sparkles className="w-3.5 h-3.5" />
            {archetype.benchmark}
          </div>
          <h3 id="final-archetype-title" className="font-editorial text-xl font-extrabold text-[#1c1917]">
            {archetype.title}
          </h3>
          <p className="text-xs font-semibold text-[#d96b43]">{archetype.tagline}</p>
          <p className="text-xs text-[#6e675f] leading-relaxed">{archetype.description}</p>
        </div>

        {outcome.tieBrokenByChairman && (
          <div className="rounded-xl bg-[#c8963e]/15 border border-[#c8963e]/35 px-4 py-2.5 text-xs font-semibold text-[#a87b2d]">
            {t.final.tieBreakNote}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="boardroom-panel rounded-xl p-5 space-y-3">
          <h4 className="font-editorial text-base font-extrabold text-[#1c1917]">
            {t.final.weightedTallyTitle}
          </h4>
          <div className="space-y-2.5">
            {outcome.ceoTally.map((entry, idx) => (
              <div
                key={entry.candidateId}
                className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-lg ${
                        idx === 0 ? 'bg-[#c8963e] text-white' : 'bg-[#ffffff] text-[#6e675f]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-sm text-[#1c1917]">{entry.candidateName}</span>
                  </div>
                  <span className="font-mono-tabular text-base font-bold text-[#a87b2d]">
                    {entry.votesPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#ffffff] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#d96b43]"
                    style={{ width: `${Math.min(100, entry.votesPercent)}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entry.voters.map((v) => (
                    <span
                      key={v.voterId}
                      className="font-mono-tabular text-[10px] px-2 py-0.5 rounded-lg bg-[#ffffff] text-[#6e675f]"
                    >
                      {v.voterName} ({v.equityPercent.toFixed(1)}%)
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="boardroom-panel rounded-xl p-5 space-y-3">
          <h4 className="font-editorial text-base font-extrabold text-[#1c1917]">
            {t.final.startupRankingsTitle}
          </h4>
          <div className="space-y-2">
            {outcome.startupRankings.map((st) => (
              <div
                key={st.startupId}
                className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] p-3 flex items-center gap-3"
              >
                <span
                  className={`font-mono-tabular text-xs font-bold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    st.overallRank === 1
                      ? 'bg-[#c8963e] text-white'
                      : 'bg-[#ffffff] text-[#6e675f]'
                  }`}
                >
                  #{st.overallRank}
                </span>
                <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-12 h-9 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#1c1917] truncate">{st.name}</p>
                  <p className="text-[11px] text-[#6e675f] truncate">창업자 · {st.founderName}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-tabular text-sm font-bold text-[#a87b2d]">
                    {st.totalScore.toFixed(1)}
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#6e675f]">
                    B {st.brandScore.toFixed(0)} + P {st.pitchScore.toFixed(0)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3 pt-1">
        <button
          id="download-press-card-btn"
          type="button"
          disabled={downloadingCard}
          onClick={async () => {
            sfx.tick();
            setDownloadingCard(true);
            try {
              await exportPressReleaseCardPng(outcome, locale);
            } finally {
              setDownloadingCard(false);
            }
          }}
          className="rounded-xl px-5 py-3.5 bg-white border border-[#c8963e]/45 hover:border-[#b84b24] text-sm font-bold text-[#1c1917] inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
        >
          <Download aria-hidden="true" className="w-4 h-4 text-[#b84b24]" />
          {downloadingCard ? t.final.downloadingCard : t.final.downloadCardBtn}
        </button>

        <button
          id="download-full-report-btn"
          type="button"
          disabled={downloadingReport}
          onClick={async () => {
            sfx.tick();
            setDownloadingReport(true);
            try {
              await exportFullSessionReportPng(
                {
                  outcome,
                  guessHighlights: state.guessHighlights,
                  guessLeaderboard: state.guessLeaderboard,
                  roomCode: state.roomCode,
                  roundNumber: state.roundNumber,
                  totalPlayers: state.totalPlayers,
                },
                locale,
              );
            } finally {
              setDownloadingReport(false);
            }
          }}
          className="rounded-xl px-5 py-3.5 bg-[#faf3e6] border border-[#c8963e]/55 hover:border-[#b84b24] text-sm font-bold text-[#1c1917] inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
        >
          <FileText aria-hidden="true" className="w-4 h-4 text-[#8a631c]" />
          {downloadingReport ? t.final.downloadingReport : t.final.downloadReportBtn}
        </button>

        <button
          id="play-again-btn"
          type="button"
          onClick={() => {
            sfx.phaseAdvance();
            onPlayAgain();
          }}
          className="btn-terracotta px-7 py-3.5 text-sm cursor-pointer"
        >
          {t.final.playAgain}
        </button>
      </div>
    </div>
  );
};
