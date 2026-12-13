import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type {
  CapTableEntry,
  DebateControlPayload,
  DebateStanceEntry,
  DebateStanceKind,
  DebateTimerState,
  FinalOutcome,
  GamePhase,
  GuessHighlights,
  GuessLeaderboardEntry,
  HostRoomView,
  PitchControlPayload,
  PitchDurationOption,
  PitchReactionEvent,
  PitchTimerState,
  PlayerRoomView,
  PlayerSummary,
  ReactionType,
  SectorId,
  StartupInternal,
  StartupScoreEntry,
  StartupView,
  VcQuestionView,
} from '../shared/types.js';
import {
  DEBATE_REACTIONS,
  DEBATE_STANCE_KINDS,
  GAME_PHASE_ORDER,
  PITCH_REACTIONS,
  SECTORS,
} from '../shared/types.js';
import {
  computeBoardCapTable,
  computeCeoElection,
  computeGuessHighlights,
  computeGuessLeaderboard,
  computeStartupLeaderboard,
} from '../shared/scoring.js';
import { VC_WILDCARD_QUESTIONS } from '../shared/partyPrompts.js';
import {
  generateProceduralSvgLogo,
  pickDemoPersonas,
  pickRandomDebateReaction,
  pickRandomReaction,
  shuffleCopy,
  type DemoBotPersona,
} from './demoBots.js';
import { PitchTimerController } from './pitchTimer.js';

interface InternalPlayer {
  id: string;
  name: string;
  token: string;
  socketId: string | null;
  connected: boolean;
  isBot: boolean;
  botPersona?: DemoBotPersona;
  joinedOrder: number;
  avatarColor: string;
}

interface StoredLogo {
  contentType: string;
  data: Buffer;
  version: number;
}

interface RoomRecord {
  code: string;
  hostToken: string;
  hostSocketId: string | null;
  phase: GamePhase;
  roundNumber: number;
  pitchDurationSeconds: PitchDurationOption;
  createdAt: number;
  lastActivityAt: number;
  players: Map<string, InternalPlayer>;
  nextJoinOrder: number;
  startups: Map<string, StartupInternal>; // keyed by startupId
  logos: Map<string, StoredLogo>; // keyed by startupId — served via cached HTTP endpoint
  blindOrder: string[]; // shuffled startupIds so founders cannot be inferred from join order
  pitchOrder: string[]; // startupIds for Demo Day
  brandBallots: Record<string, string[]>; // playerId -> orderedStartupIds
  guesses: Record<string, Record<string, string>>; // playerId -> { startupId -> guessedFounderId }
  pitchBallots: Record<string, string[]>; // playerId -> orderedStartupIds
  ceoVotes: Record<string, string>; // playerId -> candidatePlayerId
  brandLeaderboard: StartupScoreEntry[];
  guessLeaderboard: GuessLeaderboardEntry[];
  guessHighlights: GuessHighlights | null;
  capTable: CapTableEntry[];
  winningStartup: (StartupScoreEntry & { founderId: string; founderName: string }) | null;
  finalOutcome: FinalOutcome | null;
  pitchTimer: PitchTimerController;
  activeVcQuestion: VcQuestionView | null;
  usedVcQuestionIndices: Set<number>;
  debateTimer: PitchTimerController;
  debateStances: Record<string, DebateStanceEntry>;
  botTimers: Set<NodeJS.Timeout>;
  recentReactions: PitchReactionEvent[]; // short ring buffer so HTTP-fallback hosts also see reactions
}

interface SerializedLogoCheckpoint {
  startupId: string;
  contentType: string;
  dataBase64: string;
  version: number;
}

interface SerializedTimerCheckpoint {
  ids: string[];
  currentIndex: number;
  durationSeconds: number;
  remainingSeconds: number;
}

interface SerializedRoomCheckpoint {
  v: 1;
  savedAt: number;
  code: string;
  hostToken: string;
  phase: GamePhase;
  roundNumber: number;
  pitchDurationSeconds: PitchDurationOption;
  nextJoinOrder: number;
  players: InternalPlayer[];
  startups: StartupInternal[];
  logos: SerializedLogoCheckpoint[];
  blindOrder: string[];
  pitchOrder: string[];
  brandBallots: Record<string, string[]>;
  guesses: Record<string, Record<string, string>>;
  pitchBallots: Record<string, string[]>;
  ceoVotes: Record<string, string>;
  brandLeaderboard: StartupScoreEntry[];
  guessLeaderboard: GuessLeaderboardEntry[];
  guessHighlights: GuessHighlights | null;
  capTable: CapTableEntry[];
  winningStartup: (StartupScoreEntry & { founderId: string; founderName: string }) | null;
  finalOutcome: FinalOutcome | null;
  activeVcQuestion: VcQuestionView | null;
  usedVcQuestionIndices: number[];
  debateStances: Record<string, DebateStanceEntry>;
  pitchTimer?: SerializedTimerCheckpoint;
  debateTimer?: SerializedTimerCheckpoint;
}

function deriveCheckpointKey(hostToken: string): Buffer {
  return crypto.createHash('sha256').update(`boa-checkpoint-v1:${hostToken}`).digest();
}

function encryptRoomCheckpoint(hostToken: string, payload: SerializedRoomCheckpoint): string {
  const key = deriveCheckpointKey(hostToken);
  const iv = crypto.randomBytes(12);
  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(payload), 'utf-8'));
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

