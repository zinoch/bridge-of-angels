import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import type {
  DebateStanceKind,
  DebateTimerState,
  PitchTimerState,
  PlayerRoomView,
  ReactionType,
  SectorId,
} from '@shared/types';
import { useI18n } from '../lib/i18nContext';
import {
  apiUrl,
  createGameSocket,
  emitWithAck,
  fetchPlayerStateHttp,
  fetchPlayerStateHttpResult,
  isTransportFailure,
  rpcCall,
  type ConnectionStatus,
} from '../lib/socket';
import { getSafeSearchParam, safeLocalGet, safeLocalRemove, safeLocalSet } from '../lib/safeEnv';
import { sfx } from '../lib/audio';
import { ControlsBar } from '../components/shared/ControlsBar';
import { ConnectionBadge } from '../components/shared/ConnectionBadge';
import { BrandEmblem } from '../components/shared/BrandEmblem';
import { AngelBridgeMascot } from '../components/shared/AngelBridgeMascot';
import { LegalFooter } from '../components/shared/LegalFooter';
import { PhonePhases } from '../components/play/PhonePhases';

export interface PlayControllerHandle {
  autoJoin: (roomCode: string, name?: string) => Promise<boolean>;
  isJoined: () => boolean;
}

interface PlayPageProps {
  onNavigate?: (path: string) => void;
  embedded?: boolean;
  linkedRoomCode?: string;
  /** When set together with linkedRoomCode, the terminal joins automatically (used by /sim). */
  autoJoinName?: string;
  onConnectionChange?: (status: ConnectionStatus) => void;
}

const PLAYER_TOKEN_KEY = 'boa_player_session';

type PlayerResult = {
  ok: boolean;
  error?: string;
  playerId?: string;
  playerToken?: string;
  roomCode?: string;
  state?: PlayerRoomView;
};

