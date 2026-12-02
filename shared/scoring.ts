import type {
  CapTableEntry,
  CeoTallyEntry,
  FinalOutcome,
  GovernanceArchetype,
  GuessHighlights,
  GuessLeaderboardEntry,
  SpecialRoleAssignment,
  StartupInternal,
  StartupScoreEntry,
} from './types.js';

export interface ScoringPlayerInput {
  id: string;
  name: string;
  isBot: boolean;
  joinedOrder: number;
}

/**
 * Round to 1 decimal place cleanly.
 */
export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Normalize a single player's strict ranking ballot into Borda points (0..100).
 * Self-vote exclusion is strictly enforced: the player's own startup is filtered out
 * even if erroneously included in raw input.
 */
export function computeStartupBordaScores(
  startups: readonly StartupInternal[],
  ballots: Readonly<Record<string, readonly string[]>>,
): {
  scoresByStartupId: Record<string, number>;
  firstPlaceVotesByStartupId: Record<string, number>;
  consensusOrder: string[];
} {
  const startupMap = new Map<string, StartupInternal>();
  for (const s of startups) {
    startupMap.set(s.id, s);
  }

  const totals = new Map<string, number>();
  const counts = new Map<string, number>();
  const firstPlaces = new Map<string, number>();
  for (const s of startups) {
    totals.set(s.id, 0);
    counts.set(s.id, 0);
    firstPlaces.set(s.id, 0);
  }

  for (const [voterId, rawOrder] of Object.entries(ballots)) {
    // Filter out invalid IDs, duplicates, and voter's own startup (anti-self-vote)
    const seen = new Set<string>();
    const validOrder: string[] = [];
    for (const sid of rawOrder) {
      if (seen.has(sid)) continue;
      const st = startupMap.get(sid);
      if (!st) continue;
      if (st.founderId === voterId) continue; // strict self-vote exclusion
      seen.add(sid);
      validOrder.push(sid);
    }

    const m = validOrder.length;
    if (m === 0) continue;

    for (let r = 0; r < m; r++) {
      const sid = validOrder[r];
      const pts = m === 1 ? 100 : (100 * (m - 1 - r)) / (m - 1);
      totals.set(sid, (totals.get(sid) ?? 0) + pts);
      counts.set(sid, (counts.get(sid) ?? 0) + 1);
      if (r === 0) {
        firstPlaces.set(sid, (firstPlaces.get(sid) ?? 0) + 1);
      }
    }
  }

  const scoresByStartupId: Record<string, number> = {};
  const firstPlaceVotesByStartupId: Record<string, number> = {};
  for (const s of startups) {
    const cnt = counts.get(s.id) ?? 0;
    const avg = cnt > 0 ? (totals.get(s.id) ?? 0) / cnt : 0;
    scoresByStartupId[s.id] = round1(avg);
    firstPlaceVotesByStartupId[s.id] = firstPlaces.get(s.id) ?? 0;
  }

  const consensusOrder = [...startups]
    .sort((a, b) => {
      const diff = scoresByStartupId[b.id] - scoresByStartupId[a.id];
      if (Math.abs(diff) > 1e-9) return diff;
      const fpDiff = firstPlaceVotesByStartupId[b.id] - firstPlaceVotesByStartupId[a.id];
      if (fpDiff !== 0) return fpDiff;
      return a.id.localeCompare(b.id);
    })
    .map((s) => s.id);

  return { scoresByStartupId, firstPlaceVotesByStartupId, consensusOrder };
}

/**
 * Compute normalized pairwise concordance (Kendall-tau style agreement mapped to 0..100)
 * between a single player's ballot and the market consensus scores.
 * Tied startups in consensus are treated neutrally (concordant either way).
 */
