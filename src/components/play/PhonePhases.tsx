import React, { useRef, useState } from 'react';
import { Award, CheckCircle2, Crown, Dices, Download, FileText, Lightbulb, Megaphone, Mic, ShieldCheck, Tv } from 'lucide-react';
import {
  DEBATE_REACTIONS,
  DEBATE_STANCE_KINDS,
  PITCH_REACTIONS,
  SECTORS,
  type DebateStanceKind,
  type PlayerRoomView,
  type ReactionType,
  type SectorId,
} from '@shared/types';
import { STARTUP_INSPIRATION_BANK } from '@shared/partyPrompts';
import { useI18n } from '../../lib/i18nContext';
import { sfx } from '../../lib/audio';
import { exportFullSessionReportPng, exportPressReleaseCardPng } from '../../lib/pressCardExport';
import { BrandLogoView } from '../shared/BrandLogoView';
import { AngelBridgeMascot } from '../shared/AngelBridgeMascot';
import { LogoCanvasStudio, type LogoCanvasHandle } from './LogoCanvasStudio';
import { RankBallot } from './RankBallot';
import { GuessMatcher } from './GuessMatcher';

interface PhonePhasesProps {
  state: PlayerRoomView;
  onSubmitStartup: (payload: {
    name: string;
    tagline: string;
    sector: SectorId;
    logoDataUrl: string;
  }) => Promise<void>;
  onSubmitBrandRanking: (orderedIds: string[]) => Promise<void>;
  onSubmitGuesses: (guesses: Record<string, string>) => Promise<void>;
  onSendReaction: (reaction: ReactionType) => void;
  onSubmitPitchRanking: (orderedIds: string[]) => Promise<void>;
  onSubmitDebateStance: (kind: DebateStanceKind, targetPlayerId?: string) => Promise<void>;
  onSubmitCeoVote: (candidatePlayerId: string) => Promise<void>;
}