export const PlayPage = React.forwardRef<PlayControllerHandle, PlayPageProps>(
  ({ onNavigate, embedded = false, linkedRoomCode, autoJoinName, onConnectionChange }, ref) => {
    const { t, locale } = useI18n();
    const socketRef = useRef<Socket | null>(null);
    const httpModeRef = useRef<boolean>(false);
    const [conn, setConn] = useState<ConnectionStatus>('connecting');
    const [state, setState] = useState<PlayerRoomView | null>(null);
    const stateRef = useRef<PlayerRoomView | null>(null);

    const initialCode = linkedRoomCode ?? (getSafeSearchParam('code') || '').toUpperCase();
    const [roomCodeInput, setRoomCodeInput] = useState(initialCode);
    const [nameInput, setNameInput] = useState(autoJoinName ?? '');
    const [errorMsg, setErrorMsg] = useState('');
    const [joining, setJoining] = useState(false);
    const [recoveringRoom, setRecoveringRoom] = useState(false);
    const joiningRef = useRef(false);
    const autoJoinedCodeRef = useRef<string>('');
    const recoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const recoveryAttemptsRef = useRef<number>(0);

    const sessionRef = useRef<{ roomCode: string; playerToken: string } | null>(null);
    const onConnRef = useRef(onConnectionChange);
    onConnRef.current = onConnectionChange;

    const updateConn = useCallback((next: ConnectionStatus) => {
      setConn((prev) => {
        if (prev !== next) onConnRef.current?.(next);
        return next;
      });
    }, []);

    useEffect(() => {
      if (linkedRoomCode) setRoomCodeInput(linkedRoomCode);
    }, [linkedRoomCode]);

    // Standalone phones stay quiet for BGM so only the living-room TV (/host) plays ambient music
    useEffect(() => {
      if (!embedded) {
        sfx.setBgmMood('off');
      }
    }, [embedded]);

    const clearRecoveryGrace = useCallback(() => {
      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
      recoveryAttemptsRef.current = 0;
      setRecoveringRoom(false);
    }, []);

    const applyPlayerState = useCallback(
      (next: PlayerRoomView) => {
        clearRecoveryGrace();
        stateRef.current = next;
        setState(next);
      },
      [clearRecoveryGrace],
    );

    const sendPlayerCommand = useCallback(
      async <T extends PlayerResult>(event: string, payload: Record<string, unknown>): Promise<T> => {
        const sock = socketRef.current;
        if (sock && sock.connected && !httpModeRef.current) {
          const res = await emitWithAck<T>(sock, event, payload);
          if (!isTransportFailure(res)) return res;
        }
        httpModeRef.current = true;
        const token = sessionRef.current?.playerToken;
        const res = await rpcCall<T>(event, payload, token);
        if (isTransportFailure(res)) {
          updateConn('offline');
          return res;
        }
        updateConn('compat');
        if (res.ok && res.state) applyPlayerState(res.state);
        return res;
      },
      [applyPlayerState, updateConn],
    );

    const handleSessionLost = useCallback(() => {
      clearRecoveryGrace();
      sessionRef.current = null;
      stateRef.current = null;
      setState(null);
      if (!embedded) {
        safeLocalRemove(PLAYER_TOKEN_KEY);
      }
      setRoomCodeInput('');
      setErrorMsg(
        locale === 'ko'
          ? '이전 게임 세션이 종료되었습니다. 보드룸의 새 딜 코드를 입력해 주세요.'
          : 'The previous game session ended. Enter the new deal code from the boardroom screen.',
      );
    }, [clearRecoveryGrace, embedded, locale]);

    /**
     * When a server instance restarts, phones often reconnect ~500ms before the host finishes
     * resurrecting the room from its encrypted localStorage checkpoint. Hold the player's screen
     * for a ~10s grace window (4 retries x 2.5s) before booting them back to the join form.
     */
    const scheduleRecoveryRetry = useCallback(
      (session: { roomCode: string; playerToken: string }) => {
        if (!stateRef.current) {
          handleSessionLost();
          return;
        }
        if (recoveryTimerRef.current) return; // retry already scheduled
        if (recoveryAttemptsRef.current >= 4) {
          handleSessionLost();
          return;
        }
        recoveryAttemptsRef.current += 1;
        setRecoveringRoom(true);
        recoveryTimerRef.current = setTimeout(() => {
          recoveryTimerRef.current = null;
          const active = sessionRef.current ?? session;
          if (!active) return;
          void sendPlayerCommand<PlayerResult>('player:reconnect', active).then((res) => {
            if (res.ok) {
              clearRecoveryGrace();
              if (!res.state) {
                void fetchPlayerStateHttp(active.roomCode, active.playerToken).then((view) => {
                  if (view) applyPlayerState(view);
                });
              }
              return;
            }
            if (res.error === 'ROOM_NOT_FOUND' || res.error === 'PLAYER_NOT_FOUND') {
              scheduleRecoveryRetry(active);
            }
          });
        }, 2500);
      },
      [applyPlayerState, clearRecoveryGrace, handleSessionLost, sendPlayerCommand],
    );

    const tryReconnect = useCallback(async () => {
      const active = sessionRef.current;
      if (active) {
        const res = await sendPlayerCommand<PlayerResult>('player:reconnect', active);
        if (res.ok) {
          clearRecoveryGrace();
          return true;
        }
        if (res.error === 'ROOM_NOT_FOUND' || res.error === 'PLAYER_NOT_FOUND') {
          scheduleRecoveryRetry(active);
          return false;
        }
      }
      if (!embedded) {
        const savedRaw = safeLocalGet(PLAYER_TOKEN_KEY);
        if (savedRaw) {
          try {
            const parsed = JSON.parse(savedRaw) as { roomCode: string; playerToken: string };
            if (parsed.roomCode && parsed.playerToken) {
              const urlCode = (getSafeSearchParam('code') || '').toUpperCase();
              if (!urlCode || urlCode === parsed.roomCode) {
                const res = await sendPlayerCommand<PlayerResult>('player:reconnect', parsed);
                if (res.ok) {
                  sessionRef.current = parsed;
                  clearRecoveryGrace();
                  return true;
                }
                if (res.error === 'ROOM_NOT_FOUND' || res.error === 'PLAYER_NOT_FOUND') {
                  if (stateRef.current) {
                    scheduleRecoveryRetry(parsed);
                  } else {
                    safeLocalRemove(PLAYER_TOKEN_KEY);
                  }
                }
              }
            }
          } catch {
            safeLocalRemove(PLAYER_TOKEN_KEY);
          }
        }
      }
      return false;
    }, [clearRecoveryGrace, embedded, scheduleRecoveryRetry, sendPlayerCommand]);

    const performJoin = useCallback(
      async (codeRaw: string, nameRaw: string): Promise<boolean> => {
        const code = codeRaw.trim().toUpperCase();
        const name = nameRaw.trim();
        if (code.length !== 4) {
          setErrorMsg(t.common.invalidRoom);
          return false;
        }
        if (!name || joiningRef.current) return false;

        joiningRef.current = true;
        setJoining(true);
        setErrorMsg('');
        try {
          const res = await sendPlayerCommand<PlayerResult>('player:join', { roomCode: code, name });
          if (!res.ok || !res.playerToken || !res.roomCode) {
            setErrorMsg(
              res.error === 'ROOM_NOT_FOUND' ? t.common.invalidRoom : res.error || t.common.errorGeneric,
            );
            return false;
          }
          sfx.joinChime();
          const session = { roomCode: res.roomCode, playerToken: res.playerToken };
          sessionRef.current = session;
          if (!embedded) safeLocalSet(PLAYER_TOKEN_KEY, JSON.stringify(session));
          if (res.state) {
            applyPlayerState(res.state);
          } else {
            const view = await fetchPlayerStateHttp(session.roomCode, session.playerToken);
            if (view) applyPlayerState(view);
          }
          return true;
        } finally {
          joiningRef.current = false;
          setJoining(false);
        }
      },
      [applyPlayerState, embedded, sendPlayerCommand, t.common.errorGeneric, t.common.invalidRoom],
    );

    useImperativeHandle(ref, () => ({
      autoJoin: async (roomCode: string, name = autoJoinName ?? 'Angel') => {
        if (stateRef.current && stateRef.current.roomCode === roomCode) return true;
        setRoomCodeInput(roomCode);
        setNameInput(name);
        return performJoin(roomCode, name);
      },
      isJoined: () => Boolean(stateRef.current),
    }));

    // /sim: auto-seat this terminal as soon as the rehearsal boardroom exists
    useEffect(() => {
      if (!embedded || !autoJoinName || !linkedRoomCode) return;
      if (autoJoinedCodeRef.current === linkedRoomCode) return;
      if (stateRef.current?.roomCode === linkedRoomCode) return;
      autoJoinedCodeRef.current = linkedRoomCode;
      void performJoin(linkedRoomCode, autoJoinName).then((ok) => {
        if (!ok) autoJoinedCodeRef.current = '';
      });
    }, [autoJoinName, embedded, linkedRoomCode, performJoin]);

    useEffect(() => {
      const socket = createGameSocket();
      socketRef.current = socket;

      const onConnect = () => {
        httpModeRef.current = false;
        updateConn('live');
        void tryReconnect();
      };

      socket.on('connect', onConnect);
      socket.on('disconnect', () => {
        if (!httpModeRef.current) updateConn('offline');
      });
      socket.on('connect_error', () => {
        httpModeRef.current = true;
        // Verify the HTTP path is actually reachable before claiming "connected"
        void fetch(apiUrl("/api/health"))
          .then((r) => updateConn(r.ok ? 'compat' : 'offline'))
          .catch(() => updateConn('offline'));
      });

      socket.on('room:player_state', (next: PlayerRoomView) => applyPlayerState(next));
      socket.on('pitch:timer_tick', (tick: PitchTimerState) => {
        setState((prev) => (prev ? { ...prev, pitchTimer: tick } : prev));
      });
      socket.on('debate:timer_tick', (tick: DebateTimerState) => {
        setState((prev) => (prev ? { ...prev, debateTimer: tick } : prev));
      });

      if (socket.connected) onConnect();

      const pollTimer = setInterval(() => {
        if (httpModeRef.current && sessionRef.current) {
          const active = sessionRef.current;
          void fetchPlayerStateHttpResult(
            active.roomCode,
            active.playerToken,
          ).then((res) => {
            if (res.status === 'ok') {
              updateConn('compat');
              applyPlayerState(res.state);
            } else if (res.status === 'not_found') {
              scheduleRecoveryRetry(active);
            } else {
              updateConn('offline');
            }
          });
        }
      }, 1500);

      const handleVisibility = () => {
        if (document.visibilityState !== 'visible') return;
        if (socketRef.current && !socketRef.current.connected && !httpModeRef.current) {
          socketRef.current.connect();
        } else {
          void tryReconnect();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        clearInterval(pollTimer);
        if (recoveryTimerRef.current) clearTimeout(recoveryTimerRef.current);
        document.removeEventListener('visibilitychange', handleVisibility);
        socket.disconnect();
        socketRef.current = null;
      };
    }, [applyPlayerState, scheduleRecoveryRetry, tryReconnect, updateConn]);

    const handleJoinSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      await performJoin(roomCodeInput, nameInput);
    };

    const isDown = conn === 'offline';

    return (
      <div className={`phone-backdrop ${embedded ? 'min-h-full' : 'min-h-screen'} flex flex-col`}>
        <header className="sticky top-0 z-20 border-b border-[rgba(28,25,23,0.06)] bg-[#f3efe8]/90 backdrop-blur-xl px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {!embedded && onNavigate && (
              <button
                type="button"
                onClick={() => {
                  sfx.tick();
                  onNavigate('/');
                }}
                className="btn-ghost p-1.5 cursor-pointer"
                aria-label={t.nav.backHome}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <BrandEmblem size={26} />
            <div className="min-w-0">
              <p id="play-header-name" className="font-editorial text-[14px] text-[#1c1917] truncate">
                {state ? state.playerName : t.nav.joinPhone}
              </p>
              {state ? (
                <p className="text-[10.5px] font-semibold text-[#6e675f] truncate">
                  <span className="font-mono-tabular text-[#d96b43] tracking-wider">{state.roomCode}</span>
                  {' · '}
                  {t.phases[state.phase].short}
                </p>
              ) : (
                <p className="text-[10.5px] font-medium text-[#6e675f] truncate">{t.appName}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!embedded && (
              <span className={`w-2 h-2 rounded-full ${isDown ? 'bg-[#d96b43] animate-pulse' : conn === 'connecting' || recoveringRoom ? 'bg-[#c8963e] animate-pulse' : 'bg-[#34a853]'}`} title={conn} />
            )}
            {!embedded && <ControlsBar variant="phone" showSound={false} />}
          </div>
        </header>

        {recoveringRoom && state && (
          <div className="px-4 pt-3">
            <div className="w-full rounded-2xl bg-[#faf3e6] border border-[#c8963e]/35 px-3.5 py-2 text-center text-[11.5px] font-semibold text-[#7a5819] flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#c8963e] animate-pulse" />
              <span>
                {locale === 'ko'
                  ? '보드룸 복구 확인 중… 잠시만 기다려 주세요'
                  : 'Checking boardroom recovery… please hold on'}
              </span>
            </div>
          </div>
        )}

        {isDown && !recoveringRoom && state && (
          <div className="px-4 pt-3">
            <ConnectionBadge status={conn} className="w-full justify-center" />
          </div>
        )}

        <main className="flex-1 w-full max-w-md mx-auto px-4 py-4">
          {!state ? (
            embedded && autoJoinName ? (
              <div className="ceramic-card rounded-3xl p-8 text-center space-y-3 mt-6">
                <div className="mx-auto w-9 h-9 rounded-full border-2 border-[#d96b43]/25 border-t-[#d96b43] animate-spin" />
                <p className="text-[13px] font-semibold text-[#1c1917]">
                  {locale === 'ko' ? '엔젤 단말기를 보드룸에 연결하는 중…' : 'Linking your Angel terminal…'}
                </p>
                {errorMsg && <p className="text-xs font-semibold text-[#b4532f]">{errorMsg}</p>}
              </div>
            ) : (
              <motion.form
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleJoinSubmit}
                className="space-y-4"
              >
                <div className="ceramic-card rounded-3xl p-5 space-y-4">
                  <div className="text-center space-y-1.5">
                    <AngelBridgeMascot compact className="mx-auto" />
                    <h1 className="font-editorial text-[20px] text-[#1c1917] leading-tight">{t.nav.joinPhone}</h1>
                    <p className="text-[12px] text-[#6e675f] leading-relaxed">
                      {locale === 'ko'
                        ? '보드룸 스크린의 4자리 딜 코드를 입력하세요. QR 스캔 시 자동 입력됩니다.'
                        : 'Enter the 4-letter deal code from the boardroom screen (auto-filled via QR).'}
                    </p>
                  </div>

                  {/* Ultra-concise 1-glance game flow */}
                  <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-[#faf8f5] border border-[rgba(28,25,23,0.06)] px-2.5 py-2 text-[10.5px] font-semibold text-[#57514a]">
                    {t.hero.quickFlow.map((s, idx) => (
                      <React.Fragment key={s.num}>
                        <span>{s.label}</span>
                        {idx < t.hero.quickFlow.length - 1 && (
                          <span className="text-[#d96b43]">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="play-room-code-input" className="block text-xs font-bold text-[#57514a]">
                      {t.lobby.roomCodeLabel}
                    </label>
                    <input
                      id="play-room-code-input"
                      type="text"
                      inputMode="text"
                      autoCapitalize="characters"
                      autoComplete="off"
                      maxLength={4}
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      placeholder="ABCD"
                      className="touch-target font-mono-tabular w-full rounded-2xl border border-[rgba(28,25,23,0.14)] bg-[#faf8f5] px-4 text-center text-[28px] font-bold tracking-[0.3em] uppercase text-[#1c1917] placeholder:text-[#1c1917]/25 focus:border-[#b84b24] focus:ring-4 focus:ring-[#c04d24]/15"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="play-name-input" className="block text-xs font-bold text-[#4a443d]">
                      {t.lobby.yourName}
                    </label>
                    <input
                      id="play-name-input"
                      type="text"
                      maxLength={24}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder={t.lobby.namePlaceholder}
                      className="touch-target w-full rounded-2xl border border-[rgba(28,25,23,0.14)] bg-[#faf8f5] px-4 text-[15px] font-semibold text-[#1c1917] focus:border-[#b84b24] focus:ring-4 focus:ring-[#c04d24]/15"
                    />
                  </div>

                  {errorMsg && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#a83f1d] bg-[#c04d24]/10 rounded-xl px-3 py-2"
                    >
                      {errorMsg}
                    </p>
                  )}

                  <button
                    id="play-join-btn"
                    type="submit"
                    disabled={joining || roomCodeInput.trim().length !== 4 || !nameInput.trim()}
                    className="btn-terracotta touch-target w-full py-3.5 text-[15px] cursor-pointer"
                  >
                    {t.lobby.joinTable}
                  </button>
                </div>
              </motion.form>
            )
          ) : (
            <motion.div
              key={state.phase}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h1 id="play-phase-title" className="font-editorial text-[20px] leading-tight text-[#1c1917]">
                  {t.phases[state.phase].title}
                </h1>
                <p className="text-[12.5px] text-[#6e675f] leading-relaxed">{t.phases[state.phase].phoneHint}</p>
              </div>

              <PhonePhases
                state={state}
                onSubmitStartup={async (payload: {
                  name: string;
                  tagline: string;
                  sector: SectorId;
                  logoDataUrl: string;
                }) => {
                  sfx.stampThud();
                  await sendPlayerCommand('player:submit_startup', { roomCode: state.roomCode, ...payload });
                }}
                onSubmitBrandRanking={async (orderedStartupIds) => {
                  sfx.stampThud();
                  await sendPlayerCommand('player:submit_brand_ranking', {
                    roomCode: state.roomCode,
                    orderedStartupIds,
                  });
                }}
                onSubmitGuesses={async (guesses) => {
                  sfx.stampThud();
                  await sendPlayerCommand('player:submit_guesses', { roomCode: state.roomCode, guesses });
                }}
                onSendReaction={(reaction: ReactionType) => {
                  void sendPlayerCommand('player:send_reaction', { roomCode: state.roomCode, reaction });
                }}
                onSubmitPitchRanking={async (orderedStartupIds) => {
                  sfx.stampThud();
                  await sendPlayerCommand('player:submit_pitch_ranking', {
                    roomCode: state.roomCode,
                    orderedStartupIds,
                  });
                }}
                onSubmitDebateStance={async (kind: DebateStanceKind, targetPlayerId?: string) => {
                  sfx.tick();
                  await sendPlayerCommand('player:submit_debate_stance', {
                    roomCode: state.roomCode,
                    kind,
                    targetPlayerId,
                  });
                }}
                onSubmitCeoVote={async (candidatePlayerId) => {
                  sfx.stampThud();
                  await sendPlayerCommand('player:submit_ceo_vote', {
                    roomCode: state.roomCode,
                    candidatePlayerId,
                  });
                }}
              />
            </motion.div>
          )}
        </main>
        {!embedded && <LegalFooter variant="compact" className="pb-4" />}
      </div>
    );
  },
);
PlayPage.displayName = 'PlayPage';
