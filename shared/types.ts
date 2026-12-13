export type Locale = 'ko' | 'en';

export type GamePhase =
  | 'LOBBY'
  | 'BRANDING'
  | 'BRAND_RANKING'
  | 'BRAND_RESULTS'
  | 'GUESS_CREATOR'
  | 'GUESS_RESULTS'
  | 'PITCHING'
  | 'PITCH_RANKING'
  | 'BOARD_REVEAL'
  | 'BOARD_DEBATE'
  | 'CEO_VOTE'
  | 'FINAL_RESULTS';

export const GAME_PHASE_ORDER: readonly GamePhase[] = [
  'LOBBY',
  'BRANDING',
  'BRAND_RANKING',
  'BRAND_RESULTS',
  'GUESS_CREATOR',
  'GUESS_RESULTS',
  'PITCHING',
  'PITCH_RANKING',
  'BOARD_REVEAL',
  'BOARD_DEBATE',
  'CEO_VOTE',
  'FINAL_RESULTS',
] as const;

export type SectorId =
  | 'ai'
  | 'fintech'
  | 'climate'
  | 'health'
  | 'community'
  | 'consumer'
  | 'enterprise'
  | 'edtech';

export const SECTORS: readonly SectorId[] = [
  'ai',
  'fintech',
  'climate',
  'health',
  'community',
  'consumer',
  'enterprise',
  'edtech',
] as const;

export type PitchReactionType = '10x' | 'unicorn' | 'termsheet' | 'pivot';
export type DebateReactionType = 'agree' | 'popcorn' | 'coup' | 'conflict';
export type ReactionType = PitchReactionType | DebateReactionType;

export const PITCH_REACTIONS: readonly PitchReactionType[] = [
  '10x',
  'unicorn',
  'termsheet',
  'pivot',
] as const;

export const DEBATE_REACTIONS: readonly DebateReactionType[] = [
  'agree',
  'popcorn',
  'coup',
  'conflict',
] as const;

export type DebateStanceKind = 'back_founder' | 'self_run' | 'nominate' | 'veto';

export const DEBATE_STANCE_KINDS: readonly DebateStanceKind[] = [
  'back_founder',
  'self_run',
  'nominate',
  'veto',
] as const;

export type PitchDurationOption = 60 | 90 | 120 | 180;

export const PITCH_DURATION_OPTIONS: readonly PitchDurationOption[] = [60, 90, 120, 180] as const;

export type GovernanceArchetype =
  | 'TRIPLE_CROWN_MONOPOLY'
  | 'FOUNDER_LED_UNICORN'
  | 'ACTIVIST_BOARDROOM_TAKEOVER'
  | 'ERIC_SCHMIDT_PLAY';

export interface PlayerSummary {
  id: string;
  name: string;
  connected: boolean;
  isBot: boolean;
  joinedOrder: number;
  avatarColor: string;
  hasSubmitted: boolean;
}

export interface StartupInternal {
  id: string;
  founderId: string;
  name: string;
  tagline: string;
  sector: SectorId;
  logoDataUrl: string;
  createdAt: number;
}

/**
 * Projected startup sent to clients.
 * Before GUESS_RESULTS, founderId and founderName are strictly omitted (undefined).
 */
export interface StartupView {
  id: string;
  name: string;
  tagline: string;
  sector: SectorId;
  logoDataUrl: string;
  isOwn?: boolean;
  founderId?: string;
  founderName?: string;
}

export interface StartupScoreEntry {
  startupId: string;
  name: string;
  tagline: string;
  sector: SectorId;
  logoDataUrl: string;
  founderId?: string;
  founderName?: string;
  brandScore: number; // 0 - 100 rounded to 1 decimal
  pitchScore: number; // 0 - 100 rounded to 1 decimal
  totalScore: number; // 0 - 200 rounded to 1 decimal
  brandFirstPlaceVotes: number;
  pitchFirstPlaceVotes: number;
  brandRank: number;
  pitchRank: number;
  overallRank: number;
}

export interface GuessLeaderboardEntry {
  playerId: string;
  playerName: string;
  correctCount: number;
  totalTargets: number;
  accuracyPercent: number; // 0 - 100 rounded to 1 decimal
  rank: number;
}

export interface CapTableEntry {
  playerId: string;
  playerName: string;
  isBot: boolean;
  boardRank: number; // 1 = Chairman of the Board
  isChairman: boolean;
  isFounder: boolean;
  brandAccuracy: number; // 0 - 100 (40% weight)
  guessAccuracy: number; // 0 - 100 (40% weight)
  pitchAccuracy: number; // 0 - 100 (20% weight)
  visionScore: number; // 0 - 100 composite
  equityTenths: number; // Integer tenths of a percent; sum === 1000, max <= 500
  equityPercent: number; // equityTenths / 10 (exact 1 decimal place)
}

export interface CeoTallyEntry {
  candidateId: string;
  candidateName: string;
  isFounder: boolean;
  isChairman: boolean;
  votesTenths: number;
  votesPercent: number;
  voterCount: number;
  voters: Array<{
    voterId: string;
    voterName: string;
    equityPercent: number;
    isChairman: boolean;
  }>;
}