function decryptRoomCheckpoint(hostToken: string, blob: string): SerializedRoomCheckpoint | null {
  try {
    const parts = blob.split('.');
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const encrypted = Buffer.from(parts[2], 'base64');
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) return null;
    const key = deriveCheckpointKey(hostToken);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const compressed = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const json = zlib.gunzipSync(compressed).toString('utf-8');
    const parsed = JSON.parse(json) as SerializedRoomCheckpoint;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

const MAX_LOGO_BYTES = 768 * 1024; // 768KB safety cap per startup logo

function decodeLogoDataUrl(raw: string): { contentType: string; data: Buffer } | null {
  if (typeof raw !== 'string') return null;
  const base64Match = raw.match(/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (base64Match) {
    const contentType = base64Match[1].toLowerCase();
    const data = Buffer.from(base64Match[2], 'base64');
    if (data.length === 0 || data.length > MAX_LOGO_BYTES) return null;
    return { contentType, data };
  }
  const svgUtf8Prefix = 'data:image/svg+xml;charset=utf-8,';
  if (raw.startsWith(svgUtf8Prefix)) {
    try {
      const decoded = decodeURIComponent(raw.slice(svgUtf8Prefix.length));
      const data = Buffer.from(decoded, 'utf-8');
      if (data.length === 0 || data.length > MAX_LOGO_BYTES) return null;
      return { contentType: 'image/svg+xml; charset=utf-8', data };
    } catch {
      return null;
    }
  }
  return null;
}

const AVATAR_COLORS = [
  '#8C1515',
  '#B8862D',
  '#1F4E5F',
  '#2E5A44',
  '#7D3C27',
  '#3A3A5A',
  '#6E3552',
  '#4A5D23',
];

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const BOARD_DEBATE_SECONDS = 30;

export interface RoomBroadcaster {
  emitHostState: (socketId: string, state: HostRoomView) => void;
  emitPlayerState: (socketId: string, state: PlayerRoomView) => void;
  emitPitchTick: (roomCode: string, state: PitchTimerState) => void;
  emitDebateTick: (roomCode: string, state: DebateTimerState) => void;
  emitReaction: (roomCode: string, reaction: PitchReactionEvent) => void;
}

export class RoomManager {
  private rooms = new Map<string, RoomRecord>();
  private broadcaster: RoomBroadcaster;
  private botDelayMs: number;
  private cleanupTimer: NodeJS.Timeout;

  constructor(broadcaster: RoomBroadcaster, options?: { botDelayMs?: number }) {
    this.broadcaster = broadcaster;
    this.botDelayMs = options?.botDelayMs ?? 450;
    this.cleanupTimer = setInterval(() => this.pruneExpiredRooms(), 5 * 60 * 1000);
    this.cleanupTimer.unref?.();
  }

  public destroy(): void {
    clearInterval(this.cleanupTimer);
    for (const room of this.rooms.values()) {
      this.clearBotTimers(room);
      room.pitchTimer.destroy();
      room.debateTimer.destroy();
    }
    this.rooms.clear();
  }

  public createRoom(hostSocketId: string): { roomCode: string; hostToken: string } {
    const code = this.generateUniqueCode();
    const hostToken = crypto.randomUUID();
    const now = Date.now();

    const pitchTimer = new PitchTimerController(120, (timerState) => {
      this.broadcaster.emitPitchTick(code, timerState);
      const r = this.rooms.get(code);
      if (r && r.phase === 'PITCHING') {
        this.broadcastRoom(r);
      }
    });

    const debateTimer = new PitchTimerController(BOARD_DEBATE_SECONDS, () => {
      const r = this.rooms.get(code);
      if (!r) return;
      this.broadcaster.emitDebateTick(code, this.getDebateTimerState(r));
      if (r.phase === 'BOARD_DEBATE') {
        this.broadcastRoom(r);
      }
    });

    const room: RoomRecord = {
      code,
      hostToken,
      hostSocketId,
      phase: 'LOBBY',
      roundNumber: 1,
      pitchDurationSeconds: 120,
      createdAt: now,
      lastActivityAt: now,
      players: new Map(),
      nextJoinOrder: 1,
      startups: new Map(),
      logos: new Map(),
      blindOrder: [],
      pitchOrder: [],
      brandBallots: {},
      guesses: {},
      pitchBallots: {},
      ceoVotes: {},
      brandLeaderboard: [],
      guessLeaderboard: [],
      guessHighlights: null,
      capTable: [],
      winningStartup: null,
      finalOutcome: null,
      pitchTimer,
      activeVcQuestion: null,
      usedVcQuestionIndices: new Set(),
      debateTimer,
      debateStances: {},
      botTimers: new Set(),
      recentReactions: [],
    };

    this.rooms.set(code, room);
    this.broadcastRoom(room);
    return { roomCode: code, hostToken };
  }

  public reconnectHost(
    roomCode: string,
    hostToken: string,
    socketId: string,
  ): { ok: true; roomCode: string } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.hostToken !== hostToken) return { ok: false, error: 'INVALID_HOST_TOKEN' };
    room.hostSocketId = socketId;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true, roomCode: room.code };
  }

  public attachHostReadOnlyOrTakeover(
    roomCode: string,
    socketId: string,
  ): { ok: true; roomCode: string; hostToken: string } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    room.hostSocketId = socketId;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true, roomCode: room.code, hostToken: room.hostToken };
  }

  /**
   * Exports an AES-256-GCM encrypted, gzip-compressed snapshot of the entire room keyed by hostToken.
   * Stored in the host browser's localStorage so if Render restarts the container mid-game,
   * the host automatically resurrects the exact same deal code & all player tokens (Zero-DB!).
   */
  public exportEncryptedCheckpoint(
    roomCode: string,
    hostToken: string,
  ): { ok: true; roomCode: string; checkpoint: string; savedAt: number } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (!hostToken || room.hostToken !== hostToken) {
      return { ok: false, error: 'INVALID_HOST_TOKEN' };
    }

    const savedAt = Date.now();
    const pitchRaw = room.pitchTimer.getState();
    const debateRaw = room.debateTimer.getState();

    const snapshot: SerializedRoomCheckpoint = {
      v: 1,
      savedAt,
      code: room.code,
      hostToken: room.hostToken,
      phase: room.phase,
      roundNumber: room.roundNumber,
      pitchDurationSeconds: room.pitchDurationSeconds,
      nextJoinOrder: room.nextJoinOrder,
      players: [...room.players.values()].map((p) => ({
        ...p,
        socketId: null,
        connected: p.isBot,
      })),
      startups: [...room.startups.values()],
      logos: [...room.logos.entries()].map(([startupId, logo]) => ({
        startupId,
        contentType: logo.contentType,
        dataBase64: logo.data.toString('base64'),
        version: logo.version,
      })),
      blindOrder: [...room.blindOrder],
      pitchOrder: [...room.pitchOrder],
      brandBallots: room.brandBallots,
      guesses: room.guesses,
      pitchBallots: room.pitchBallots,
      ceoVotes: room.ceoVotes,
      brandLeaderboard: room.brandLeaderboard,
      guessLeaderboard: room.guessLeaderboard,
      guessHighlights: room.guessHighlights,
      capTable: room.capTable,
      winningStartup: room.winningStartup,
      finalOutcome: room.finalOutcome,
      activeVcQuestion: room.activeVcQuestion,
      usedVcQuestionIndices: [...room.usedVcQuestionIndices],
      debateStances: room.debateStances,
      pitchTimer: {
        ids: room.pitchTimer.getIds(),
        currentIndex: pitchRaw.currentIndex,
        durationSeconds: pitchRaw.durationSeconds,
        remainingSeconds: pitchRaw.remainingSeconds,
      },
      debateTimer: {
        ids: room.debateTimer.getIds(),
        currentIndex: debateRaw.currentIndex,
        durationSeconds: debateRaw.durationSeconds,
        remainingSeconds: debateRaw.remainingSeconds,
      },
    };

    const checkpoint = encryptRoomCheckpoint(room.hostToken, snapshot);
    return { ok: true, roomCode: room.code, checkpoint, savedAt };
  }

  /**
   * Restores a room from a host-authenticated encrypted checkpoint after a server restart.
   * Preserves exact roomCode, hostToken, all playerTokens, logos, ballots, guesses, and timers.
   */
  public restoreRoomFromCheckpoint(
    hostToken: string,
    checkpoint: string,
    hostSocketId: string,
  ): { ok: true; roomCode: string; hostToken: string; restored: boolean } | { ok: false; error: string } {
    if (!hostToken || typeof checkpoint !== 'string' || !checkpoint) {
      return { ok: false, error: 'INVALID_CHECKPOINT' };
    }

    const parsed = decryptRoomCheckpoint(hostToken, checkpoint);
    if (!parsed || parsed.v !== 1 || parsed.hostToken !== hostToken) {
      return { ok: false, error: 'INVALID_CHECKPOINT' };
    }
    const code = String(parsed.code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code) || !GAME_PHASE_ORDER.includes(parsed.phase)) {
      return { ok: false, error: 'INVALID_CHECKPOINT' };
    }

    // If the room is ALREADY live on this server with the matching hostToken, simply rebind!
    const existing = this.rooms.get(code);
    if (existing) {
      if (existing.hostToken !== hostToken) {
        return { ok: false, error: 'INVALID_HOST_TOKEN' };
      }
      existing.hostSocketId = hostSocketId;
      existing.lastActivityAt = Date.now();
      this.broadcastRoom(existing);
      return { ok: true, roomCode: existing.code, hostToken: existing.hostToken, restored: false };
    }

    const pitchTimer = new PitchTimerController(parsed.pitchDurationSeconds || 120, (timerState) => {
      this.broadcaster.emitPitchTick(code, timerState);
      const r = this.rooms.get(code);
      if (r && r.phase === 'PITCHING') {
        this.broadcastRoom(r);
      }
    });
    if (parsed.pitchTimer) {
      pitchTimer.restore(
        parsed.pitchTimer.ids ?? [],
        parsed.pitchTimer.durationSeconds ?? 120,
        parsed.pitchTimer.currentIndex ?? 0,
        parsed.pitchTimer.remainingSeconds ?? 120,
      );
    }

    const debateTimer = new PitchTimerController(BOARD_DEBATE_SECONDS, () => {
      const r = this.rooms.get(code);
      if (!r) return;
      this.broadcaster.emitDebateTick(code, this.getDebateTimerState(r));
      if (r.phase === 'BOARD_DEBATE') {
        this.broadcastRoom(r);
      }
    });
    if (parsed.debateTimer) {
      debateTimer.restore(
        parsed.debateTimer.ids ?? [],
        parsed.debateTimer.durationSeconds ?? BOARD_DEBATE_SECONDS,
        parsed.debateTimer.currentIndex ?? 0,
        parsed.debateTimer.remainingSeconds ?? BOARD_DEBATE_SECONDS,
      );
    }

    const players = new Map<string, InternalPlayer>();
    for (const p of (parsed.players ?? []).slice(0, 15)) {
      players.set(p.id, {
        ...p,
        socketId: null,
        connected: Boolean(p.isBot),
      });
    }

    const startups = new Map<string, StartupInternal>();
    for (const st of parsed.startups ?? []) {
      startups.set(st.id, { ...st });
    }

    const logos = new Map<string, StoredLogo>();
    for (const l of parsed.logos ?? []) {
      const buf = Buffer.from(l.dataBase64, 'base64');
      if (buf.length > 0 && buf.length <= MAX_LOGO_BYTES) {
        logos.set(l.startupId, {
          contentType: l.contentType,
          data: buf,
          version: l.version || 1,
        });
      }
    }

    const now = Date.now();
    const room: RoomRecord = {
      code,
      hostToken: parsed.hostToken,
      hostSocketId,
      phase: parsed.phase,
      roundNumber: parsed.roundNumber || 1,
      pitchDurationSeconds: parsed.pitchDurationSeconds || 120,
      createdAt: parsed.savedAt || now,
      lastActivityAt: now,
      players,
      nextJoinOrder: parsed.nextJoinOrder || players.size + 1,
      startups,
      logos,
      blindOrder: parsed.blindOrder ?? [],
      pitchOrder: parsed.pitchOrder ?? [],
      brandBallots: parsed.brandBallots ?? {},
      guesses: parsed.guesses ?? {},
      pitchBallots: parsed.pitchBallots ?? {},
      ceoVotes: parsed.ceoVotes ?? {},
      brandLeaderboard: parsed.brandLeaderboard ?? [],
      guessLeaderboard: parsed.guessLeaderboard ?? [],
      guessHighlights: parsed.guessHighlights ?? null,
      capTable: parsed.capTable ?? [],
      winningStartup: parsed.winningStartup ?? null,
      finalOutcome: parsed.finalOutcome ?? null,
      pitchTimer,
      activeVcQuestion: parsed.activeVcQuestion ?? null,
      usedVcQuestionIndices: new Set(parsed.usedVcQuestionIndices ?? []),
      debateTimer,
      debateStances: parsed.debateStances ?? {},
      botTimers: new Set(),
      recentReactions: [],
    };

    this.rooms.set(code, room);
    console.info(
      `[Bridge of Angels] Restored room ${code} from host checkpoint (phase=${room.phase}, players=${room.players.size}, logos=${room.logos.size})`,
    );
    this.broadcastRoom(room);
    return { ok: true, roomCode: room.code, hostToken: room.hostToken, restored: true };
  }

  public joinPlayer(
    roomCode: string,
    rawName: string,
    socketId: string,
  ): { ok: true; playerId: string; playerToken: string; roomCode: string } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    const cleanName = rawName.trim().slice(0, 24);
    if (!cleanName) return { ok: false, error: 'NAME_REQUIRED' };

    // If re-entering by exact name in LOBBY while disconnected, restore seat
    for (const p of room.players.values()) {
      if (!p.isBot && p.name.toLowerCase() === cleanName.toLowerCase() && !p.connected) {
        p.socketId = socketId;
        p.connected = true;
        room.lastActivityAt = Date.now();
        this.broadcastRoom(room);
        return { ok: true, playerId: p.id, playerToken: p.token, roomCode: room.code };
      }
    }

    if (room.phase !== 'LOBBY') {
      return { ok: false, error: 'GAME_ALREADY_STARTED' };
    }
    if (room.players.size >= 15) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    // Ensure unique display name
    let finalName = cleanName;
    const lowerNames = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
    let suffix = 2;
    while (lowerNames.has(finalName.toLowerCase())) {
      finalName = `${cleanName} ${suffix++}`;
    }

    const id = `p_${crypto.randomUUID().slice(0, 8)}`;
    const token = crypto.randomUUID();
    const order = room.nextJoinOrder++;

    room.players.set(id, {
      id,
      name: finalName,
      token,
      socketId,
      connected: true,
      isBot: false,
      joinedOrder: order,
      avatarColor: AVATAR_COLORS[(order - 1) % AVATAR_COLORS.length],
    });
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);

    return { ok: true, playerId: id, playerToken: token, roomCode: room.code };
  }

  public reconnectPlayer(
    roomCode: string,
    playerToken: string,
    socketId: string,
  ): { ok: true; playerId: string; roomCode: string } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    for (const p of room.players.values()) {
      if (p.token === playerToken) {
        p.socketId = socketId;
        p.connected = true;
        room.lastActivityAt = Date.now();
        this.broadcastRoom(room);
        return { ok: true, playerId: p.id, roomCode: room.code };
      }
    }
    return { ok: false, error: 'PLAYER_NOT_FOUND' };
  }

  public handleDisconnect(socketId: string): void {
    for (const room of this.rooms.values()) {
      let changed = false;
      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
      }
      for (const p of room.players.values()) {
        if (p.socketId === socketId) {
          p.socketId = null;
          p.connected = false;
          changed = true;
        }
      }
      if (changed) {
        this.broadcastRoom(room);
      }
    }
  }

  public addDemoBots(roomCode: string, count = 5): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'LOBBY') return { ok: false, error: 'ONLY_IN_LOBBY' };

    const capacity = Math.max(0, 15 - room.players.size);
    const toAdd = Math.min(count, capacity);
    if (toAdd <= 0) return { ok: false, error: 'ROOM_FULL' };

    const existingNames = new Set([...room.players.values()].map((p) => p.name));
    const personas = pickDemoPersonas(existingNames, toAdd);

    for (const persona of personas) {
      const id = `bot_${crypto.randomUUID().slice(0, 8)}`;
      const order = room.nextJoinOrder++;
      room.players.set(id, {
        id,
        name: persona.name,
        token: crypto.randomUUID(),
        socketId: null,
        connected: true,
        isBot: true,
        botPersona: persona,
        joinedOrder: order,
        avatarColor: persona.accent,
      });
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public kickPlayer(roomCode: string, playerId: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'LOBBY') return { ok: false, error: 'ONLY_IN_LOBBY' };
    if (!room.players.has(playerId)) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    room.players.delete(playerId);
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public setPitchDuration(roomCode: string, seconds: PitchDurationOption): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (![60, 90, 120, 180].includes(seconds)) return { ok: false, error: 'INVALID_DURATION' };
    room.pitchDurationSeconds = seconds;
    if (room.phase === 'PITCHING') {
      room.pitchTimer.setDuration(seconds);
    }
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitStartup(
    roomCode: string,
    socketId: string,
    payload: { name: string; tagline?: string; sector?: SectorId; logoDataUrl: string },
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'BRANDING') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    const name = (payload.name ?? '').trim().slice(0, 36);
    if (!name) return { ok: false, error: 'NAME_REQUIRED' };

    const tagline = (payload.tagline ?? '').trim().slice(0, 90);
    const sector: SectorId = SECTORS.includes(payload.sector as SectorId)
      ? (payload.sector as SectorId)
      : 'ai';
    const logoDataUrl =
      typeof payload.logoDataUrl === 'string' && payload.logoDataUrl.startsWith('data:image/')
        ? payload.logoDataUrl
        : generateProceduralSvgLogo({
            name: player.name,
            startupName: name,
            tagline,
            sector,
            accent: '#8C1515',
            bg: '#FDFCFA',
            motif: 'bridge',
          });

    this.upsertPlayerStartup(room, player.id, { name, tagline, sector, logoDataUrl });
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitBrandRanking(
    roomCode: string,
    socketId: string,
    orderedStartupIds: string[],
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'BRAND_RANKING') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    const sanitized = this.sanitizeBallot(room, player.id, orderedStartupIds);
    room.brandBallots[player.id] = sanitized;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitGuesses(
    roomCode: string,
    socketId: string,
    guesses: Record<string, string>,
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'GUESS_CREATOR') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    const clean: Record<string, string> = {};
    const usedFounders = new Set<string>();
    for (const [sid, guessedPid] of Object.entries(guesses ?? {})) {
      const st = room.startups.get(sid);
      if (!st || st.founderId === player.id) continue; // exclude own startup
      if (!room.players.has(guessedPid) || guessedPid === player.id) continue;
      if (usedFounders.has(guessedPid)) continue; // enforce unique 1-to-1 matching
      usedFounders.add(guessedPid);
      clean[sid] = guessedPid;
    }

    room.guesses[player.id] = clean;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public sendReaction(roomCode: string, socketId: string, reaction: ReactionType): { ok: boolean } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false };
    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false };

    if (room.phase === 'PITCHING') {
      if (!(PITCH_REACTIONS as readonly string[]).includes(reaction)) return { ok: false };
      this.pushReaction(room, player.name, reaction);
      return { ok: true };
    }
    if (room.phase === 'BOARD_DEBATE') {
      if (!(DEBATE_REACTIONS as readonly string[]).includes(reaction)) return { ok: false };
      this.pushReaction(room, player.name, reaction);
      return { ok: true };
    }
    return { ok: false };
  }

  /**
   * Host-only commands must come from the bound host socket/client OR carry the secret hostToken.
   * Prevents any phone from force-advancing phases or adding bots.
   */
  public authorizeHost(roomCode: string, callerId: string, hostToken?: string): boolean {
    const room = this.rooms.get(String(roomCode ?? '').trim().toUpperCase());
    if (!room) return true; // let the command itself report ROOM_NOT_FOUND
    if (hostToken && hostToken === room.hostToken) {
      room.hostSocketId = room.hostSocketId ?? callerId;
      return true;
    }
    return Boolean(room.hostSocketId && room.hostSocketId === callerId);
  }

  private pushReaction(room: RoomRecord, playerName: string, reaction: ReactionType): void {
    const event: PitchReactionEvent = {
      id: crypto.randomUUID().slice(0, 8),
      playerName,
      reaction,
      timestamp: Date.now(),
    };
    room.recentReactions = [...room.recentReactions.slice(-11), event];
    this.broadcaster.emitReaction(room.code, event);
  }

  public drawVcQuestion(roomCode: string, clear = false): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'PITCHING') return { ok: false, error: 'WRONG_PHASE' };

    if (clear) {
      room.activeVcQuestion = null;
    } else {
      if (room.usedVcQuestionIndices.size >= VC_WILDCARD_QUESTIONS.length) {
        room.usedVcQuestionIndices.clear();
      }
      const available: number[] = [];
      for (let i = 0; i < VC_WILDCARD_QUESTIONS.length; i++) {
        if (!room.usedVcQuestionIndices.has(i)) available.push(i);
      }
      const pickedIdx = available[Math.floor(Math.random() * available.length)] ?? 0;
      room.usedVcQuestionIndices.add(pickedIdx);
      room.activeVcQuestion = VC_WILDCARD_QUESTIONS[pickedIdx];
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitPitchRanking(
    roomCode: string,
    socketId: string,
    orderedStartupIds: string[],
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'PITCH_RANKING') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };

    room.pitchBallots[player.id] = this.sanitizeBallot(room, player.id, orderedStartupIds);
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitDebateStance(
    roomCode: string,
    socketId: string,
    payload: { kind: DebateStanceKind; targetPlayerId?: string },
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'BOARD_DEBATE') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };
    if (!(DEBATE_STANCE_KINDS as readonly string[]).includes(payload.kind)) {
      return { ok: false, error: 'INVALID_STANCE' };
    }

    let targetPlayerId: string | undefined;
    let targetPlayerName: string | undefined;

    if (payload.kind === 'back_founder' && room.winningStartup) {
      targetPlayerId = room.winningStartup.founderId;
      targetPlayerName = room.winningStartup.founderName;
    } else if (payload.kind === 'self_run') {
      targetPlayerId = player.id;
      targetPlayerName = player.name;
    } else if (payload.targetPlayerId && room.players.has(payload.targetPlayerId)) {
      targetPlayerId = payload.targetPlayerId;
      targetPlayerName = room.players.get(payload.targetPlayerId)?.name;
    }

    const capEntry = room.capTable.find((c) => c.playerId === player.id);
    room.debateStances[player.id] = {
      speakerId: player.id,
      speakerName: player.name,
      equityPercent: capEntry?.equityPercent ?? 0,
      kind: payload.kind,
      targetPlayerId,
      targetPlayerName,
      timestamp: Date.now(),
    };

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public controlDebate(payload: DebateControlPayload): { ok: boolean; error?: string } {
    const room = this.rooms.get(payload.roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'BOARD_DEBATE') return { ok: false, error: 'WRONG_PHASE' };

    switch (payload.action) {
      case 'start':
        room.debateTimer.start();
        break;
      case 'pause':
        room.debateTimer.pause();
        break;
      case 'reset':
        room.debateTimer.reset();
        break;
      case 'adjust':
        room.debateTimer.adjust(payload.deltaSeconds ?? 0);
        break;
      case 'goto':
        room.debateTimer.goto(payload.index ?? 0);
        break;
      case 'next':
        room.debateTimer.next();
        break;
      case 'prev':
        room.debateTimer.prev();
        break;
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public submitCeoVote(
    roomCode: string,
    socketId: string,
    candidatePlayerId: string,
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'CEO_VOTE') return { ok: false, error: 'WRONG_PHASE' };

    const player = this.findPlayerBySocket(room, socketId);
    if (!player) return { ok: false, error: 'PLAYER_NOT_FOUND' };
    if (!room.players.has(candidatePlayerId)) return { ok: false, error: 'INVALID_CANDIDATE' };

    room.ceoVotes[player.id] = candidatePlayerId;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public controlPitch(payload: PitchControlPayload): { ok: boolean; error?: string } {
    const room = this.rooms.get(payload.roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.phase !== 'PITCHING') return { ok: false, error: 'WRONG_PHASE' };

    switch (payload.action) {
      case 'start':
        room.pitchTimer.start();
        break;
      case 'pause':
        room.pitchTimer.pause();
        break;
      case 'reset':
        room.pitchTimer.reset();
        break;
      case 'adjust':
        room.pitchTimer.adjust(payload.deltaSeconds ?? 0);
        break;
      case 'set_duration':
        if (payload.durationSeconds && [60, 90, 120, 180].includes(payload.durationSeconds)) {
          room.pitchDurationSeconds = payload.durationSeconds;
          room.pitchTimer.setDuration(payload.durationSeconds);
        }
        break;
      case 'goto':
        room.activeVcQuestion = null;
        room.pitchTimer.goto(payload.index ?? 0);
        break;
      case 'next':
        room.activeVcQuestion = null;
        room.pitchTimer.next();
        break;
      case 'prev':
        room.activeVcQuestion = null;
        room.pitchTimer.prev();
        break;
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    return { ok: true };
  }

  public advancePhase(roomCode: string): { ok: boolean; phase?: GamePhase; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    if (room.phase === 'LOBBY' && room.players.size < 3) {
      return { ok: false, error: 'MIN_3_PLAYERS' };
    }

    const currentIdx = GAME_PHASE_ORDER.indexOf(room.phase);
    if (currentIdx === -1 || currentIdx >= GAME_PHASE_ORDER.length - 1) {
      return { ok: false, error: 'ALREADY_AT_FINAL' };
    }

    const nextPhase = GAME_PHASE_ORDER[currentIdx + 1];
    this.clearBotTimers(room);
    if (room.phase === 'PITCHING') {
      room.pitchTimer.pause();
      room.activeVcQuestion = null;
    }
    if (room.phase === 'BOARD_DEBATE') {
      room.debateTimer.pause();
    }

    // Prepare state transitions
    if (nextPhase === 'BRAND_RANKING') {
      this.ensureAllStartupsExist(room);
      room.blindOrder = shuffleCopy([...room.startups.keys()]);
    } else if (nextPhase === 'BRAND_RESULTS') {
      this.ensureMissingBallots(room, 'brand');
      room.brandLeaderboard = computeStartupLeaderboard(
        [...room.startups.values()],
        this.toScoringPlayers(room),
        room.brandBallots,
        {},
        false, // founders STILL strictly secret!
      );
    } else if (nextPhase === 'GUESS_RESULTS') {
      const scoringPlayers = this.toScoringPlayers(room);
      const startupsList = [...room.startups.values()];
      room.guessLeaderboard = computeGuessLeaderboard(scoringPlayers, startupsList, room.guesses);
      room.guessHighlights = computeGuessHighlights(scoringPlayers, startupsList, room.guesses);
    } else if (nextPhase === 'PITCHING') {
      room.pitchOrder = [...room.blindOrder];
      room.activeVcQuestion = null;
      room.pitchTimer.configure(room.pitchOrder, room.pitchDurationSeconds);
    } else if (nextPhase === 'BOARD_REVEAL') {
      this.ensureMissingBallots(room, 'pitch');
      const fullRankings = computeStartupLeaderboard(
        [...room.startups.values()],
        this.toScoringPlayers(room),
        room.brandBallots,
        room.pitchBallots,
        true,
      ) as Array<StartupScoreEntry & { founderId: string; founderName: string }>;

      room.brandLeaderboard = fullRankings;
      room.winningStartup = fullRankings[0] ?? null;

      if (room.winningStartup) {
        room.capTable = computeBoardCapTable(
          this.toScoringPlayers(room),
          [...room.startups.values()],
          room.brandBallots,
          room.guesses,
          room.pitchBallots,
          room.winningStartup.founderId,
        );
      }
    } else if (nextPhase === 'BOARD_DEBATE') {
      // Ascending equity order: smallest stake speaks first, Chairman (#1) closes the debate!
      const speakerOrder = [...room.capTable]
        .sort((a, b) => b.boardRank - a.boardRank)
        .map((c) => c.playerId);
      const fallbackOrder = [...room.players.values()]
        .sort((a, b) => a.joinedOrder - b.joinedOrder)
        .map((p) => p.id);
      room.debateStances = {};
      room.recentReactions = [];
      room.debateTimer.configure(
        speakerOrder.length > 0 ? speakerOrder : fallbackOrder,
        BOARD_DEBATE_SECONDS,
      );
    } else if (nextPhase === 'FINAL_RESULTS') {
      this.ensureMissingBotCeoVotes(room);
      const fullRankings = computeStartupLeaderboard(
        [...room.startups.values()],
        this.toScoringPlayers(room),
        room.brandBallots,
        room.pitchBallots,
        true,
      ) as Array<StartupScoreEntry & { founderId: string; founderName: string }>;

      const winning = room.winningStartup ?? fullRankings[0];
      if (winning && room.capTable.length > 0) {
        room.finalOutcome = computeCeoElection(
          this.toScoringPlayers(room),
          room.capTable,
          room.ceoVotes,
          winning,
          fullRankings,
          {
            startups: [...room.startups.values()],
            brandBallots: room.brandBallots,
            pitchBallots: room.pitchBallots,
          },
        );
      }
    }

    room.phase = nextPhase;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    this.scheduleBotActionsForPhase(room);

    return { ok: true, phase: room.phase };
  }

  public playAgain(roomCode: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    this.clearBotTimers(room);
    room.pitchTimer.pause();
    room.debateTimer.pause();
    room.phase = 'LOBBY';
    room.roundNumber += 1;
    room.startups.clear();
    room.logos.clear();
    room.blindOrder = [];
    room.pitchOrder = [];
    room.brandBallots = {};
    room.guesses = {};
    room.pitchBallots = {};
    room.ceoVotes = {};
    room.brandLeaderboard = [];
    room.guessLeaderboard = [];
    room.guessHighlights = null;
    room.capTable = [];
    room.winningStartup = null;
    room.finalOutcome = null;
    room.activeVcQuestion = null;
    room.usedVcQuestionIndices.clear();
    room.debateStances = {};
    room.recentReactions = [];
    room.lastActivityAt = Date.now();

    this.broadcastRoom(room);
    return { ok: true };
  }

  /** Number of live rooms (exposed via /api/health for ops visibility). */
  public get roomCount(): number {
    return this.rooms.size;
  }

  public getStartupLogo(roomCode: string, startupId: string): { contentType: string; data: Buffer } | null {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return null;
    const stored = room.logos.get(startupId);
    return stored ? { contentType: stored.contentType, data: stored.data } : null;
  }

  public getRoomHostView(roomCode: string): HostRoomView | null {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    return room ? this.projectHostState(room) : null;
  }

  public getPlayerViewByToken(roomCode: string, playerToken: string): PlayerRoomView | null {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) return null;
    for (const p of room.players.values()) {
      if (p.token === playerToken) {
        return this.projectPlayerState(room, p);
      }
    }
    return null;
  }

  // ---- Internal Helpers ----

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString().slice(-3)}`;
  }

  private findPlayerBySocket(room: RoomRecord, socketIdOrToken: string): InternalPlayer | null {
    for (const p of room.players.values()) {
      if (p.socketId === socketIdOrToken || p.token === socketIdOrToken) return p;
    }
    return null;
  }

  private storeLogoAndGetUrl(
    room: RoomRecord,
    startupId: string,
    rawLogoDataUrl: string,
    fallbackMeta: { founderName: string; startupName: string; tagline: string; sector: SectorId },
  ): string {
    let decoded = decodeLogoDataUrl(rawLogoDataUrl);
    if (!decoded) {
      const fallbackSvg = generateProceduralSvgLogo({
        name: fallbackMeta.founderName,
        startupName: fallbackMeta.startupName,
        tagline: fallbackMeta.tagline,
        sector: fallbackMeta.sector,
        accent: '#D96B43',
        bg: '#FDFCFA',
        motif: 'bridge',
      });
      decoded = decodeLogoDataUrl(fallbackSvg)!;
    }
    const prev = room.logos.get(startupId);
    const version = (prev?.version ?? 0) + 1;
    room.logos.set(startupId, {
      contentType: decoded.contentType,
      data: decoded.data,
      version,
    });
    return `/api/rooms/${room.code}/logos/${startupId}?v=${version}`;
  }

  private upsertPlayerStartup(
    room: RoomRecord,
    founderId: string,
    data: { name: string; tagline: string; sector: SectorId; logoDataUrl: string },
  ): void {
    const founderName = room.players.get(founderId)?.name ?? 'Founder';
    // Replace if founder already submitted
    for (const st of room.startups.values()) {
      if (st.founderId === founderId) {
        st.name = data.name;
        st.tagline = data.tagline;
        st.sector = data.sector;
        st.logoDataUrl = this.storeLogoAndGetUrl(room, st.id, data.logoDataUrl, {
          founderName,
          startupName: data.name,
          tagline: data.tagline,
          sector: data.sector,
        });
        return;
      }
    }
    const sid = `st_${crypto.randomUUID().slice(0, 8)}`;
    const logoUrl = this.storeLogoAndGetUrl(room, sid, data.logoDataUrl, {
      founderName,
      startupName: data.name,
      tagline: data.tagline,
      sector: data.sector,
    });
    room.startups.set(sid, {
      id: sid,
      founderId,
      name: data.name,
      tagline: data.tagline,
      sector: data.sector,
      logoDataUrl: logoUrl,
      createdAt: Date.now(),
    });
  }

  private ensureAllStartupsExist(room: RoomRecord): void {
    const foundersWithStartup = new Set([...room.startups.values()].map((s) => s.founderId));
    let fallbackIdx = 1;
    for (const player of room.players.values()) {
      if (foundersWithStartup.has(player.id)) continue;
      const persona = player.botPersona ?? {
        name: player.name,
        startupName: `Stealth ${fallbackIdx++}`,
        tagline: 'Incorporated just before Demo Day',
        sector: 'ai' as SectorId,
        accent: player.avatarColor,
        bg: '#FDFCFA',
        motif: 'prism' as const,
      };
      this.upsertPlayerStartup(room, player.id, {
        name: persona.startupName,
        tagline: persona.tagline,
        sector: persona.sector,
        logoDataUrl: generateProceduralSvgLogo(persona),
      });
    }
  }

  private ensureMissingBallots(room: RoomRecord, kind: 'brand' | 'pitch'): void {
    const target = kind === 'brand' ? room.brandBallots : room.pitchBallots;
    for (const player of room.players.values()) {
      if (target[player.id] && target[player.id].length > 0) continue;
      // Only auto-fill for bots if host force-advanced early
      if (player.isBot) {
        const others = room.blindOrder.filter((sid) => room.startups.get(sid)?.founderId !== player.id);
        target[player.id] = shuffleCopy(others);
      }
    }
  }

  private ensureMissingBotCeoVotes(room: RoomRecord): void {
    const allPlayerIds = [...room.players.keys()];
    if (allPlayerIds.length === 0) return;
    const founderId = room.winningStartup?.founderId;
    const chairId = room.capTable.find((c) => c.isChairman)?.playerId;
    for (const player of room.players.values()) {
      if (!player.isBot || room.ceoVotes[player.id]) continue;
      const r = Math.random();
      if (r < 0.42 && founderId) {
        room.ceoVotes[player.id] = founderId;
      } else if (r < 0.72 && chairId) {
        room.ceoVotes[player.id] = chairId;
      } else {
        room.ceoVotes[player.id] = allPlayerIds[Math.floor(Math.random() * allPlayerIds.length)];
      }
    }
  }

  private sanitizeBallot(room: RoomRecord, voterId: string, rawOrder: string[]): string[] {
    const validSet = new Set(
      [...room.startups.values()].filter((s) => s.founderId !== voterId).map((s) => s.id),
    );
    const seen = new Set<string>();
    const out: string[] = [];
    for (const sid of rawOrder ?? []) {
      if (validSet.has(sid) && !seen.has(sid)) {
        seen.add(sid);
        out.push(sid);
      }
    }
    // Append any omitted non-own startups deterministically
    for (const sid of room.blindOrder) {
      if (validSet.has(sid) && !seen.has(sid)) {
        seen.add(sid);
        out.push(sid);
      }
    }
    return out;
  }

  private scheduleBotActionsForPhase(room: RoomRecord): void {
    const bots = [...room.players.values()].filter((p) => p.isBot);
    if (bots.length === 0) return;

    const schedule = (fn: () => void, delay: number) => {
      const t = setTimeout(() => {
        room.botTimers.delete(t);
        fn();
      }, delay);
      t.unref?.();
      room.botTimers.add(t);
    };

    if (room.phase === 'BRANDING') {
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'BRANDING') return;
          const persona = bot.botPersona!;
          this.upsertPlayerStartup(room, bot.id, {
            name: persona.startupName,
            tagline: persona.tagline,
            sector: persona.sector,
            logoDataUrl: generateProceduralSvgLogo(persona),
          });
          this.broadcastRoom(room);
        }, this.botDelayMs + idx * Math.min(250, this.botDelayMs));
      });
    } else if (room.phase === 'BRAND_RANKING') {
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'BRAND_RANKING') return;
          const others = room.blindOrder.filter((sid) => room.startups.get(sid)?.founderId !== bot.id);
          room.brandBallots[bot.id] = shuffleCopy(others);
          this.broadcastRoom(room);
        }, this.botDelayMs + idx * Math.min(220, this.botDelayMs));
      });
    } else if (room.phase === 'GUESS_CREATOR') {
      const allPlayerIds = [...room.players.keys()];
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'GUESS_CREATOR') return;
          const guessMap: Record<string, string> = {};
          const otherStartups = [...room.startups.values()].filter((s) => s.founderId !== bot.id);
          const candidateIds = shuffleCopy(allPlayerIds.filter((pid) => pid !== bot.id));
          otherStartups.forEach((st, sIdx) => {
            // Bots have varied intuition (~45% accurate so Cap Table has realistic spread!)
            if (Math.random() < 0.45) {
              guessMap[st.id] = st.founderId;
            } else {
              guessMap[st.id] = candidateIds[sIdx % candidateIds.length] ?? st.founderId;
            }
          });
          room.guesses[bot.id] = guessMap;
          this.broadcastRoom(room);
        }, this.botDelayMs + idx * Math.min(220, this.botDelayMs));
      });
    } else if (room.phase === 'PITCHING') {
      // Bots send lively reactions during Demo Day pitches!
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'PITCHING') return;
          this.pushReaction(room, bot.name, pickRandomReaction());
        }, Math.max(800, this.botDelayMs * 2) + idx * 1400);
      });
    } else if (room.phase === 'PITCH_RANKING') {
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'PITCH_RANKING') return;
          const others = room.blindOrder.filter((sid) => room.startups.get(sid)?.founderId !== bot.id);
          room.pitchBallots[bot.id] = shuffleCopy(others);
          this.broadcastRoom(room);
        }, this.botDelayMs + idx * Math.min(220, this.botDelayMs));
      });
    } else if (room.phase === 'BOARD_DEBATE') {
      const allPlayers = [...room.players.values()];
      const founderId = room.winningStartup?.founderId;
      const founderName = room.winningStartup?.founderName;
      bots.forEach((bot, idx) => {
        // Bots declare fun debate stances + send lively boardroom reactions!
        schedule(() => {
          if (room.phase !== 'BOARD_DEBATE') return;
          const capEntry = room.capTable.find((c) => c.playerId === bot.id);
          const others = allPlayers.filter((p) => p.id !== bot.id);
          const r = Math.random();
          let kind: DebateStanceKind = 'back_founder';
          let targetPlayerId: string | undefined = founderId;
          let targetPlayerName: string | undefined = founderName;

          if (r < 0.35 && founderId) {
            kind = 'back_founder';
            targetPlayerId = founderId;
            targetPlayerName = founderName;
          } else if (r < 0.58) {
            kind = 'self_run';
            targetPlayerId = bot.id;
            targetPlayerName = bot.name;
          } else if (r < 0.8 && others.length > 0) {
            const pick = others[Math.floor(Math.random() * others.length)];
            kind = 'nominate';
            targetPlayerId = pick.id;
            targetPlayerName = pick.name;
          } else if (others.length > 0) {
            const pick = others[Math.floor(Math.random() * others.length)];
            kind = 'veto';
            targetPlayerId = pick.id;
            targetPlayerName = pick.name;
          }

          room.debateStances[bot.id] = {
            speakerId: bot.id,
            speakerName: bot.name,
            equityPercent: capEntry?.equityPercent ?? 0,
            kind,
            targetPlayerId,
            targetPlayerName,
            timestamp: Date.now(),
          };
          this.broadcastRoom(room);
        }, this.botDelayMs > 100 ? 1000 + idx * 1350 : this.botDelayMs + idx * Math.min(350, this.botDelayMs));

        schedule(() => {
          if (room.phase !== 'BOARD_DEBATE') return;
          this.pushReaction(room, bot.name, pickRandomDebateReaction());
        }, Math.max(900, this.botDelayMs * 2) + idx * 1400);
      });
    } else if (room.phase === 'CEO_VOTE') {
      const allPlayerIds = [...room.players.keys()];
      const founderId = room.winningStartup?.founderId;
      const chairId = room.capTable.find((c) => c.isChairman)?.playerId;
      bots.forEach((bot, idx) => {
        schedule(() => {
          if (room.phase !== 'CEO_VOTE') return;
          const r = Math.random();
          let pick: string;
          if (r < 0.42 && founderId) {
            pick = founderId;
          } else if (r < 0.72 && chairId) {
            pick = chairId;
          } else {
            pick = allPlayerIds[Math.floor(Math.random() * allPlayerIds.length)];
          }
          room.ceoVotes[bot.id] = pick;
          this.broadcastRoom(room);
        }, this.botDelayMs + idx * Math.min(240, this.botDelayMs));
      });
    }
  }

  private clearBotTimers(room: RoomRecord): void {
    for (const t of room.botTimers) {
      clearTimeout(t);
    }
    room.botTimers.clear();
  }

  private isFoundersRevealed(phase: GamePhase): boolean {
    const idx = GAME_PHASE_ORDER.indexOf(phase);
    const unmaskIdx = GAME_PHASE_ORDER.indexOf('GUESS_RESULTS');
    return idx >= unmaskIdx;
  }

  private hasPlayerSubmitted(room: RoomRecord, playerId: string): boolean {
    switch (room.phase) {
      case 'BRANDING':
        return [...room.startups.values()].some((s) => s.founderId === playerId);
      case 'BRAND_RANKING':
        return Array.isArray(room.brandBallots[playerId]) && room.brandBallots[playerId].length > 0;
      case 'GUESS_CREATOR':
        return Boolean(room.guesses[playerId] && Object.keys(room.guesses[playerId]).length > 0);
      case 'PITCH_RANKING':
        return Array.isArray(room.pitchBallots[playerId]) && room.pitchBallots[playerId].length > 0;
      case 'BOARD_DEBATE':
        return Boolean(room.debateStances[playerId]);
      case 'CEO_VOTE':
        return Boolean(room.ceoVotes[playerId]);
      default:
        return false;
    }
  }

  private getDebateTimerState(room: RoomRecord): DebateTimerState {
    const raw = room.debateTimer.getState();
    return {
      currentIndex: raw.currentIndex,
      totalSpeakers: raw.totalDecks,
      durationSeconds: raw.durationSeconds,
      remainingSeconds: raw.remainingSeconds,
      running: raw.running,
      currentSpeakerId: raw.currentStartupId,
      speakerOrder: room.debateTimer.getIds(),
    };
  }

  private toScoringPlayers(room: RoomRecord) {
    return [...room.players.values()]
      .sort((a, b) => a.joinedOrder - b.joinedOrder)
      .map((p) => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        joinedOrder: p.joinedOrder,
      }));
  }

  private buildPlayerSummaries(room: RoomRecord): PlayerSummary[] {
    return [...room.players.values()]
      .sort((a, b) => a.joinedOrder - b.joinedOrder)
      .map((p) => ({
        id: p.id,
        name: p.name,
        connected: p.connected,
        isBot: p.isBot,
        joinedOrder: p.joinedOrder,
        avatarColor: p.avatarColor,
        hasSubmitted: this.hasPlayerSubmitted(room, p.id),
      }));
  }

  private buildStartupViews(room: RoomRecord, forPlayerId?: string): StartupView[] {
    const revealed = this.isFoundersRevealed(room.phase);
    const orderedIds =
      room.blindOrder.length > 0
        ? room.blindOrder
        : [...room.startups.keys()];

    const views: StartupView[] = [];
    for (const sid of orderedIds) {
      const st = room.startups.get(sid);
      if (!st) continue;
      const view: StartupView = {
        id: st.id,
        name: st.name,
        tagline: st.tagline,
        sector: st.sector,
        logoDataUrl: st.logoDataUrl,
      };
      if (forPlayerId) {
        view.isOwn = st.founderId === forPlayerId;
      }
      if (revealed) {
        view.founderId = st.founderId;
        view.founderName = room.players.get(st.founderId)?.name ?? 'Unknown';
      }
      views.push(view);
    }
    return views;
  }

  private computeCeoVotesCastTenths(room: RoomRecord): number {
    const capMap = new Map(room.capTable.map((c) => [c.playerId, c.equityTenths]));
    let total = 0;
    for (const voterId of Object.keys(room.ceoVotes)) {
      total += capMap.get(voterId) ?? 0;
    }
    return total;
  }

  private projectHostState(room: RoomRecord): HostRoomView {
    const players = this.buildPlayerSummaries(room);
    const submittedCount = players.filter((p) => p.hasSubmitted).length;
    const ceoVotesCastTenths = this.computeCeoVotesCastTenths(room);
    const revealed = this.isFoundersRevealed(room.phase);

    // During BRANDING, keep startup names/logos private until BRAND_RANKING (only show progress count!)
    const startups =
      room.phase === 'BRANDING' ? [] : this.buildStartupViews(room);

    return {
      roomCode: room.code,
      phase: room.phase,
      roundNumber: room.roundNumber,
      pitchDurationSeconds: room.pitchDurationSeconds,
      players,
      submittedCount,
      totalPlayers: players.length,
      startups,
      brandLeaderboard: room.brandLeaderboard,
      guessLeaderboard: room.guessLeaderboard,
      guessHighlights: revealed ? room.guessHighlights : null,
      pitchTimer: room.pitchTimer.getState(),
      activeVcQuestion: room.phase === 'PITCHING' ? room.activeVcQuestion : null,
      capTable: room.capTable,
      winningStartup: room.winningStartup,
      debateTimer: this.getDebateTimerState(room),
      debateStances: room.phase === 'BOARD_DEBATE' ? { ...room.debateStances } : {},
      ceoVotesCastTenths,
      ceoVotesCastPercent: Math.round(ceoVotesCastTenths) / 10,
      ceoVotedCount: Object.keys(room.ceoVotes).length,
      finalOutcome: room.finalOutcome,
      recentReactions:
        room.phase === 'PITCHING' || room.phase === 'BOARD_DEBATE'
          ? room.recentReactions.filter((r) => Date.now() - r.timestamp < 6000)
          : [],
    };
  }

  private projectPlayerState(room: RoomRecord, player: InternalPlayer): PlayerRoomView {
    const players = this.buildPlayerSummaries(room);
    const submittedCount = players.filter((p) => p.hasSubmitted).length;
    const startups =
      room.phase === 'BRANDING' ? [] : this.buildStartupViews(room, player.id);

    const ownInternal = [...room.startups.values()].find((s) => s.founderId === player.id);
    const ownStartup: StartupView | null = ownInternal
      ? {
          id: ownInternal.id,
          name: ownInternal.name,
          tagline: ownInternal.tagline,
          sector: ownInternal.sector,
          logoDataUrl: ownInternal.logoDataUrl,
          isOwn: true,
          founderId: player.id,
          founderName: player.name,
        }
      : null;

    const pitchTimer = room.pitchTimer.getState();
    const currentPitchStartup =
      pitchTimer.currentStartupId
        ? startups.find((s) => s.id === pitchTimer.currentStartupId) ?? null
        : null;
    const isMyTurnToPitch = Boolean(
      room.phase === 'PITCHING' &&
        ownInternal &&
        pitchTimer.currentStartupId === ownInternal.id,
    );

    const debateTimer = this.getDebateTimerState(room);
    const currentDebateSpeaker =
      debateTimer.currentSpeakerId
        ? room.capTable.find((c) => c.playerId === debateTimer.currentSpeakerId) ?? null
        : null;
    const isMyTurnToDebate = Boolean(
      room.phase === 'BOARD_DEBATE' && debateTimer.currentSpeakerId === player.id,
    );

    const myCapTableEntry =
      room.capTable.find((c) => c.playerId === player.id) ?? null;

    const ceoVotesCastTenths = this.computeCeoVotesCastTenths(room);

    return {
      roomCode: room.code,
      phase: room.phase,
      roundNumber: room.roundNumber,
      playerId: player.id,
      playerName: player.name,
      players,
      submittedCount,
      totalPlayers: players.length,
      hasSubmitted: this.hasPlayerSubmitted(room, player.id),
      startups,
      ownStartup,
      brandLeaderboard: room.brandLeaderboard,
      guessLeaderboard: room.guessLeaderboard,
      guessHighlights: room.guessHighlights,
      pitchTimer,
      currentPitchStartup,
      isMyTurnToPitch,
      activeVcQuestion: room.phase === 'PITCHING' ? room.activeVcQuestion : null,
      myCapTableEntry,
      capTable: room.capTable,
      winningStartup: room.winningStartup,
      debateTimer,
      currentDebateSpeaker,
      isMyTurnToDebate,
      debateStances: room.phase === 'BOARD_DEBATE' ? { ...room.debateStances } : {},
      myCeoVoteCandidateId: room.ceoVotes[player.id] ?? null,
      ceoVotesCastPercent: Math.round(ceoVotesCastTenths) / 10,
      finalOutcome: room.finalOutcome,
    };
  }

  private broadcastRoom(room: RoomRecord): void {
    if (room.hostSocketId) {
      this.broadcaster.emitHostState(room.hostSocketId, this.projectHostState(room));
    }
    for (const player of room.players.values()) {
      if (player.socketId) {
        this.broadcaster.emitPlayerState(player.socketId, this.projectPlayerState(room, player));
      }
    }
  }

  private pruneExpiredRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_TTL_MS) {
        this.clearBotTimers(room);
        room.pitchTimer.destroy();
        room.debateTimer.destroy();
        this.rooms.delete(code);
      }
    }
  }
}
