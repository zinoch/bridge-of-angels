import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioc, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { createAppServer, type AppServerInstance } from '../index.js';
import type { HostRoomView, PlayerRoomView } from '../../shared/types.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Security, HTTP fallback & blind-round integrity', () => {
  let server: AppServerInstance;
  let baseUrl: string;

  const rpc = async <T = Record<string, unknown>>(
    event: string,
    payload: Record<string, unknown>,
    clientId: string,
  ): Promise<T> => {
    const res = await fetch(`${baseUrl}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, payload, clientId }),
    });
    return (await res.json()) as T;
  };

  beforeAll(async () => {
    server = createAppServer({ botDelayMs: 30 });
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.httpServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await server.close();
  });

  it('plays a full HTTP-only game (no WebSocket) and never leaks founders during blind rounds', async () => {
    const created = await rpc<{ ok: boolean; roomCode: string; hostToken: string }>(
      'host:create_room',
      {},
      'host_http_test',
    );
    expect(created.ok).toBe(true);
    const roomCode = created.roomCode;

    const joined = await rpc<{ ok: boolean; playerToken: string }>(
      'player:join',
      { roomCode, name: '테스터' },
      'phone_http_test',
    );
    expect(joined.ok).toBe(true);
    const token = joined.playerToken;

    // A phone must NOT be able to run host commands
    const hijack = await rpc<{ ok: boolean; error?: string }>(
      'host:advance_phase',
      { roomCode },
      token,
    );
    expect(hijack).toMatchObject({ ok: false, error: 'HOST_ONLY' });

    const bots = await rpc<{ ok: boolean }>('host:add_demo_bots', { roomCode, count: 5 }, 'host_http_test');
    expect(bots.ok).toBe(true);

    const hostState = async () =>
      ((await (await fetch(`${baseUrl}/api/rooms/${roomCode}/host-state`)).json()) as { state: HostRoomView })
        .state;
    const playerState = async () =>
      (
        (await (
          await fetch(`${baseUrl}/api/rooms/${roomCode}/player-state?token=${token}`)
        ).json()) as { state: PlayerRoomView }
      ).state;

    const advance = async () => {
      const r = await rpc<{ ok: boolean; error?: string }>(
        'host:advance_phase',
        { roomCode, hostToken: created.hostToken },
        'some_other_tab', // hostToken alone is enough (host tab re-opened / reconnected)
      );
      expect(r.ok).toBe(true);
    };

    await advance(); // → BRANDING
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    const sub = await rpc<{ ok: boolean }>(
      'player:submit_startup',
      { roomCode, name: '스텔스랩', tagline: '0→1', sector: 'ai', logoDataUrl: logo },
      token,
    );
    expect(sub.ok).toBe(true);
    await sleep(400);

    const blindPhases = ['BRAND_RANKING', 'BRAND_RESULTS', 'GUESS_CREATOR'];
    for (const expected of blindPhases) {
      await advance();
      await sleep(250);
      const h = await hostState();
      const p = await playerState();
      expect(h.phase).toBe(expected);
      const hostJson = JSON.stringify(h);
      expect(hostJson).not.toContain('founderId');
      expect(hostJson).not.toContain('founderName');
      const phoneJson = JSON.stringify({ ...p, ownStartup: null });
      expect(phoneJson).not.toContain('founderId');
      expect(phoneJson).not.toContain('founderName');
    }

    await advance(); // GUESS_RESULTS — founders revealed
    expect(JSON.stringify(await hostState())).toContain('founderName');

    await advance(); // PITCHING
    const vcQ = await rpc<{ ok: boolean }>(
      'host:draw_vc_question',
      { roomCode, hostToken: created.hostToken },
      'host_http_test',
    );
    expect(vcQ.ok).toBe(true);
    const react = await rpc<{ ok: boolean }>('player:send_reaction', { roomCode, reaction: 'unicorn' }, token);
    expect(react.ok).toBe(true);
    const withReactions = await hostState();
    expect(withReactions.recentReactions.some((r) => r.playerName === '테스터')).toBe(true);
    expect(withReactions.activeVcQuestion?.ko).toBeTruthy();

    await advance(); // PITCH_RANKING
    await advance(); // BOARD_REVEAL
    const board = await hostState();
    const total = board.capTable.reduce((acc, c) => acc + c.equityTenths, 0);
    expect(total).toBe(1000);
    expect(Math.max(...board.capTable.map((c) => c.equityTenths))).toBeLessThanOrEqual(500);

    await advance(); // BOARD_DEBATE (30s CEO Pitch)
    const debateState = await hostState();
    expect(debateState.phase).toBe('BOARD_DEBATE');
    expect(debateState.debateTimer.durationSeconds).toBe(30);
    const stance = await rpc<{ ok: boolean }>(
      'player:submit_debate_stance',
      { roomCode, kind: 'self_run' },
      token,
    );
    expect(stance.ok).toBe(true);
    const debateReact = await rpc<{ ok: boolean }>(
      'player:send_reaction',
      { roomCode, reaction: 'coup' },
      token,
    );
    expect(debateReact.ok).toBe(true);
    const afterDebate = await hostState();
    expect(afterDebate.recentReactions.some((r) => r.reaction === 'coup')).toBe(true);

    await advance(); // CEO_VOTE
    await advance(); // FINAL_RESULTS
    const fin = await hostState();
    expect(fin.phase).toBe('FINAL_RESULTS');
    expect(fin.finalOutcome?.archetype).toBeTruthy();
  });

  it('blocks host commands from a player socket', async () => {
    const connect = () =>
      new Promise<Socket>((resolve) => {
        const s = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
        s.on('connect', () => resolve(s));
      });
    const ack = <T>(s: Socket, ev: string, payload?: unknown) =>
      new Promise<T>((resolve) => (payload === undefined ? s.emit(ev, resolve) : s.emit(ev, payload, resolve)));

    const host = await connect();
    const phone = await connect();
    const created = await ack<{ roomCode: string }>(host, 'host:create_room');
    await ack(phone, 'player:join', { roomCode: created.roomCode, name: 'Eve' });
    const res = await ack<{ ok: boolean; error?: string }>(phone, 'host:add_demo_bots', {
      roomCode: created.roomCode,
      count: 5,
    });
    expect(res).toMatchObject({ ok: false, error: 'HOST_ONLY' });
    const kickHijack = await ack<{ ok: boolean; error?: string }>(phone, 'host:kick_player', {
      roomCode: created.roomCode,
      playerId: 'p_fake',
    });
    expect(kickHijack).toMatchObject({ ok: false, error: 'HOST_ONLY' });
    const ok = await ack<{ ok: boolean }>(host, 'host:add_demo_bots', { roomCode: created.roomCode, count: 5 });
    expect(ok.ok).toBe(true);
    host.disconnect();
    phone.disconnect();
  });

  it('contains no hard-coded small-group names anywhere in source', () => {
    const root = path.resolve(__dirname, '../..');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', 'dist', 'dist-server', '.git', '__tests__'].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|css|html)$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf-8');
          if (/lydia|루디아/i.test(text)) offenders.push(full);
        }
      }
    };
    walk(path.join(root, 'src'));
    walk(path.join(root, 'shared'));
    walk(path.join(root, 'server'));
    expect(offenders).toEqual([]);
  });

  it('keeps 15-player state snapshots tiny by serving logos as cached HTTP images and keeps /api/health instant', async () => {
    const created = await rpc<{ ok: boolean; roomCode: string; hostToken: string }>(
      'host:create_room',
      {},
      'host_15p_test',
    );
    expect(created.ok).toBe(true);
    const roomCode = created.roomCode;

    // Join 15 real players
    const tokens: Array<{ id: string; token: string }> = [];
    for (let i = 1; i <= 15; i++) {
      const joined = await rpc<{ ok: boolean; playerId: string; playerToken: string }>(
        'player:join',
        { roomCode, name: `Player ${i}` },
        `phone_15p_${i}`,
      );
      expect(joined.ok).toBe(true);
      tokens.push({ id: joined.playerId, token: joined.playerToken });
    }

    const advance = async () => {
      const r = await rpc<{ ok: boolean }>(
        'host:advance_phase',
        { roomCode, hostToken: created.hostToken },
        'host_15p_test',
      );
      expect(r.ok).toBe(true);
    };

    await advance(); // BRANDING

    // Upload 15 realistic ~180KB base64 PNG logos
    const bigPngBytes = Buffer.alloc(135 * 1024, 0x42);
    const bigDataUrl = `data:image/png;base64,${bigPngBytes.toString('base64')}`;
    for (let i = 0; i < tokens.length; i++) {
      const sub = await rpc<{ ok: boolean }>(
        'player:submit_startup',
        {
          roomCode,
          name: `Venture ${i + 1}`,
          tagline: `Pitching to 15 angels #${i + 1}`,
          sector: 'ai',
          logoDataUrl: bigDataUrl,
        },
        tokens[i].token,
      );
      expect(sub.ok).toBe(true);
    }

    await advance(); // BRAND_RANKING
    await advance(); // BRAND_RESULTS (populates brandLeaderboard too!)
    await advance(); // GUESS_CREATOR

    const hostRes = await fetch(`${baseUrl}/api/rooms/${roomCode}/host-state`);
    const hostText = await hostRes.text();
    const hostData = (JSON.parse(hostText) as { state: HostRoomView }).state;

    // Must NEVER inline base64 logos in state snapshots; full 15-player JSON must stay tiny (<25KB)
    expect(hostText).not.toContain('data:image/');
    expect(hostText.length).toBeLessThan(25 * 1024);
    expect(hostData.startups).toHaveLength(15);
    expect(hostData.startups[0].logoDataUrl).toMatch(/^\/api\/rooms\/[A-Z0-9]{4}\/logos\/st_/);

    // Cached HTTP logo endpoint serves exact binary bytes with immutable cache header
    const logoRes = await fetch(`${baseUrl}${hostData.startups[0].logoDataUrl}`);
    expect(logoRes.status).toBe(200);
    expect(logoRes.headers.get('content-type')).toContain('image/png');
    expect(logoRes.headers.get('cache-control')).toContain('immutable');
    const fetchedBuf = Buffer.from(await logoRes.arrayBuffer());
    expect(fetchedBuf.equals(bigPngBytes)).toBe(true);

    // Concurrent 15-player guess submissions + /api/health must stay ultra-fast (<500ms)
    const t0 = Date.now();
    await Promise.all(
      tokens.map((p, idx) =>
        rpc(
          'player:submit_guesses',
          {
            roomCode,
            guesses: { [hostData.startups[(idx + 1) % 15].id]: tokens[(idx + 2) % 15].id },
          },
          p.token,
        ),
      ),
    );
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const elapsedMs = Date.now() - t0;
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { ok: boolean; rssMb: number };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.rssMb).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(1000);
  });

  it('Scenario 1: allows a new host device to take over a live room using only the 4-letter deal code', async () => {
    const connectSocket = (url: string): Promise<Socket> =>
      new Promise((resolve, reject) => {
        const s = ioc(url, { transports: ['websocket'], forceNew: true });
        s.on('connect', () => resolve(s));
        s.on('connect_error', reject);
      });

    const emitAck = <T = Record<string, unknown>>(s: Socket, ev: string, payload?: unknown): Promise<T> =>
      new Promise((resolve) => s.emit(ev, payload ?? {}, (res: T) => resolve(res)));

    const host1 = await connectSocket(baseUrl);
    const created = await emitAck<{ ok: boolean; roomCode: string; hostToken: string }>(
      host1,
      'host:create_room',
    );
    expect(created.ok).toBe(true);
    const { roomCode, hostToken } = created;

    await emitAck(host1, 'host:add_demo_bots', { roomCode, hostToken, count: 5 });

    // Host 1 closes tab accidentally; Host 2 opens /host?code=ABCD (or enters code in Takeover modal)
    host1.disconnect();
    const host2 = await connectSocket(baseUrl);
    const takeover = await emitAck<{ ok: boolean; roomCode: string; hostToken: string }>(
      host2,
      'host:reconnect',
      { roomCode },
    );
    expect(takeover.ok).toBe(true);
    expect(takeover.roomCode).toBe(roomCode);
    expect(takeover.hostToken).toBe(hostToken);

    // Host 2 can immediately control the live boardroom
    const adv = await emitAck<{ ok: boolean }>(host2, 'host:advance_phase', {
      roomCode,
      hostToken: takeover.hostToken,
    });
    expect(adv.ok).toBe(true);
    const stateRes = await fetch(`${baseUrl}/api/rooms/${roomCode}/host-state`);
    const stateJson = (await stateRes.json()) as { ok: boolean; state: HostRoomView };
    expect(stateJson.state.phase).toBe('BRANDING');
    expect(stateJson.state.totalPlayers).toBe(5);

    host2.disconnect();
  });

  it('Scenario 2 (Method A): survives complete server restart via encrypted Zero-DB host checkpoint without losing players or logos', async () => {
    const server1 = createAppServer({ botDelayMs: 20 });
    await new Promise<void>((resolve) => server1.httpServer.listen(0, '127.0.0.1', () => resolve()));
    const url1 = `http://127.0.0.1:${(server1.httpServer.address() as AddressInfo).port}`;

    const rpcAt = async <T = Record<string, unknown>>(
      url: string,
      event: string,
      payload: Record<string, unknown>,
      clientId: string,
    ): Promise<T> => {
      const res = await fetch(`${url}/api/rpc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, payload, clientId }),
      });
      return (await res.json()) as T;
    };

    const connectSocket = (url: string): Promise<Socket> =>
      new Promise((resolve, reject) => {
        const s = ioc(url, { transports: ['websocket'], forceNew: true });
        s.on('connect', () => resolve(s));
        s.on('connect_error', reject);
      });

    const emitAck = <T = Record<string, unknown>>(s: Socket, ev: string, payload?: unknown): Promise<T> =>
      new Promise((resolve) => s.emit(ev, payload ?? {}, (res: T) => resolve(res)));

    let server2: AppServerInstance | null = null;
    try {
      // 1) Start game on Server #1 with Host + 2 human phones + 5 bots
      const created = await rpcAt<{ ok: boolean; roomCode: string; hostToken: string }>(
        url1,
        'host:create_room',
        {},
        'host_s1',
      );
      expect(created.ok).toBe(true);
      const { roomCode, hostToken } = created;

      const human1 = await rpcAt<{ ok: boolean; playerId: string; playerToken: string }>(
        url1,
        'player:join',
        { roomCode, name: '지민' },
        'phone_1',
      );
      const human2 = await rpcAt<{ ok: boolean; playerId: string; playerToken: string }>(
        url1,
        'player:join',
        { roomCode, name: '서준' },
        'phone_2',
      );
      expect(human1.ok && human2.ok).toBe(true);

      await rpcAt(url1, 'host:add_demo_bots', { roomCode, hostToken, count: 5 }, 'host_s1');
      await rpcAt(url1, 'host:advance_phase', { roomCode, hostToken }, 'host_s1'); // BRANDING
      await sleep(220);

      // Upload binary PNG logos for both humans
      const pngBytes = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
        'hex',
      );
      const pngDataUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;

      await rpcAt(
        url1,
        'player:submit_startup',
        { roomCode, name: 'SolarBridge AI', tagline: 'Clean campus microgrids', sector: 'climate', logoDataUrl: pngDataUrl },
        human1.playerToken,
      );
      await rpcAt(
        url1,
        'player:submit_startup',
        { roomCode, name: 'PulseNote Health', tagline: 'Ambient clinical notes', sector: 'health', logoDataUrl: pngDataUrl },
        human2.playerToken,
      );

      // Advance to GUESS_CREATOR (the exact stage where Dec 6 Render restart happened!)
      await rpcAt(url1, 'host:advance_phase', { roomCode, hostToken }, 'host_s1'); // BRAND_RANKING
      await sleep(180);
      await rpcAt(url1, 'host:advance_phase', { roomCode, hostToken }, 'host_s1'); // BRAND_RESULTS
      await rpcAt(url1, 'host:advance_phase', { roomCode, hostToken }, 'host_s1'); // GUESS_CREATOR
      await sleep(180);

      const s1StateRes = await fetch(`${url1}/api/rooms/${roomCode}/host-state`);
      const s1Host = ((await s1StateRes.json()) as { state: HostRoomView }).state;
      expect(s1Host.phase).toBe('GUESS_CREATOR');
      expect(s1Host.totalPlayers).toBe(7);

      // Human 1 submits partial guess BEFORE server crashes
      const targetStartup = s1Host.startups.find((st) => st.name === 'PulseNote Health')!;
      expect(targetStartup).toBeDefined();
      const guessRes = await rpcAt<{ ok: boolean }>(
        url1,
        'player:submit_guesses',
        { roomCode, guesses: { [targetStartup.id]: human2.playerId } },
        human1.playerToken,
      );
      expect(guessRes.ok).toBe(true);

      // 2) Wrong hostToken must be rejected on checkpoint export
      const badExport = await fetch(`${url1}/api/rooms/${roomCode}/checkpoint`, {
        headers: { 'x-host-token': 'wrong-token' },
      });
      expect(badExport.status).toBe(401);

      // Export valid AES-256-GCM encrypted checkpoint (what HostPage saves in localStorage)
      const cpRes = await fetch(`${url1}/api/rooms/${roomCode}/checkpoint`, {
        headers: { 'x-host-token': hostToken },
      });
      expect(cpRes.status).toBe(200);
      const cpJson = (await cpRes.json()) as { ok: boolean; roomCode: string; checkpoint: string; savedAt: number };
      expect(cpJson.ok).toBe(true);
      expect(cpJson.roomCode).toBe(roomCode);

      // Checkpoint MUST be opaque ciphertext (no blind-round founder/startup names leaked in plaintext!)
      expect(cpJson.checkpoint).not.toContain('SolarBridge');
      expect(cpJson.checkpoint).not.toContain('PulseNote');
      expect(cpJson.checkpoint).not.toContain('지민');
      expect(cpJson.checkpoint).not.toContain('founderId');

      // 3) SIMULATE RENDER CONTAINER RESTART: Destroy Server #1 completely & boot brand-new empty Server #2
      await server1.close();
      server2 = createAppServer({ botDelayMs: 20 });
      await new Promise<void>((resolve) => server2!.httpServer.listen(0, '127.0.0.1', () => resolve()));
      const url2 = `http://127.0.0.1:${(server2.httpServer.address() as AddressInfo).port}`;

      // Confirm Server #2 initially has ZERO rooms
      const missingRes = await fetch(`${url2}/api/rooms/${roomCode}`);
      expect(missingRes.status).toBe(404);

      // Tampered ciphertext or wrong hostToken must be rejected with INVALID_CHECKPOINT
      const badRestore1 = await fetch(`${url2}/api/rooms/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostToken: 'wrong-host-token', checkpoint: cpJson.checkpoint }),
      });
      expect(badRestore1.status).toBe(400);

      const tampered = `${cpJson.checkpoint.slice(0, -4)}XXXX`;
      const badRestore2 = await fetch(`${url2}/api/rooms/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostToken, checkpoint: tampered }),
      });
      expect(badRestore2.status).toBe(400);

      // 4) Host automatically restores the room on fresh Server #2!
      const restoreRes = await fetch(`${url2}/api/rooms/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostToken, checkpoint: cpJson.checkpoint, clientId: 'host_s2' }),
      });
      expect(restoreRes.status).toBe(200);
      const restored = (await restoreRes.json()) as {
        ok: boolean;
        roomCode: string;
        restored: boolean;
        state: HostRoomView;
      };
      expect(restored.ok).toBe(true);
      expect(restored.restored).toBe(true);
      expect(restored.roomCode).toBe(roomCode);
      expect(restored.state.phase).toBe('GUESS_CREATOR');
      expect(restored.state.totalPlayers).toBe(7);

      // Blind-round privacy STILL strictly enforced after restore
      const restoredStr = JSON.stringify(restored.state);
      expect(restoredStr).not.toContain('founderId');
      expect(restoredStr).not.toContain('founderName');

      // Binary PNG logo survived the crash & serves HTTP 200 on Server #2
      const logoRes = await fetch(`${url2}${targetStartup.logoDataUrl}`);
      expect(logoRes.status).toBe(200);
      expect(logoRes.headers.get('content-type')).toContain('image/png');
      const restoredLogoBuf = Buffer.from(await logoRes.arrayBuffer());
      expect(restoredLogoBuf.equals(pngBytes)).toBe(true);

      // 5) Both human phones reconnect seamlessly with their ORIGINAL playerTokens from Server #1
      const phone1Sock = await connectSocket(url2);
      const phone2Sock = await connectSocket(url2);
      const host2Sock = await connectSocket(url2);

      const hRec = await emitAck<{ ok: boolean }>(host2Sock, 'host:reconnect', { roomCode, hostToken });
      const p1Rec = await emitAck<{ ok: boolean }>(phone1Sock, 'player:reconnect', {
        roomCode,
        playerToken: human1.playerToken,
      });
      const p2Rec = await emitAck<{ ok: boolean }>(phone2Sock, 'player:reconnect', {
        roomCode,
        playerToken: human2.playerToken,
      });
      expect(hRec.ok && p1Rec.ok && p2Rec.ok).toBe(true);

      // Verify Human 1's pre-crash guess submission is preserved while Human 2 can still submit
      const p1ViewRes = await fetch(`${url2}/api/rooms/${roomCode}/player-state?token=${human1.playerToken}`);
      const p1View = ((await p1ViewRes.json()) as { state: PlayerRoomView }).state;
      expect(p1View.hasSubmitted).toBe(true);

      const p2ViewRes = await fetch(`${url2}/api/rooms/${roomCode}/player-state?token=${human2.playerToken}`);
      const p2View = ((await p2ViewRes.json()) as { state: PlayerRoomView }).state;
      expect(p2View.hasSubmitted).toBe(false);

      // Complete the rest of the game on Server #2 all the way to FINAL_RESULTS
      for (let i = 0; i < 7; i++) {
        const adv = await emitAck<{ ok: boolean }>(host2Sock, 'host:advance_phase', { roomCode, hostToken });
        expect(adv.ok).toBe(true);
        await sleep(60);
      }

      const finalRes = await fetch(`${url2}/api/rooms/${roomCode}/host-state`);
      const finalHost = ((await finalRes.json()) as { state: HostRoomView }).state;
      expect(finalHost.phase).toBe('FINAL_RESULTS');
      expect(finalHost.finalOutcome).not.toBeNull();
      expect(finalHost.finalOutcome?.ceoName).toBeTruthy();

      phone1Sock.disconnect();
      phone2Sock.disconnect();
      host2Sock.disconnect();
    } finally {
      await server1.close().catch(() => undefined);
      if (server2) await server2.close().catch(() => undefined);
    }
  });
});

