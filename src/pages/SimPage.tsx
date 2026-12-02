import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Monitor, RotateCcw, Smartphone, UserPlus } from 'lucide-react';
import type { HostRoomView } from '@shared/types';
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

function mergeStatus(a: ConnectionStatus, b: ConnectionStatus): ConnectionStatus {
  if (a === 'offline' || b === 'offline') return 'offline';
  if (a === 'connecting' || b === 'connecting') return a === 'connecting' ? a : b;
  if (a === 'compat' || b === 'compat') return 'compat';
  return 'live';
}

/**
 * Solo Boardroom Rehearsal: auto-creates a room, seats the host stage (left 65%)
 * AND the user's Angel terminal (right 35%) — no deal code typing required.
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

  const conn = useMemo(() => mergeStatus(hostConn, phoneConn), [hostConn, phoneConn]);
  const phase = hostState?.phase ?? 'LOBBY';
  const players = hostState?.totalPlayers ?? 0;
  const canAddBots = Boolean(linkedCode) && phase === 'LOBBY' && players < 15;
  const canAdvance =
    Boolean(linkedCode) && phase !== 'FINAL_RESULTS' && !(phase === 'LOBBY' && players < 3);
  const myName = locale === 'ko' ? '민준' : 'Minjun';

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
    setSimSeed((s) => s + 1);
  };

  return (
    <div className="h-screen canvas-ambient flex flex-col overflow-hidden">
      {/* Rehearsal toolbar */}
      <div className="shrink-0 border-b border-[rgba(28,25,23,0.07)] bg-white/75 backdrop-blur-xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              sfx.tick();
              onNavigate('/');
            }}
            className="btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer"
            aria-label={t.nav.backHome}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <BrandEmblem size={28} />
          <div className="min-w-0 leading-tight">
            <p className="font-editorial text-[14px] text-[#1c1917] truncate">{t.sim.title}</p>
            <p className="text-[10.5px] text-[#6e675f] truncate">
              {linkedCode ? (
                <>
                  {t.lobby.roomCodeLabel}{' '}
                  <span id="sim-deal-code" className="font-mono-tabular font-bold text-[#d96b43] tracking-[0.15em]">
                    {linkedCode}
                  </span>
                  {' · '}
                  {t.sim.autoLinked}
                </>
              ) : (
                t.sim.preparing
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="sim-add-bots-btn"
            type="button"
            disabled={!canAddBots || busy !== null}
            onClick={handleAddBots}
            className="btn-terracotta px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {t.sim.addBots}
          </button>
          <button
            id="sim-advance-btn"
            type="button"
            disabled={!canAdvance || busy !== null}
            onClick={handleAdvance}
            className="btn-ghost px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5 text-[#d96b43]" />
            {t.sim.advanceNow}
          </button>
          <button
            id="sim-reset-btn"
            type="button"
            onClick={handleReset}
            className="btn-ghost px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#6e675f]" />
            {t.sim.newGame}
          </button>
          <span className="hidden md:block w-px h-6 bg-[rgba(28,25,23,0.1)] mx-0.5" />
          <ConnectionBadge status={conn} />
          <ControlsBar variant="stage" />
        </div>
      </div>

      {/* Left 65% host stage · Right 35% angel terminal */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <section className="min-h-0 flex flex-col border-b md:border-b-0 md:border-r border-[rgba(28,25,23,0.07)]">
          <div className="shrink-0 px-4 py-1.5 flex items-center justify-between text-[11px] text-[#6e675f] bg-white/40">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c1917]">
              <Monitor className="w-3.5 h-3.5 text-[#d96b43]" />
              {t.sim.tvPane}
            </span>
            {phase === 'LOBBY' && <span className="hidden lg:inline">{t.sim.addPlayerHint}</span>}
          </div>
          <div className="flex-1 min-h-[560px] md:min-h-0 overflow-y-auto">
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

        <section className="min-h-0 overflow-y-auto flex flex-col items-center px-4 py-4 bg-[#f3efe8]/50">
          <div className="w-full max-w-[380px] flex flex-col flex-1 min-h-0">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#6e675f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c1917]">
                <Smartphone className="w-3.5 h-3.5 text-[#d96b43]" />
                {t.sim.phonePane}
              </span>
              <span className="rounded-full bg-white border border-[rgba(28,25,23,0.08)] px-2 py-0.5 font-semibold">
                {myName}
              </span>
            </div>

            <div className="iphone-bezel rounded-[2.8rem] bg-[#f3efe8] overflow-hidden flex-1 min-h-[640px] flex flex-col">
              <div className="bg-[#f3efe8] px-7 pt-3 pb-1 flex items-center justify-between text-[11px] font-semibold text-[#1c1917] select-none">
                <span className="font-mono-tabular">9:41</span>
                <div className="w-24 h-6 rounded-full bg-[#1c1917]" />
                <span className="font-mono-tabular text-[10px]">5G</span>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain">
                <PlayPage
                  key={`play-${simSeed}`}
                  ref={playRef}
                  embedded
                  linkedRoomCode={linkedCode}
                  autoJoinName={myName}
                  onConnectionChange={setPhoneConn}
                />
              </div>
              <div className="bg-[#f3efe8] py-2 flex justify-center">
                <div className="w-28 h-1 rounded-full bg-[#1c1917]/25" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
