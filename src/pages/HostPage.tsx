import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, KeyRound, PlusCircle, RefreshCw, X } from 'lucide-react';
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
  apiUrl,
  createGameSocket,
  emitWithAck,
  fetchHostCheckpoint,
  fetchHostStateHttp,
  isTransportFailure,
  restoreHostRoomHttp,
  rpcCall,
  type ConnectionStatus,
} from '../lib/socket';
import {
  getSafeSearchParam,
  safeLocalGet,
  safeLocalRemove,
  safeLocalSet,
  safeSessionGet,
  safeSessionRemove,
  safeSessionSet,
} from '../lib/safeEnv';
import { sfx, type BgmMood } from '../lib/audio';
import { ControlsBar } from '../components/shared/ControlsBar';
import { ConnectionBadge } from '../components/shared/ConnectionBadge';
import { BrandEmblem } from '../components/shared/BrandEmblem';
import { ReactionToastLayer } from '../components/shared/ReactionToastLayer';
import { PhaseCurtainOverlay } from '../components/shared/PhaseCurtainOverlay';
import { LegalFooter } from '../components/shared/LegalFooter';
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

const HOST_SESSION_KEY = 'boa_host_session_v1';
const LEGACY_HOST_SESSION_KEY = 'boa_host_session';
const HOST_CHECKPOINT_PREFIX = 'boa_host_checkpoint_v1_';
const HOST_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours (matches server room TTL)

interface StoredHostSession {
  roomCode: string;
  hostToken: string;
  savedAt: number;
}

interface StoredHostCheckpoint {
  roomCode: string;
  hostToken: string;
  checkpoint: string;
  savedAt: number;
}

