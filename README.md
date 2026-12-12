# Bridge of Angels

> **Silicon Valley Jackbox-Style Real-Time Multiplayer Startup Party Game** (3–15 players, best with 5+ · Zero external DB, API, or media assets · Single-port full-stack server).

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

# 3. Full 12-phase Socket.IO E2E + security + crash-recovery tests
npm run test:e2e

# 4. Full verification (typecheck + all 18 Vitest tests + client/server production builds)
npm run verify

# 5. Playwright behavioral accessibility & mobile regression check (run after build)
npm run test:a11y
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

---

## License, Attribution & Disclaimers

- **Independent Non-Commercial Personal Project**: Created independently by **Jin Ho Chung** (`@zinoch`) on personal time using personal equipment as a free-to-play, non-commercial personal portfolio and community party game (no payments, subscriptions, sponsorships, or advertisements; not affiliated with any employer or commercial entity).

### Dual License (Code vs. Content)

| Scope | Files / Examples | License | Commercial Use |
|---|---|---|---|
| **Source Code** | `server/`, `src/`, `shared/scoring.ts`, `shared/types.ts`, `scripts/`, configs | [**MIT License**](LICENSE) | Permitted (with copyright & license notice) |
| **Game Content & Branding** | `shared/i18n.ts`, `shared/partyPrompts.ts`, `README.md`, custom SVG artwork, procedural music compositions | [**CC BY-NC-SA 4.0**](LICENSE-CONTENT) | Non-commercial & ShareAlike (permission required for commercial resale/merch) |
| **Third-Party Fonts & Libraries** | Pretendard & JetBrains Mono (SIL OFL 1.1), npm packages (MIT/ISC/Apache-2.0) | [**THIRD_PARTY_NOTICES.md**](THIRD_PARTY_NOTICES.md) | Excluded from author license; governed by each upstream license |

- **Streaming, Video & Social Promotion Welcome**: Despite the `NC`/`SA` clauses in CC BY-NC-SA 4.0, streamers, content creators, and community members are **explicitly welcome** to record, stream, review, screenshot, and share gameplay or promotional posts (including monetized YouTube/Twitch videos, LinkedIn posts, and blogs) with credit to `Bridge of Angels` / `Jin Ho Chung (@zinoch)`. See [`LICENSE-CONTENT`](LICENSE-CONTENT) for details.
- **Trademarks & References**: Mentioned company or personal names are used strictly as historical/parody references and belong to their respective owners; no affiliation or endorsement is implied.
- **Privacy (Zero-DB)**: Player nicknames and hand-drawn logos are kept strictly in ephemeral server memory (plus optional AES-256-GCM encrypted host browser backup for crash recovery) and automatically expire after 2 hours of inactivity.