export interface SpecialRoleAssignment {
  playerId: string;
  playerName: string;
  boardRank: number;
  equityPercent: number;
  scoreGivenToCeo: number; // Combined Brand (0..100) + Pitch (0..100) = 0..200
  brandScoreGiven: number; // 0..100
  pitchScoreGiven: number; // 0..100
  isFounder: boolean;
}

export interface RoundAwardWinner {
  startupId: string;
  startupName: string;
  founderId: string;
  founderName: string;
  score: number;
  logoDataUrl: string;
}

export interface FinalOutcome {
  winningStartup: StartupScoreEntry & { founderId: string; founderName: string };
  founderId: string;
  founderName: string;
  chairmanId: string;
  chairmanName: string;
  ceoId: string;
  ceoName: string;
  mentor: SpecialRoleAssignment | null;
  auditor: SpecialRoleAssignment | null;
  brandWinner: RoundAwardWinner | null;
  pitchWinner: RoundAwardWinner | null;
  archetype: GovernanceArchetype;
  tieBrokenByChairman: boolean;
  ceoTally: CeoTallyEntry[];
  capTable: CapTableEntry[];
  startupRankings: Array<StartupScoreEntry & { founderId: string; founderName: string }>;
}

export interface PitchTimerState {
  currentIndex: number;
  totalDecks: number;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  currentStartupId: string | null;
}

export interface DebateTimerState {
  currentIndex: number;
  totalSpeakers: number;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  currentSpeakerId: string | null;
  speakerOrder: string[];
}

export interface DebateStanceEntry {
  speakerId: string;
  speakerName: string;
  equityPercent: number;
  kind: DebateStanceKind;
  targetPlayerId?: string;
  targetPlayerName?: string;
  timestamp: number;
}

export interface GuessHighlights {
  masterOfDisguise: {
    startupId: string;
    startupName: string;
    ownerLabel: string;
    correctGuessCount: number;
    totalGuessers: number;
  } | null;
  mostTransparent: {
    startupId: string;
    startupName: string;
    ownerLabel: string;
    correctGuessCount: number;
    totalGuessers: number;
  } | null;
  funniestMixup: {
    startupName: string;
    ownerLabel: string;
    mistakenForName: string;
    votesCount: number;
  } | null;
}

export interface VcQuestionView {
  ko: string;
  en: string;
}

export interface PitchReactionEvent {
  id: string;
  playerName: string;
  reaction: ReactionType;
  timestamp: number;
}

export interface HostRoomView {
  roomCode: string;
  phase: GamePhase;
  roundNumber: number;
  pitchDurationSeconds: PitchDurationOption;
  players: PlayerSummary[];
  submittedCount: number;
  totalPlayers: number;
  startups: StartupView[];
  brandLeaderboard: StartupScoreEntry[];
  guessLeaderboard: GuessLeaderboardEntry[];
  guessHighlights: GuessHighlights | null;
  pitchTimer: PitchTimerState;
  activeVcQuestion: VcQuestionView | null;
  capTable: CapTableEntry[];
  winningStartup: (StartupScoreEntry & { founderId: string; founderName: string }) | null;
  debateTimer: DebateTimerState;
  debateStances: Record<string, DebateStanceEntry>;
  ceoVotesCastTenths: number;
  ceoVotesCastPercent: number;
  ceoVotedCount: number;
  finalOutcome: FinalOutcome | null;
  /** Last ~6s of Demo Day or Board Debate reactions (lets HTTP-fallback hosts render toasts too). */
  recentReactions: PitchReactionEvent[];
}

export interface PlayerRoomView {
  roomCode: string;
  phase: GamePhase;
  roundNumber: number;
  playerId: string;
  playerName: string;
  players: PlayerSummary[];
  submittedCount: number;
  totalPlayers: number;
  hasSubmitted: boolean;
  startups: StartupView[];
  ownStartup: StartupView | null;
  brandLeaderboard: StartupScoreEntry[];
  guessLeaderboard: GuessLeaderboardEntry[];
  guessHighlights: GuessHighlights | null;
  pitchTimer: PitchTimerState;
  currentPitchStartup: StartupView | null;
  isMyTurnToPitch: boolean;
  activeVcQuestion: VcQuestionView | null;
  myCapTableEntry: CapTableEntry | null;
  capTable: CapTableEntry[];
  winningStartup: (StartupScoreEntry & { founderId: string; founderName: string }) | null;
  debateTimer: DebateTimerState;
  currentDebateSpeaker: CapTableEntry | null;
  isMyTurnToDebate: boolean;
  debateStances: Record<string, DebateStanceEntry>;
  myCeoVoteCandidateId: string | null;
  ceoVotesCastPercent: number;
  finalOutcome: FinalOutcome | null;
}

export interface PitchControlPayload {
  roomCode: string;
  action: 'start' | 'pause' | 'reset' | 'adjust' | 'set_duration' | 'goto' | 'next' | 'prev';
  deltaSeconds?: number;
  durationSeconds?: PitchDurationOption;
  index?: number;
}

export interface DebateControlPayload {
  roomCode: string;
  action: 'start' | 'pause' | 'reset' | 'adjust' | 'goto' | 'next' | 'prev';
  deltaSeconds?: number;
  index?: number;
}