export const PhonePhases: React.FC<PhonePhasesProps> = ({
  state,
  onSubmitStartup,
  onSubmitBrandRanking,
  onSubmitGuesses,
  onSendReaction,
  onSubmitPitchRanking,
  onSubmitDebateStance,
  onSubmitCeoVote,
}) => {
  const { t, locale } = useI18n();
  const canvasRef = useRef<LogoCanvasHandle | null>(null);
  const [startupName, setStartupName] = useState('');
  const [tagline, setTagline] = useState('');
  const [sector, setSector] = useState<SectorId>('ai');
  const [inspireIdx, setInspireIdx] = useState<number>(() =>
    Math.floor(Math.random() * STARTUP_INSPIRATION_BANK.length),
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedCeoId, setSelectedCeoId] = useState<string>('');
  const [cooldownReaction, setCooldownReaction] = useState<ReactionType | null>(null);
  const [pendingStanceKind, setPendingStanceKind] = useState<'nominate' | 'veto' | null>(null);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);

  // 1. LOBBY
  if (state.phase === 'LOBBY') {
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-2xl p-4 text-center space-y-3">
        <AngelBridgeMascot compact className="mx-auto" />
        <div>
          <p className="font-mono-tabular text-xs font-bold tracking-widest text-[#d96b43]">
            {state.roomCode}
          </p>
          <h2 className="font-editorial text-lg font-extrabold text-[#1c1917] mt-0.5">
            {t.lobby.joinedLobby}
          </h2>
          <p className="text-[11.5px] text-[#6e675f] mt-0.5">{t.lobby.waitingHostStart}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] px-2.5 py-2 text-[10.5px] font-semibold text-[#57514a]">
          {t.hero.quickFlow.map((s, idx) => (
            <React.Fragment key={s.num}>
              <span>{s.label}</span>
              {idx < t.hero.quickFlow.length - 1 && <span className="text-[#d96b43]">→</span>}
            </React.Fragment>
          ))}
        </div>

        <div className="bg-[#f3efe8] border border-[rgba(28,25,23,0.08)] rounded-xl p-3 text-left">
          <p className="text-xs font-semibold text-[#6e675f] mb-2">
            <span className="font-mono-tabular font-bold text-[#1c1917]">{state.totalPlayers}</span>
            {t.lobby.angelsJoined}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {state.players.map((p) => (
              <span
                key={p.id}
                className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${
                  p.id === state.playerId
                    ? 'bg-[#d96b43] text-white'
                    : 'bg-white border border-[rgba(28,25,23,0.1)] text-[#1c1917]'
                }`}
              >
                {p.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. BRANDING (Round 1)
  if (state.phase === 'BRANDING') {
    if (state.hasSubmitted && state.ownStartup) {
      return (
        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-5 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-[#d96b43] mx-auto" />
          <div>
            <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
              {t.branding.submittedTitle}
            </h3>
            <p className="text-xs text-[#6e675f] mt-1">{t.branding.submittedSub}</p>
          </div>
          <div className="bg-[#f3efe8] border border-[rgba(28,25,23,0.08)] rounded-xl p-3 flex items-center gap-3 text-left">
            <BrandLogoView
              src={state.ownStartup.logoDataUrl}
              alt={state.ownStartup.name}
              className="w-14 h-11 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-bold text-sm text-[#1c1917] truncate">{state.ownStartup.name}</p>
              <p className="text-xs text-[#6e675f] truncate">
                {t.sectors[state.ownStartup.sector]}
                {state.ownStartup.tagline ? ` · ${state.ownStartup.tagline}` : ''}
              </p>
            </div>
          </div>
          <p className="font-mono-tabular text-xs font-bold text-[#d96b43]">
            {state.submittedCount} / {state.totalPlayers} {t.branding.incorporated}
          </p>
        </div>
      );
    }

    return (
      <form
        className="space-y-3.5 pb-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmed = startupName.trim();
          if (!trimmed) {
            setFormError(t.branding.needNameError);
            return;
          }
          setFormError('');
          setSubmitting(true);
          try {
            const logoDataUrl = canvasRef.current?.exportPng() ?? '';
            await onSubmitStartup({
              name: trimmed,
              tagline: tagline.trim(),
              sector,
              logoDataUrl,
            });
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-3.5">
          <LogoCanvasStudio ref={canvasRef} />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="startup-name-input" className="block text-xs font-bold text-[#595249]">
                {t.branding.startupName}
              </label>
              <button
                id="branding-inspire-btn"
                type="button"
                onClick={() => {
                  sfx.tick();
                  const pick = STARTUP_INSPIRATION_BANK[inspireIdx % STARTUP_INSPIRATION_BANK.length];
                  setStartupName(locale === 'ko' ? pick.nameKo : pick.nameEn);
                  setTagline(locale === 'ko' ? pick.taglineKo : pick.taglineEn);
                  setSector(pick.sector);
                  setInspireIdx((prev) => (prev + 1) % STARTUP_INSPIRATION_BANK.length);
                  setFormError('');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#faf3e6] border border-[#c8963e]/40 hover:border-[#d96b43] px-2.5 py-1 text-[11px] font-bold text-[#a87b2d] transition cursor-pointer"
              >
                <Lightbulb className="w-3 h-3 text-[#d96b43]" />
                {t.branding.inspireBtn}
              </button>
            </div>
            <input
              id="startup-name-input"
              type="text"
              maxLength={36}
              value={startupName}
              onChange={(e) => setStartupName(e.target.value)}
              placeholder={t.branding.startupNamePlaceholder}
              className="touch-target w-full rounded-xl border border-[rgba(28,25,23,0.14)] bg-[#f3efe8] px-3.5 text-sm font-semibold text-[#1c1917] placeholder:text-[#6e675f] focus:outline-none focus:border-[#d96b43]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="startup-tagline-input" className="block text-xs font-bold text-[#595249]">
              {t.branding.tagline}
            </label>
            <input
              id="startup-tagline-input"
              type="text"
              maxLength={90}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder={t.branding.taglinePlaceholder}
              className="touch-target w-full rounded-xl border border-[rgba(28,25,23,0.14)] bg-[#f3efe8] px-3.5 text-sm text-[#1c1917] placeholder:text-[#6e675f] focus:outline-none focus:border-[#d96b43]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#595249]">{t.branding.sector}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {SECTORS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    setSector(sec);
                  }}
                  className={`rounded-xl py-2 px-2.5 text-xs font-semibold border transition cursor-pointer ${
                    sector === sec
                      ? 'bg-[#d96b43] text-white border-[#d96b43]'
                      : 'bg-[#f3efe8] text-[#4a443d] border-[rgba(28,25,23,0.1)]'
                  }`}
                >
                  {t.sectors[sec]}
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-[#d96b43] bg-[#d96b43]/10 px-3 py-2 rounded-xl">
              {formError}
            </p>
          )}
        </div>

        <button
          id="submit-startup-btn"
          type="submit"
          disabled={submitting}
          className="btn-terracotta touch-target w-full py-3.5 px-5 text-sm cursor-pointer"
        >
          {t.branding.submitStartup}
        </button>
      </form>
    );
  }

  // 3. BRAND_RANKING
  if (state.phase === 'BRAND_RANKING') {
    return (
      <RankBallot
        mode="brand"
        startups={state.startups}
        hasSubmitted={state.hasSubmitted}
        onSubmit={onSubmitBrandRanking}
      />
    );
  }

  // 4. BRAND_RESULTS & 6. GUESS_RESULTS
  if (state.phase === 'BRAND_RESULTS' || state.phase === 'GUESS_RESULTS') {
    const isUnmasked = state.phase === 'GUESS_RESULTS';
    const myGuessRow = state.guessLeaderboard.find((g) => g.playerId === state.playerId);
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-6 text-center space-y-4">
        <Tv className="w-10 h-10 text-[#d96b43] mx-auto" />
        <div>
          <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
            {t.phases[state.phase].title}
          </h3>
          <p className="text-xs text-[#6e675f] mt-1">{t.phases[state.phase].phoneHint}</p>
        </div>

        {isUnmasked && myGuessRow && (
          <div className="bg-[#f3efe8] border border-[rgba(28,25,23,0.08)] rounded-xl p-4 space-y-1">
            <p className="text-xs font-semibold text-[#6e675f]">{locale === 'ko' ? '내 실사 적중률' : 'My Diligence Score'}</p>
            <p className="font-mono-tabular text-3xl font-bold text-[#d96b43]">
              {myGuessRow.correctCount} / {myGuessRow.totalTargets}
            </p>
            <p className="font-mono-tabular text-xs text-[#6e675f]">
              {myGuessRow.accuracyPercent.toFixed(1)}% · #{myGuessRow.rank}
            </p>
          </div>
        )}
      </div>
    );
  }

  // 5. GUESS_CREATOR
  if (state.phase === 'GUESS_CREATOR') {
    return (
      <GuessMatcher
        playerId={state.playerId}
        startups={state.startups}
        players={state.players}
        hasSubmitted={state.hasSubmitted}
        onSubmit={onSubmitGuesses}
      />
    );
  }

  // 7. PITCHING
  if (state.phase === 'PITCHING') {
    const current = state.currentPitchStartup;
    const mins = Math.floor(state.pitchTimer.remainingSeconds / 60);
    const secs = state.pitchTimer.remainingSeconds % 60;
    const clockStr = `${mins}:${secs.toString().padStart(2, '0')}`;

    return (
      <div className="space-y-3.5">
        {state.isMyTurnToPitch && (
          <div className="rounded-xl bg-[#d96b43] text-white p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Mic className="w-4 h-4" /> {locale === 'ko' ? '내 피치 차례' : 'Your Pitch'}
            </div>
            <h3 className="font-editorial text-lg font-extrabold">{t.pitching.yourTurnTitle}</h3>
            <p className="text-xs text-white/85">{t.pitching.yourTurnSub}</p>
          </div>
        )}

        {current && (
          <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6e675f]">
              <span>
                {t.pitching.nowPresenting}{' '}
                <span className="font-mono-tabular font-bold">
                  ({state.pitchTimer.currentIndex + 1}/{state.pitchTimer.totalDecks})
                </span>
              </span>
              <span
                className={`font-mono-tabular font-bold px-2 py-0.5 rounded-lg ${
                  state.pitchTimer.remainingSeconds <= 30
                    ? 'bg-[#d96b43]/15 text-[#d96b43]'
                    : 'bg-[#ebe6dc] text-[#1c1917]'
                }`}
              >
                {clockStr}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <BrandLogoView src={current.logoDataUrl} alt={current.name} className="w-14 h-11 shrink-0" />
              <div className="min-w-0">
                <h4 className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                  {current.name}
                </h4>
                <p className="text-xs font-semibold text-[#d96b43]">
                  {locale === 'ko' ? '파운더' : 'Founder'} · {current.founderName}
                </p>
              </div>
            </div>
          </div>
        )}

        {state.activeVcQuestion && (
          <div className="rounded-xl bg-[#faf3e6] border border-[#c8963e]/40 p-3.5 space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#a87b2d]">
              <Dices className="w-3.5 h-3.5 text-[#d96b43]" />
              {t.pitching.vcQuestionBadge}
            </p>
            <p className="text-xs font-bold text-[#1c1917] leading-snug">
              “{locale === 'ko' ? state.activeVcQuestion.ko : state.activeVcQuestion.en}”
            </p>
          </div>
        )}

        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#6e675f]">{t.pitching.liveReactions}</p>
          <div className="grid grid-cols-2 gap-2">
            {PITCH_REACTIONS.map((r) => {
              const meta = t.reactions[r];
              return (
                <button
                  key={r}
                  id={`reaction-btn-${r}`}
                  type="button"
                  disabled={cooldownReaction === r}
                  onClick={() => {
                    sfx.reactionPop();
                    onSendReaction(r);
                    setCooldownReaction(r);
                    setTimeout(() => setCooldownReaction(null), 450);
                  }}
                  className="touch-target rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#f3efe8] hover:border-[#d96b43] active:scale-98 transition flex items-center justify-center gap-2 px-3 py-2.5 font-bold text-sm text-[#1c1917] cursor-pointer"
                >
                  <span className="text-lg">{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 8. PITCH_RANKING
  if (state.phase === 'PITCH_RANKING') {
    return (
      <RankBallot
        mode="pitch"
        startups={state.startups}
        hasSubmitted={state.hasSubmitted}
        onSubmit={onSubmitPitchRanking}
      />
    );
  }

  // 9. BOARD_REVEAL
  if (state.phase === 'BOARD_REVEAL') {
    const me = state.myCapTableEntry;
    return (
      <div className="space-y-3.5">
        {me && (
          <div className="bg-white text-[#1c1917] border border-[rgba(200,150,62,0.35)] shadow-[0_14px_34px_-12px_rgba(200,150,62,0.35)] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#a87b2d]">
                  {t.board.yourSeat} · <span className="font-mono-tabular">#{me.boardRank}</span>
                </p>
                <h3 className="font-editorial text-xl font-extrabold mt-0.5">
                  {me.isChairman ? t.board.chairmanTitle : t.board.boardMember}
                </h3>
              </div>
              {me.isChairman ? (
                <Crown className="w-6 h-6 text-[#a87b2d] shrink-0" />
              ) : (
                <ShieldCheck className="w-6 h-6 text-[#a87b2d] shrink-0" />
              )}
            </div>

            <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-4 flex items-baseline justify-between">
              <span className="text-xs text-[#6e675f] font-medium">{t.board.votingPower}</span>
              <span className="font-mono-tabular text-3xl font-bold text-[#a87b2d]">
                {me.equityPercent.toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-2.5">
                <p className="text-[10px] text-[#6e675f]">{t.board.brandAcc} 40%</p>
                <p className="font-mono-tabular text-sm font-bold text-[#1c1917] mt-0.5">
                  {me.brandAccuracy.toFixed(0)}%
                </p>
              </div>
              <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-2.5">
                <p className="text-[10px] text-[#6e675f]">{t.board.guessAcc} 40%</p>
                <p className="font-mono-tabular text-sm font-bold text-[#1c1917] mt-0.5">
                  {me.guessAccuracy.toFixed(0)}%
                </p>
              </div>
              <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-2.5">
                <p className="text-[10px] text-[#6e675f]">{t.board.pitchAcc} 20%</p>
                <p className="font-mono-tabular text-sm font-bold text-[#1c1917] mt-0.5">
                  {me.pitchAccuracy.toFixed(0)}%
                </p>
              </div>
            </div>

            {me.isChairman && (
              <p className="text-xs text-[#a87b2d] font-medium bg-[#c8963e]/12 rounded-xl px-3 py-2">
                {t.board.castingVoteNote}
              </p>
            )}
          </div>
        )}

        {state.winningStartup && (
          <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-3.5 flex items-center gap-3">
            <BrandLogoView
              src={state.winningStartup.logoDataUrl}
              alt={state.winningStartup.name}
              className="w-12 h-10 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#d96b43]">{t.board.founderTitle}</p>
              <p className="font-editorial text-sm font-extrabold text-[#1c1917] truncate">
                {state.winningStartup.name} · {state.winningStartup.founderName}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 10. BOARD_DEBATE (30s Boardroom CEO Pitch)
  if (state.phase === 'BOARD_DEBATE') {
    const timer = state.debateTimer;
    const mins = Math.floor(timer.remainingSeconds / 60);
    const secs = timer.remainingSeconds % 60;
    const clockStr = `${mins}:${secs.toString().padStart(2, '0')}`;
    const speaker = state.currentDebateSpeaker;
    const myStance = state.debateStances[state.playerId];
    const otherPlayers = state.players.filter((p) => p.id !== state.playerId);

    const handleStanceButton = async (kind: DebateStanceKind) => {
      if (kind === 'back_founder' || kind === 'self_run') {
        setPendingStanceKind(null);
        await onSubmitDebateStance(kind);
        return;
      }
      setPendingStanceKind((prev) => (prev === kind ? null : kind));
    };

    return (
      <div className="space-y-3.5 pb-4">
        {state.isMyTurnToDebate && (
          <div className="rounded-xl bg-[#d96b43] text-white p-4 space-y-1.5 shadow-[0_10px_24px_-10px_rgba(217,107,67,0.55)]">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Megaphone className="w-4 h-4" />
                {t.debate.stageBadge}
              </span>
              <span className="font-mono-tabular px-2 py-0.5 rounded-lg bg-white/20">{clockStr}</span>
            </div>
            <h3 className="font-editorial text-lg font-extrabold">{t.debate.yourTurnTitle}</h3>
            <p className="text-xs text-white/90">{t.debate.yourTurnSub}</p>
          </div>
        )}

        {speaker && !state.isMyTurnToDebate && (
          <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#6e675f]">
              <span>
                {t.debate.nowSpeaking}{' '}
                <span className="font-mono-tabular font-bold">
                  ({timer.currentIndex + 1}/{Math.max(1, timer.totalSpeakers)})
                </span>
              </span>
              <span
                className={`font-mono-tabular font-bold px-2 py-0.5 rounded-lg ${
                  timer.remainingSeconds <= 10
                    ? 'bg-[#d96b43]/15 text-[#d96b43]'
                    : 'bg-[#ebe6dc] text-[#1c1917]'
                }`}
              >
                {clockStr}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-editorial text-base font-extrabold text-[#1c1917] truncate">
                  {speaker.playerName}
                </h4>
                <p className="font-mono-tabular text-xs font-semibold text-[#a87b2d]">
                  #{speaker.boardRank} · {speaker.equityPercent.toFixed(1)}% {t.board.votingPower}
                </p>
              </div>
              {speaker.isChairman && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#c8963e]/20 text-[#8a6522] shrink-0">
                  {t.ceo.chairmanBadge}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 1-Tap Live TV Stance Declarator */}
        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#1c1917]">{t.debate.stanceSectionTitle}</p>
            <p className="text-[11px] text-[#6e675f] mt-0.5">{t.debate.stanceSectionSub}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {DEBATE_STANCE_KINDS.map((kind) => {
              const meta = t.debate.stanceLabels[kind];
              const isSelected = myStance?.kind === kind || pendingStanceKind === kind;
              return (
                <button
                  key={kind}
                  id={`debate-stance-btn-${kind}`}
                  type="button"
                  onClick={() => void handleStanceButton(kind)}
                  className={`touch-target rounded-xl border px-2.5 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#d96b43] text-white border-[#d96b43]'
                      : 'bg-[#f3efe8] text-[#1c1917] border-[rgba(28,25,23,0.1)] hover:border-[#d96b43]'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>

          {pendingStanceKind && (
            <div className="rounded-xl bg-[#faf8f5] border border-[rgba(28,25,23,0.08)] p-3 space-y-2">
              <p className="text-[11px] font-bold text-[#a87b2d]">
                {t.debate.stanceLabels[pendingStanceKind].emoji}{' '}
                {t.debate.chooseTargetPlaceholder}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {otherPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={async () => {
                      await onSubmitDebateStance(pendingStanceKind, p.id);
                      setPendingStanceKind(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[rgba(28,25,23,0.12)] hover:border-[#d96b43] hover:text-[#d96b43] text-xs font-semibold text-[#1c1917] cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {myStance && (
            <div className="rounded-xl bg-[#faf3e6] border border-[#c8963e]/35 px-3 py-2 space-y-0.5">
              <p className="text-[10px] font-bold text-[#a87b2d]">
                ✓ {t.debate.stanceSentBadge}
              </p>
              <p className="text-xs font-semibold text-[#1c1917]">
                {t.debate.stanceHeadline(myStance.kind, myStance.speakerName, myStance.targetPlayerName)}
              </p>
            </div>
          )}
        </div>

        {/* Live Boardroom Debate Reactions */}
        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#6e675f]">{t.debate.liveReactions}</p>
          <div className="grid grid-cols-2 gap-2">
            {DEBATE_REACTIONS.map((r) => {
              const meta = t.reactions[r];
              return (
                <button
                  key={r}
                  id={`reaction-btn-${r}`}
                  type="button"
                  disabled={cooldownReaction === r}
                  onClick={() => {
                    sfx.reactionPop();
                    onSendReaction(r);
                    setCooldownReaction(r);
                    setTimeout(() => setCooldownReaction(null), 450);
                  }}
                  className="touch-target rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#f3efe8] hover:border-[#d96b43] active:scale-98 transition flex items-center justify-center gap-2 px-3 py-2.5 font-bold text-sm text-[#1c1917] cursor-pointer"
                >
                  <span className="text-lg">{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 11. CEO_VOTE
  if (state.phase === 'CEO_VOTE') {
    const me = state.myCapTableEntry;
    const founderId = state.winningStartup?.founderId;
    const chairId = state.capTable.find((c) => c.isChairman)?.playerId;
    const winningBrand = state.winningStartup?.name ?? 'Venture';

    if (state.hasSubmitted) {
      const chosen = state.players.find((p) => p.id === state.myCeoVoteCandidateId);
      return (
        <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-xl p-6 text-center space-y-2.5">
          <CheckCircle2 className="w-10 h-10 text-[#d96b43] mx-auto" />
          <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
            {t.ceo.voteLocked}
          </h3>
          {chosen && me && (
            <p className="text-sm font-bold text-[#d96b43]">
              {chosen.name} ←{' '}
              <span className="font-mono-tabular">{me.equityPercent.toFixed(1)}%</span>
            </p>
          )}
          <p className="font-mono-tabular text-xs text-[#6e675f]">
            {state.ceoVotesCastPercent.toFixed(1)}% / 100.0%
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3 pb-20">
        <div className="bg-white text-[#1c1917] border border-[rgba(28,25,23,0.08)] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#a87b2d]">
              {t.final.appointedCeo(winningBrand)}
            </p>
            <p className="text-xs text-[#6e675f] mt-0.5">{t.ceo.chooseCandidate}</p>
          </div>
          {me && (
            <div className="text-right shrink-0 pl-2">
              <p className="text-[10px] text-[#6e675f]">{t.board.votingPower}</p>
              <p className="font-mono-tabular text-xl font-bold text-[#a87b2d]">
                {me.equityPercent.toFixed(1)}%
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          {state.players.map((p) => {
            const isSelected = selectedCeoId === p.id;
            const isFounder = p.id === founderId;
            const isChair = p.id === chairId;
            const isSelf = p.id === state.playerId;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  sfx.tick();
                  setSelectedCeoId(p.id);
                }}
                className={`touch-target w-full rounded-xl p-3 border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#d96b43] text-white border-[#d96b43]'
                    : 'bg-white text-[#1c1917] border-[rgba(28,25,23,0.1)] hover:border-[#d96b43]'
                }`}
              >
                <span className="font-bold text-sm truncate">{p.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {isFounder && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#c8963e]/20 text-[#8a6522]'
                      }`}
                    >
                      {t.ceo.founderBadge}
                    </span>
                  )}
                  {isChair && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#d96b43]/15 text-[#d96b43]'
                      }`}
                    >
                      {t.ceo.chairmanBadge}
                    </span>
                  )}
                  {isSelf && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#ebe6dc] text-[#595249]'
                      }`}
                    >
                      {t.ceo.youBadge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="sticky bottom-3 pt-2">
          <button
            id="submit-ceo-vote-btn"
            type="button"
            disabled={!selectedCeoId || submitting}
            onClick={async () => {
              if (!selectedCeoId) return;
              setSubmitting(true);
              sfx.fanfare();
              try {
                await onSubmitCeoVote(selectedCeoId);
              } finally {
                setSubmitting(false);
              }
            }}
            className="btn-terracotta touch-target w-full py-3.5 px-5 text-sm cursor-pointer"
          >
            {t.ceo.castEquityVote}{' '}
            {me ? <span className="font-mono-tabular">({me.equityPercent.toFixed(1)}%)</span> : ''}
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
    <div className="bg-white text-[#1c1917] border border-[rgba(200,150,62,0.35)] shadow-[0_14px_34px_-12px_rgba(200,150,62,0.35)] rounded-2xl p-5 text-center space-y-3.5">
      <Award className="w-9 h-9 text-[#a87b2d] mx-auto" />
      <p className="text-xs font-semibold text-[#a87b2d]">{t.final.pressReleaseHeader}</p>
      <h3 className="font-editorial text-2xl font-extrabold">{outcome.winningStartup.name}</h3>
      <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-3.5 space-y-1">
        <p className="text-xs font-semibold text-[#d96b43]">
          {t.final.appointedCeo(outcome.winningStartup.name)}
        </p>
        <p className="font-editorial text-xl font-extrabold text-[#1c1917]">{outcome.ceoName}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 text-left text-xs">
        <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-2.5">
          <p className="text-[#6e675f] text-[10px]">{t.final.originalFounder}</p>
          <p className="font-bold text-[#1c1917] mt-0.5 truncate">{outcome.founderName}</p>
        </div>
        <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] rounded-xl p-2.5">
          <p className="text-[#6e675f] text-[10px]">{t.final.boardChairman}</p>
          <p className="font-bold text-[#1c1917] mt-0.5 truncate">{outcome.chairmanName}</p>
        </div>
        {outcome.mentor && (
          <div className="bg-[#faf8f5] border border-[#d96b43]/25 rounded-xl p-2.5">
            <p className="text-[#d96b43] font-semibold text-[10px]">{t.final.mentorTitle}</p>
            <p className="font-bold text-[#1c1917] mt-0.5 truncate">{outcome.mentor.playerName}</p>
            <p className="text-[10px] text-[#6e675f] mt-0.5">{t.final.mentorGiftNote}</p>
          </div>
        )}
        {outcome.auditor && (
          <div className="bg-[#faf8f5] border border-[rgba(28,25,23,0.1)] rounded-xl p-2.5">
            <p className="text-[#595249] font-semibold text-[10px]">{t.final.auditorTitle}</p>
            <p className="font-bold text-[#1c1917] mt-0.5 truncate">{outcome.auditor.playerName}</p>
            <p className="text-[10px] text-[#6e675f] mt-0.5">{t.final.auditorMissionNote}</p>
          </div>
        )}
      </div>
      <div className="bg-[#c8963e]/10 border border-[#c8963e]/30 rounded-xl p-3 text-left">
        <p className="font-editorial text-sm font-extrabold text-[#a87b2d]">{archetype.title}</p>
        <p className="text-xs text-[#6e675f] mt-0.5">{archetype.tagline}</p>
      </div>
      <div className="space-y-2">
        <button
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
          className="touch-target w-full rounded-xl py-2.5 px-4 bg-[#faf8f5] border border-[#c8963e]/45 hover:border-[#b84b24] text-xs font-bold text-[#1c1917] inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
        >
          <Download aria-hidden="true" className="w-3.5 h-3.5 text-[#b84b24]" />
          {downloadingCard ? t.final.downloadingCard : t.final.downloadCardBtn}
        </button>

        <button
          id="download-full-report-phone-btn"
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
          className="touch-target w-full rounded-xl py-2.5 px-4 bg-[#faf3e6] border border-[#c8963e]/55 hover:border-[#b84b24] text-xs font-bold text-[#1c1917] inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
        >
          <FileText aria-hidden="true" className="w-3.5 h-3.5 text-[#8a631c]" />
          {downloadingReport ? t.final.downloadingReport : t.final.downloadReportBtn}
        </button>
      </div>
    </div>
  );
};
