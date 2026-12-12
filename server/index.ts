import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import type {
  DebateControlPayload,
  DebateStanceKind,
  PitchControlPayload,
  PitchDurationOption,
  ReactionType,
  SectorId,
} from '../shared/types.js';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AppServerInstance {
  app: express.Express;
  httpServer: http.Server;
  io: SocketIOServer;
  roomManager: RoomManager;
  close: () => Promise<void>;
}

export interface AppServerOptions {
  botDelayMs?: number;
  /** Serve the built SPA from dist/ (default: only when NODE_ENV=production). */
  serveStatic?: boolean;
}

const HOST_EVENTS = new Set([
  'host:add_demo_bots',
  'host:kick_player',
  'host:set_pitch_duration',
  'host:advance_phase',
  'host:pitch_control',
  'host:draw_vc_question',
  'host:debate_control',
  'host:play_again',
]);

type Ack = (res: unknown) => void;

export function createAppServer(options?: AppServerOptions): AppServerInstance {
  const app = express();
  app.set('trust proxy', true);
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    transports: ['polling', 'websocket'],
    pingInterval: 25000,
    pingTimeout: 30000,
    maxHttpBufferSize: 1.5 * 1024 * 1024, // compact 600x400 WebP/PNG logos
  });

  const roomManager = new RoomManager(
    {
      emitHostState: (socketId, state) => {
        io.to(socketId).emit('room:host_state', state);
      },
      emitPlayerState: (socketId, state) => {
        io.to(socketId).emit('room:player_state', state);
      },
      emitPitchTick: (roomCode, state) => {
        io.to(`room:${roomCode}`).emit('pitch:timer_tick', state);
      },
      emitDebateTick: (roomCode, state) => {
        io.to(`room:${roomCode}`).emit('debate:timer_tick', state);
      },
      emitReaction: (roomCode, reaction) => {
        io.to(`room:${roomCode}`).emit('pitch:reaction', reaction);
      },
    },
    { botDelayMs: options?.botDelayMs },
  );

  /** Shared command router used by BOTH Socket.IO and the HTTP JSON-RPC fallback. */
  const dispatch = (event: string, p: Record<string, unknown>, callerId: string): Record<string, unknown> => {
    const roomCode = String(p.roomCode ?? '');
    if (HOST_EVENTS.has(event) && !roomManager.authorizeHost(roomCode, callerId, p.hostToken as string | undefined)) {
      return { ok: false, error: 'HOST_ONLY' };
    }
    switch (event) {
      case 'host:create_room':
        return { ok: true, ...roomManager.createRoom(callerId) };
      case 'host:reconnect':
        if (!roomCode) return { ok: false, error: 'ROOM_REQUIRED' };
        return p.hostToken
          ? roomManager.reconnectHost(roomCode, String(p.hostToken), callerId)
          : roomManager.attachHostReadOnlyOrTakeover(roomCode, callerId);
      case 'host:restore_room':
        return roomManager.restoreRoomFromCheckpoint(
          String(p.hostToken ?? ''),
          String(p.checkpoint ?? ''),
          callerId,
        );
      case 'host:add_demo_bots':
        return roomManager.addDemoBots(roomCode, Number(p.count ?? 5));
      case 'host:kick_player':
        return roomManager.kickPlayer(roomCode, String(p.playerId ?? ''));
      case 'host:set_pitch_duration':
        return roomManager.setPitchDuration(roomCode, Number(p.seconds ?? 120) as PitchDurationOption);
      case 'host:advance_phase':
        return roomManager.advancePhase(roomCode);
      case 'host:pitch_control':
        return roomManager.controlPitch(p as unknown as PitchControlPayload);
      case 'host:draw_vc_question':
        return roomManager.drawVcQuestion(roomCode, Boolean(p.clear));
      case 'host:debate_control':
        return roomManager.controlDebate(p as unknown as DebateControlPayload);
      case 'host:play_again':
        return roomManager.playAgain(roomCode);
      case 'player:join':
        return roomManager.joinPlayer(roomCode, String(p.name ?? ''), callerId);
      case 'player:reconnect':
        return roomManager.reconnectPlayer(roomCode, String(p.playerToken ?? ''), callerId);
      case 'player:submit_startup':
        return roomManager.submitStartup(
          roomCode,
          callerId,
          p as { name: string; tagline?: string; sector?: SectorId; logoDataUrl: string },
        );
      case 'player:submit_brand_ranking':
        return roomManager.submitBrandRanking(roomCode, callerId, (p.orderedStartupIds as string[]) ?? []);
      case 'player:submit_guesses':
        return roomManager.submitGuesses(roomCode, callerId, (p.guesses as Record<string, string>) ?? {});
      case 'player:send_reaction':
        return roomManager.sendReaction(roomCode, callerId, p.reaction as ReactionType);
      case 'player:submit_pitch_ranking':
        return roomManager.submitPitchRanking(roomCode, callerId, (p.orderedStartupIds as string[]) ?? []);
      case 'player:submit_debate_stance':
        return roomManager.submitDebateStance(roomCode, callerId, {
          kind: p.kind as DebateStanceKind,
          targetPlayerId: p.targetPlayerId ? String(p.targetPlayerId) : undefined,
        });
      case 'player:submit_ceo_vote':
        return roomManager.submitCeoVote(roomCode, callerId, String(p.candidatePlayerId ?? ''));
      default:
        return { ok: false, error: 'UNKNOWN_EVENT' };
    }
  };

  // Ultra-fast health check registered BEFORE body parsing so Render probes never queue behind uploads
  app.get(['/api/health', '/healthz'], (_req, res) => {
    const rssMb = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
    res.json({
      ok: true,
      service: 'bridge-of-angels',
      rooms: roomManager.roomCount,
      sockets: io.engine.clientsCount,
      rssMb,
      uptimeSec: Math.round(process.uptime()),
      timestamp: Date.now(),
    });
  });

  // Render uptime best practice: log CF-Ray ID on slow or failing API requests for traceability
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    const cfRay = String(req.headers['cf-ray'] ?? '');
    res.on('finish', () => {
      const ms = Date.now() - start;
      if (res.statusCode >= 500 || ms >= 400) {
        const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
        console.warn(
          `[Bridge of Angels] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms, rss=${rssMb}MB${cfRay ? `, cf-ray=${cfRay}` : ''})`,
        );
      }
    });
    next();
  });

  // Serve binary startup logos as immutable cached images instead of re-sending base64 in every broadcast
  app.get('/api/rooms/:code/logos/:startupId', (req, res) => {
    const logo = roomManager.getStartupLogo(req.params.code, req.params.startupId);
    if (!logo) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', logo.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.send(logo.data);
  });

  // Zero-DB host checkpoint export (AES-256-GCM + gzip, keyed by hostToken)
  app.get('/api/rooms/:code/checkpoint', (req, res) => {
    const hostToken = String(req.header('x-host-token') || req.query.hostToken || '');
    const out = roomManager.exportEncryptedCheckpoint(req.params.code, hostToken);
    if (!out.ok) {
      res.status(out.error === 'ROOM_NOT_FOUND' ? 404 : 401).json(out);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(out);
  });

  // Zero-DB host checkpoint restore (larger body limit for up to 15 binary startup logos)
  app.post('/api/rooms/restore', express.json({ limit: '4mb' }), (req, res) => {
    const { hostToken, checkpoint, clientId } = (req.body ?? {}) as {
      hostToken?: string;
      checkpoint?: string;
      clientId?: string;
    };
    const cid = String(clientId || `http_${Math.random().toString(36).slice(2, 10)}`);
    const out = roomManager.restoreRoomFromCheckpoint(
      String(hostToken ?? ''),
      String(checkpoint ?? ''),
      cid,
    );
    if (!out.ok) {
      res.status(out.error === 'INVALID_HOST_TOKEN' ? 401 : 400).json(out);
      return;
    }
    res.json({ ...out, state: roomManager.getRoomHostView(out.roomCode) });
  });

  app.use(express.json({ limit: '1.5mb' }));

  app.get('/api/rooms/:code', (req, res) => {
    const view = roomManager.getRoomHostView(req.params.code);
    if (!view) {
      res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
      return;
    }
    res.json({ ok: true, roomCode: view.roomCode, phase: view.phase, players: view.totalPlayers });
  });

  app.get('/api/rooms/:code/host-state', (req, res) => {
    const view = roomManager.getRoomHostView(req.params.code);
    if (!view) {
      res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
      return;
    }
    res.json({ ok: true, state: view });
  });

  app.get('/api/rooms/:code/player-state', (req, res) => {
    const token = String(req.query.token ?? '');
    const view = roomManager.getPlayerViewByToken(req.params.code, token);
    if (!view) {
      res.status(404).json({ ok: false, error: 'PLAYER_NOT_FOUND' });
      return;
    }
    res.json({ ok: true, state: view });
  });

  // HTTP JSON-RPC fallback for corporate/preview proxies that block WebSocket & long-polling
  app.post('/api/rpc', (req, res) => {
    const { event, payload, clientId } = (req.body ?? {}) as {
      event?: string;
      payload?: Record<string, unknown>;
      clientId?: string;
    };
    const cid = String(clientId || `http_${Math.random().toString(36).slice(2, 10)}`);
    const p = payload ?? {};
    const ev = String(event ?? '');
    const out = dispatch(ev, p, cid);

    if (!out.ok) {
      res.status(ev && out.error === 'UNKNOWN_EVENT' ? 400 : 200).json(out);
      return;
    }
    const roomCode = String(out.roomCode ?? p.roomCode ?? '');
    if (ev.startsWith('host:')) {
      res.json({ ...out, state: roomManager.getRoomHostView(roomCode) });
      return;
    }
    const token = String(out.playerToken ?? p.playerToken ?? cid);
    res.json({ ...out, state: roomManager.getPlayerViewByToken(roomCode, token) });
  });

  io.on('connection', (socket) => {
    const bind = (event: string, joinsRoom = false) => {
      socket.on(event, (...args: unknown[]) => {
        const ack = (typeof args[args.length - 1] === 'function' ? args.pop() : undefined) as Ack | undefined;
        const payload = (args[0] && typeof args[0] === 'object' ? args[0] : {}) as Record<string, unknown>;
        const res = dispatch(event, payload, socket.id);
        if (joinsRoom && res.ok && res.roomCode) {
          void socket.join(`room:${String(res.roomCode)}`);
        }
        ack?.(res);
      });
    };

    bind('host:create_room', true);
    bind('host:reconnect', true);
    bind('host:restore_room', true);
    bind('player:join', true);
    bind('player:reconnect', true);
    for (const ev of HOST_EVENTS) bind(ev);
    bind('player:submit_startup');
    bind('player:submit_brand_ranking');
    bind('player:submit_guesses');
    bind('player:send_reaction');
    bind('player:submit_pitch_ranking');
    bind('player:submit_debate_stance');
    bind('player:submit_ceo_vote');

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  // Production: serve the built SPA from the same port (static + SPA fallback for /host, /play, /sim)
  const shouldServeStatic = options?.serveStatic ?? process.env.NODE_ENV === 'production';
  if (shouldServeStatic) {
    const candidateDistDirs = [
      path.resolve(__dirname, '../../dist'),
      path.resolve(__dirname, '../dist'),
      path.resolve(process.cwd(), 'dist'),
    ];
    const distDir = candidateDistDirs.find((dir) => fs.existsSync(path.join(dir, 'index.html')));
    if (distDir) {
      const indexHtmlTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
      app.use(express.static(distDir, { index: false, maxAge: '1h' }));
      app.get('/{*splat}', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
          next();
          return;
        }
        const host = req.get('host');
        const proto = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : req.protocol;
        const origin = host ? `${proto}://${host}` : '';
        const html = origin
          ? indexHtmlTemplate
              .replaceAll('content="/og-card.png"', `content="${origin}/og-card.png"`)
              .replace('</head>', `    <meta property="og:url" content="${origin}${req.path}" />\n  </head>`)
          : indexHtmlTemplate;
        res.setHeader('Cache-Control', 'no-cache');
        res.type('html').send(html);
      });
    } else {
      console.warn('[Bridge of Angels] dist/ not found — run `npm run build` first.');
    }
  }

  return {
    app,
    httpServer,
    io,
    roomManager,
    close: async () => {
      roomManager.destroy();
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await new Promise<void>((resolve) => {
        if (httpServer.listening) {
          httpServer.close(() => resolve());
        } else {
          resolve();
        }
      });
    },
  };
}

