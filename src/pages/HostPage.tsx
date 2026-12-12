import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import {
  GAME_PHASE_ORDER,
  type DebateControlPayload,
  type DebateStanceEntry,
  type DebateTimerState,
  type GamePhase,
  type HostRoomView,
  type PitchControlPayload,
  type PitchDurationOption,
  type PitchReactionEvent,
  type PitchTimerState,
} from '@shared/types';
import { useI18n } from '../lib/i18nContext';
import {
  createGameSocket,
  emitWithAck,
  fetchHostStateHttp,
  isTransportFailure,
  rpcCall,
  type ConnectionStatus,
} from '../lib/socket';
import { safeSessionGet, safeSessionSet } from '../lib/safeEnv';
import { sfx, type BgmMood } from '../lib/audio';
import { ControlsBar } from '../components/shared/ControlsBar';
import { ConnectionBadge } from '../components/shared/ConnectionBadge';
import { BrandEmblem } from '../components/shared/BrandEmblem';
import { ReactionToastLayer } from '../components/shared/ReactionToastLayer';
import { PhaseCurtainOverlay } from '../components/shared/PhaseCurtainOverlay';
import { HostEarlyStages } from '../components/host/HostEarlyStages';
import { HostLateStages } from '../components/host/HostLateStages';

export interface HostStageHandle {
  getRoomCode: () => string;
  getPhase: () => GamePhase | null;
  getPlayerCount: () => number;
  addDemoBots: (count?: number) => Promise<boolean>;
  advancePhase: () => Promise<boolean>;
}

interface HostPageProps {
  onNavigate?: (path: string) => void;
  embedded?: boolean;
  onRoomReady?: (roomCode: string) => void;
  onStateChange?: (state: HostRoomView) => void;
  onConnectionChange?: (status: ConnectionStatus) => void;
}

const HOST_SESSION_KEY = 'boa_host_session';

type HostResult = { ok: boolean; error?: string; roomCode?: string; hostToken?: string; state?: HostRoomView };