function readSavedHostSession(): StoredHostSession | null {
  const raw =
    safeLocalGet(HOST_SESSION_KEY) ??
    safeSessionGet(HOST_SESSION_KEY) ??
    safeSessionGet(LEGACY_HOST_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredHostSession>;
    if (!parsed.roomCode || !parsed.hostToken) return null;
    if (parsed.savedAt && Date.now() - parsed.savedAt > HOST_SESSION_TTL_MS) {
      return null;
    }
    return {
      roomCode: parsed.roomCode.toUpperCase(),
      hostToken: parsed.hostToken,
      savedAt: parsed.savedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

function readStoredCheckpoint(roomCode: string): StoredHostCheckpoint | null {
  const code = roomCode.trim().toUpperCase();
  if (!code) return null;
  const raw = safeLocalGet(`${HOST_CHECKPOINT_PREFIX}${code}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredHostCheckpoint>;
    if (!parsed.roomCode || !parsed.hostToken || !parsed.checkpoint) return null;
    if (parsed.savedAt && Date.now() - parsed.savedAt > HOST_SESSION_TTL_MS) {
      safeLocalRemove(`${HOST_CHECKPOINT_PREFIX}${code}`);
      return null;
    }
    return {
      roomCode: parsed.roomCode.toUpperCase(),
      hostToken: parsed.hostToken,
      checkpoint: parsed.checkpoint,
      savedAt: parsed.savedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

function pruneOldCheckpoints(keepRoomCode?: string): void {
  try {
    const keepKey = keepRoomCode ? `${HOST_CHECKPOINT_PREFIX}${keepRoomCode.toUpperCase()}` : '';
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(HOST_CHECKPOINT_PREFIX) && k !== keepKey) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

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
    const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
    const [takeoverOpen, setTakeoverOpen] = useState(false);
    const [takeoverCodeInput, setTakeoverCodeInput] = useState('');
    const [takeoverError, setTakeoverError] = useState<string | null>(null);
    const [takeoverBusy, setTakeoverBusy] = useState(false);
    const [reactions, setReactions] = useState<PitchReactionEvent[]>([]);
    const [stanceToasts, setStanceToasts] = useState<DebateStanceEntry[]>([]);
    const [curtain, setCurtain] = useState<{ visible: boolean; phaseNum: number; phase: GamePhase } | null>(
      null,
    );

    const roomCodeRef = useRef<string>('');
    const stateRef = useRef<HostRoomView | null>(null);
    const prevPhaseRef = useRef<GamePhase | null>(null);
    const initializingRef = useRef<boolean>(false);
    const restoringRef = useRef<boolean>(false);
    const checkpointTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const checkpointInFlightRef = useRef<boolean>(false);
    const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const seenReactionIdsRef = useRef<Set<string>>(new Set());
    const seenStanceKeysRef = useRef<Set<string>>(new Set());
    const onRoomReadyRef = useRef(onRoomReady);
    onRoomReadyRef.current = onRoomReady;
    const onStateChangeRef = useRef(onStateChange);
    onStateChangeRef.current = onStateChange;
    const onConnRef = useRef(onConnectionChange);
    onConnRef.current = onConnectionChange;

    const showNotice = useCallback((msg: string) => {
      setRecoveryNotice(msg);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => {
        setRecoveryNotice((curr) => (curr === msg ? null : curr));
      }, 4800);
    }, []);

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

    const saveCheckpointNow = useCallback(async () => {
      if (embedded || checkpointInFlightRef.current) return;
      const code = roomCodeRef.current;
      const token = hostTokenRef.current;
      if (!code || !token) return;
      checkpointInFlightRef.current = true;
      try {
        const res = await fetchHostCheckpoint(code, token);
        if (res && res.roomCode === roomCodeRef.current) {
          pruneOldCheckpoints(res.roomCode);
          const record: StoredHostCheckpoint = {
            roomCode: res.roomCode,
            hostToken: token,
            checkpoint: res.checkpoint,
            savedAt: res.savedAt,
          };
          safeLocalSet(`${HOST_CHECKPOINT_PREFIX}${res.roomCode}`, JSON.stringify(record));
        }
      } finally {
        checkpointInFlightRef.current = false;
      }
    }, [embedded]);

    const scheduleCheckpointSave = useCallback(
      (immediate = false) => {
        if (embedded) return;
        if (!roomCodeRef.current || !hostTokenRef.current) return;
        if (checkpointTimerRef.current) {
          clearTimeout(checkpointTimerRef.current);
          checkpointTimerRef.current = null;
        }
        checkpointTimerRef.current = setTimeout(
          () => {
            checkpointTimerRef.current = null;
            void saveCheckpointNow();
          },
          immediate ? 150 : 900,
        );
      },
      [embedded, saveCheckpointNow],
    );

    const applyHostState = useCallback(
      (next: HostRoomView) => {
        const prevPhase = prevPhaseRef.current;
        const phaseChanged = Boolean(prevPhase && prevPhase !== next.phase);
        if (phaseChanged) {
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
        scheduleCheckpointSave(phaseChanged);
      },
      [scheduleCheckpointSave, showReaction, showStanceToast, triggerCurtain],
    );

    const sendHostCommand = useCallback(
      async <T extends HostResult>(
        event: string,
        payload?: Record<string, unknown>,
        options?: { omitHostToken?: boolean },
      ): Promise<T> => {
        const body =
          !options?.omitHostToken && hostTokenRef.current
            ? { ...(payload ?? {}), hostToken: hostTokenRef.current }
            : payload;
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
        const code = roomCode.trim().toUpperCase();
        roomCodeRef.current = code;
        hostTokenRef.current = hostToken;
        if (!embedded) {
          const serialized = JSON.stringify({
            roomCode: code,
            hostToken,
            savedAt: Date.now(),
          } satisfies StoredHostSession);
          safeLocalSet(HOST_SESSION_KEY, serialized);
          safeSessionSet(HOST_SESSION_KEY, serialized);
        }
        onRoomReadyRef.current?.(code);
      },
      [embedded],
    );

    const clearSavedSession = useCallback(
      (codeToRemove?: string) => {
        if (embedded) return;
        safeLocalRemove(HOST_SESSION_KEY);
        safeSessionRemove(HOST_SESSION_KEY);
        safeSessionRemove(LEGACY_HOST_SESSION_KEY);
        if (codeToRemove) {
          safeLocalRemove(`${HOST_CHECKPOINT_PREFIX}${codeToRemove.toUpperCase()}`);
        }
      },
      [embedded],
    );

    const tryRestoreFromLocalCheckpoint = useCallback(
      async (code: string, tokenOverride?: string): Promise<boolean> => {
        if (embedded || restoringRef.current) return false;
        const stored = readStoredCheckpoint(code);
        if (!stored) return false;
        const token = tokenOverride || stored.hostToken;
        if (!token) return false;

        restoringRef.current = true;
        try {
          const sock = socketRef.current;
          const clientId = sock?.connected && sock.id ? sock.id : httpClientIdRef.current;
          const res = await restoreHostRoomHttp(token, stored.checkpoint, clientId);
          if (!res.ok || !res.roomCode || !res.hostToken) {
            return false;
          }

          rememberSession(res.roomCode, res.hostToken);
          // Bind the live Socket.IO socket to the newly restored room so pushes resume immediately
          if (sock && sock.connected && !httpModeRef.current) {
            await emitWithAck<HostResult>(sock, 'host:reconnect', {
              roomCode: res.roomCode,
              hostToken: res.hostToken,
            });
          }
          if (res.state) {
            applyHostState(res.state);
          } else {
            const view = await fetchHostStateHttp(res.roomCode);
            if (view) applyHostState(view);
          }
          setSessionExpired(false);
          setInitError(null);
          showNotice(
            locale === 'ko'
              ? `보드룸 ${res.roomCode} 세션이 자동 복구되었습니다!`
              : `Boardroom ${res.roomCode} was automatically restored!`,
          );
          return true;
        } finally {
          restoringRef.current = false;
        }
      },
      [applyHostState, embedded, locale, rememberSession, showNotice],
    );

    const initializeRoom = useCallback(async () => {
      if (initializingRef.current || roomCodeRef.current) return;
      initializingRef.current = true;
      setInitError(null);

      try {
        if (!embedded) {
          // 1) URL ?code=ABCD takeover (Scenario 1: reopen from another laptop/iPad or bookmark)
          const urlCode = (getSafeSearchParam('code') || '').trim().toUpperCase();
          if (/^[A-Z0-9]{4}$/.test(urlCode)) {
            const savedForUrl = readSavedHostSession();
            const matchingToken = savedForUrl?.roomCode === urlCode ? savedForUrl.hostToken : undefined;
            const rec = await sendHostCommand<HostResult>(
              'host:reconnect',
              matchingToken ? { roomCode: urlCode, hostToken: matchingToken } : { roomCode: urlCode },
              { omitHostToken: !matchingToken },
            );
            const resolvedToken = rec.hostToken || matchingToken;
            if (rec.ok && rec.roomCode && resolvedToken) {
              rememberSession(rec.roomCode, resolvedToken);
              if (rec.state) applyHostState(rec.state);
              else {
                const view = await fetchHostStateHttp(rec.roomCode);
                if (view) applyHostState(view);
              }
              scheduleCheckpointSave(true);
              showNotice(
                locale === 'ko'
                  ? `딜 코드 ${rec.roomCode} 보드룸을 이어받았습니다.`
                  : `Connected as host to boardroom ${rec.roomCode}.`,
              );
              return;
            }
            if (rec.error === 'ROOM_NOT_FOUND') {
              const restored = await tryRestoreFromLocalCheckpoint(urlCode, matchingToken);
              if (restored) return;
            }
          }

          // 2) Auto-resume saved host session from localStorage/sessionStorage (survives closed tabs & restarts)
          const saved = readSavedHostSession();
          if (saved) {
            hostTokenRef.current = saved.hostToken;
            const rec = await sendHostCommand<HostResult>('host:reconnect', {
              roomCode: saved.roomCode,
              hostToken: saved.hostToken,
            });
            if (rec.ok && rec.roomCode) {
              rememberSession(rec.roomCode, saved.hostToken);
              if (rec.state) applyHostState(rec.state);
              else if (httpModeRef.current) {
                const view = await fetchHostStateHttp(rec.roomCode);
                if (view) applyHostState(view);
              }
              scheduleCheckpointSave(true);
              return;
            }
            if (rec.error === 'ROOM_NOT_FOUND') {
              const restored = await tryRestoreFromLocalCheckpoint(saved.roomCode, saved.hostToken);
              if (restored) return;
              clearSavedSession(saved.roomCode);
            }
            hostTokenRef.current = '';
          }
        }

        const created = await sendHostCommand<HostResult>('host:create_room', undefined, {
          omitHostToken: true,
        });
        if (created.ok && created.roomCode && created.hostToken) {
          rememberSession(created.roomCode, created.hostToken);
          if (created.state) applyHostState(created.state);
          scheduleCheckpointSave(true);
        } else {
          setInitError(created.error || 'CONNECTION_FAILED');
        }
      } finally {
        initializingRef.current = false;
      }
    }, [
      applyHostState,
      clearSavedSession,
      embedded,
      locale,
      rememberSession,
      scheduleCheckpointSave,
      sendHostCommand,
      showNotice,
      tryRestoreFromLocalCheckpoint,
    ]);

    const handleTakeoverByCode = useCallback(
      async (rawCode: string) => {
        const code = rawCode.trim().toUpperCase();
        if (!/^[A-Z0-9]{4}$/.test(code)) {
          setTakeoverError(t.common.invalidRoom);
          return;
        }
        setTakeoverBusy(true);
        setTakeoverError(null);
        try {
          const rec = await sendHostCommand<HostResult>(
            'host:reconnect',
            { roomCode: code },
            { omitHostToken: true },
          );
          if (rec.ok && rec.roomCode && rec.hostToken) {
            prevPhaseRef.current = null;
            rememberSession(rec.roomCode, rec.hostToken);
            if (rec.state) {
              applyHostState(rec.state);
            } else {
              const view = await fetchHostStateHttp(rec.roomCode);
              if (view) applyHostState(view);
            }
            setSessionExpired(false);
            setTakeoverOpen(false);
            setTakeoverCodeInput('');
            scheduleCheckpointSave(true);
            showNotice(
              locale === 'ko'
                ? `딜 코드 ${rec.roomCode} 보드룸을 이어받았습니다.`
                : `Connected as host to boardroom ${rec.roomCode}.`,
            );
            return;
          }

          if (rec.error === 'ROOM_NOT_FOUND') {
            const restored = await tryRestoreFromLocalCheckpoint(code);
            if (restored) {
              setTakeoverOpen(false);
              setTakeoverCodeInput('');
              return;
            }
          }

          setTakeoverError(
            locale === 'ko'
              ? `딜 코드 ${code}의 진행 중인 보드룸을 찾을 수 없습니다.`
              : `No active boardroom found for deal code ${code}.`,
          );
        } finally {
          setTakeoverBusy(false);
        }
      },
      [
        applyHostState,
        locale,
        rememberSession,
        scheduleCheckpointSave,
        sendHostCommand,
        showNotice,
        t.common.invalidRoom,
        tryRestoreFromLocalCheckpoint,
      ],
    );

    const handleStartFreshRoom = useCallback(async () => {
      setTakeoverBusy(true);
      setTakeoverError(null);
      try {
        clearSavedSession(roomCodeRef.current);
        roomCodeRef.current = '';
        hostTokenRef.current = '';
        prevPhaseRef.current = null;
        setSessionExpired(false);
        const created = await sendHostCommand<HostResult>('host:create_room', undefined, {
          omitHostToken: true,
        });
        if (created.ok && created.roomCode && created.hostToken) {
          rememberSession(created.roomCode, created.hostToken);
          if (created.state) applyHostState(created.state);
          else {
            const view = await fetchHostStateHttp(created.roomCode);
            if (view) applyHostState(view);
          }
          scheduleCheckpointSave(true);
          setTakeoverOpen(false);
          setTakeoverCodeInput('');
          showNotice(
            locale === 'ko'
              ? `새 보드룸 ${created.roomCode}이 열렸습니다.`
              : `Opened fresh boardroom ${created.roomCode}.`,
          );
        } else {
          setTakeoverError(created.error || t.common.errorGeneric);
        }
      } finally {
        setTakeoverBusy(false);
      }
    }, [
      applyHostState,
      clearSavedSession,
      locale,
      rememberSession,
      scheduleCheckpointSave,
      sendHostCommand,
      showNotice,
      t.common.errorGeneric,
    ]);

    useEffect(() => {
      const socket = createGameSocket();
      socketRef.current = socket;

      const onConnect = () => {
        httpModeRef.current = false;
        updateConn('live');
        setInitError(null);
        if (roomCodeRef.current && hostTokenRef.current) {
          // Socket (re)connected with a NEW socket.id → re-bind the host seat so pushes resume
          const targetCode = roomCodeRef.current;
          const targetToken = hostTokenRef.current;
          void emitWithAck<HostResult>(socket, 'host:reconnect', {
            roomCode: targetCode,
            hostToken: targetToken,
          }).then(async (res) => {
            if (!res.ok && res.error === 'ROOM_NOT_FOUND') {
              // Server restarted mid-game → attempt automatic Zero-DB checkpoint resurrection!
              const restored = await tryRestoreFromLocalCheckpoint(targetCode, targetToken);
              if (restored) return;

              if (stateRef.current && stateRef.current.phase !== 'LOBBY') {
                // No valid backup available → notify host cleanly instead of silently wiping the screen
                setSessionExpired(true);
                return;
              }
              clearSavedSession(targetCode);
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
          const code = roomCodeRef.current;
          const token = hostTokenRef.current;
          void fetch(apiUrl(`/api/rooms/${encodeURIComponent(code)}/host-state`))
            .then(async (res) => {
              if (res.status === 404) {
                const restored = await tryRestoreFromLocalCheckpoint(code, token);
                if (!restored && stateRef.current && stateRef.current.phase !== 'LOBBY') {
                  setSessionExpired(true);
                }
                return;
              }
              if (!res.ok) {
                updateConn('offline');
                return;
              }
              const data = (await res.json()) as { ok: boolean; state?: HostRoomView };
              if (data.ok && data.state) {
                updateConn('compat');
                applyHostState(data.state);
              }
            })
            .catch(() => updateConn('offline'));
        }
      }, 1500);

      return () => {
        clearTimeout(fallbackTimer);
        clearInterval(pollTimer);
        if (checkpointTimerRef.current) clearTimeout(checkpointTimerRef.current);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        socket.disconnect();
        socketRef.current = null;
      };
    }, [
      applyHostState,
      clearSavedSession,
      initializeRoom,
      showReaction,
      tryRestoreFromLocalCheckpoint,
      updateConn,
    ]);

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
    const takeoverTriggerRef = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
      if (!takeoverOpen) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !takeoverBusy) {
          setTakeoverOpen(false);
          setTimeout(() => takeoverTriggerRef.current?.focus(), 0);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [takeoverOpen, takeoverBusy]);

    const closeTakeoverModal = () => {
      if (takeoverBusy) return;
      setTakeoverOpen(false);
      setTimeout(() => takeoverTriggerRef.current?.focus(), 0);
    };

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
                  className="btn-ghost inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                >
                  <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
                  {t.nav.backHome}
                </button>
              )}
              <BrandEmblem size={28} />
              <span className="font-editorial text-[15px] text-[#1c1917] truncate">{t.appName}</span>
              {state && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[rgba(28,25,23,0.1)] pl-2.5 pr-1 py-0.5 shadow-[0_4px_12px_-6px_rgba(28,25,23,0.15)]">
                  <span className="text-[11px] font-semibold text-[#5e5850]">{t.lobby.roomCodeLabel}</span>
                  <span
                    id="host-header-code"
                    className="font-mono-tabular text-xs font-bold tracking-[0.18em] text-white bg-[#1c1917] rounded-full px-2 py-0.5"
                  >
                    {state.roomCode}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!embedded && (
                <button
                  ref={takeoverTriggerRef}
                  id="host-takeover-open-btn"
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    setTakeoverError(null);
                    setTakeoverCodeInput('');
                    setTakeoverOpen(true);
                  }}
                  className="btn-ghost inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 text-xs cursor-pointer whitespace-nowrap"
                  title={locale === 'ko' ? '딜 코드로 보드룸 이어받기 / 새 보드룸' : 'Resume boardroom by code / New room'}
                >
                  <KeyRound aria-hidden="true" className="w-3.5 h-3.5 text-[#b84b24]" />
                  <span className="hidden sm:inline">
                    {locale === 'ko' ? '딜 코드 이어받기' : 'Resume Code'}
                  </span>
                  <span className="sm:hidden">{locale === 'ko' ? '이어받기' : 'Resume'}</span>
                </button>
              )}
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
                        ? 'bg-[#c04d24] text-white shadow-[0_6px_14px_-6px_rgba(192,77,36,0.55)]'
                        : isPast
                          ? 'bg-white text-[#1c1917] border border-[rgba(28,25,23,0.1)]'
                          : 'text-[#5e5850]'
                    }`}
                  >
                    <span className="font-mono-tabular opacity-80">{idx + 1}</span>
                    <span>{t.phases[ph].short}</span>
                  </div>
                );
              })}
            </div>
          )}
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
          {recoveryNotice && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-[#f4faf5] border border-[#2f855a]/25 px-4 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1f5c3e]">
                <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0 text-[#2f855a]" />
                <span>{recoveryNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryNotice(null)}
                className="text-[#1f5c3e]/80 hover:text-[#1f5c3e] p-1.5 min-h-[32px] min-w-[32px] inline-flex items-center justify-center cursor-pointer"
                aria-label={locale === 'ko' ? '알림 닫기' : 'Dismiss notice'}
              >
                <X aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {sessionExpired && (
            <div className="rounded-2xl bg-[#faf3e6] border border-[#c04d24]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-[#1c1917]">
                {locale === 'ko'
                  ? '서버 인스턴스가 재시작되었고 이 브라우저에 복구 백업이 없어 이전 세션이 종료되었습니다.'
                  : 'The server restarted and no local backup was available to restore the previous session.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    setTakeoverError(null);
                    setTakeoverOpen(true);
                  }}
                  className="btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound aria-hidden="true" className="w-3.5 h-3.5 text-[#b84b24]" />
                  {locale === 'ko' ? '딜 코드 이어받기' : 'Resume by Code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.tick();
                    void handleStartFreshRoom();
                  }}
                  className="btn-terracotta px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
                  {locale === 'ko' ? '새 보드룸 열기' : 'Open New Boardroom'}
                </button>
              </div>
            </div>
          )}
          {!state ? (
            <div className="ceramic-card rounded-3xl p-12 text-center space-y-4">
              <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#c04d24]/25 border-t-[#c04d24] animate-spin" />
              <p className="text-sm font-medium text-[#5e5850]">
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
                  <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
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
                    <p className="text-[11px] font-semibold text-[#b84b24] tracking-wide">
                      <span className="font-mono-tabular">
                        {String(phaseIndex + 1).padStart(2, '0')} / {GAME_PHASE_ORDER.length}
                      </span>
                      {state.roundNumber > 1 && (
                        <span className="text-[#5e5850]">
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
                  <p className="text-[13px] text-[#5e5850] max-w-xl leading-relaxed">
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

        <AnimatePresence>
          {takeoverOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#1c1917]/35 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={closeTakeoverModal}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="host-takeover-title"
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-3xl bg-white border border-[rgba(28,25,23,0.1)] shadow-[0_28px_70px_-24px_rgba(28,25,23,0.35)] p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#b84b24]">
                      {locale === 'ko' ? '호스트 보드룸 복구' : 'Host Boardroom Recovery'}
                    </p>
                    <h2
                      id="host-takeover-title"
                      className="font-editorial text-[20px] text-[#1c1917] leading-snug"
                    >
                      {locale === 'ko' ? '딜 코드로 보드룸 이어받기' : 'Resume Boardroom by Deal Code'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={closeTakeoverModal}
                    className="btn-ghost p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center cursor-pointer"
                    aria-label={locale === 'ko' ? '이어받기 창 닫기' : 'Close recovery dialog'}
                  >
                    <X aria-hidden="true" className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#5e5850] leading-relaxed">
                  {locale === 'ko'
                    ? '탭이 닫혔거나 다른 노트북·아이패드에서 호스트 화면을 다시 열어야 할 때, 참가자 폰에 표시된 4자리 딜 코드를 입력하면 진행 중인 게임을 그대로 이어받습니다.'
                    : 'Accidentally closed the tab or switching laptops? Enter the 4-letter deal code shown on players’ phones to take over the live boardroom.'}
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleTakeoverByCode(takeoverCodeInput);
                  }}
                  className="space-y-3"
                >
                  <label htmlFor="host-takeover-code-input" className="sr-only">
                    {t.lobby.roomCodeLabel}
                  </label>
                  <input
                    id="host-takeover-code-input"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoFocus
                    maxLength={4}
                    value={takeoverCodeInput}
                    onChange={(e) => {
                      setTakeoverError(null);
                      setTakeoverCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    }}
                    placeholder="ABCD"
                    className="touch-target font-mono-tabular w-full rounded-2xl border border-[rgba(28,25,23,0.16)] bg-[#faf8f5] px-4 py-3 text-center text-[26px] font-bold tracking-[0.3em] uppercase text-[#1c1917] placeholder:text-[#1c1917]/25 focus:border-[#b84b24] focus:ring-4 focus:ring-[#c04d24]/15"
                  />

                  {takeoverError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#a83f1d] bg-[#c04d24]/10 rounded-xl px-3 py-2"
                    >
                      {takeoverError}
                    </p>
                  )}

                  <button
                    id="host-takeover-submit-btn"
                    type="submit"
                    disabled={takeoverBusy || takeoverCodeInput.trim().length !== 4}
                    className="btn-terracotta touch-target w-full py-3 text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound aria-hidden="true" className="w-4 h-4" />
                    {takeoverBusy
                      ? locale === 'ko'
                        ? '연결 중…'
                        : 'Connecting…'
                      : locale === 'ko'
                        ? '이 딜 코드로 보드룸 열기'
                        : 'Open This Boardroom'}
                  </button>
                </form>

                <div className="pt-3 border-t border-[rgba(28,25,23,0.08)] flex items-center justify-between gap-3">
                  <span className="text-[11.5px] text-[#5e5850]">
                    {locale === 'ko' ? '완전히 새 게임을 시작할까요?' : 'Want to start a brand-new game?'}
                  </span>
                  <button
                    id="host-start-fresh-btn"
                    type="button"
                    disabled={takeoverBusy}
                    onClick={() => {
                      sfx.tick();
                      void handleStartFreshRoom();
                    }}
                    className="btn-ghost min-h-[38px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PlusCircle aria-hidden="true" className="w-3.5 h-3.5 text-[#8a631c]" />
                    {locale === 'ko' ? '새 보드룸 열기' : 'New Boardroom'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <ReactionToastLayer reactions={reactions} stanceToasts={stanceToasts} />
        {!embedded && <LegalFooter variant="compact" className="pb-3" />}
      </div>
    );
  },
);
HostPage.displayName = 'HostPage';
