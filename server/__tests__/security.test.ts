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
});
