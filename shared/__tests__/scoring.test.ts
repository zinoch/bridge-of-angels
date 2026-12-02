import { describe, expect, it } from 'vitest';
import {
  allocateCapTableTenths,
  computeBoardCapTable,
  computeCeoElection,
  computeConsensusAccuracy,
  computeGuessHighlights,
  computeGuessLeaderboard,
  computeMentorAndAuditor,
  computeStartupBordaScores,
  computeStartupLeaderboard,
  resolveGovernanceArchetype,
  type ScoringPlayerInput,
} from '../scoring.js';
import type { StartupInternal } from '../types.js';

function makePlayers(n: number): ScoringPlayerInput[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Angel ${i + 1}`,
    isBot: i > 0,
    joinedOrder: i + 1,
  }));
}

function makeStartups(players: ScoringPlayerInput[]): StartupInternal[] {
  return players.map((p, i) => ({
    id: `s${i + 1}`,
    founderId: p.id,
    name: `Venture ${i + 1}`,
    tagline: `Tagline ${i + 1}`,
    sector: 'ai',
    logoDataUrl: 'data:image/svg+xml,<svg/>',
    createdAt: 1000 + i,
  }));
}

describe('Cap Table Math Engine (allocateCapTableTenths)', () => {
  it('sums to EXACTLY 1000 tenths (100.0%) and caps max share <= 50.0% for EVERY N from 3 to 15', () => {
    for (let n = 3; n <= 15; n++) {
      const distributions: number[][] = [
        // Extreme skew: #1 gets 100, everyone else gets 0
        [100, ...Array(n - 1).fill(0)],
        // All tied at 50
        Array(n).fill(50),
        // All zeros
        Array(n).fill(0),
        // All 100s
        Array(n).fill(100),
        // Linear descending
        Array.from({ length: n }, (_, i) => Math.round(((n - 1 - i) / (n - 1)) * 100)),
        // Top-heavy two-leader distribution
        [98.4, 96.2, ...Array.from({ length: n - 2 }, (_, i) => Math.max(5, 45 - i * 4))],
      ];

      for (const scores of distributions) {
        const tenths = allocateCapTableTenths(scores);
        expect(tenths).toHaveLength(n);

        // Exact integer sum === 1000 (100.0%)
        const total = tenths.reduce((acc, v) => acc + v, 0);
        expect(total).toBe(1000);

        // Exact decimal sum check
        const decimalSum = tenths.map((t) => t / 10).reduce((acc, v) => acc + v, 0);
        expect(decimalSum.toFixed(1)).toBe('100.0');

        // Anti-monopoly: no single member > 50.0% (500 tenths)
        const maxShare = Math.max(...tenths);
        expect(maxShare).toBeLessThanOrEqual(500);

        // Meaningful floor: everyone >= 1.0% (10 tenths)
        const minShare = Math.min(...tenths);
        expect(minShare).toBeGreaterThanOrEqual(10);

        // Monotonic non-increasing along board rank
        for (let i = 1; i < n; i++) {
          expect(tenths[i]).toBeLessThanOrEqual(tenths[i - 1]);
        }
      }
    }
  });

  it('prevents dictatorship even in N=3 extreme skew [100, 0, 0]', () => {
    const tenths = allocateCapTableTenths([100, 0, 0]);
    expect(tenths.reduce((a, b) => a + b, 0)).toBe(1000);
    expect(tenths[0]).toBeLessThanOrEqual(500);
    expect(tenths[0]).toBeGreaterThan(tenths[1]);
    expect(tenths[1]).toBeGreaterThanOrEqual(tenths[2]);
  });
});

describe('Self-Vote Exclusion & Startup Borda Scoring', () => {
  it('strictly filters out a player ranking their own startup', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);

    // p1 tries to cheat by putting own startup s1 at #1
    const ballots: Record<string, string[]> = {
      p1: ['s1', 's2', 's3', 's4'], // s1 must be ignored -> valid ballot is [s2, s3, s4]
      p2: ['s3', 's4', 's1'],
      p3: ['s2', 's4', 's1'],
      p4: ['s2', 's3', 's1'],
    };

    const res = computeStartupBordaScores(startups, ballots);

    // s1 was ranked last (0 pts) by p2, p3, p4 and p1's self-vote was excluded!
    expect(res.scoresByStartupId.s1).toBe(0);
    expect(res.firstPlaceVotesByStartupId.s1).toBe(0);

    // s2 got #1 from p1 (after stripping s1), p3, p4 -> 3 x 100 / 3 = 100
    expect(res.scoresByStartupId.s2).toBe(100);
    expect(res.firstPlaceVotesByStartupId.s2).toBe(3);
  });

  it('omits founderId and founderName during blind phase leaderboard', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);
    const ballots: Record<string, string[]> = {
      p1: ['s2', 's3', 's4'],
      p2: ['s1', 's3', 's4'],
      p3: ['s2', 's1', 's4'],
      p4: ['s2', 's3', 's1'],
    };

    const blindBoard = computeStartupLeaderboard(startups, players, ballots, {}, false);
    for (const row of blindBoard) {
      expect(row.founderId).toBeUndefined();
      expect(row.founderName).toBeUndefined();
    }

    const revealedBoard = computeStartupLeaderboard(startups, players, ballots, ballots, true);
    for (const row of revealedBoard) {
      expect(row.founderId).toBeTruthy();
      expect(row.founderName).toBeTruthy();
    }
  });
});

describe('Consensus Accuracy, Due Diligence & Full Board Cap Table', () => {
  it('computes 100% accuracy when matching market consensus and 0% when completely inverted', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);
    const consensusScores = { s1: 90, s2: 70, s3: 40, s4: 10 };

    // p1 excludes s1, ranks [s2, s3, s4] -> perfect match
    expect(computeConsensusAccuracy('p1', ['s2', 's3', 's4'], startups, consensusScores)).toBe(100);
    // p1 completely inverted [s4, s3, s2] -> 0%
    expect(computeConsensusAccuracy('p1', ['s4', 's3', 's2'], startups, consensusScores)).toBe(0);
  });

  it('excludes own startup from Due Diligence guess scoring', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);
    const guesses: Record<string, Record<string, string>> = {
      p1: { s1: 'p1', s2: 'p2', s3: 'p3', s4: 'p4' }, // 3/3 non-own correct
      p2: { s1: 'p1', s3: 'p4', s4: 'p3' }, // 1/3 correct
      p3: { s1: 'p2', s2: 'p1', s4: 'p1' }, // 0/3 correct
      p4: { s1: 'p1', s2: 'p2', s3: 'p1' }, // 2/3 correct
    };

    const board = computeGuessLeaderboard(players, startups, guesses);
    expect(board[0].playerId).toBe('p1');
    expect(board[0].correctCount).toBe(3);
    expect(board[0].totalTargets).toBe(3);
    expect(board[0].accuracyPercent).toBe(100);
    expect(board[3].playerId).toBe('p3');
    expect(board[3].accuracyPercent).toBe(0);
  });

  it('produces exact 100.0% Cap Table across full game simulation for N=3..15', () => {
    for (let n = 3; n <= 15; n++) {
      const players = makePlayers(n);
      const startups = makeStartups(players);

      const brandBallots: Record<string, string[]> = {};
      const pitchBallots: Record<string, string[]> = {};
      const guesses: Record<string, Record<string, string>> = {};

      for (let i = 0; i < n; i++) {
        const pid = players[i].id;
        const others = startups.filter((s) => s.founderId !== pid).map((s) => s.id);
        // Deterministic varied rankings
        brandBallots[pid] = i % 2 === 0 ? [...others] : [...others].reverse();
        pitchBallots[pid] = [...others];
        guesses[pid] = {};
        for (const st of startups) {
          if (st.founderId === pid) continue;
          // Higher-index players guess fewer correctly
          guesses[pid][st.id] = i === 0 ? st.founderId : players[(i + 1) % n].id;
        }
      }

      const capTable = computeBoardCapTable(
        players,
        startups,
        brandBallots,
        guesses,
        pitchBallots,
        startups[0].founderId,
      );

      expect(capTable).toHaveLength(n);
      expect(capTable.filter((c) => c.isChairman)).toHaveLength(1);
      expect(capTable[0].isChairman).toBe(true);
      expect(capTable.reduce((acc, c) => acc + c.equityTenths, 0)).toBe(1000);
      expect(Math.max(...capTable.map((c) => c.equityTenths))).toBeLessThanOrEqual(500);
    }
  });
});

describe('CEO Equity-Weighted Election, Chairman Casting Vote & Governance Archetypes', () => {
  it('breaks exact equity ties using the Chairman casting vote', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);
    // Construct a 4-player Cap Table where p1(30%) + p4(20%) = 50.0% vs p2(25%) + p3(25%) = 50.0%
    const capTable = [
      {
        playerId: 'p1',
        playerName: 'Angel 1',
        isBot: false,
        boardRank: 1,
        isChairman: true,
        isFounder: false,
        brandAccuracy: 90,
        guessAccuracy: 100,
        pitchAccuracy: 90,
        visionScore: 94,
        equityTenths: 300,
        equityPercent: 30.0,
      },
      {
        playerId: 'p2',
        playerName: 'Angel 2',
        isBot: true,
        boardRank: 2,
        isChairman: false,
        isFounder: true,
        brandAccuracy: 70,
        guessAccuracy: 70,
        pitchAccuracy: 70,
        visionScore: 70,
        equityTenths: 250,
        equityPercent: 25.0,
      },
      {
        playerId: 'p3',
        playerName: 'Angel 3',
        isBot: true,
        boardRank: 3,
        isChairman: false,
        isFounder: false,
        brandAccuracy: 60,
        guessAccuracy: 60,
        pitchAccuracy: 60,
        visionScore: 60,
        equityTenths: 250,
        equityPercent: 25.0,
      },
      {
        playerId: 'p4',
        playerName: 'Angel 4',
        isBot: true,
        boardRank: 4,
        isChairman: false,
        isFounder: false,
        brandAccuracy: 40,
        guessAccuracy: 40,
        pitchAccuracy: 40,
        visionScore: 40,
        equityTenths: 200,
        equityPercent: 20.0,
      },
    ];

    const winningStartup = {
      startupId: startups[1].id,
      name: 'MannaFlow',
      tagline: 'Grace in motion',
      sector: 'community' as const,
      logoDataUrl: 'data:image/svg+xml,<svg/>',
      founderId: 'p2',
      founderName: 'Angel 2',
      brandScore: 90,
      pitchScore: 95,
      totalScore: 185,
      brandFirstPlaceVotes: 2,
      pitchFirstPlaceVotes: 3,
      brandRank: 1,
      pitchRank: 1,
      overallRank: 1,
    };

    // Exact 50.0% vs 50.0% tie: Chairman (p1) votes for p3 (external CEO), p4 votes for p3 -> 50.0%
    // Founder (p2) + p3 vote for p2 -> 50.0%
    const ceoVotes: Record<string, string> = {
      p1: 'p3',
      p4: 'p3',
      p2: 'p2',
      p3: 'p2',
    };

    const outcome = computeCeoElection(players, capTable, ceoVotes, winningStartup, [winningStartup]);
    expect(outcome.tieBrokenByChairman).toBe(true);
    expect(outcome.ceoId).toBe('p3');
    expect(outcome.founderId).toBe('p2');
    expect(outcome.chairmanId).toBe('p1');
    expect(outcome.archetype).toBe('ERIC_SCHMIDT_PLAY');
  });

  it('resolves all 4 Silicon Valley Governance Archetypes accurately', () => {
    expect(resolveGovernanceArchetype('p1', 'p1', 'p1')).toBe('TRIPLE_CROWN_MONOPOLY');
    expect(resolveGovernanceArchetype('p1', 'p2', 'p1')).toBe('FOUNDER_LED_UNICORN');
    expect(resolveGovernanceArchetype('p1', 'p2', 'p2')).toBe('ACTIVIST_BOARDROOM_TAKEOVER');
    expect(resolveGovernanceArchetype('p1', 'p2', 'p3')).toBe('ERIC_SCHMIDT_PLAY');
  });

  it('selects Mentor (highest score to CEO) and Auditor (lowest score to CEO) excluding Chairman & CEO, breaking ties by highest Board rank', () => {
    const players = makePlayers(6);
    const startups = makeStartups(players);
    // p1 = Chairman (rank 1), p2 = Original Founder (rank 2), p3 = Elected CEO (rank 3),
    // p4 (rank 4), p5 (rank 5), p6 (rank 6)
    const capTable = [
      { playerId: 'p1', playerName: 'Angel 1', isBot: false, boardRank: 1, isChairman: true, isFounder: false, brandAccuracy: 95, guessAccuracy: 95, pitchAccuracy: 95, visionScore: 95, equityTenths: 250, equityPercent: 25.0 },
      { playerId: 'p2', playerName: 'Angel 2', isBot: true, boardRank: 2, isChairman: false, isFounder: true, brandAccuracy: 85, guessAccuracy: 85, pitchAccuracy: 85, visionScore: 85, equityTenths: 200, equityPercent: 20.0 },
      { playerId: 'p3', playerName: 'Angel 3', isBot: true, boardRank: 3, isChairman: false, isFounder: false, brandAccuracy: 75, guessAccuracy: 75, pitchAccuracy: 75, visionScore: 75, equityTenths: 180, equityPercent: 18.0 },
      { playerId: 'p4', playerName: 'Angel 4', isBot: true, boardRank: 4, isChairman: false, isFounder: false, brandAccuracy: 65, guessAccuracy: 65, pitchAccuracy: 65, visionScore: 65, equityTenths: 150, equityPercent: 15.0 },
      { playerId: 'p5', playerName: 'Angel 5', isBot: true, boardRank: 5, isChairman: false, isFounder: false, brandAccuracy: 55, guessAccuracy: 55, pitchAccuracy: 55, visionScore: 55, equityTenths: 120, equityPercent: 12.0 },
      { playerId: 'p6', playerName: 'Angel 6', isBot: true, boardRank: 6, isChairman: false, isFounder: false, brandAccuracy: 45, guessAccuracy: 45, pitchAccuracy: 45, visionScore: 45, equityTenths: 100, equityPercent: 10.0 },
    ];

    // Target CEO is p3 (startup s3):
    // - p1 (Chairman) ranks s3 #1 in both (200pts) -> MUST BE EXCLUDED because Chairman!
    // - p2 (Original Founder, rank 2) AND p4 (rank 4) BOTH rank s3 #1 in both (200pts) -> tie-break by Board rank -> p2 (Founder) becomes Mentor!
    // - p5 (rank 5) AND p6 (rank 6) BOTH rank s3 LAST in both (0pts) -> tie-break by highest Board rank -> p5 (rank 5) becomes Auditor!
    const brandBallots: Record<string, string[]> = {
      p1: ['s3', 's2', 's4', 's5', 's6'],
      p2: ['s3', 's1', 's4', 's5', 's6'],
      p3: ['s2', 's1', 's4', 's5', 's6'],
      p4: ['s3', 's2', 's1', 's5', 's6'],
      p5: ['s2', 's1', 's4', 's6', 's3'],
      p6: ['s2', 's1', 's4', 's5', 's3'],
    };
    const pitchBallots: Record<string, string[]> = {
      p1: ['s3', 's2', 's4', 's5', 's6'],
      p2: ['s3', 's1', 's4', 's5', 's6'],
      p3: ['s2', 's1', 's4', 's5', 's6'],
      p4: ['s3', 's2', 's1', 's5', 's6'],
      p5: ['s2', 's1', 's4', 's6', 's3'],
      p6: ['s2', 's1', 's4', 's5', 's3'],
    };

    const { mentor, auditor } = computeMentorAndAuditor(
      capTable,
      'p3', // CEO
      'p1', // Chairman
      'p2', // Original Founder (eligible!)
      startups,
      brandBallots,
      pitchBallots,
    );

    expect(mentor).not.toBeNull();
    expect(mentor!.playerId).toBe('p2'); // Founder CAN be Mentor; Chairman p1 excluded; p2 beats p4 on Board rank
    expect(mentor!.isFounder).toBe(true);
    expect(mentor!.scoreGivenToCeo).toBe(200);

    expect(auditor).not.toBeNull();
    expect(auditor!.playerId).toBe('p5'); // Tied at 0 with p6 -> higher Board rank (#5 vs #6) wins Auditor
    expect(auditor!.scoreGivenToCeo).toBe(0);
    expect(auditor!.playerId).not.toBe('p1');
    expect(auditor!.playerId).not.toBe('p3');
  });

  it('computes Due Diligence ice-breaker highlights (Stealth Master, Open Book, Funniest Mix-Up)', () => {
    const players = makePlayers(4);
    const startups = makeStartups(players);
    // s1 (p1): nobody guesses correctly -> everyone thinks it belongs to p2 (3 wrong votes!)
    // s2 (p2): everyone guesses correctly (3/3)
    const guesses: Record<string, Record<string, string>> = {
      p1: { s2: 'p2', s3: 'p3', s4: 'p4' },
      p2: { s1: 'p2', s3: 'p4', s4: 'p3' },
      p3: { s1: 'p2', s2: 'p2', s4: 'p4' },
      p4: { s1: 'p2', s2: 'p2', s3: 'p3' },
    };

    const hl = computeGuessHighlights(players, startups, guesses);
    expect(hl.masterOfDisguise?.startupId).toBe('s1');
    expect(hl.masterOfDisguise?.correctGuessCount).toBe(0);
    expect(hl.masterOfDisguise?.totalGuessers).toBe(3);

    expect(hl.mostTransparent?.startupId).toBe('s2');
    expect(hl.mostTransparent?.correctGuessCount).toBe(3);
    expect(hl.mostTransparent?.totalGuessers).toBe(3);

    expect(hl.funniestMixup).toEqual({
      startupName: 'Venture 1',
      ownerLabel: 'Angel 1',
      mistakenForName: 'Angel 2',
      votesCount: 3,
    });
  });
});
