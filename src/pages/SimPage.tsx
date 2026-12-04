import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Monitor, RotateCcw, Smartphone, UserPlus } from 'lucide-react';
import type { GamePhase, HostRoomView } from '@shared/types';
import { useI18n } from '../lib/i18nContext';
import { sfx } from '../lib/audio';
import type { ConnectionStatus } from '../lib/socket';
import { ControlsBar } from '../components/shared/ControlsBar';
import { ConnectionBadge } from '../components/shared/ConnectionBadge';
import { BrandEmblem } from '../components/shared/BrandEmblem';
import { HostPage, type HostStageHandle } from './HostPage';
import { PlayPage, type PlayControllerHandle } from './PlayPage';

interface SimPageProps {
  onNavigate: (path: string) => void;
}

type MobileSimPane = 'phone' | 'host';

/** Phases where the phone only says "Watch the boardroom screen" — auto-peek Host on mobile. */
const TV_ONLY_PHASES: ReadonlySet<GamePhase> = new Set(['BRAND_RESULTS', 'GUESS_RESULTS']);

/** Phases with rich boardroom visuals worth signaling with a subtle indicator dot on mobile. */
const TV_HIGHLIGHT_PHASES: ReadonlySet<GamePhase> = new Set([
  'BRAND_RESULTS',
  'GUESS_RESULTS',
  'PITCHING',
  'BOARD_REVEAL',
  'BOARD_DEBATE',
  'FINAL_RESULTS',
]);

function mergeStatus(a: ConnectionStatus, b: ConnectionStatus): ConnectionStatus {
  if (a === 'offline' || b === 'offline') return 'offline';
  if (a === 'connecting' || b === 'connecting') return a === 'connecting' ? a : b;
  if (a === 'compat' || b === 'compat') return 'compat';
  return 'live';
}

/**
 * Solo Boardroom Rehearsal:
 * - Desktop / iPad (md+): side-by-side 65% Host Stage + 35% Angel Terminal inside an iPhone bezel.
 * - Mobile (<md): clean full-screen Angel Participant rehearsal with a 1-tap Boardroom peek toggle.
 */
