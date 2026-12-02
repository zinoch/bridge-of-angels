import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioc, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { createAppServer, type AppServerInstance } from '../index.js';
import type { HostRoomView, PitchReactionEvent, PlayerRoomView } from '../../shared/types.js';

function waitForCondition(predicate: () => boolean, timeoutMs = 6000): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error('Timed out waiting for condition'));
        return;
      }
      setTimeout(check, 25);
    };
    check();
  });
}

function emitAck<T = unknown>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: T) => resolve(res));
    } else {
      socket.emit(event, payload, (res: T) => resolve(res));
    }
  });
}

describe('Bridge of Angels — Full 11-Phase Socket.IO E2E Integration', () => {
  let server: AppServerInstance;
  let baseUrl: string;
  const openSockets: Socket[] = [];

  const connectClient = (): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const s = ioc(baseUrl, {
        transports: ['polling', 'websocket'],
        forceNew: true,
      });
      openSockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', (err) => reject(err));
    });

  beforeAll(async () => {
    server = createAppServer({ botDelayMs: 40 });
    await new Promise<void>((resolve) => {
      server.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    for (const s of openSockets) {
      s.disconnect();
    }
    await server.close();
  });

  it('plays all 11 phases end-to-end with Host + 2 Human Phones + 5 Demo Angels, enforces blind privacy, reconnects, and plays again', async () => {
    const host = await connectClient();
    const phone1 = await connectClient();
    const phone2 = await connectClient();

    let hostState: HostRoomView | null = null;
    let p1State: PlayerRoomView | null = null;
    let p2State: PlayerRoomView | null = null;
    const reactions: PitchReactionEvent[] = [];

    host.on('room:host_state', (s: HostRoomView) => {
      hostState = s;
    });
    host.on('pitch:reaction', (r: PitchReactionEvent) => {
      reactions.push(r);
    });
    phone1.on('room:player_state', (s: PlayerRoomView) => {
      p1State = s;
    });
    phone2.on('room:player_state', (s: PlayerRoomView) => {
      p2State = s;
    });

    // 1. LOBBY: Host creates room, 2 humans join, +5 Demo Angels join
    const createRes = await emitAck<{ ok: boolean; roomCode: string; hostToken: string }>(
      host,
      'host:create_room',
    );
    expect(createRes.ok).toBe(true);
    const roomCode = createRes.roomCode;
    expect(roomCode).toHaveLength(4);

    const join1 = await emitAck<{ ok: boolean; playerId: string; playerToken: string }>(
      phone1,
      'player:join',
      { roomCode, name: 'Minjun' },
    );
    const join2 = await emitAck<{ ok: boolean; playerId: string; playerToken: string }>(
      phone2,
      'player:join',
      { roomCode, name: 'Sarah' },
    );
    expect(join1.ok).toBe(true);
    expect(join2.ok).toBe(true);

    // Inject +5 Demo Angels -> 7 total players
    const botRes = await emitAck<{ ok: boolean }>(host, 'host:add_demo_bots', { roomCode, count: 5 });
    expect(botRes.ok).toBe(true);
    await waitForCondition(() => hostState?.totalPlayers === 7);
    expect(hostState!.phase).toBe('LOBBY');

    // Verify playerToken reconnection works mid-session
    phone2.disconnect();
    await waitForCondition(() => hostState!.players.some((p) => p.name === 'Sarah' && !p.connected));
    const phone2Reconnected = await connectClient();
    phone2Reconnected.on('room:player_state', (s: PlayerRoomView) => {
      p2State = s;
    });
    const recRes = await emitAck<{ ok: boolean; playerId: string }>(
      phone2Reconnected,
      'player:reconnect',
      { roomCode, playerToken: join2.playerToken },
    );
    expect(recRes.ok).toBe(true);
    expect(recRes.playerId).toBe(join2.playerId);

    // 2. BRANDING: Advance to Round 1, humans submit stealth startups, bots auto-submit
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'BRANDING');

    await emitAck(phone1, 'player:submit_startup', {
      roomCode,
      name: 'GracePulse',
      tagline: 'Warm community connection OS',
      sector: 'community',
      logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    });
    await emitAck(phone2Reconnected, 'player:submit_startup', {
      roomCode,
      name: 'BayBridge AI',
      tagline: 'Instant commuter carpool intelligence',
      sector: 'ai',
      logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    });

    // Wait for all 7 startups (2 humans + 5 demo bots)
    await waitForCondition(() => hostState!.submittedCount === 7);
    // During BRANDING, host startups list stays empty (stealth!)
    expect(hostState!.startups).toHaveLength(0);

    // 3. BRAND_RANKING: Blind valuation (founders strictly hidden!)
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'BRAND_RANKING' && p1State?.phase === 'BRAND_RANKING');

    // Privacy check: NO founderId or founderName exposed on host or phone views
    for (const st of hostState!.startups) {
      expect(st.founderId).toBeUndefined();
      expect(st.founderName).toBeUndefined();
    }
    for (const st of p1State!.startups) {
      expect(st.founderId).toBeUndefined();
      expect(st.founderName).toBeUndefined();
    }

    const p1NonOwn = p1State!.startups.filter((s) => !s.isOwn).map((s) => s.id);
    const p2NonOwn = p2State!.startups.filter((s) => !s.isOwn).map((s) => s.id);
    expect(p1NonOwn).toHaveLength(6);
    expect(p2NonOwn).toHaveLength(6);

    await emitAck(phone1, 'player:submit_brand_ranking', { roomCode, orderedStartupIds: p1NonOwn });
    await emitAck(phone2Reconnected, 'player:submit_brand_ranking', {
      roomCode,
      orderedStartupIds: [...p2NonOwn].reverse(),
    });
    await waitForCondition(() => hostState!.submittedCount === 7);

    // 4. BRAND_RESULTS: Blind brand leaderboard (founders STILL hidden!)
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'BRAND_RESULTS');
    expect(hostState!.brandLeaderboard).toHaveLength(7);
    for (const row of hostState!.brandLeaderboard) {
      expect(row.founderId).toBeUndefined();
      expect(row.founderName).toBeUndefined();
    }

    // 5. GUESS_CREATOR: Founder Due Diligence
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'GUESS_CREATOR' && p1State?.phase === 'GUESS_CREATOR');
    // Still blind!
    for (const st of p1State!.startups) {
      expect(st.founderId).toBeUndefined();
    }

    const p1Guesses: Record<string, string> = {};
    const p2Guesses: Record<string, string> = {};
    const allPlayers = p1State!.players;
    for (const st of p1State!.startups.filter((s) => !s.isOwn)) {
      p1Guesses[st.id] = allPlayers[1].id;
    }
    for (const st of p2State!.startups.filter((s) => !s.isOwn)) {
      p2Guesses[st.id] = allPlayers[0].id;
    }
    await emitAck(phone1, 'player:submit_guesses', { roomCode, guesses: p1Guesses });
    await emitAck(phone2Reconnected, 'player:submit_guesses', { roomCode, guesses: p2Guesses });
    await waitForCondition(() => hostState!.submittedCount === 7);

    // 6. GUESS_RESULTS: Founders UNMASKED!
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'GUESS_RESULTS');
    expect(hostState!.guessLeaderboard).toHaveLength(7);
    for (const st of hostState!.startups) {
      expect(st.founderId).toBeTruthy();
      expect(st.founderName).toBeTruthy();
    }

    // 7. PITCHING: Demo Day live timer controls + reactions
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'PITCHING');
    expect(hostState!.pitchTimer.totalDecks).toBe(7);

    await emitAck(host, 'host:pitch_control', { roomCode, action: 'start' });
    await emitAck(host, 'host:pitch_control', { roomCode, action: 'adjust', deltaSeconds: 15 });
    await emitAck(host, 'host:pitch_control', { roomCode, action: 'next' });
    await emitAck(host, 'host:pitch_control', { roomCode, action: 'pause' });
    expect(hostState!.pitchTimer.currentIndex).toBe(1);

    await emitAck(phone1, 'player:send_reaction', { roomCode, reaction: 'unicorn' });
    await waitForCondition(() => reactions.some((r) => r.reaction === 'unicorn' && r.playerName === 'Minjun'));

    // 8. PITCH_RANKING: Final Demo Day ranking
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'PITCH_RANKING' && p1State?.phase === 'PITCH_RANKING');
    await emitAck(phone1, 'player:submit_pitch_ranking', { roomCode, orderedStartupIds: p1NonOwn });
    await emitAck(phone2Reconnected, 'player:submit_pitch_ranking', { roomCode, orderedStartupIds: p2NonOwn });
    await waitForCondition(() => hostState!.submittedCount === 7);

    // 9. BOARD_REVEAL: Founder crowned + 100.0% Cap Table
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'BOARD_REVEAL');
    expect(hostState!.winningStartup).toBeTruthy();
    expect(hostState!.capTable).toHaveLength(7);
    const totalTenths = hostState!.capTable.reduce((acc, c) => acc + c.equityTenths, 0);
    expect(totalTenths).toBe(1000);
    expect(Math.max(...hostState!.capTable.map((c) => c.equityTenths))).toBeLessThanOrEqual(500);

    // 10. CEO_VOTE: Equity-weighted Board CEO election
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'CEO_VOTE');
    const candidateId = hostState!.winningStartup!.founderId;
    await emitAck(phone1, 'player:submit_ceo_vote', { roomCode, candidatePlayerId: candidateId });
    await emitAck(phone2Reconnected, 'player:submit_ceo_vote', { roomCode, candidatePlayerId: candidateId });
    await waitForCondition(() => hostState!.ceoVotesCastTenths === 1000);
    expect(hostState!.ceoVotesCastPercent).toBe(100);

    // 11. FINAL_RESULTS: Series A Press Release
    await emitAck(host, 'host:advance_phase', { roomCode });
    await waitForCondition(() => hostState?.phase === 'FINAL_RESULTS');
    const outcome = hostState!.finalOutcome!;
    expect(outcome).toBeTruthy();
    expect(outcome.winningStartup.name).toBeTruthy();
    expect(outcome.ceoName).toBeTruthy();
    expect(outcome.founderName).toBeTruthy();
    expect(outcome.chairmanName).toBeTruthy();
    expect([
      'TRIPLE_CROWN_MONOPOLY',
      'FOUNDER_LED_UNICORN',
      'ACTIVIST_BOARDROOM_TAKEOVER',
      'ERIC_SCHMIDT_PLAY',
    ]).toContain(outcome.archetype);

    // Play Again loops back to LOBBY preserving all 7 players
    await emitAck(host, 'host:play_again', { roomCode });
    await waitForCondition(() => hostState?.phase === 'LOBBY');
    expect(hostState!.roundNumber).toBe(2);
    expect(hostState!.totalPlayers).toBe(7);
  });
});
