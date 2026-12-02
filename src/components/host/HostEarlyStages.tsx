import React from 'react';
import { motion } from 'framer-motion';
import {
  Bot,
  Check,
  Clock,
  Eye,
  EyeOff,
  Gift,
  Lock,
  Play,
  Search,
  Shuffle,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  PITCH_DURATION_OPTIONS,
  type HostRoomView,
  type PitchDurationOption,
} from '@shared/types';
import { useI18n } from '../../lib/i18nContext';
import { getBasePrefix, getSafeOrigin } from '../../lib/safeEnv';
import { sfx } from '../../lib/audio';
import { BrandLogoView } from '../shared/BrandLogoView';
import { QrCodeCard } from '../shared/QrCodeCard';
import { AngelAvatarBadge } from '../shared/AngelAvatarBadge';

interface HostEarlyStagesProps {
  state: HostRoomView;
  compact?: boolean;
  onAddDemoBots: () => void;
  onKickPlayer: (playerId: string) => void;
  onSetPitchDuration: (seconds: PitchDurationOption) => void;
  onAdvancePhase: () => void;
}

function formatPreset(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const HostEarlyStages: React.FC<HostEarlyStagesProps> = ({
  state,
  compact = false,
  onAddDemoBots,
  onKickPlayer,
  onSetPitchDuration,
  onAdvancePhase,
}) => {
  const { t, locale } = useI18n();
  const origin = getSafeOrigin();
  const prefix = getBasePrefix();
  const joinUrl = `${origin || 'https://bridge-of-angels'}${prefix}/play?code=${state.roomCode}`;
  const joinDisplay = joinUrl.replace(/^https?:\/\//, '');

  // 1. LOBBY
  if (state.phase === 'LOBBY') {
    const canStart = state.totalPlayers >= 3;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Room Code + QR + Controls */}
        <div className="lg:col-span-5 boardroom-panel rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            <QrCodeCard url={joinUrl} size={compact ? 116 : 150} />
            <div className="text-center sm:text-left lg:text-center xl:text-left space-y-1">
              <p className="text-xs font-semibold text-[#6e675f]">{t.lobby.roomCodeLabel}</p>
              <div
                id="host-room-code"
                className="font-mono-tabular text-4xl font-bold tracking-[0.16em] text-[#1c1917]"
              >
                {state.roomCode}
              </div>
              <p className="text-xs text-[#6e675f]">{t.lobby.scanToJoin}</p>
              <p className="text-[11px] text-[#6e675f] break-all">
                {t.lobby.orVisit} <span className="font-semibold text-[#1c1917]">{joinDisplay}</span>
              </p>
            </div>
          </div>

          {/* Pitch Clock Preset */}
          <div className="border-t border-[rgba(28,25,23,0.08)] pt-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#6e675f]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#d96b43]" />
                {t.lobby.pitchDuration}
              </span>
              <span className="font-mono-tabular font-semibold text-[#1c1917]">
                {formatPreset(state.pitchDurationSeconds)}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {PITCH_DURATION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onSetPitchDuration(sec);
                  }}
                  className={`font-mono-tabular py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    state.pitchDurationSeconds === sec
                      ? 'bg-[#d96b43] text-white border-[#d96b43]'
                      : 'bg-[#faf8f5] text-[#6e675f] border-[rgba(28,25,23,0.08)] hover:text-[#1c1917] hover:border-[rgba(217,107,67,0.4)]'
                  }`}
                >
                  {formatPreset(sec)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              id="add-demo-bots-btn"
              type="button"
              disabled={state.totalPlayers >= 15}
              onClick={() => {
                sfx.joinChime();
                onAddDemoBots();
              }}
              className="w-full rounded-xl py-2.5 px-4 border border-[rgba(28,25,23,0.12)] bg-[#faf8f5] hover:border-[#d96b43] text-sm font-semibold text-[#1c1917] inline-flex items-center justify-center gap-2 transition disabled:opacity-35 cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[#a87b2d]" />
              {t.lobby.addDemoBots}
            </button>

            <button
              id="host-start-game-btn"
              type="button"
              disabled={!canStart}
              onClick={() => {
                sfx.phaseAdvance();
                onAdvancePhase();
              }}
              className="btn-terracotta w-full py-3 px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {canStart ? t.lobby.startGame : t.lobby.needMinPlayers}
            </button>
          </div>
        </div>

        {/* Right: Clean Participant Grid */}
        <div className="lg:col-span-7 boardroom-panel rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#d96b43]" />
              <h3 className="font-editorial text-base font-extrabold text-[#1c1917]">
                {locale === 'ko' ? '착석한 엔젤 투자자' : 'Seated Angel Investors'}
              </h3>
            </div>
            <span className="font-mono-tabular text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] text-[#a87b2d]">
              {state.totalPlayers} / 15 {t.lobby.angelsJoined}
            </span>
          </div>

          {state.players.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-[#6e675f] border border-dashed border-[rgba(28,25,23,0.1)] rounded-xl">
              <p className="text-sm">{t.lobby.waitingForAngels}</p>
            </div>
          ) : (
            <div className={`grid gap-2.5 content-start ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
              {state.players.map((p, idx) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.22, delay: Math.min(0.25, idx * 0.03) }}
                  className="group rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-3 flex items-center gap-2.5"
                >
                  <AngelAvatarBadge name={p.name} seed={p.joinedOrder} isBot={p.isBot} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-[#1c1917] truncate">{p.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          p.connected ? 'bg-[#34a853]' : 'bg-[#6e675f]/40'
                        }`}
                      />
                      <span className="text-[11px] text-[#6e675f]">
                        {p.connected ? (locale === 'ko' ? '착석 완료' : 'Seated') : locale === 'ko' ? '재연결 대기' : 'Away'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    title={`${t.lobby.kickPlayer}: ${p.name}`}
                    aria-label={`${t.lobby.kickPlayer}: ${p.name}`}
                    onClick={() => {
                      sfx.tick();
                      onKickPlayer(p.id);
                    }}
                    className="opacity-40 group-hover:opacity-100 hover:bg-[#d96b43]/15 hover:text-[#d96b43] text-[#6e675f] rounded-lg p-1 transition cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Special Edition Rewards & Motivation Strip (Visible on TV Lobby) */}
        <div className="lg:col-span-12 boardroom-panel rounded-xl p-4 border-[#c8963e]/35 bg-gradient-to-r from-white via-white to-[#faf3e6]/70">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#a87b2d]">
              <Gift className="w-3.5 h-3.5 text-[#d96b43]" />
              {t.rewards.eyebrow}
            </span>
            <span className="text-[11px] text-[#6e675f]">{t.rewards.subtitle}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#faf8f5] border border-[#c8963e]/25 px-3.5 py-2.5">
              <p className="text-[10.5px] font-bold text-[#a87b2d]">{t.rewards.topThreeLabel}</p>
              <p className="font-bold text-[#1c1917] mt-0.5">{t.rewards.topThreeValue}</p>
            </div>
            <div className="rounded-xl bg-[#faf8f5] border border-[#d96b43]/25 px-3.5 py-2.5">
              <p className="text-[10.5px] font-bold text-[#d96b43]">{t.rewards.mentorLabel}</p>
              <p className="font-bold text-[#1c1917] mt-0.5">{t.rewards.mentorValue}</p>
            </div>
            <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] px-3.5 py-2.5">
              <p className="text-[10.5px] font-bold text-[#595249]">{t.rewards.auditorLabel}</p>
              <p className="font-bold text-[#1c1917] mt-0.5">{t.rewards.auditorValue}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. BRANDING
  if (state.phase === 'BRANDING') {
    const pct = state.totalPlayers > 0 ? Math.round((state.submittedCount / state.totalPlayers) * 100) : 0;
    const allDone = state.submittedCount >= state.totalPlayers && state.totalPlayers > 0;

    return (
      <div className="boardroom-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a87b2d]">
              <Lock className="w-3.5 h-3.5" />
              {t.branding.stealthNotice}
            </div>
            <h2 className="font-editorial text-2xl font-extrabold text-[#1c1917]">
              {t.branding.stageTitle}
            </h2>
          </div>

          <div className="text-right">
            <span className="font-mono-tabular text-3xl font-bold text-[#1c1917]">
              {state.submittedCount} / {state.totalPlayers}
            </span>
            <p className="text-xs text-[#6e675f]">{t.branding.incorporated}</p>
          </div>
        </div>

        <div className="h-2 rounded-full bg-[#faf8f5] overflow-hidden">
          <motion.div
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.35 }}
            className="h-full rounded-full bg-[#d96b43]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {state.players.map((p) => (
            <div
              key={p.id}
              className={`rounded-xl px-3.5 py-3 border flex items-center justify-between gap-2 transition ${
                p.hasSubmitted
                  ? 'bg-[#faf8f5] border-[#d96b43]/45 text-[#1c1917]'
                  : 'bg-[#faf8f5]/60 border-[rgba(28,25,23,0.06)] text-[#6e675f]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AngelAvatarBadge name={p.name} seed={p.joinedOrder} isBot={p.isBot} size="sm" />
                <span className="font-semibold text-sm truncate">{p.name}</span>
              </div>
              {p.hasSubmitted ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#d96b43]/15 text-[#d96b43] shrink-0">
                  <Check className="w-3 h-3" /> 완료
                </span>
              ) : (
                <span className="text-[11px] text-[#6e675f] shrink-0">작성 중</span>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <button
            id="host-advance-btn"
            type="button"
            onClick={() => {
              sfx.phaseAdvance();
              onAdvancePhase();
            }}
            className={`${allDone ? 'btn-terracotta' : 'btn-sand'} px-6 py-3 text-sm cursor-pointer`}
          >
            {allDone ? t.branding.advanceToRanking : `${t.common.forceAdvance} →`}
          </button>
        </div>
      </div>
    );
  }

  // 3. BRAND_RANKING
  if (state.phase === 'BRAND_RANKING') {
    const allDone = state.submittedCount >= state.totalPlayers && state.totalPlayers > 0;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 boardroom-panel rounded-xl px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm text-[#1c1917] font-medium">
            <EyeOff className="w-4 h-4 text-[#a87b2d]" />
            <span>{t.ranking.blindSubtitle}</span>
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
              {t.ranking.revealResults}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {state.startups.map((st, idx) => (
            <motion.div
              key={st.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04 }}
              className="boardroom-panel rounded-xl p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-[11px] font-semibold text-[#6e675f]">
                  #{idx + 1}
                </span>
                <span className="text-[11px] font-semibold text-[#a87b2d]">
                  {t.sectors[st.sector]}
                </span>
              </div>
              <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-full aspect-[4/3]" />
              <div>
                <h4 className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                  {st.name}
                </h4>
                {st.tagline && (
                  <p className="text-xs text-[#6e675f] line-clamp-2 mt-0.5">{st.tagline}</p>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  // 4. BRAND_RESULTS
  if (state.phase === 'BRAND_RESULTS') {
    return (
      <div className="space-y-4">
        <div className="boardroom-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#a87b2d]">
            <Trophy className="w-4 h-4" />
            <span>{t.ranking.founderStillSecret}</span>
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
            {t.ranking.proceedToGuess} →
          </button>
        </div>

        <div className="space-y-2.5">
          {state.brandLeaderboard.map((row, idx) => (
            <motion.div
              key={row.startupId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="boardroom-panel rounded-xl p-3.5 flex items-center gap-4"
            >
              <div
                className={`w-10 h-10 rounded-xl font-mono-tabular text-base font-bold flex items-center justify-center shrink-0 ${
                  row.brandRank === 1
                    ? 'bg-[#c8963e] text-white'
                    : 'bg-[#faf8f5] text-[#6e675f]'
                }`}
              >
                #{row.brandRank}
              </div>
              <BrandLogoView src={row.logoDataUrl} alt={row.name} className="w-16 h-12 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-editorial text-base font-extrabold text-[#1c1917]">
                    {row.name}
                  </h4>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#faf8f5] text-[#6e675f]">
                    창업자 비공개
                  </span>
                </div>
                <p className="text-xs text-[#6e675f] truncate mt-0.5">
                  {t.sectors[row.sector]}
                  {row.tagline ? ` · ${row.tagline}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono-tabular text-2xl font-bold text-[#d96b43]">
                  {row.brandScore.toFixed(1)}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#6e675f]">
                  {t.ranking.firstPlaceVotes} {row.brandFirstPlaceVotes}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  // 5. GUESS_CREATOR
  if (state.phase === 'GUESS_CREATOR') {
    const allDone = state.submittedCount >= state.totalPlayers && state.totalPlayers > 0;
    return (
      <div className="space-y-4">
        <div className="boardroom-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-[#1c1917] font-medium">
            <Search className="w-4 h-4 text-[#a87b2d]" />
            <span>{t.phases.GUESS_CREATOR.hostHint}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-sm font-bold text-[#a87b2d]">
              {state.submittedCount} / {state.totalPlayers}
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
              {t.guess.unmaskFounders}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {state.startups.map((st) => (
            <div key={st.id} className="boardroom-panel rounded-xl p-3.5 space-y-2.5">
              <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-full aspect-[4/3]" />
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                  {st.name}
                </h4>
                <span className="font-mono-tabular text-xs font-bold text-[#d96b43]">?</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 6. GUESS_RESULTS
  const hl = state.guessHighlights;
  const hasHighlights = Boolean(hl && (hl.masterOfDisguise || hl.mostTransparent || hl.funniestMixup));

  return (
    <div className="space-y-4">
      <div className="boardroom-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
          {t.guess.unmaskedTitle}
        </h3>
        <button
          id="host-advance-btn"
          type="button"
          onClick={() => {
            sfx.phaseAdvance();
            onAdvancePhase();
          }}
          className="btn-terracotta px-5 py-2.5 text-sm cursor-pointer"
        >
          {t.guess.proceedToPitching} →
        </button>
      </div>

      {hasHighlights && hl && (
        <div id="guess-highlights-strip" className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {hl.masterOfDisguise && (
            <div className="boardroom-panel rounded-xl p-4 border-[#c8963e]/35 bg-gradient-to-br from-white to-[#faf3e6]/60 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#a87b2d]">
                  {t.guess.highlights.masterOfDisguise}
                </span>
                <EyeOff className="w-4 h-4 text-[#a87b2d] shrink-0" />
              </div>
              <p className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                {hl.masterOfDisguise.ownerLabel}{' '}
                <span className="font-sans text-xs font-semibold text-[#6e675f]">
                  · {hl.masterOfDisguise.startupName}
                </span>
              </p>
              <p className="font-mono-tabular text-[11px] font-semibold text-[#a87b2d]">
                {t.guess.highlights.spottedRatio(
                  hl.masterOfDisguise.correctGuessCount,
                  hl.masterOfDisguise.totalGuessers,
                )}
              </p>
            </div>
          )}

          {hl.mostTransparent && (
            <div className="boardroom-panel rounded-xl p-4 border-[#d96b43]/30 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#d96b43]">
                  {t.guess.highlights.mostTransparent}
                </span>
                <Eye className="w-4 h-4 text-[#d96b43] shrink-0" />
              </div>
              <p className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                {hl.mostTransparent.ownerLabel}{' '}
                <span className="font-sans text-xs font-semibold text-[#6e675f]">
                  · {hl.mostTransparent.startupName}
                </span>
              </p>
              <p className="font-mono-tabular text-[11px] font-semibold text-[#d96b43]">
                {t.guess.highlights.spottedRatio(
                  hl.mostTransparent.correctGuessCount,
                  hl.mostTransparent.totalGuessers,
                )}
              </p>
            </div>
          )}

          {hl.funniestMixup && (
            <div className="boardroom-panel rounded-xl p-4 border-[rgba(28,25,23,0.1)] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#595249]">
                  {t.guess.highlights.funniestMixup}
                </span>
                <Shuffle className="w-4 h-4 text-[#6e675f] shrink-0" />
              </div>
              <p className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                {hl.funniestMixup.startupName}{' '}
                <span className="font-sans text-xs font-semibold text-[#6e675f]">
                  ({hl.funniestMixup.ownerLabel})
                </span>
              </p>
              <p className="text-[11px] font-semibold text-[#6e675f]">
                {t.guess.highlights.mixupDesc(
                  hl.funniestMixup.mistakenForName,
                  hl.funniestMixup.votesCount,
                )}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
          {state.startups.map((st) => (
            <div key={st.id} className="boardroom-panel rounded-xl p-3 space-y-2">
              <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-full aspect-[4/3]" />
              <div>
                <h4 className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                  {st.name}
                </h4>
                <p className="text-xs font-semibold text-[#d96b43] mt-0.5">
                  창업자 · {st.founderName}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 boardroom-panel rounded-xl p-4 space-y-3">
          <p className="text-xs font-bold text-[#a87b2d]">{t.guess.scoutLeaderboard}</p>
          <div className="space-y-2">
            {state.guessLeaderboard.map((row) => (
              <div
                key={row.playerId}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-mono-tabular text-xs font-bold w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      row.rank === 1
                        ? 'bg-[#c8963e] text-white'
                        : 'bg-[#ffffff] text-[#6e675f]'
                    }`}
                  >
                    #{row.rank}
                  </span>
                  <span className="font-semibold text-sm text-[#1c1917] truncate">
                    {row.playerName}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono-tabular text-sm font-bold text-[#a87b2d]">
                    {row.correctCount}/{row.totalTargets}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#6e675f] ml-1.5">
                    ({row.accuracyPercent.toFixed(0)}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
