# Bridge of Angels

> **Silicon Valley Jackbox-Style Real-Time Multiplayer Startup Party Game** (8–15 players · Zero external DB, API, or media assets · Single-port full-stack server).

Built for Bridgeway small groups and Silicon Valley community gatherings, **Bridge of Angels** turns any living room TV (`/host`) + personal smartphones (`/play`) into a live Sand Hill Road boardroom game show.

---

## Core Governance Twist

1. **Angel Investor (All Players)**: Spot winning brands, unmask stealth founders, and predict Demo Day winners to earn **Board Voting Equity**.
2. **Founder (0→1)**: Original creator of the `#1` combined Brand + Pitch startup. *(Being Founder does NOT automatically make you CEO!)*
3. **Board of Angels & Chairman (`100.0%` Cap Table)**: Exact `100.0%` integer-tenth equity split (`≤ 50.0%` anti-monopoly cap). Top overall vision becomes **Chairman of the Board** with the tie-breaking casting vote.
4. **`[Winning Brand] CEO`**: Elected by equity-weighted Board vote — producing one of 4 Silicon Valley governance endings:
   - **The Triple Crown Monopoly** (`Founder === Chairman === CEO`)
   - **Founder-Led Unicorn** (`CEO === Founder`)
   - **Activist Boardroom Takeover** (`CEO === Chairman`)
   - **The Eric Schmidt Play** (`CEO !== Founder && CEO !== Chairman`)

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

- **Title / Launchpad**: `http://localhost:3000/`
- **Main Boardroom Screen**: `http://localhost:3000/host`
- **Angel Investor Pass**: `http://localhost:3000/play`
- **Solo Boardroom Rehearsal**: `http://localhost:3000/sim`

---

## Production Build & Single-Port Start

```bash
npm run build
npm start
# Serves both React frontend (dist/) and Socket.IO backend on http://localhost:3000
```

---

## Automated Quality Verification

```bash
# 1. TypeScript type-check (client + server)
npm run typecheck

# 2. Pure TypeScript scoring & Cap Table unit tests (N=3..15 exact 100.0%, <=50.0% cap, self-vote exclusion, Chairman casting vote, 4 archetypes)
npm test

# 3. Full 11-phase Socket.IO E2E integration test (Host + multiple Phones + Demo Bots + reconnect)
npm run test:e2e
```

---

## One-Click Deployment Guides

Because room state is stored in-memory with real-time WebSocket/polling rooms, deploy as a **single instance with sticky sessions**.

### 1. Google Cloud Run (Recommended — Silicon Valley `us-west1`)

```bash
gcloud run deploy bridge-of-angels \
  --source . \
  --region us-west1 \
  --allow-unauthenticated \
  --port 3000 \
  --session-affinity \
  --max-instances 1 \
  --min-instances 0
```

### 2. Render (One-Click Blueprint)

1. Push this repository to GitHub.
2. Open Render Dashboard → **New +** → **Blueprint** → select this repo.
3. Render automatically reads `render.yaml` and builds the multi-stage `Dockerfile`.

### 3. Fly.io (`sjc` — San Jose, Silicon Valley)

```bash
fly launch --no-deploy
fly deploy
```

### 4. Local Docker Container

```bash
docker build -t bridge-of-angels .
docker run -p 3000:3000 bridge-of-angels
```