export const SimPage: React.FC<SimPageProps> = ({ onNavigate }) => {
  const { t, locale } = useI18n();
  const hostRef = useRef<HostStageHandle | null>(null);
  const playRef = useRef<PlayControllerHandle | null>(null);
  const [linkedCode, setLinkedCode] = useState<string>('');
  const [hostState, setHostState] = useState<HostRoomView | null>(null);
  const [simSeed, setSimSeed] = useState(1);
  const [busy, setBusy] = useState<'bots' | 'advance' | null>(null);
  const [hostConn, setHostConn] = useState<ConnectionStatus>('connecting');
  const [phoneConn, setPhoneConn] = useState<ConnectionStatus>('connecting');
  const [mobilePane, setMobilePane] = useState<MobileSimPane>('phone');

  const conn = useMemo(() => mergeStatus(hostConn, phoneConn), [hostConn, phoneConn]);
  const phase = hostState?.phase ?? 'LOBBY';
  const players = hostState?.totalPlayers ?? 0;
  const canAddBots = Boolean(linkedCode) && phase === 'LOBBY' && players < 15;
  const canAdvance =
    Boolean(linkedCode) && phase !== 'FINAL_RESULTS' && !(phase === 'LOBBY' && players < 3);
  const myName = locale === 'ko' ? '민준' : 'Minjun';

  // On mobile, smoothly follow the player experience: show Boardroom on TV-only reveal phases,
  // and return to the Angel terminal on every interactive phone phase.
  useEffect(() => {
    setMobilePane(TV_ONLY_PHASES.has(phase) ? 'host' : 'phone');
  }, [phase]);

  const run = async (kind: 'bots' | 'advance', fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(kind);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const handleAddBots = () =>
    run('bots', async () => {
      sfx.joinChime();
      if (!playRef.current?.isJoined() && linkedCode) {
        await playRef.current?.autoJoin(linkedCode, myName);
      }
      await hostRef.current?.addDemoBots(5);
    });

  const handleAdvance = () =>
    run('advance', async () => {
      sfx.phaseAdvance();
      await hostRef.current?.advancePhase();
    });

  const handleReset = () => {
    sfx.tick();
    setLinkedCode('');
    setHostState(null);
    setHostConn('connecting');
    setPhoneConn('connecting');
    setMobilePane('phone');
    setSimSeed((s) => s + 1);
  };

  const showBoardroomDot = mobilePane === 'phone' && TV_HIGHLIGHT_PHASES.has(phase);

  return (
    <div className="h-[100dvh] md:h-screen canvas-ambient flex flex-col overflow-hidden">
      {/* Rehearsal toolbar */}
      <div className="shrink-0 border-b border-[rgba(28,25,23,0.07)] bg-white/80 backdrop-blur-xl px-3 sm:px-4 py-2 md:py-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                onNavigate('/');
              }}
              className="btn-ghost inline-flex items-center gap-1 px-2 py-1.5 text-xs cursor-pointer shrink-0"
              aria-label={t.nav.backHome}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <BrandEmblem size={26} />
            <div className="min-w-0 leading-tight">
              <p className="font-editorial text-[13.5px] md:text-[14px] text-[#1c1917] truncate">
                {t.sim.title}
              </p>
              <p className="text-[10.5px] text-[#6e675f] truncate">
                {linkedCode ? (
                  <>
                    {t.lobby.roomCodeLabel}{' '}
                    <span
                      id="sim-deal-code"
                      className="font-mono-tabular font-bold text-[#d96b43] tracking-[0.15em]"
                    >
                      {linkedCode}
                    </span>
                    <span className="hidden sm:inline">
                      {' · '}
                      {t.sim.autoLinked}
                    </span>
                  </>
                ) : (
                  t.sim.preparing
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
            {canAddBots && (
              <button
                id="sim-add-bots-btn"
                type="button"
                disabled={busy !== null}
                onClick={handleAddBots}
                className="btn-terracotta px-2.5 md:px-3.5 py-1.5 md:py-2 text-[12px] md:text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="md:hidden">{t.sim.addBotsShort}</span>
                <span className="hidden md:inline">{t.sim.addBots}</span>
              </button>
            )}
            <button
              id="sim-advance-btn"
              type="button"
              disabled={!canAdvance || busy !== null}
              onClick={handleAdvance}
              className="btn-ghost px-2.5 md:px-3.5 py-1.5 md:py-2 text-[12px] md:text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#d96b43]" />
              <span className="md:hidden">{t.sim.advanceShort}</span>
              <span className="hidden md:inline">{t.sim.advanceNow}</span>
            </button>
            <button
              id="sim-reset-btn"
              type="button"
              onClick={handleReset}
              aria-label={t.sim.newGame}
              title={t.sim.newGame}
              className="btn-ghost px-2 md:px-3.5 py-1.5 md:py-2 text-[12px] md:text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#6e675f]" />
              <span className="hidden md:inline">{t.sim.newGame}</span>
            </button>
            <span className="hidden md:block w-px h-6 bg-[rgba(28,25,23,0.1)] mx-0.5" />
            <div className="hidden md:flex items-center gap-2">
              <ConnectionBadge status={conn} />
              <ControlsBar variant="stage" />
            </div>
          </div>
        </div>

        {/* Mobile-only Angel-first switcher + PC/iPad full rehearsal hint */}
        <div className="md:hidden flex items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex rounded-xl bg-[#f3efe8] border border-[rgba(28,25,23,0.08)] p-0.5 shrink-0">
            <button
              id="sim-mobile-tab-phone"
              type="button"
              onClick={() => {
                sfx.tick();
                setMobilePane('phone');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] text-[11.5px] font-bold transition cursor-pointer ${
                mobilePane === 'phone'
                  ? 'bg-[#d96b43] text-white shadow-sm'
                  : 'text-[#6e675f]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {t.sim.mobileTabPhone}
            </button>
            <button
              id="sim-mobile-tab-host"
              type="button"
              onClick={() => {
                sfx.tick();
                setMobilePane('host');
              }}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] text-[11.5px] font-bold transition cursor-pointer ${
                mobilePane === 'host'
                  ? 'bg-[#1c1917] text-white shadow-sm'
                  : 'text-[#6e675f]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              {t.sim.mobileTabHost}
              {showBoardroomDot && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#c8963e] animate-pulse" />
              )}
            </button>
          </div>
          <ControlsBar variant="phone" showSound={false} />
        </div>
        <p className="md:hidden text-[10.5px] text-[#6e675f] leading-tight truncate">
          {t.sim.mobileHint}
        </p>
      </div>

      {/* Desktop/iPad: Left 65% host stage · Right 35% angel terminal | Mobile: single active pane */}
      <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <section
          className={`${
            mobilePane === 'host' ? 'flex flex-1' : 'hidden'
          } md:flex min-h-0 flex-col md:border-r border-[rgba(28,25,23,0.07)]`}
        >
          <div className="hidden md:flex shrink-0 px-4 py-1.5 items-center justify-between text-[11px] text-[#6e675f] bg-white/40">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c1917]">
              <Monitor className="w-3.5 h-3.5 text-[#d96b43]" />
              {t.sim.tvPane}
            </span>
            {phase === 'LOBBY' && <span className="hidden lg:inline">{t.sim.addPlayerHint}</span>}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <HostPage
              key={`host-${simSeed}`}
              ref={hostRef}
              embedded
              onRoomReady={(code) => setLinkedCode((prev) => (prev === code ? prev : code))}
              onStateChange={(st) => setHostState(st)}
              onConnectionChange={setHostConn}
            />
          </div>
        </section>

        <section
          className={`${
            mobilePane === 'phone' ? 'flex flex-1' : 'hidden'
          } md:flex min-h-0 overflow-y-auto overscroll-contain flex-col md:items-center md:px-4 md:py-4 bg-[#f3efe8]/50`}
        >
          <div className="w-full md:max-w-[380px] flex flex-col flex-1 min-h-0">
            <div className="hidden md:flex mb-2 items-center justify-between text-[11px] text-[#6e675f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c1917]">
                <Smartphone className="w-3.5 h-3.5 text-[#d96b43]" />
                {t.sim.phonePane}
              </span>
              <span className="rounded-full bg-white border border-[rgba(28,25,23,0.08)] px-2 py-0.5 font-semibold">
                {myName}
              </span>
            </div>

            <div className="iphone-bezel md:rounded-[2.8rem] bg-[#f3efe8] md:overflow-hidden flex-1 md:min-h-[640px] flex flex-col">
              <div className="hidden md:flex bg-[#f3efe8] px-7 pt-3 pb-1 items-center justify-between text-[11px] font-semibold text-[#1c1917] select-none">
                <span className="font-mono-tabular">9:41</span>
                <div className="w-24 h-6 rounded-full bg-[#1c1917]" />
                <span className="font-mono-tabular text-[10px]">5G</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                <PlayPage
                  key={`play-${simSeed}`}
                  ref={playRef}
                  embedded
                  linkedRoomCode={linkedCode}
                  autoJoinName={myName}
                  onConnectionChange={setPhoneConn}
                />
              </div>
              <div className="hidden md:flex bg-[#f3efe8] py-2 justify-center">
                <div className="w-28 h-1 rounded-full bg-[#1c1917]/25" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