export const HostPage = React.forwardRef<HostStageHandle, HostPageProps>(
  ({ onNavigate, embedded = false, onRoomReady, onStateChange, onConnectionChange }, ref) => {
    const { t, locale } = useI18n();
    const socketRef = useRef<Socket | null>(null);
    const httpClientIdRef = useRef<string>(`host_${Math.random().toString(36).slice(2, 10)}`);
    const httpModeRef = useRef<boolean>(false);
    const hostTokenRef = useRef<string>('');

    const [state, setState] = useState<HostRoomView | null>(null);
    const [conn, setConn] = useState<ConnectionStatus>('connecting');
    const [initError, setInitError] = useState<string | null>(null);
    const [sessionExpired, setSessionExpired] = useState(false);
    const [reactions, setReactions] = useState<PitchReactionEvent[]>([]);
    const [stanceToasts, setStanceToasts] = useState<DebateStanceEntry[]>([]);
    const [curtain, setCurtain] = useState<{ visible: boolean; phaseNum: number; phase: GamePhase } | null>(
      null,
    );

    const roomCodeRef = useRef<string>('');
    const stateRef = useRef<HostRoomView | null>(null);
    const prevPhaseRef = useRef<GamePhase | null>(null);
    const initializingRef = useRef<boolean>(false);
    const seenReactionIdsRef = useRef<Set<string>>(new Set());
    const seenStanceKeysRef = useRef<Set<string>>(new Set());
    const onRoomReadyRef = useRef(onRoomReady);
    onRoomReadyRef.current = onRoomReady;
    const onStateChangeRef = useRef(onStateChange);
    onStateChangeRef.current = onStateChange;
    const onConnRef = useRef(onConnectionChange);
    onConnRef.current = onConnectionChange;

    const updateConn = useCallback((next: ConnectionStatus) => {
      setConn((prev) => {
        if (prev !== next) onConnRef.current?.(next);
        return next;
      });
    }, []);

    const showReaction = useCallback((event: PitchReactionEvent) => {
      if (seenReactionIdsRef.current.has(event.id)) return;
      seenReactionIdsRef.current.add(event.id);
      if (seenReactionIdsRef.current.size > 200) {
        seenReactionIdsRef.current = new Set([...seenReactionIdsRef.current].slice(-80));
      }
      sfx.reactionPop();
      setReactions((prev) => [...prev.slice(-6), event]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== event.id));
      }, 2600);
    }, []);

    const showStanceToast = useCallback((stance: DebateStanceEntry) => {
      const key = `${stance.speakerId}:${stance.timestamp}`;
      if (seenStanceKeysRef.current.has(key)) return;
      seenStanceKeysRef.current.add(key);
      if (seenStanceKeysRef.current.size > 120) {
        seenStanceKeysRef.current = new Set([...seenStanceKeysRef.current].slice(-60));
      }
      sfx.reactionPop();
      setStanceToasts((prev) => [
        ...prev.filter((s) => s.speakerId !== stance.speakerId).slice(-2),
        stance,
      ]);
      setTimeout(() => {
        setStanceToasts((prev) =>
          prev.filter((item) => `${item.speakerId}:${item.timestamp}` !== key),
        );
      }, 4500);
    }, []);

    const triggerCurtain = useCallback((phase: GamePhase) => {
      const num = GAME_PHASE_ORDER.indexOf(phase) + 1;
      sfx.spotlightBoom?.();
      setCurtain({ visible: true, phaseNum: num, phase });
      setTimeout(() => {
        setCurtain((curr) => (curr && curr.phase === phase ? { ...curr, visible: false } : curr));
      }, 1100);
    }, []);

    const applyHostState = useCallback(
      (next: HostRoomView) => {
        const prevPhase = prevPhaseRef.current;
        if (prevPhase && prevPhase !== next.phase) {
          if (prevPhase === 'PITCHING' || prevPhase === 'BOARD_DEBATE') {
            setReactions([]);
            setStanceToasts([]);
          }
          if (next.phase === 'BOARD_DEBATE') {
            seenStanceKeysRef.current.clear();
          }
          triggerCurtain(next.phase);
        }
        // HTTP fallback path: render reactions carried in the state snapshot
        if (httpModeRef.current && next.recentReactions?.length) {
          next.recentReactions.forEach(showReaction);
        }
        // Live breaking stance pop-ups whenever ANY board member declares/updates a stance
        if (next.phase === 'BOARD_DEBATE' && next.debateStances) {
          const entries = Object.values(next.debateStances).sort((a, b) => a.timestamp - b.timestamp);
          for (const entry of entries) {
            showStanceToast(entry);
          }
        }
        prevPhaseRef.current = next.phase;
        stateRef.current = next;
        roomCodeRef.current = next.roomCode;
        setState(next);
        onRoomReadyRef.current?.(next.roomCode);
        onStateChangeRef.current?.(next);
      },
      [showReaction, showStanceToast, triggerCurtain],
    );

    const sendHostCommand = useCallback(
      async <T extends HostResult>(event: string, payload?: Record<string, unknown>): Promise<T> => {
        const body = hostTokenRef.current ? { ...(payload ?? {}), hostToken: hostTokenRef.current } : payload;
        const sock = socketRef.current;
        if (sock && sock.connected && !httpModeRef.current) {
          const res = await emitWithAck<T>(sock, event, body ?? {});
          if (!isTransportFailure(res)) return res;
        }
        // Transport problem → seamless HTTP JSON-RPC fallback
        httpModeRef.current = true;
        const res = await rpcCall<T>(event, body, httpClientIdRef.current);
        if (isTransportFailure(res)) {
          updateConn('offline');
          return res;
        }
        updateConn('compat');
        if (res.ok && res.state) {
          setInitError(null);
          applyHostState(res.state);
        }
        return res;
      },
      [applyHostState, updateConn],
    );

    const rememberSession = useCallback(
      (roomCode: string, hostToken: string) => {
        roomCodeRef.current = roomCode;
        hostTokenRef.current = hostToken;
        if (!embedded) {
          safeSessionSet(HOST_SESSION_KEY, JSON.stringify({ roomCode, hostToken }));
        }
        onRoomReadyRef.current?.(roomCode);
      },
      [embedded],
    );

    const initializeRoom = useCallback(async () => {
      if (initializingRef.current || roomCodeRef.current) return;
      initializingRef.current = true;
      setInitError(null);

      try {
        if (!embedded) {
          const savedRaw = safeSessionGet(HOST_SESSION_KEY);
          if (savedRaw) {
            try {
              const saved = JSON.parse(savedRaw) as { roomCode: string; hostToken: string };
              if (saved.roomCode && saved.hostToken) {
                hostTokenRef.current = saved.hostToken;
                const rec = await sendHostCommand<HostResult>('host:reconnect', saved);
                if (rec.ok && rec.roomCode) {
                  rememberSession(rec.roomCode, saved.hostToken);
                  if (rec.state) applyHostState(rec.state);
                  else if (httpModeRef.current) {
                    const view = await fetchHostStateHttp(rec.roomCode);
                    if (view) applyHostState(view);
                  }
                  return;
                }
                hostTokenRef.current = '';
              }
            } catch {
              hostTokenRef.current = '';
            }
          }
        }

        const created = await sendHostCommand<HostResult>('host:create_room');
        if (created.ok && created.roomCode && created.hostToken) {
          rememberSession(created.roomCode, created.hostToken);
          if (created.state) applyHostState(created.state);
        } else {
          setInitError(created.error || 'CONNECTION_FAILED');
        }
      } finally {
        initializingRef.current = false;
      }
    }, [applyHostState, embedded, rememberSession, sendHostCommand]);

    useEffect(() => {
      const socket = createGameSocket();
      socketRef.current = socket;

      const onConnect = () => {
        httpModeRef.current = false;
        updateConn('live');
        setInitError(null);
        if (roomCodeRef.current && hostTokenRef.current) {
          // Socket (re)connected with a NEW socket.id → re-bind the host seat so pushes resume
          void emitWithAck<HostResult>(socket, 'host:reconnect', {
            roomCode: roomCodeRef.current,
            hostToken: hostTokenRef.current,
          }).then((res) => {
            if (!res.ok && res.error === 'ROOM_NOT_FOUND') {
              if (stateRef.current && stateRef.current.phase !== 'LOBBY') {
                // Server restarted mid-game → notify host cleanly instead of silently wiping the screen
                setSessionExpired(true);
                return;
              }
              roomCodeRef.current = '';
              hostTokenRef.current = '';
              void initializeRoom();
            } else if (res.ok) {
              setSessionExpired(false);
            }
          });
        } else {
          void initializeRoom();
        }
      };

      socket.on('connect', onConnect);
      socket.on('disconnect', () => {
        if (!httpModeRef.current) updateConn('offline');
      });
      socket.on('connect_error', () => {
        if (!roomCodeRef.current) {
          httpModeRef.current = true;
          void initializeRoom();
        } else if (!httpModeRef.current) {
          httpModeRef.current = true;
          updateConn('compat');
        }
      });

      socket.on('room:host_state', (next: HostRoomView) => applyHostState(next));
      socket.on('pitch:timer_tick', (tick: PitchTimerState) => {
        setState((prev) => (prev ? { ...prev, pitchTimer: tick } : prev));
      });
      socket.on('debate:timer_tick', (tick: DebateTimerState) => {
        setState((prev) => (prev ? { ...prev, debateTimer: tick } : prev));
      });
      socket.on('pitch:reaction', (event: PitchReactionEvent) => showReaction(event));

      if (socket.connected) onConnect();

      // If Socket.IO hasn't connected within 1.8s (proxy blocks it), boot via HTTP JSON-RPC
      const fallbackTimer = setTimeout(() => {
        if (!roomCodeRef.current && !socket.connected) {
          httpModeRef.current = true;
          void initializeRoom();
        }
      }, 1800);

      const pollTimer = setInterval(() => {
        if (httpModeRef.current && roomCodeRef.current) {
          void fetchHostStateHttp(roomCodeRef.current).then((view) => {
            if (view) {
              updateConn('compat');
              applyHostState(view);
            } else {
              updateConn('offline');
            }
          });
        }
      }, 1500);

      return () => {
        clearTimeout(fallbackTimer);
        clearInterval(pollTimer);
        socket.disconnect();
        socketRef.current = null;
      };
    }, [applyHostState, initializeRoom, showReaction, updateConn]);

    // Phase-adaptive Palo Alto Stanford Garage ambient BGM (auto-ducks during live speaking timers)
    const currentPhase = state?.phase ?? 'LOBBY';
    const isPitchRunning = Boolean(state?.pitchTimer.running);
    const isDebateRunning = Boolean(state?.debateTimer.running);
    useEffect(() => {
      let mood: BgmMood = 'garage';
      switch (currentPhase) {
        case 'LOBBY':
        case 'BRANDING':
          mood = 'garage';
          break;
        case 'BRAND_RANKING':
        case 'GUESS_CREATOR':
        case 'PITCH_RANKING':
          mood = 'focus';
          break;
        case 'BRAND_RESULTS':
        case 'GUESS_RESULTS':
        case 'BOARD_REVEAL':
        case 'CEO_VOTE':
          mood = 'boardroom';
          break;
        case 'PITCHING':
          mood = isPitchRunning ? 'live_ducked' : 'focus';
          break;
        case 'BOARD_DEBATE':
          mood = isDebateRunning ? 'live_ducked' : 'boardroom';
          break;
        case 'FINAL_RESULTS':
          mood = 'celebration';
          break;
      }
      sfx.setBgmMood(mood);
    }, [currentPhase, isPitchRunning, isDebateRunning]);

    useEffect(() => {
      return () => {
        sfx.setBgmMood('off');
      };
    }, []);

    const cmd = useCallback(
      async (event: string, payload: Record<string, unknown> = {}) => {
        const code = roomCodeRef.current;
        if (!code) return false;
        const res = await sendHostCommand<HostResult>(event, { roomCode: code, ...payload });
        return Boolean(res.ok);
      },
      [sendHostCommand],
    );

    useImperativeHandle(ref, () => ({
      getRoomCode: () => roomCodeRef.current,
      getPhase: () => stateRef.current?.phase ?? null,
      getPlayerCount: () => stateRef.current?.totalPlayers ?? 0,
      addDemoBots: (count = 5) => cmd('host:add_demo_bots', { count }),
      advancePhase: () => cmd('host:advance_phase'),
    }));

    const phaseIndex = state ? GAME_PHASE_ORDER.indexOf(state.phase) : 0;
    const isEarly = phaseIndex <= 5;

    return (
      <div
        className={`relative stage-backdrop ${embedded ? 'min-h-full' : 'min-h-screen'} flex flex-col overflow-hidden`}
      >
        <PhaseCurtainOverlay
          visible={Boolean(curtain?.visible)}
          phaseNumber={curtain?.phaseNum ?? 1}
          title={curtain ? t.phases[curtain.phase].title : ''}
          subtitle={curtain ? t.phases[curtain.phase].subtitle : ''}
        />

        <header className="border-b border-[rgba(28,25,23,0.06)] bg-white/70 backdrop-blur-xl px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!embedded && onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    onNavigate('/');
                  }}
                  className="btn-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {t.nav.backHome}
                </button>
              )}
              <BrandEmblem size={28} />
              <span className="font-editorial text-[15px] text-[#1c1917] truncate">{t.appName}</span>
              {state && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[rgba(28,25,23,0.1)] pl-2.5 pr-1 py-0.5 shadow-[0_4px_12px_-6px_rgba(28,25,23,0.15)]">
                  <span className="text-[11px] font-semibold text-[#6e675f]">{t.lobby.roomCodeLabel}</span>
                  <span
                    id="host-header-code"
                    className="font-mono-tabular text-xs font-bold tracking-[0.18em] text-white bg-[#1c1917] rounded-full px-2 py-0.5"
                  >
                    {state.roomCode}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {!embedded && <ConnectionBadge status={conn} />}
              {!embedded && <ControlsBar variant="stage" />}
            </div>
          </div>

          {state && (
            <div className="max-w-7xl mx-auto mt-3 flex flex-wrap items-center gap-1">
              {GAME_PHASE_ORDER.map((ph, idx) => {
                const isActive = ph === state.phase;
                const isPast = idx < phaseIndex;
                return (
                  <div
                    key={ph}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap transition ${
                      isActive
                        ? 'bg-[#d96b43] text-white shadow-[0_6px_14px_-6px_rgba(217,107,67,0.6)]'
                        : isPast
                          ? 'bg-white text-[#1c1917] border border-[rgba(28,25,23,0.08)]'
                          : 'text-[#6e675f]/70'
                    }`}
                  >
                    <span className="font-mono-tabular opacity-70">{idx + 1}</span>
                    <span>{t.phases[ph].short}</span>
                  </div>
                );
              })}
            </div>
          )}
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
          {sessionExpired && (
            <div className="rounded-2xl bg-[#faf3e6] border border-[#d96b43]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-[#1c1917]">
                {locale === 'ko'
                  ? '서버 인스턴스가 재시작되어 이전 보드룸 세션이 종료되었습니다. 새 보드룸을 열어 게임을 다시 시작하세요.'
                  : 'The server restarted and cleared the previous in-memory room. Open a fresh boardroom to continue.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  setSessionExpired(false);
                  roomCodeRef.current = '';
                  hostTokenRef.current = '';
                  void initializeRoom();
                }}
                className="btn-terracotta px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {locale === 'ko' ? '새 보드룸 열기' : 'Open New Boardroom'}
              </button>
            </div>
          )}
          {!state ? (
            <div className="ceramic-card rounded-3xl p-12 text-center space-y-4">
              <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#d96b43]/25 border-t-[#d96b43] animate-spin" />
              <p className="text-sm font-medium text-[#6e675f]">
                {initError
                  ? t.common.disconnected
                  : embedded
                    ? t.sim.preparing
                    : t.conn.connecting}
              </p>
              {initError && (
                <button
                  type="button"
                  onClick={() => {
                    roomCodeRef.current = '';
                    void initializeRoom();
                  }}
                  className="btn-terracotta px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.conn.offline}
                </button>
              )}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={state.phase}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#d96b43] tracking-wide">
                      <span className="font-mono-tabular">
                        {String(phaseIndex + 1).padStart(2, '0')} / {GAME_PHASE_ORDER.length}
                      </span>
                      {state.roundNumber > 1 && (
                        <span className="text-[#6e675f]">
                          {' '}
                          · FUND <span className="font-mono-tabular">{state.roundNumber}</span>
                        </span>
                      )}
                    </p>
                    <h1
                      id="host-phase-title"
                      className="font-editorial text-[28px] sm:text-[34px] leading-tight text-[#1c1917] mt-1"
                    >
                      {t.phases[state.phase].title}
                    </h1>
                  </div>
                  <p className="text-[13px] text-[#6e675f] max-w-xl leading-relaxed">
                    {t.phases[state.phase].subtitle}
                  </p>
                </div>

                {isEarly ? (
                  <HostEarlyStages
                    state={state}
                    compact={embedded}
                    onAddDemoBots={() => void cmd('host:add_demo_bots', { count: 5 })}
                    onKickPlayer={(playerId: string) => void cmd('host:kick_player', { playerId })}
                    onSetPitchDuration={(seconds: PitchDurationOption) =>
                      void cmd('host:set_pitch_duration', { seconds })
                    }
                    onAdvancePhase={() => void cmd('host:advance_phase')}
                  />
                ) : (
                  <HostLateStages
                    state={state}
                    onPitchControl={(payload: Omit<PitchControlPayload, 'roomCode'>) =>
                      void cmd('host:pitch_control', payload as Record<string, unknown>)
                    }
                    onDrawVcQuestion={(clear = false) =>
                      void cmd('host:draw_vc_question', { clear })
                    }
                    onDebateControl={(payload: Omit<DebateControlPayload, 'roomCode'>) =>
                      void cmd('host:debate_control', payload as Record<string, unknown>)
                    }
                    onAdvancePhase={() => void cmd('host:advance_phase')}
                    onPlayAgain={() => void cmd('host:play_again')}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <ReactionToastLayer reactions={reactions} stanceToasts={stanceToasts} />
      </div>
    );
  },
);
HostPage.displayName = 'HostPage';