/**
 * Dev mode: mount Vite as Express middleware so the whole app (SPA + HMR + API + Socket.IO)
 * lives on ONE port (default 3000). No proxy, no port mismatch.
 */
async function attachViteDevMiddleware(instance: AppServerInstance): Promise<void> {
  const { createServer } = await import('vite');
  const root = path.resolve(__dirname, '..');
  const vite = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    appType: 'custom',
    server: { middlewareMode: true, hmr: { server: instance.httpServer } },
  });
  instance.app.use(vite.middlewares);
  instance.app.get('/{*splat}', async (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    try {
      const template = fs.readFileSync(path.join(root, 'index.html'), 'utf-8');
      const html = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    } catch (err) {
      vite.ssrFixStacktrace(err as Error);
      next(err);
    }
  });
}

// Start standalone server only when executed directly
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT ?? 3000);
  const instance = createAppServer({ serveStatic: isProd });

  const boot = async () => {
    if (!isProd) {
      await attachViteDevMiddleware(instance);
    }
    instance.httpServer.listen(port, '0.0.0.0', () => {
      console.log(
        `[Bridge of Angels] ${isProd ? 'production' : 'development'} server → http://localhost:${port}  (/, /host, /play, /sim)`,
      );
    });
  };

  const shutdown = (signal: string) => {
    console.log(`[Bridge of Angels] ${signal} received — closing gracefully`);
    void instance.close().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  void boot();
}