export function computeConsensusAccuracy(
  voterId: string,
  ballot: readonly string[] | undefined,
  startups: readonly StartupInternal[],
  consensusScores: Readonly<Record<string, number>>,
): number {
  if (!ballot || ballot.length === 0) return 0;

  const startupMap = new Map(startups.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const validBallot: string[] = [];
  for (const sid of ballot) {
    if (seen.has(sid)) continue;
    const st = startupMap.get(sid);
    if (!st || st.founderId === voterId) continue;
    seen.add(sid);
    validBallot.push(sid);
  }

  const m = validBallot.length;
  if (m < 2) {
    return m === 1 ? 100 : 0;
  }

  let totalPairs = 0;
  let concordant = 0;

  for (let i = 0; i < m; i++) {
    for (let j = i + 1; j < m; j++) {
      totalPairs++;
      const scoreI = consensusScores[validBallot[i]] ?? 0;
      const scoreJ = consensusScores[validBallot[j]] ?? 0;
      // Player ranked validBallot[i] ahead of validBallot[j].
      if (scoreI > scoreJ) {
        concordant += 1;
      } else if (Math.abs(scoreI - scoreJ) < 1e-9) {
        // Consensus tie: either ordering is consistent with market consensus
        concordant += 1;
      }
    }
  }

  if (totalPairs === 0) return 100;
  return round1((concordant / totalPairs) * 100);
}

/**
 * Compute Due Diligence (creator guess) leaderboard.
 * Own startup is always excluded from target set.
 */
export function computeGuessLeaderboard(
  players: readonly ScoringPlayerInput[],
  startups: readonly StartupInternal[],
  guessesByPlayer: Readonly<Record<string, Readonly<Record<string, string>>>>,
): GuessLeaderboardEntry[] {
  const entries: GuessLeaderboardEntry[] = players.map((player) => {
    const targets = startups.filter((s) => s.founderId !== player.id);
    const totalTargets = targets.length;
    const playerGuesses = guessesByPlayer[player.id] ?? {};
    let correctCount = 0;
    for (const st of targets) {
      if (playerGuesses[st.id] === st.founderId) {
        correctCount++;
      }
    }
    const accuracyPercent = totalTargets > 0 ? round1((correctCount / totalTargets) * 100) : 0;
    return {
      playerId: player.id,
      playerName: player.name,
      correctCount,
      totalTargets,
      accuracyPercent,
      rank: 1,
    };
  });

  const orderMap = new Map(players.map((p) => [p.id, p.joinedOrder]));
  entries.sort((a, b) => {
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (b.accuracyPercent !== a.accuracyPercent) return b.accuracyPercent - a.accuracyPercent;
    return (orderMap.get(a.playerId) ?? 0) - (orderMap.get(b.playerId) ?? 0);
  });

  entries.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  return entries;
}

/**
 * Compute fun ice-breaking Due Diligence highlights once founders are unmasked:
 * - Master of Disguise (fewest people guessed this founder correctly)
 * - Most Transparent (most people spotted this founder)
 * - Funniest Mix-Up (most frequent wrong founder attribution)
 */
export function computeGuessHighlights(
  players: readonly ScoringPlayerInput[],
  startups: readonly StartupInternal[],
  guessesByPlayer: Readonly<Record<string, Readonly<Record<string, string>>>>,
): GuessHighlights {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const stats = startups.map((st) => {
    let correctGuessCount = 0;
    let totalGuessers = 0;
    const wrongCounts = new Map<string, number>();

    for (const player of players) {
      if (player.id === st.founderId) continue;
      const guessMap = guessesByPlayer[player.id];
      if (!guessMap) continue;
      const guessedId = guessMap[st.id];
      if (!guessedId) continue;
      totalGuessers += 1;
      if (guessedId === st.founderId) {
        correctGuessCount += 1;
      } else {
        wrongCounts.set(guessedId, (wrongCounts.get(guessedId) ?? 0) + 1);
      }
    }

    return {
      startupId: st.id,
      startupName: st.name,
      ownerLabel: playerMap.get(st.founderId)?.name ?? 'Unknown',
      correctGuessCount,
      totalGuessers,
      wrongCounts,
    };
  });

  const withGuessers = stats.filter((s) => s.totalGuessers > 0);
  if (withGuessers.length === 0) {
    return { masterOfDisguise: null, mostTransparent: null, funniestMixup: null };
  }

  // Fewest correct guesses (lowest ratio, then fewest count)
  const sortedStealth = [...withGuessers].sort((a, b) => {
    const ratioDiff = a.correctGuessCount / a.totalGuessers - b.correctGuessCount / b.totalGuessers;
    if (Math.abs(ratioDiff) > 1e-9) return ratioDiff;
    if (a.correctGuessCount !== b.correctGuessCount) return a.correctGuessCount - b.correctGuessCount;
    return a.startupId.localeCompare(b.startupId);
  });
  const stealthPick = sortedStealth[0];

  // Most correct guesses (excluding stealthPick when multiple startups exist)
  const transparentPool =
    withGuessers.length > 1
      ? withGuessers.filter((s) => s.startupId !== stealthPick.startupId)
      : withGuessers;
  const sortedTransparent = [...transparentPool].sort((a, b) => {
    const ratioDiff = b.correctGuessCount / b.totalGuessers - a.correctGuessCount / a.totalGuessers;
    if (Math.abs(ratioDiff) > 1e-9) return ratioDiff;
    if (b.correctGuessCount !== a.correctGuessCount) return b.correctGuessCount - a.correctGuessCount;
    return a.startupId.localeCompare(b.startupId);
  });
  const transparentPick =
    sortedTransparent[0] && sortedTransparent[0].correctGuessCount > 0 ? sortedTransparent[0] : null;

  // Funniest mix-up: most frequent wrong (startup -> mistaken player) attribution
  let funniestMixup: GuessHighlights['funniestMixup'] = null;
  for (const st of withGuessers) {
    for (const [mistakenId, count] of st.wrongCounts.entries()) {
      if (count <= 0) continue;
      if (!funniestMixup || count > funniestMixup.votesCount) {
        funniestMixup = {
          startupName: st.startupName,
          ownerLabel: st.ownerLabel,
          mistakenForName: playerMap.get(mistakenId)?.name ?? 'Unknown',
          votesCount: count,
        };
      }
    }
  }

  return {
    masterOfDisguise: {
      startupId: stealthPick.startupId,
      startupName: stealthPick.startupName,
      ownerLabel: stealthPick.ownerLabel,
      correctGuessCount: stealthPick.correctGuessCount,
      totalGuessers: stealthPick.totalGuessers,
    },
    mostTransparent: transparentPick
      ? {
          startupId: transparentPick.startupId,
          startupName: transparentPick.startupName,
          ownerLabel: transparentPick.ownerLabel,
          correctGuessCount: transparentPick.correctGuessCount,
          totalGuessers: transparentPick.totalGuessers,
        }
      : null,
    funniestMixup,
  };
}

/**
 * Compute full startup rankings combining Brand (0-100) + Pitch (0-100) = Total (0-200).
 * If includeFounders is false, founderId and founderName are omitted (strict blind safety).
 */
export function computeStartupLeaderboard(
  startups: readonly StartupInternal[],
  players: readonly ScoringPlayerInput[],
  brandBallots: Readonly<Record<string, readonly string[]>>,
  pitchBallots: Readonly<Record<string, readonly string[]>>,
  includeFounders: boolean,
): StartupScoreEntry[] {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const brand = computeStartupBordaScores(startups, brandBallots);
  const pitch = computeStartupBordaScores(startups, pitchBallots);

  const brandRankMap = new Map<string, number>();
  brand.consensusOrder.forEach((sid, idx) => brandRankMap.set(sid, idx + 1));

  const pitchRankMap = new Map<string, number>();
  pitch.consensusOrder.forEach((sid, idx) => pitchRankMap.set(sid, idx + 1));

  const rows: StartupScoreEntry[] = startups.map((st) => {
    const brandScore = brand.scoresByStartupId[st.id] ?? 0;
    const pitchScore = pitch.scoresByStartupId[st.id] ?? 0;
    const totalScore = round1(brandScore + pitchScore);
    const founder = playerMap.get(st.founderId);

    const base: StartupScoreEntry = {
      startupId: st.id,
      name: st.name,
      tagline: st.tagline,
      sector: st.sector,
      logoDataUrl: st.logoDataUrl,
      brandScore,
      pitchScore,
      totalScore,
      brandFirstPlaceVotes: brand.firstPlaceVotesByStartupId[st.id] ?? 0,
      pitchFirstPlaceVotes: pitch.firstPlaceVotesByStartupId[st.id] ?? 0,
      brandRank: brandRankMap.get(st.id) ?? startups.length,
      pitchRank: pitchRankMap.get(st.id) ?? startups.length,
      overallRank: 1,
    };

    if (includeFounders) {
      base.founderId = st.founderId;
      base.founderName = founder?.name ?? 'Unknown';
    }
    return base;
  });

  rows.sort((a, b) => {
    const totalDiff = b.totalScore - a.totalScore;
    if (Math.abs(totalDiff) > 1e-9) return totalDiff;
    const pitchDiff = b.pitchScore - a.pitchScore;
    if (Math.abs(pitchDiff) > 1e-9) return pitchDiff;
    const brandDiff = b.brandScore - a.brandScore;
    if (Math.abs(brandDiff) > 1e-9) return brandDiff;
    if (b.pitchFirstPlaceVotes !== a.pitchFirstPlaceVotes) {
      return b.pitchFirstPlaceVotes - a.pitchFirstPlaceVotes;
    }
    return a.startupId.localeCompare(b.startupId);
  });

  rows.forEach((row, idx) => {
    row.overallRank = idx + 1;
  });

  return rows;
}

/**
 * Pure integer-tenth Cap Table allocator:
 * - Total sum is ALWAYS strictly 1000 tenths (100.0%).
 * - No single member ever exceeds 500 tenths (50.0%) for N >= 2.
 * - Minimum floor of 10 tenths (1.0%) per member (when N <= 100).
 * - Preserves non-increasing order with respect to board rank.
 */
export function allocateCapTableTenths(sortedVisionScores: readonly number[]): number[] {
  const n = sortedVisionScores.length;
  if (n === 0) return [];
  if (n === 1) return [1000];

  const TOTAL = 1000;
  const CAP = 500; // strict <= 50.0% anti-monopoly cap
  const FLOOR = n <= 50 ? 10 : 1; // 1.0% floor for realistic party sizes (3..15)

  // Compute smooth rank + vision-score weights (non-increasing along sorted order)
  const rawWeights: number[] = sortedVisionScores.map((score, idx) => {
    const clampedScore = Math.max(0, Math.min(100, score));
    const rankFactor = n > 1 ? Math.pow((n - 1 - idx) / (n - 1), 1.35) : 1;
    return 1.0 + 0.55 * (clampedScore / 100) + 1.15 * rankFactor;
  });

  // Enforce non-increasing rawWeights so rank order is never inverted by minor score noise
  for (let i = 1; i < n; i++) {
    if (rawWeights[i] > rawWeights[i - 1]) {
      rawWeights[i] = rawWeights[i - 1];
    }
  }

  // Water-filling projection onto simplex { sum = TOTAL, FLOOR <= x_i <= CAP }
  const fixed = new Array<number | null>(n).fill(null);
  let remainingTotal = TOTAL;

  while (true) {
    let freeWeightSum = 0;
    for (let i = 0; i < n; i++) {
      if (fixed[i] === null) freeWeightSum += rawWeights[i];
    }

    if (freeWeightSum <= 0) break;

    let changed = false;
    for (let i = 0; i < n; i++) {
      if (fixed[i] !== null) continue;
      const share = (remainingTotal * rawWeights[i]) / freeWeightSum;
      if (share > CAP) {
        fixed[i] = CAP;
        remainingTotal -= CAP;
        changed = true;
      } else if (share < FLOOR) {
        fixed[i] = FLOOR;
        remainingTotal -= FLOOR;
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Exact real-valued targets
  let freeWeightSum = 0;
  for (let i = 0; i < n; i++) {
    if (fixed[i] === null) freeWeightSum += rawWeights[i];
  }

  const exactShares = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    if (fixed[i] !== null) {
      exactShares[i] = fixed[i] as number;
    } else {
      exactShares[i] = freeWeightSum > 0 ? (remainingTotal * rawWeights[i]) / freeWeightSum : remainingTotal / n;
    }
  }

  // Largest-remainder (Hamilton) integer rounding within [FLOOR, CAP]
  const tenths = exactShares.map((s) => Math.max(FLOOR, Math.min(CAP, Math.floor(s + 1e-9))));
  let currentSum = tenths.reduce((acc, v) => acc + v, 0);

  if (currentSum < TOTAL) {
    const remainders = exactShares
      .map((s, idx) => ({ idx, rem: s - tenths[idx] }))
      .sort((a, b) => {
        if (Math.abs(b.rem - a.rem) > 1e-12) return b.rem - a.rem;
        return a.idx - b.idx; // favor higher board rank on exact tie
      });

    let deficit = TOTAL - currentSum;
    let guard = 0;
    while (deficit > 0 && guard < TOTAL * 2) {
      guard++;
      for (const item of remainders) {
        if (deficit <= 0) break;
        if (tenths[item.idx] < CAP) {
          tenths[item.idx] += 1;
          deficit -= 1;
        }
      }
    }
  } else if (currentSum > TOTAL) {
    const remainders = exactShares
      .map((s, idx) => ({ idx, rem: s - tenths[idx] }))
      .sort((a, b) => {
        if (Math.abs(a.rem - b.rem) > 1e-12) return a.rem - b.rem;
        return b.idx - a.idx;
      });

    let excess = currentSum - TOTAL;
    let guard = 0;
    while (excess > 0 && guard < TOTAL * 2) {
      guard++;
      for (const item of remainders) {
        if (excess <= 0) break;
        if (tenths[item.idx] > FLOOR) {
          tenths[item.idx] -= 1;
          excess -= 1;
        }
      }
    }
  }

  // Final monotonicity sweep (swap 1-tenth increments upward if Hamilton rounding created a 0.1% inversion)
  let swapped = true;
  while (swapped) {
    swapped = false;
    for (let i = 0; i < n - 1; i++) {
      if (tenths[i] < tenths[i + 1]) {
        const tmp = tenths[i];
        tenths[i] = tenths[i + 1];
        tenths[i + 1] = tmp;
        swapped = true;
      }
    }
  }

  return tenths;
}

/**
 * Compute Board Cap Table combining:
 * - Brand market consensus accuracy (40%)
 * - Founder due diligence accuracy (40%)
 * - Pitch market consensus accuracy (20%)
 */
export function computeBoardCapTable(
  players: readonly ScoringPlayerInput[],
  startups: readonly StartupInternal[],
  brandBallots: Readonly<Record<string, readonly string[]>>,
  guessesByPlayer: Readonly<Record<string, Readonly<Record<string, string>>>>,
  pitchBallots: Readonly<Record<string, readonly string[]>>,
  founderId: string,
): CapTableEntry[] {
  const brand = computeStartupBordaScores(startups, brandBallots);
  const pitch = computeStartupBordaScores(startups, pitchBallots);
  const guessBoard = computeGuessLeaderboard(players, startups, guessesByPlayer);
  const guessMap = new Map(guessBoard.map((g) => [g.playerId, g.accuracyPercent]));

  const scored = players.map((player) => {
    const brandAccuracy = computeConsensusAccuracy(
      player.id,
      brandBallots[player.id],
      startups,
      brand.scoresByStartupId,
    );
    const guessAccuracy = guessMap.get(player.id) ?? 0;
    const pitchAccuracy = computeConsensusAccuracy(
      player.id,
      pitchBallots[player.id],
      startups,
      pitch.scoresByStartupId,
    );
    const visionScore = round1(0.4 * brandAccuracy + 0.4 * guessAccuracy + 0.2 * pitchAccuracy);

    return {
      player,
      brandAccuracy,
      guessAccuracy,
      pitchAccuracy,
      visionScore,
    };
  });

  scored.sort((a, b) => {
    if (Math.abs(b.visionScore - a.visionScore) > 1e-9) return b.visionScore - a.visionScore;
    if (Math.abs(b.guessAccuracy - a.guessAccuracy) > 1e-9) return b.guessAccuracy - a.guessAccuracy;
    if (Math.abs(b.brandAccuracy - a.brandAccuracy) > 1e-9) return b.brandAccuracy - a.brandAccuracy;
    if (Math.abs(b.pitchAccuracy - a.pitchAccuracy) > 1e-9) return b.pitchAccuracy - a.pitchAccuracy;
    return a.player.joinedOrder - b.player.joinedOrder;
  });

  const tenths = allocateCapTableTenths(scored.map((s) => s.visionScore));

  return scored.map((item, idx) => ({
    playerId: item.player.id,
    playerName: item.player.name,
    isBot: item.player.isBot,
    boardRank: idx + 1,
    isChairman: idx === 0,
    isFounder: item.player.id === founderId,
    brandAccuracy: item.brandAccuracy,
    guessAccuracy: item.guessAccuracy,
    pitchAccuracy: item.pitchAccuracy,
    visionScore: item.visionScore,
    equityTenths: tenths[idx],
    equityPercent: tenths[idx] / 10,
  }));
}

/**
 * Determine the Silicon Valley Governance Ending Archetype.
 */
export function resolveGovernanceArchetype(
  founderId: string,
  chairmanId: string,
  ceoId: string,
): GovernanceArchetype {
  if (founderId === chairmanId && ceoId === founderId) {
    return 'TRIPLE_CROWN_MONOPOLY';
  }
  if (ceoId === founderId) {
    return 'FOUNDER_LED_UNICORN';
  }
  if (ceoId === chairmanId) {
    return 'ACTIVIST_BOARDROOM_TAKEOVER';
  }
  return 'ERIC_SCHMIDT_PLAY';
}

/**
 * Normalized 0..100 score that a single voter's strict ranking ballot gave to a target startup.
 * Excludes the voter's own startup if present.
 */
export function computeBallotScoreForStartup(
  ballot: readonly string[] | undefined,
  targetStartupId: string,
  ownStartupId?: string | null,
): number {
  if (!ballot || ballot.length === 0) return 0;
  const clean: string[] = [];
  const seen = new Set<string>();
  for (const sid of ballot) {
    if (ownStartupId && sid === ownStartupId) continue;
    if (seen.has(sid)) continue;
    seen.add(sid);
    clean.push(sid);
  }
  const idx = clean.indexOf(targetStartupId);
  if (idx === -1) return 0;
  if (clean.length <= 1) return 100;
  return round1(((clean.length - 1 - idx) / (clean.length - 1)) * 100);
}

/**
 * Resolve Mentor & Auditor after the CEO is elected:
 * - Eligible pool: strictly excludes the Board Chairman AND the elected CEO themselves
 *   (the Original Founder and all other Board members ARE eligible).
 * - Mentor: highest combined Brand+Pitch score given to the CEO's startup;
 *   tie-break by highest Board rank (smallest boardRank).
 * - Auditor (감사/오딧): lowest combined Brand+Pitch score given to the CEO's startup
 *   (excluding the Mentor when ≥2 eligible exist); tie-break by highest Board rank.
 */
export function computeMentorAndAuditor(
  capTable: readonly CapTableEntry[],
  ceoId: string,
  chairmanId: string,
  founderId: string,
  startups: readonly StartupInternal[],
  brandBallots: Readonly<Record<string, readonly string[]>>,
  pitchBallots: Readonly<Record<string, readonly string[]>>,
): { mentor: SpecialRoleAssignment | null; auditor: SpecialRoleAssignment | null } {
  const ceoStartup = startups.find((s) => s.founderId === ceoId) ?? null;
  const ownStartupByFounder = new Map(startups.map((s) => [s.founderId, s.id]));

  const eligible: SpecialRoleAssignment[] = capTable
    .filter((c) => c.playerId !== chairmanId && c.playerId !== ceoId)
    .map((c) => {
      const ownId = ownStartupByFounder.get(c.playerId) ?? null;
      const brandScoreGiven = ceoStartup
        ? computeBallotScoreForStartup(brandBallots[c.playerId], ceoStartup.id, ownId)
        : 0;
      const pitchScoreGiven = ceoStartup
        ? computeBallotScoreForStartup(pitchBallots[c.playerId], ceoStartup.id, ownId)
        : 0;
      return {
        playerId: c.playerId,
        playerName: c.playerName,
        boardRank: c.boardRank,
        equityPercent: c.equityPercent,
        scoreGivenToCeo: round1(brandScoreGiven + pitchScoreGiven),
        brandScoreGiven,
        pitchScoreGiven,
        isFounder: c.playerId === founderId,
      };
    });

  if (eligible.length === 0) {
    return { mentor: null, auditor: null };
  }

  const byMentorOrder = [...eligible].sort((a, b) => {
    if (Math.abs(b.scoreGivenToCeo - a.scoreGivenToCeo) > 1e-9) {
      return b.scoreGivenToCeo - a.scoreGivenToCeo;
    }
    return a.boardRank - b.boardRank;
  });
  const mentor = byMentorOrder[0];

  const remaining = eligible.filter((e) => e.playerId !== mentor.playerId);
  if (remaining.length === 0) {
    return { mentor, auditor: null };
  }

  const byAuditorOrder = [...remaining].sort((a, b) => {
    if (Math.abs(a.scoreGivenToCeo - b.scoreGivenToCeo) > 1e-9) {
      return a.scoreGivenToCeo - b.scoreGivenToCeo;
    }
    // Tied for lowest score -> highest Board voting rank wins Auditor seat
    return a.boardRank - b.boardRank;
  });
  const auditor = byAuditorOrder[0];

  return { mentor, auditor };
}

/**
 * Tally equity-weighted Board votes for CEO, applying the Chairman's casting vote on exact ties,
 * and determine Mentor & Auditor roles based on scores given to the elected CEO.
 */
export function computeCeoElection(
  players: readonly ScoringPlayerInput[],
  capTable: readonly CapTableEntry[],
  ceoVotes: Readonly<Record<string, string>>,
  winningStartup: StartupScoreEntry & { founderId: string; founderName: string },
  startupRankings: Array<StartupScoreEntry & { founderId: string; founderName: string }>,
  ballotContext?: {
    startups: readonly StartupInternal[];
    brandBallots: Readonly<Record<string, readonly string[]>>;
    pitchBallots: Readonly<Record<string, readonly string[]>>;
  },
): FinalOutcome {
  const capMap = new Map(capTable.map((c) => [c.playerId, c]));
  const chairman = capTable.find((c) => c.isChairman) ?? capTable[0];
  const founderId = winningStartup.founderId;
  const founderName = winningStartup.founderName;
  const chairmanId = chairman.playerId;
  const chairmanName = chairman.playerName;

  const tallyMap = new Map<string, CeoTallyEntry>();
  for (const p of players) {
    tallyMap.set(p.id, {
      candidateId: p.id,
      candidateName: p.name,
      isFounder: p.id === founderId,
      isChairman: p.id === chairmanId,
      votesTenths: 0,
      votesPercent: 0,
      voterCount: 0,
      voters: [],
    });
  }

  for (const [voterId, candidateId] of Object.entries(ceoVotes)) {
    const voterCap = capMap.get(voterId);
    const candidateTally = tallyMap.get(candidateId);
    if (!voterCap || !candidateTally) continue;
    candidateTally.votesTenths += voterCap.equityTenths;
    candidateTally.votesPercent = round1(candidateTally.votesTenths / 10);
    candidateTally.voterCount += 1;
    candidateTally.voters.push({
      voterId,
      voterName: voterCap.playerName,
      equityPercent: voterCap.equityPercent,
      isChairman: voterCap.isChairman,
    });
  }

  // Sort voters inside each candidate card by equity descending
  for (const entry of tallyMap.values()) {
    entry.voters.sort((a, b) => b.equityPercent - a.equityPercent);
  }

  const ceoTally = [...tallyMap.values()].filter((t) => t.votesTenths > 0);
  // If somehow no votes were cast (force advance edge case), fall back to Founder
  if (ceoTally.length === 0) {
    const fallback = tallyMap.get(founderId) ?? [...tallyMap.values()][0];
    ceoTally.push(fallback);
  }

  const maxTenths = Math.max(...ceoTally.map((t) => t.votesTenths));
  const tiedLeaders = ceoTally.filter((t) => t.votesTenths === maxTenths);

  let tieBrokenByChairman = false;
  const chairmanChoice = ceoVotes[chairmanId];

  ceoTally.sort((a, b) => {
    if (b.votesTenths !== a.votesTenths) return b.votesTenths - a.votesTenths;
    // Chairman's casting vote on exact ties among leaders
    const aChair = a.candidateId === chairmanChoice ? 1 : 0;
    const bChair = b.candidateId === chairmanChoice ? 1 : 0;
    if (bChair !== aChair) return bChair - aChair;
    // Fallback deterministic tie-breaker: higher Board rank
    const aRank = capMap.get(a.candidateId)?.boardRank ?? 999;
    const bRank = capMap.get(b.candidateId)?.boardRank ?? 999;
    if (aRank !== bRank) return aRank - bRank;
    return a.candidateId.localeCompare(b.candidateId);
  });

  if (tiedLeaders.length > 1 && tiedLeaders.some((t) => t.candidateId === chairmanChoice)) {
    tieBrokenByChairman = true;
  }

  const winner = ceoTally[0];
  const archetype = resolveGovernanceArchetype(founderId, chairmanId, winner.candidateId);

  const { mentor, auditor } = computeMentorAndAuditor(
    capTable,
    winner.candidateId,
    chairmanId,
    founderId,
    ballotContext?.startups ?? [],
    ballotContext?.brandBallots ?? {},
    ballotContext?.pitchBallots ?? {},
  );

  const topBrand =
    startupRankings.find((s) => s.brandRank === 1) ??
    [...startupRankings].sort((a, b) => b.brandScore - a.brandScore)[0] ??
    null;
  const topPitch =
    startupRankings.find((s) => s.pitchRank === 1) ??
    [...startupRankings].sort((a, b) => b.pitchScore - a.pitchScore)[0] ??
    null;

  const brandWinner = topBrand
    ? {
        startupId: topBrand.startupId,
        startupName: topBrand.name,
        founderId: topBrand.founderId,
        founderName: topBrand.founderName,
        score: topBrand.brandScore,
        logoDataUrl: topBrand.logoDataUrl,
      }
    : null;

  const pitchWinner = topPitch
    ? {
        startupId: topPitch.startupId,
        startupName: topPitch.name,
        founderId: topPitch.founderId,
        founderName: topPitch.founderName,
        score: topPitch.pitchScore,
        logoDataUrl: topPitch.logoDataUrl,
      }
    : null;

  return {
    winningStartup,
    founderId,
    founderName,
    chairmanId,
    chairmanName,
    ceoId: winner.candidateId,
    ceoName: winner.candidateName,
    mentor,
    auditor,
    brandWinner,
    pitchWinner,
    archetype,
    tieBrokenByChairman,
    ceoTally,
    capTable: [...capTable],
    startupRankings,
  };
}
