import { io, type Socket } from 'socket.io-client';
import type { HostRoomView, PlayerRoomView } from '@shared/types';
import { getBasePrefix } from './safeEnv';

export function apiUrl(path: string): string {
  const prefix = getBasePrefix();
  return `${prefix}${path}`.replace(/\/{2,}/g, '/');
}

/** live = Socket.IO push · compat = HTTP JSON-RPC + polling · offline = retrying */
export type ConnectionStatus = 'connecting' | 'live' | 'compat' | 'offline';

/**
 * Only a transport failure should switch to HTTP fallback.
 * Game-rule rejections (ROOM_FULL, WRONG_PHASE, MIN_3_PLAYERS…) must NOT flip transports.
 */
export function isTransportFailure(res: { ok: boolean; error?: string }): boolean {
  return !res.ok && (res.error === 'TIMEOUT' || res.error === 'NETWORK_ERROR');
}

export function createGameSocket(): Socket {
  const socketPath = apiUrl('/socket.io');

  return io({
    path: socketPath,
    transports: ['polling', 'websocket'],
    upgrade: true,
    rememberUpgrade: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
    timeout: 10000,
  });
}

export function emitWithAck<T = { ok: boolean; error?: string }>(
  socket: Socket,
  event: string,
  payload?: unknown,
  timeoutMs = 8000,
): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ ok: false, error: 'TIMEOUT' } as T);
      }
    }, timeoutMs);

    const done = (res: T) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(res);
      }
    };

    if (payload === undefined) {
      socket.emit(event, done);
    } else {
      socket.emit(event, payload, done);
    }
  });
}

/**
 * Transparent HTTP JSON RPC fallback so even HTTP-only preview proxies
 * that block WebSocket / Socket.IO polling never stall in infinite loading.
 */
export async function rpcCall<T = { ok: boolean; error?: string; state?: unknown }>(
  event: string,
  payload?: Record<string, unknown>,
  clientId?: string,
): Promise<T> {
  try {
    const res = await fetch(apiUrl('/api/rpc'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, payload: payload ?? {}, clientId }),
    });
    return (await res.json()) as T;
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' } as T;
  }
}

export async function fetchHostStateHttp(roomCode: string): Promise<HostRoomView | null> {
  try {
    const res = await fetch(apiUrl(`/api/rooms/${encodeURIComponent(roomCode)}/host-state`));
    if (!res.ok) return null;
    const data = (await res.json()) as { ok: boolean; state?: HostRoomView };
    return data.ok && data.state ? data.state : null;
  } catch {
    return null;
  }
}

export async function fetchPlayerStateHttp(
  roomCode: string,
  playerToken: string,
): Promise<PlayerRoomView | null> {
  const result = await fetchPlayerStateHttpResult(roomCode, playerToken);
  return result.status === 'ok' ? result.state : null;
}

export async function fetchPlayerStateHttpResult(
  roomCode: string,
  playerToken: string,
): Promise<
  | { status: 'ok'; state: PlayerRoomView }
  | { status: 'not_found' }
  | { status: 'error' }
> {
  try {
    const res = await fetch(
      apiUrl(
        `/api/rooms/${encodeURIComponent(roomCode)}/player-state?token=${encodeURIComponent(playerToken)}`,
      ),
    );
    if (res.status === 404) return { status: 'not_found' };
    if (!res.ok) return { status: 'error' };
    const data = (await res.json()) as { ok: boolean; state?: PlayerRoomView };
    return data.ok && data.state ? { status: 'ok', state: data.state } : { status: 'not_found' };
  } catch {
    return { status: 'error' };
  }
}

export async function fetchHostCheckpoint(
  roomCode: string,
  hostToken: string,
): Promise<{ ok: true; roomCode: string; checkpoint: string; savedAt: number } | null> {
  try {
    const res = await fetch(apiUrl(`/api/rooms/${encodeURIComponent(roomCode)}/checkpoint`), {
      headers: { 'x-host-token': hostToken },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      roomCode?: string;
      checkpoint?: string;
      savedAt?: number;
    };
    if (data.ok && data.roomCode && data.checkpoint) {
      return {
        ok: true,
        roomCode: data.roomCode,
        checkpoint: data.checkpoint,
        savedAt: data.savedAt ?? Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function restoreHostRoomHttp(
  hostToken: string,
  checkpoint: string,
  clientId?: string,
): Promise<{
  ok: boolean;
  error?: string;
  roomCode?: string;
  hostToken?: string;
  restored?: boolean;
  state?: HostRoomView;
}> {
  try {
    const res = await fetch(apiUrl('/api/rooms/restore'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostToken, checkpoint, clientId }),
    });
    return (await res.json()) as {
      ok: boolean;
      error?: string;
      roomCode?: string;
      hostToken?: string;
      restored?: boolean;
      state?: HostRoomView;
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

