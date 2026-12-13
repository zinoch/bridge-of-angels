import type {
  DebateStanceKind,
  GamePhase,
  GovernanceArchetype,
  Locale,
  ReactionType,
  SectorId,
} from './types.js';

export interface RoleCheatItem {
  key: 'angel' | 'founder' | 'board' | 'ceo';
  badge: string;
  title: string;
  subtitle: string;
  description: string;
}

export interface ArchetypeCopy {
  title: string;
  tagline: string;
  description: string;
  benchmark: string;
}

export interface Dictionary {
  appName: string;
  appSubtitle: string;
  tickerItems: string[];
  nav: {
    openHost: string;
    openHostDesc: string;
    joinPhone: string;
    joinPhoneDesc: string;
    openSim: string;
    openSimDesc: string;
    roomCodePlaceholder: string;
    enterRoom: string;
    backHome: string;
    soundOn: string;
    soundOff: string;
    bgmOn: string;
    bgmOff: string;
  };
  cheatSheetTitle: string;
  cheatSheetSubtitle: string;
  roles: RoleCheatItem[];
  sectors: Record<SectorId, string>;
  reactions: Record<ReactionType, { emoji: string; label: string }>;
  phases: Record<GamePhase, { short: string; title: string; subtitle: string; hostHint: string; phoneHint: string }>;
  lobby: {
    roomCodeLabel: string;
    scanToJoin: string;
    orVisit: string;
    pitchDuration: string;
    addDemoBots: string;
    startGame: string;
    needMinPlayers: string;
    angelsJoined: string;
    waitingForAngels: string;
    botBadge: string;
    reconnecting: string;
    yourName: string;
    namePlaceholder: string;
    joinTable: string;
    joinedLobby: string;
    waitingHostStart: string;
    kickPlayer: string;
  };
  branding: {
    stageTitle: string;
    incorporated: string;
    stealthNotice: string;
    startupName: string;
    startupNamePlaceholder: string;
    tagline: string;
    taglinePlaceholder: string;
    sector: string;
    drawLogo: string;
    brush: string;
    eraser: string;
    undo: string;
    clear: string;
    bgTint: string;
    inkColor: string;
    submitStartup: string;
    submittedTitle: string;
    submittedSub: string;
    advanceToRanking: string;
    needNameError: string;
    inspireBtn: string;
  };
  ranking: {
    brandTitle: string;
    pitchTitle: string;
    blindSubtitle: string;
    pitchSubtitle: string;
    ownExcludedNote: string;
    moveTop: string;
    moveUp: string;
    moveDown: string;
    submitBallot: string;
    ballotSubmitted: string;
    ballotsCast: string;
    revealResults: string;
    brandScoreLabel: string;
    pitchScoreLabel: string;
    totalScoreLabel: string;
    firstPlaceVotes: string;
    founderStillSecret: string;
    proceedToGuess: string;
  };
  guess: {
    title: string;
    subtitle: string;
    selectFounder: string;
    submitGuesses: string;
    submitted: string;
    unmaskFounders: string;
    unmaskedTitle: string;
    scoutLeaderboard: string;
    correctRatio: string;
    proceedToPitching: string;
    allMustMatch: string;
    noDuplicateHint: string;
    highlights: {
      masterOfDisguise: string;
      mostTransparent: string;
      funniestMixup: string;
      spottedRatio: (hits: number, total: number) => string;
      mixupDesc: (mistakenFor: string, count: number) => string;
    };
  };
  pitching: {
    stageBadge: string;
    upNext: string;
    deckProgress: string;
    start: string;
    pause: string;
    reset: string;
    prevDeck: string;
    nextDeck: string;
    proceedToPitchRanking: string;
    yourTurnTitle: string;
    yourTurnSub: string;
    liveReactions: string;
    nowPresenting: string;
    timeUp: string;
    thirtySecWarning: string;
    vcQuestionBtn: string;
    vcQuestionNext: string;
    vcQuestionClear: string;
    vcQuestionBadge: string;
  };
  board: {
    founderTitle: string;
    chairmanTitle: string;
    founderSub: string;
    chairmanSub: string;
    capTableTitle: string;
    capTableNote: string;
    votingPower: string;
    visionIndex: string;
    brandAcc: string;
    guessAcc: string;
    pitchAcc: string;
    openCeoVote: string;
    yourSeat: string;
    boardMember: string;
    castingVoteNote: string;
  };
  debate: {
    stageBadge: string;
    orderNote: string;
    nowSpeaking: string;
    yourTurnTitle: string;
    yourTurnSub: string;
    tenSecWarning: string;
    timeUp: string;
    prevSpeaker: string;
    nextSpeaker: string;
    proceedToCeoVote: string;
    promptGuideTitle: string;
    prompts: string[];
    stanceSectionTitle: string;
    stanceSectionSub: string;
    stanceSentBadge: string;
    chooseTargetPlaceholder: string;
    liveReactions: string;
    stanceLabels: Record<DebateStanceKind, { emoji: string; label: string }>;
    stanceHeadline: (kind: DebateStanceKind, speaker: string, target?: string) => string;
  };
  ceo: {
    voteTitle: string;
    voteSubtitle: string;
    equityExercised: string;
    chooseCandidate: string;
    castEquityVote: string;
    voteLocked: string;
    revealFinalPress: string;
    founderBadge: string;
    chairmanBadge: string;
    youBadge: string;
  };
  rewards: {
    eyebrow: string;
    title: string;
    subtitle: string;
    topThreeLabel: string;
    topThreeValue: string;
    mentorLabel: string;
    mentorValue: string;
    auditorLabel: string;
    auditorValue: string;
    mentorRule: string;
    auditorRule: string;
  };
  final: {
    pressReleaseHeader: string;
    seriesABanner: string;
    appointedCeo: (brand: string) => string;
    originalFounder: string;
    boardChairman: string;
    mentorTitle: string;
    mentorSub: (score: string, rank: number) => string;
    mentorGiftNote: string;
    auditorTitle: string;
    auditorSub: (score: string, rank: number) => string;
    auditorMissionNote: string;
    brandWinnerTitle: string;
    brandWinnerSub: string;
    pitchWinnerTitle: string;
    pitchWinnerSub: string;
    tieBreakNote: string;
    weightedTallyTitle: string;
    startupRankingsTitle: string;
    playAgain: string;
    downloadCardBtn: string;
    downloadingCard: string;
    downloadReportBtn: string;
    downloadingReport: string;
    archetypes: Record<GovernanceArchetype, ArchetypeCopy>;
  };
  sim: {
    title: string;
    tvPane: string;
    phonePane: string;
    autoLinked: string;
    addPlayerHint: string;
    resetSim: string;
    addBots: string;
    advanceNow: string;
    newGame: string;
    preparing: string;
    rehearsalBadge: string;
    mobileHint: string;
    mobileTabPhone: string;
    mobileTabHost: string;
    addBotsShort: string;
    advanceShort: string;
  };
  conn: {
    live: string;
    compat: string;
    connecting: string;
    offline: string;
  };
  hero: {
    eyebrow: string;
    lead: string;
    stepsTitle: string;
    steps: Array<{ title: string; desc: string }>;
    quickFlow: Array<{ num: string; label: string; tip: string }>;
    guideToggle: string;
    footer: string;
  };
  common: {
    forceAdvance: string;
    advance: string;
    waitingOthers: string;
    of: string;
    players: string;
    rankPrefix: string;
    pts: string;
    disconnected: string;
    reconnected: string;
    invalidRoom: string;
    errorGeneric: string;
  };
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  ko: {
    appName: '브릿지 오브 엔젤스',
    appSubtitle: '샌드힐 로드 스타트업 파티 게임',
    tickerItems: [],
    nav: {
      openHost: '메인 보드룸 스크린 열기',
      openHostDesc: '거실 TV · 프로젝터용 샌드힐 무대',
      joinPhone: '엔젤 투자자 패스 입장',
      joinPhoneDesc: '4자리 딜 코드로 내 투자 단말기 연결',
      openSim: '솔로 보드룸 리허설',
      openSimDesc: '혼자서도 호스트 무대와 엔젤 단말기를 동시에 시뮬레이션',
      roomCodePlaceholder: '딜 코드 4자리',
      enterRoom: '입장',
      backHome: '로비로',
      soundOn: '효과음',
      soundOff: '음소거',
      bgmOn: 'BGM',
      bgmOff: 'BGM 끔',
    },
    cheatSheetTitle: '보드룸의 네 가지 직함',
    cheatSheetSubtitle: '창업자라고 자동으로 CEO가 되지는 않습니다. 이사회가 최종 결정합니다.',
    roles: [
      {
        key: 'angel',
        badge: '참가자 전원',
        title: '엔젤 투자자',
        subtitle: '정확한 안목이 이사회 지분으로',
        description: '브랜드 감각과 파운더 추리력, 피치 안목이 높을수록 나중에 더 큰 이사회 의결권을 확보합니다.',
      },
      {
        key: 'founder',
        badge: '원조 창업자',
        title: '파운더 (0→1)',
        subtitle: '최종 선정 스타트업의 창립자',
        description: '브랜딩과 피치 합산 1위 스타트업을 만든 주인공입니다. 단, CEO 자리는 이사회 투표로 따로 선출됩니다.',
      },
      {
        key: 'board',
        badge: '의결권 100.0%',
        title: '이사회 · 의장',
        subtitle: 'CEO를 선임하는 주주 기구',
        description: '총 100.0% 지분(1인 최대 50.0% 제한)을 보유합니다. 종합 안목 1위가 의장이 되며 동률 시 캐스팅보트를 행사합니다.',
      },
      {
        key: 'ceo',
        badge: '최종 선임',
        title: '[선정 브랜드] CEO',
        subtitle: '지분 가중치 투표로 뽑힌 대표',
        description: '원조 창업자가 맡을 수도, 이사회 의장이 직접 등판할 수도, 제3의 전문경영인이 영입될 수도 있습니다.',
      },
    ],
    sectors: {
      ai: 'AI · 에이전트',
      fintech: '핀테크',
      climate: '클라이밋',
      health: '바이오 · 헬스',
      community: '커뮤니티',
      consumer: '컨슈머',
      enterprise: '엔터프라이즈',
      edtech: '에듀테크',
    },
    reactions: {
      '10x': { emoji: '🚀', label: '10x' },
      unicorn: { emoji: '🦄', label: '유니콘' },
      termsheet: { emoji: '💰', label: '텀시트' },
      pivot: { emoji: '🔥', label: '피벗각' },
      agree: { emoji: '👏', label: '동의' },
      popcorn: { emoji: '🍿', label: '팝콘각' },
      coup: { emoji: '🤨', label: '쿠데타각' },
      conflict: { emoji: '🚨', label: '이해충돌' },
    },
    phases: {
      LOBBY: {
        short: '체크인',
        title: '엔젤 펀딩 테이블 집합',
        subtitle: 'Deal Table Check-in · 스마트폰으로 QR을 스캔하거나 4자리 딜 코드로 입장하세요',
        hostHint: '엔젤 3명 이상이 착석하면 딜 테이블을 열 수 있습니다.',
        phoneHint: '보드룸 스크린에서 딜이 시작되면 단말기가 자동으로 전환됩니다.',
      },
      BRANDING: {
        short: '설립',
        title: '스텔스 스타트업 설립',
        subtitle: '당신의 0→1 아이디어를 법인으로 등록하세요',
        hostHint: '창업자 신원은 파운더 실사가 끝날 때까지 완벽한 스텔스로 유지됩니다.',
        phoneHint: '로고를 직접 그리고, 회사 이름과 한 줄 비전으로 법인을 등록하세요.',
      },
      BRAND_RANKING: {
        short: '밸류에이션',
        title: '블라인드 시드 밸류에이션',
        subtitle: '창업자를 가린 채 오직 브랜드와 로고의 잠재력만으로 순위를 매기세요',
        hostHint: '모든 엔젤의 순위표가 모여 블라인드 시장 가치가 결정됩니다.',
        phoneHint: '내 회사는 자동으로 제외됩니다. 가장 탐나는 브랜드부터 정렬하세요.',
      },
      BRAND_RESULTS: {
        short: '시드 결과',
        title: '시드 밸류에이션 발표',
        subtitle: '창업자는 아직 베일 속에 — 시장이 가장 탐낸 브랜드는 어디일까요?',
        hostHint: '다음은 파운더 실사입니다. 각 브랜드의 진짜 주인을 추리합니다.',
        phoneHint: '보드룸 스크린에서 블라인드 밸류에이션 순위를 확인하세요.',
      },
      GUESS_CREATOR: {
        short: '실사',
        title: '파운더 실사',
        subtitle: '이 브랜드 뒤에 숨은 진짜 창업자는 누구일까요?',
        hostHint: '실사 적중률은 이사회 의결권의 40%를 좌우합니다.',
        phoneHint: '내 회사를 제외한 모든 브랜드의 창업자를 지목하세요.',
      },
      GUESS_RESULTS: {
        short: '정체 공개',
        title: '스텔스 해제 · 파운더 공개',
        subtitle: '베일이 벗겨집니다. 방 안에서 가장 날카로운 실사 엔젤은 누구였을까요?',
        hostHint: '이제 각 파운더가 샌드힐 데모데이 무대에 오릅니다.',
        phoneHint: '보드룸 스크린에서 진짜 창업자와 실사 랭킹을 확인하세요.',
      },
      PITCHING: {
        short: '데모데이',
        title: '샌드힐 데모데이 피치장',
        subtitle: 'Sand Hill Demo Day Stage · 파운더 라이브 피치와 실시간 엔젤 리액션',
        hostHint: '타이머를 조절하며 모든 파운더의 피치를 진행하세요.',
        phoneHint: '피치를 들으며 🚀 10x · 🦄 유니콘 · 💰 텀시트 · 🔥 피벗각을 날려 주세요.',
      },
      PITCH_RANKING: {
        short: '투자 심사',
        title: '데모데이 최종 투자 심사',
        subtitle: '방금 들은 피치를 기준으로 최종 투자 순위를 매기세요',
        hostHint: '시드 밸류에이션(100) + 데모데이(100) 합산으로 선정 스타트업이 확정됩니다.',
        phoneHint: '피치 설득력 순으로 정렬하세요. 내 회사는 제외됩니다.',
      },
      BOARD_REVEAL: {
        short: '캡테이블',
        title: '이사회 소집 & 지분 확정',
        subtitle: 'Boardroom & Cap Table · 선정 스타트업의 파운더와 정확히 100.0%의 의결권이 확정되었습니다',
        hostHint: '투표 전, 이사회원 각자 30초씩 CEO 추천·변론 시간을 갖습니다.',
        phoneHint: '내 이사회 직함과 의결권 지분(%)을 확인하세요.',
      },
      BOARD_DEBATE: {
        short: '30초 변론',
        title: '이사회 30초 CEO 변론',
        subtitle: 'Boardroom 30s CEO Pitch · 누가 CEO가 되어야(혹은 절대 안 되어야!) 할지 30초씩 어필하세요',
        hostHint: '지분 역순으로 발언해 마지막에 의장이 정리합니다. 하단 칩으로 순서 변경 가능!',
        phoneHint: '내 차례엔 1탭 입장 선언을, 다른 차례엔 실시간 보드룸 리액션을 날려 보세요.',
      },
      CEO_VOTE: {
        short: 'CEO 의결',
        title: '긴급 이사회 CEO 선임 의결',
        subtitle: 'Boardroom CEO Vote · 보유한 의결권으로 이 회사를 이끌 CEO를 선임하세요',
        hostHint: '지분 가중 합산 · 동률 시 이사회 의장의 캐스팅보트로 결정됩니다.',
        phoneHint: '파운더, 의장, 혹은 제3의 전문경영인까지 누구든 선임할 수 있습니다.',
      },
      FINAL_RESULTS: {
        short: '시리즈 A',
        title: '시리즈 A 거버넌스 취임 발표',
        subtitle: 'Series A Press Release · 이사회 결의로 신설 법인의 리더십이 확정되었습니다',
        hostHint: '같은 멤버 그대로 다음 펀드를 바로 시작할 수 있습니다.',
        phoneHint: '보드룸 스크린에서 공식 보도자료를 확인하세요.',
      },
    },
    lobby: {
      roomCodeLabel: '딜 코드',
      scanToJoin: '스마트폰 카메라로 스캔하면 바로 입장',
      orVisit: '또는 접속',
      pitchDuration: '데모데이 피치 시간',
      addDemoBots: '+5명 엔젤 봇 합류',
      startGame: '딜 테이블 오픈',
      needMinPlayers: '엔젤 3명 이상이 착석해야 시작할 수 있습니다',
      angelsJoined: '명 착석',
      waitingForAngels: '엔젤 투자자들의 착석을 기다리고 있습니다',
      botBadge: '봇',
      reconnecting: '재연결 중…',
      yourName: '투자자 이름',
      namePlaceholder: '예: 민준, 지수, David',
      joinTable: '딜 테이블 착석하기',
      joinedLobby: '딜 테이블에 착석했습니다',
      waitingHostStart: '보드룸 스크린에서 딜이 시작되면 자동으로 전환됩니다.',
      kickPlayer: '내보내기',
    },
    branding: {
      stageTitle: '스텔스 법인 설립 현황',
      incorporated: '설립 완료',
      stealthNotice: '창업자 이름은 라운드 3 공개 전까지 완벽히 비공개됩니다',
      startupName: '스타트업 이름',
      startupNamePlaceholder: '예: 마나플로우, 브릿지 AI',
      tagline: '한 줄 비전 (선택)',
      taglinePlaceholder: '예: 일상을 바꾸는 10배 빠른 연결',
      sector: '산업 분야',
      drawLogo: '로고 그리기',
      brush: '브러시',
      eraser: '지우개',
      undo: '되돌리기',
      clear: '초기화',
      bgTint: '배경',
      inkColor: '잉크',
      submitStartup: '익명으로 법인 설립하기',
      submittedTitle: '법인 설립 완료',
      submittedSub: '다른 참가자들이 로고를 완성할 때까지 잠시 기다려 주세요.',
      advanceToRanking: '블라인드 시드 밸류에이션 시작',
      needNameError: '스타트업 이름을 입력해 주세요.',
      inspireBtn: '랜덤 영감 뽑기',
    },
    ranking: {
      brandTitle: '블라인드 시드 밸류에이션',
      pitchTitle: '데모데이 최종 투자 순위',
      blindSubtitle: '창업자 비공개 · 로고와 브랜드 매력만으로 순위를 정하세요',
      pitchSubtitle: '방금 들은 피치 완성도와 비전을 기준으로 순위를 정하세요',
      ownExcludedNote: '내 스타트업은 공정성을 위해 자동 제외되었습니다',
      moveTop: '1위로',
      moveUp: '위로',
      moveDown: '아래로',
      submitBallot: '순위표 제출하기',
      ballotSubmitted: '순위표 제출 완료',
      ballotsCast: '명 제출',
      revealResults: '결과 공개',
      brandScoreLabel: '브랜드',
      pitchScoreLabel: '피치',
      totalScoreLabel: '합산',
      firstPlaceVotes: '1위 득표',
      founderStillSecret: '창업자 정체는 아직 비공개입니다',
      proceedToGuess: '파운더 실사 시작',
    },
    guess: {
      title: '파운더 실사',
      subtitle: '각 브랜드를 누가 만들었는지 선택하세요',
      selectFounder: '창업자 선택',
      submitGuesses: '실사 보고서 제출하기',
      submitted: '실사 보고서 제출 완료',
      unmaskFounders: '스텔스 해제 · 파운더 공개',
      unmaskedTitle: '스텔스 창업자 공개',
      scoutLeaderboard: '실사 적중 엔젤 랭킹',
      correctRatio: '적중',
      proceedToPitching: '샌드힐 데모데이 개막',
      allMustMatch: '모든 브랜드의 창업자를 선택해 주세요',
      noDuplicateHint: '중복 방지 · 이미 고른 사람은 다른 목록에서 자동 제외됩니다',
      highlights: {
        masterOfDisguise: '최고의 변장왕 (완벽 스텔스)',
        mostTransparent: '가장 투명한 파운더',
        funniestMixup: '최대 오해상 (가장 많이 착각)',
        spottedRatio: (hits: number, total: number) => `${total}명 중 ${hits}명만 적중`,
        mixupDesc: (mistakenFor: string, count: number) => `${count}명이 "${mistakenFor}" 작품으로 착각!`,
      },
    },
    pitching: {
      stageBadge: '샌드힐 데모데이 LIVE',
      upNext: '다음 발표',
      deckProgress: '발표 순서',
      start: '시작',
      pause: '일시정지',
      reset: '리셋',
      prevDeck: '이전',
      nextDeck: '다음',
      proceedToPitchRanking: '피치 종료 · 투자 심사 시작',
      yourTurnTitle: '지금 발표할 차례입니다',
      yourTurnSub: '보드룸 스크린의 내 슬라이드를 보며 엔젤들에게 회사를 소개하세요.',
      liveReactions: '엔젤 리액션 보내기',
      nowPresenting: '현재 발표',
      timeUp: '발표 시간이 종료되었습니다',
      thirtySecWarning: '30초 남았습니다',
      vcQuestionBtn: 'VC 돌발 질문 뽑기',
      vcQuestionNext: '다른 질문',
      vcQuestionClear: '닫기',
      vcQuestionBadge: 'VC 돌발 Q&A',
    },
    board: {
      founderTitle: '선정 스타트업 · 원조 창업자',
      chairmanTitle: '이사회 의장',
      founderSub: '브랜드 + 피치 합산 1위',
      chairmanSub: '종합 안목 1위 · 동률 시 캐스팅보트 보유',
      capTableTitle: '이사회 의결권 지분표 (총합 100.0%)',
      capTableNote: '브랜드 안목 40% + 파운더 추리 40% + 피치 안목 20% · 단독 50.0% 초과 방지 적용',
      votingPower: '의결권 지분',
      visionIndex: '안목 지수',
      brandAcc: '브랜드',
      guessAcc: '추리',
      pitchAcc: '피치',
      openCeoVote: '이사회 30초 CEO 변론 시작',
      yourSeat: '나의 이사회 시트',
      boardMember: '이사회 멤버',
      castingVoteNote: '동률 시 캐스팅보트 권한을 보유합니다',
    },
    debate: {
      stageBadge: '이사회 30초 CEO 변론',
      orderNote: '소액주주 → 대주주 → 의장 피날레 순 · 하단 멤버 클릭으로 지목 가능',
      nowSpeaking: '현재 발언자',
      yourTurnTitle: '내 30초 CEO 변론 차례!',
      yourTurnSub: '누가 CEO가 되어야 할지 (또는 절대 안 될지!) 유쾌하게 어필해 보세요.',
      tenSecWarning: '10초 남았습니다!',
      timeUp: '30초 변론 종료!',
      prevSpeaker: '이전 발언자',
      nextSpeaker: '다음 발언자',
      proceedToCeoVote: '변론 종료 · CEO 선임 의결로',
      promptGuideTitle: '아이스브레이킹 변론 치트키',
      prompts: [
        '역시 0→1 만든 원조 파운더가 CEO지!',
        '솔직히 이 회사는 제가 직접 맡아야 합니다',
        '깜짝 외부 영입! 이 분이 의외로 잘할 듯',
        '누가 돼도 좋은데, 단 이 분만은 절대 불가!',
      ],
      stanceSectionTitle: 'TV 속보용 한 줄 입장 선언 (선택)',
      stanceSectionSub: '누르면 메인 보드룸 스크린에 내 입장이 속보로 송출됩니다',
      stanceSentBadge: '보드룸 스크린에 송출됨',
      chooseTargetPlaceholder: '대상 멤버를 선택하세요',
      liveReactions: '이사회 실시간 리액션',
      stanceLabels: {
        back_founder: { emoji: '🤝', label: '파운더 지지' },
        self_run: { emoji: '🙋', label: '셀프 CEO 출마' },
        nominate: { emoji: '🎯', label: '깜짝 추천' },
        veto: { emoji: '🚫', label: '이 분만은 불가' },
      },
      stanceHeadline: (kind: DebateStanceKind, speaker: string, target?: string) => {
        switch (kind) {
          case 'back_founder':
            return target
              ? `"원조 파운더 ${target} 님을 CEO로 강력 지지합니다!"`
              : '"원조 파운더에게 경영을 맡겨야 합니다!"';
          case 'self_run':
            return `"${speaker} 본인, 직접 CEO로 등판하겠습니다!"`;
          case 'nominate':
            return target
              ? `"깜짝 추천! ${target} 님이야말로 진짜 CEO 적임자!"`
              : '"깜짝 제3의 전문경영인 영입을 제안합니다!"';
          case 'veto':
            return target
              ? `"다 좋은데… ${target} 님만은 CEO 절대 반대합니다!"`
              : '"유쾌한 비토권 발동! 신중하게 뽑읍시다!"';
        }
      },
    },
    ceo: {
      voteTitle: '긴급 이사회 CEO 선임 의결',
      voteSubtitle: '이 회사를 실제로 이끌 최고경영자를 선택하세요',
      equityExercised: '행사된 의결권',
      chooseCandidate: 'CEO 후보 선택 (방 안의 누구나 선임 가능)',
      castEquityVote: '의결권 행사하기',
      voteLocked: '의결권 행사 완료',
      revealFinalPress: '시리즈 A 보도자료 배포',
      founderBadge: '창업자',
      chairmanBadge: '의장',
      youBadge: '나',
    },
    rewards: {
      eyebrow: 'HOUSE RULES · 파티 리워드 & 스페셜 미션',
      title: '파티 리워드 & 보드룸 스페셜 미션',
      subtitle: '커피 한 잔이나 작은 선물을 걸어보세요 — 모임 호스트(또는 참가자 펀드)와 최종 CEO가 시상을 이끌고 감사가 도우미가 됩니다.',
      topThreeLabel: '파운더 · 이사회 의장 · CEO 리워드',
      topThreeValue: '오늘 모임 호스트 (또는 참가자 펀드) 시상',
      mentorLabel: '멘토 (Mentor) 감사 선물',
      mentorValue: '최종 선임 CEO가 커피·선물 증정',
      auditorLabel: '감사 / 오딧 (Auditor) 미션',
      auditorValue: '호스트 옆에서 시상·진행 도우미',
      mentorRule: '선정된 CEO에게 가장 높은 점수를 준 멤버 (의장·CEO 제외, 동점 시 이사회 순위 우선)',
      auditorRule: '선정된 CEO에게 가장 낮은 점수를 준 멤버 (의장·CEO 제외, 동점 시 이사회 순위 우선)',
    },
    final: {
      pressReleaseHeader: '시리즈 A 이사회 공식 의결',
      seriesABanner: '신설 법인의 최종 거버넌스 체제가 확정되었습니다',
      appointedCeo: (brand: string) => `${brand} CEO`,
      originalFounder: '원조 창업자',
      boardChairman: '이사회 의장',
      mentorTitle: '멘토 (Mentor)',
      mentorSub: (score: string, rank: number) => `CEO에 최고 점수 ${score}점 · 이사회 #${rank}`,
      mentorGiftNote: '🎁 감사 선물: 최종 CEO → 멘토',
      auditorTitle: '감사 · 오딧 (Auditor)',
      auditorSub: (score: string, rank: number) => `CEO에 최저 점수 ${score}점 · 이사회 #${rank}`,
      auditorMissionNote: '🤝 보드룸 미션: 호스트와 함께 시상식·정리 돕기',
      brandWinnerTitle: '최고 브랜딩상 · 시드 밸류에이션 1위',
      brandWinnerSub: '창업자 비공개 상태에서 로고·네이밍만으로 1위',
      pitchWinnerTitle: '데모데이 MVP · 라이브 피치 1위',
      pitchWinnerSub: '2분 피치로 보드룸을 가장 뜨겁게 사로잡은 1위',
      tieBreakNote: '초접전 동률 끝에 이사회 의장의 캐스팅보트로 최종 선임되었습니다.',
      weightedTallyTitle: '이사회 지분 가중치 개표 결과',
      startupRankingsTitle: '전체 스타트업 성적표',
      playAgain: '같은 멤버로 다음 펀드 시작',
      downloadCardBtn: '보도자료 카드 저장 (PNG)',
      downloadingCard: '카드 생성 중…',
      downloadReportBtn: '전체 게임 리포트 저장 (PNG)',
      downloadingReport: '리포트 생성 중…',
      archetypes: {
        TRIPLE_CROWN_MONOPOLY: {
          title: '트리플 크라운 독주 체제',
          tagline: '창업자 · 이사회 의장 · CEO 3관왕 달성',
          description: '아이디어를 만들고 시장까지 꿰뚫어 본 뒤 경영권까지 모두 거머쥔 전설의 3관왕 엔딩입니다.',
          benchmark: 'Elon Musk 모드',
        },
        FOUNDER_LED_UNICORN: {
          title: '창업자 친정 유니콘',
          tagline: '이사회가 원조 창업자에게 전폭적 신임을 보낸 체제',
          description: '안목 있는 이사회가 흔들림 없이 원조 창업자를 CEO로 재신임했습니다.',
          benchmark: 'Jensen Huang / Zuckerberg 스타일',
        },
        ACTIVIST_BOARDROOM_TAKEOVER: {
          title: '행동주의 의장 직접 등판',
          tagline: '최대 지분 이사회 의장이 경영 키를 잡은 체제',
          description: '시장을 가장 정확히 읽은 이사회 의장이 직접 CEO로 등판해 스케일업을 이끕니다.',
          benchmark: 'Activist Boardroom 모드',
        },
        ERIC_SCHMIDT_PLAY: {
          title: '에릭 슈밋 삼권분립 플레이',
          tagline: '창업자 · 의장 · 전문경영인 CEO의 정통 거버넌스',
          description: '초기 구글처럼 창업자와 의장이 힘을 모아 제3의 전문경영인을 CEO로 영입했습니다.',
          benchmark: 'Google · Eric Schmidt 플레이북',
        },
      },
    },
    sim: {
      title: '솔로 보드룸 리허설',
      tvPane: '메인 보드룸 스크린',
      phonePane: '내 엔젤 단말기',
      autoLinked: '자동 연결됨',
      addPlayerHint: '[+5명 엔젤 봇 즉시 합류]를 누르면 바로 리허설이 시작됩니다',
      resetSim: '새 게임 리셋',
      addBots: '+5명 엔젤 봇 즉시 합류',
      advanceNow: '현재 라운드 즉시 마감/다음으로',
      newGame: '새 게임 리셋',
      preparing: '리허설 보드룸을 세팅하는 중…',
      rehearsalBadge: '리허설',
      mobileHint: '모바일 참가자 체험 모드 · 풀 2분할 리허설은 PC·아이패드에서 지원',
      mobileTabPhone: '내 단말기',
      mobileTabHost: '보드룸',
      addBotsShort: '+5봇 합류',
      advanceShort: '다음 단계',
    },
    conn: {
      live: '보드룸 연결됨',
      compat: '보드룸 연결됨 · 호환 모드',
      connecting: '보드룸 연결 중…',
      offline: '재연결 중…',
    },
    hero: {
      eyebrow: 'SAND HILL ROAD · PARTY BOARD GAME',
      lead: '3–15명(5명 이상 추천)이 모여\n스텔스 창업부터 데모데이, 이사회 CEO 선임까지 — 한 판에 끝내는 실리콘밸리 스타트업 게임',
      stepsTitle: '처음이라면 이렇게 시작하세요',
      steps: [
        { title: '보드룸 스크린 열기', desc: 'TV나 노트북에서 열면 4자리 딜 코드와 QR이 생성됩니다' },
        { title: '엔젤 패스로 입장', desc: '각자 폰 카메라로 QR을 찍거나 딜 코드를 입력합니다' },
        { title: '6라운드 딜 진행', desc: '설립 → 밸류에이션 → 실사 → 데모데이 → 이사회 → CEO' },
      ],
      quickFlow: [
        { num: '01', label: '스텔스 창업', tip: '로고·이름 익명 등록' },
        { num: '02', label: '블라인드 심사', tip: '브랜드만으로 랭킹' },
        { num: '03', label: '파운더 실사', tip: '누가 만들었는지 추리' },
        { num: '04', label: '데모데이 피치', tip: '2분 발표 + 리액션' },
        { num: '05', label: '이사회 & CEO', tip: '100% 지분으로 선임' },
      ],
      guideToggle: '게임 규칙 & 파티 리워드',
      footer: '설치 없음 · 외부 서버 없음 · 사운드와 그래픽 모두 브라우저에서 생성',
    },
    common: {
      forceAdvance: '라운드 마감 · 다음으로',
      advance: '다음 단계',
      waitingOthers: '다른 엔젤들의 결정을 기다리는 중입니다',
      of: '/',
      players: '명',
      rankPrefix: '#',
      pts: '점',
      disconnected: '보드룸과 연결이 잠시 끊겼습니다. 자동으로 다시 연결하는 중…',
      reconnected: '다시 연결되었습니다.',
      invalidRoom: '존재하지 않는 딜 코드입니다. 보드룸 스크린의 4자리 코드를 확인하세요.',
      errorGeneric: '요청 처리 중 오류가 발생했습니다.',
    },
  },
  en: {
    appName: 'Bridge of Angels',
    appSubtitle: 'A Sand Hill Road Startup Party Game',
    tickerItems: [],
    nav: {
      openHost: 'Open the Main Boardroom Screen',
      openHostDesc: 'The Sand Hill stage for your living-room TV or projector',
      joinPhone: 'Enter with Angel Investor Pass',
      joinPhoneDesc: 'Link your investor terminal with a 4-letter deal code',
      openSim: 'Solo Boardroom Rehearsal',
      openSimDesc: 'Simulate the host stage and your angel terminal side by side',
      roomCodePlaceholder: '4-letter deal code',
      enterRoom: 'Enter',
      backHome: 'Lobby',
      soundOn: 'SFX',
      soundOff: 'Muted',
      bgmOn: 'BGM',
      bgmOff: 'BGM Off',
    },
    cheatSheetTitle: 'Four Titles in the Boardroom',
    cheatSheetSubtitle: 'Founding the company does not automatically make you CEO — the Board decides.',
    roles: [
      {
        key: 'angel',
        badge: 'All Players',
        title: 'Angel Investor',
        subtitle: 'Sharp instincts earn voting equity',
        description: 'Spot winning brands, unmask founders, and call Demo Day winners to grow your Board stake.',
      },
      {
        key: 'founder',
        badge: '0→1 Creator',
        title: 'Original Founder',
        subtitle: 'Creator of the #1 startup',
        description: 'Built the #1 combined Brand + Pitch startup — though the CEO seat is decided by Board vote.',
      },
      {
        key: 'board',
        badge: '100.0% Equity',
        title: 'Board & Chairman',
        subtitle: 'Shareholders who elect the CEO',
        description: 'Holds exactly 100.0% voting power (≤50.0% max per seat). Top vision becomes Chairman with tie-break power.',
      },
      {
        key: 'ceo',
        badge: 'Elected Leader',
        title: '[Winning Brand] CEO',
        subtitle: 'Appointed by weighted Board vote',
        description: 'Can be the original Founder, an activist Chairman, or an outside executive like Eric Schmidt.',
      },
    ],
    sectors: {
      ai: 'AI / Agent',
      fintech: 'FinTech',
      climate: 'Climate',
      health: 'Bio & Health',
      community: 'Community',
      consumer: 'Consumer',
      enterprise: 'Enterprise',
      edtech: 'EdTech',
    },
    reactions: {
      '10x': { emoji: '🚀', label: '10x' },
      unicorn: { emoji: '🦄', label: 'Unicorn' },
      termsheet: { emoji: '💰', label: 'Term Sheet' },
      pivot: { emoji: '🔥', label: 'Pivot It' },
      agree: { emoji: '👏', label: 'Agreed' },
      popcorn: { emoji: '🍿', label: 'Popcorn' },
      coup: { emoji: '🤨', label: 'Board Coup' },
      conflict: { emoji: '🚨', label: 'Conflict!' },
    },
    phases: {
      LOBBY: {
        short: 'Check-in',
        title: 'Deal Table Check-in',
        subtitle: 'Scan the QR or enter the 4-letter deal code on your phone',
        hostHint: 'Seat at least 3 Angels to open the deal table.',
        phoneHint: 'Your terminal advances automatically when the deal opens.',
      },
      BRANDING: {
        short: 'Incorporate',
        title: 'Stealth Incorporation',
        subtitle: 'Register your 0→1 idea as a company',
        hostHint: 'Founder identities stay in stealth until Due Diligence ends.',
        phoneHint: 'Sketch your logo, name your company, write a one-line vision.',
      },
      BRAND_RANKING: {
        short: 'Valuation',
        title: 'Blind Seed Valuation',
        subtitle: 'Founders hidden — rank purely on brand and logo potential',
        hostHint: 'Every Angel ballot forms the blind market valuation.',
        phoneHint: 'Your own company is excluded. Rank the most coveted first.',
      },
      BRAND_RESULTS: {
        short: 'Seed Results',
        title: 'Seed Valuation Results',
        subtitle: 'Founders still veiled — which brand did the market crave?',
        hostHint: 'Next: Founder Due Diligence.',
        phoneHint: 'Watch the boardroom screen for the blind valuation.',
      },
      GUESS_CREATOR: {
        short: 'Diligence',
        title: 'Founder Due Diligence',
        subtitle: 'Who is the real founder behind each brand?',
        hostHint: 'Diligence accuracy drives 40% of Board equity.',
        phoneHint: 'Name the founder of every brand except your own.',
      },
      GUESS_RESULTS: {
        short: 'Unmasked',
        title: 'Out of Stealth · Founders Revealed',
        subtitle: 'The veil lifts — who was the sharpest diligence Angel?',
        hostHint: 'Founders now take the Sand Hill Demo Day stage.',
        phoneHint: 'See the real founders on the boardroom screen.',
      },
      PITCHING: {
        short: 'Demo Day',
        title: 'Sand Hill Demo Day Stage',
        subtitle: 'Live founder pitches with real-time Angel reactions',
        hostHint: 'Run the timer and advance through every pitch.',
        phoneHint: 'Fire 🚀 10x · 🦄 Unicorn · 💰 Term Sheet · 🔥 Pivot It.',
      },
      PITCH_RANKING: {
        short: 'Final Ballot',
        title: 'Demo Day Investment Committee',
        subtitle: 'Rank the companies on the pitches you just heard',
        hostHint: 'Seed (100) + Demo Day (100) crowns the winning startup.',
        phoneHint: 'Rank by pitch conviction. Your company is excluded.',
      },
      BOARD_REVEAL: {
        short: 'Cap Table',
        title: 'Boardroom & Cap Table',
        subtitle: 'Winning founder confirmed and exactly 100.0% voting equity allocated',
        hostHint: 'Before voting, each Board member gets 30 seconds to pitch who should be CEO.',
        phoneHint: 'Review your Board title and voting equity.',
      },
      BOARD_DEBATE: {
        short: '30s Pitch',
        title: 'Boardroom 30s CEO Pitch',
        subtitle: 'Each director gets 30 seconds to argue who MUST (or must NOT!) be CEO',
        hostHint: 'Ascending equity order so the Chairman closes the debate. Click any chip to jump!',
        phoneHint: 'Declare your 1-tap stance when speaking, or fire live boardroom reactions.',
      },
      CEO_VOTE: {
        short: 'CEO Vote',
        title: 'Emergency Board CEO Vote',
        subtitle: 'Exercise your equity to appoint the CEO',
        hostHint: 'Equity-weighted · Chairman casts the tie-breaker.',
        phoneHint: 'Elect the Founder, the Chairman, or an outside operator.',
      },
      FINAL_RESULTS: {
        short: 'Series A',
        title: 'Series A Governance Press Release',
        subtitle: 'The Board has ratified the leadership of the new company',
        hostHint: 'Start the next fund with the same table anytime.',
        phoneHint: 'Read the official press release on the boardroom screen.',
      },
    },
    lobby: {
      roomCodeLabel: 'Deal Code',
      scanToJoin: 'Scan with your phone camera to join',
      orVisit: 'Or visit',
      pitchDuration: 'Demo Day Pitch Time',
      addDemoBots: '+5 Angel Bots',
      startGame: 'Open the Deal Table',
      needMinPlayers: 'Seat at least 3 Angels to begin',
      angelsJoined: 'seated',
      waitingForAngels: 'Waiting for Angel investors to take their seats',
      botBadge: 'Bot',
      reconnecting: 'Reconnecting…',
      yourName: 'Investor Name',
      namePlaceholder: 'e.g. Minjun, Sarah, David',
      joinTable: 'Take My Seat',
      joinedLobby: 'You are seated at the deal table',
      waitingHostStart: 'Your terminal advances automatically when the deal opens.',
      kickPlayer: 'Remove',
    },
    branding: {
      stageTitle: 'Stealth Incorporations',
      incorporated: 'Incorporated',
      stealthNotice: 'Founder identities stay hidden until Round 3 unmasking',
      startupName: 'Startup Name',
      startupNamePlaceholder: 'e.g. MannaFlow, Bridge AI',
      tagline: 'One-Line Vision (Optional)',
      taglinePlaceholder: 'e.g. 10x simpler community hospitality',
      sector: 'Sector',
      drawLogo: 'Logo Canvas',
      brush: 'Brush',
      eraser: 'Eraser',
      undo: 'Undo',
      clear: 'Clear',
      bgTint: 'Canvas',
      inkColor: 'Ink',
      submitStartup: 'Incorporate in Stealth',
      submittedTitle: 'Venture Incorporated',
      submittedSub: 'Waiting for fellow founders to finish their decks.',
      advanceToRanking: 'Start Blind Seed Valuation',
      needNameError: 'Please enter a startup name.',
      inspireBtn: 'Random Idea',
    },
    ranking: {
      brandTitle: 'Blind Seed Valuation',
      pitchTitle: 'Final Pitch Ranking',
      blindSubtitle: 'Founders hidden · Rank purely on brand & logo appeal',
      pitchSubtitle: 'Rank ventures based on their live Demo Day pitch',
      ownExcludedNote: 'Your own startup is excluded automatically',
      moveTop: 'Top',
      moveUp: 'Up',
      moveDown: 'Down',
      submitBallot: 'Submit Ballot',
      ballotSubmitted: 'Ballot Submitted',
      ballotsCast: 'submitted',
      revealResults: 'Reveal Results',
      brandScoreLabel: 'Brand',
      pitchScoreLabel: 'Pitch',
      totalScoreLabel: 'Total',
      firstPlaceVotes: '#1 Votes',
      founderStillSecret: 'Founder identities are still hidden',
      proceedToGuess: 'Begin Founder Due Diligence',
    },
    guess: {
      title: 'Founder Due Diligence',
      subtitle: 'Who founded each stealth startup?',
      selectFounder: 'Select founder',
      submitGuesses: 'Submit Diligence',
      submitted: 'Diligence Submitted',
      unmaskFounders: 'Unmask Founders',
      unmaskedTitle: 'Founders Unmasked',
      scoutLeaderboard: 'Top Angel Scouts',
      correctRatio: 'Hits',
      proceedToPitching: 'Open Sand Hill Demo Day',
      allMustMatch: 'Please select a founder for every brand',
      noDuplicateHint: '1-to-1 matching · Selected founders are hidden from other dropdowns',
      highlights: {
        masterOfDisguise: 'Master of Stealth',
        mostTransparent: 'Total Open Book',
        funniestMixup: 'Funniest Mix-Up',
        spottedRatio: (hits: number, total: number) => `Only ${hits} of ${total} spotted`,
        mixupDesc: (mistakenFor: string, count: number) => `${count} thought this was ${mistakenFor}'s!`,
      },
    },
    pitching: {
      stageBadge: 'Demo Day Live',
      upNext: 'Up Next',
      deckProgress: 'Deck',
      start: 'Start',
      pause: 'Pause',
      reset: 'Reset',
      prevDeck: 'Prev',
      nextDeck: 'Next',
      proceedToPitchRanking: 'Finish Pitches · Start Voting',
      yourTurnTitle: 'You Are On Stage Now',
      yourTurnSub: 'Pitch your venture while your slide is live on TV.',
      liveReactions: 'Send Live Reactions',
      nowPresenting: 'Now Pitching',
      timeUp: 'Time is up',
      thirtySecWarning: '30 seconds left',
      vcQuestionBtn: 'Draw VC Wildcard Q&A',
      vcQuestionNext: 'Another Q',
      vcQuestionClear: 'Dismiss',
      vcQuestionBadge: 'VC Wildcard Q&A',
    },
    board: {
      founderTitle: 'Winning Startup · Original Founder',
      chairmanTitle: 'Chairman of the Board',
      founderSub: '#1 Combined Brand + Pitch',
      chairmanSub: '#1 Vision Index · Tie-Breaking Casting Vote',
      capTableTitle: 'Board Cap Table (Exact 100.0%)',
      capTableNote: '40% Brand + 40% Diligence + 20% Pitch · Strict ≤50.0% Cap',
      votingPower: 'Voting Equity',
      visionIndex: 'Vision Index',
      brandAcc: 'Brand',
      guessAcc: 'Diligence',
      pitchAcc: 'Pitch',
      openCeoVote: 'Open 30s Board CEO Pitches',
      yourSeat: 'Your Board Seat',
      boardMember: 'Board Member',
      castingVoteNote: 'You hold the tie-breaking casting vote',
    },
    debate: {
      stageBadge: 'Boardroom 30s CEO Pitch',
      orderNote: 'Smallest stake → largest stake → Chairman finale · Click any chip to jump',
      nowSpeaking: 'Now Speaking',
      yourTurnTitle: 'Your 30-Second Floor!',
      yourTurnSub: 'Pitch who should be CEO — or playfully campaign against someone!',
      tenSecWarning: '10 seconds left!',
      timeUp: '30 seconds up!',
      prevSpeaker: 'Prev',
      nextSpeaker: 'Next',
      proceedToCeoVote: 'Finish Pitches · Open CEO Vote',
      promptGuideTitle: 'Ice-Breaker Angles',
      prompts: [
        'Obviously back the 0→1 Founder!',
        'Honestly, I should run this myself',
        'Plot twist: let’s draft a surprise CEO',
        'Anyone works — EXCEPT this person!',
      ],
      stanceSectionTitle: 'Live TV Stance Ticker (Optional)',
      stanceSectionSub: 'Tap to flash your breaking endorsement or veto on the main screen',
      stanceSentBadge: 'Live on Boardroom Screen',
      chooseTargetPlaceholder: 'Select a person',
      liveReactions: 'Live Boardroom Reactions',
      stanceLabels: {
        back_founder: { emoji: '🤝', label: 'Back Founder' },
        self_run: { emoji: '🙋', label: 'Nominate Self' },
        nominate: { emoji: '🎯', label: 'Draft Pick' },
        veto: { emoji: '🚫', label: 'Playful Veto' },
      },
      stanceHeadline: (kind: DebateStanceKind, speaker: string, target?: string) => {
        switch (kind) {
          case 'back_founder':
            return target
              ? `"Back the original founder — ${target} for CEO!"`
              : '"Keep the original founder at the helm!"';
          case 'self_run':
            return `"${speaker} is officially throwing their hat in the CEO ring!"`;
          case 'nominate':
            return target
              ? `"Surprise draft pick: ${target} is our true CEO!"`
              : '"Time for an Eric Schmidt outside-operator play!"';
          case 'veto':
            return target
              ? `"Love everyone here… except NO WAY ${target} as CEO!"`
              : '"Playful boardroom veto invoked — choose wisely!"';
        }
      },
    },
    ceo: {
      voteTitle: 'Board CEO Election',
      voteSubtitle: 'Appoint the Chief Executive Officer',
      equityExercised: 'Equity Exercised',
      chooseCandidate: 'Choose CEO Candidate (Anyone in the room)',
      castEquityVote: 'Cast Equity Vote',
      voteLocked: 'Vote Recorded',
      revealFinalPress: 'Publish the Series A Press Release',
      founderBadge: 'Founder',
      chairmanBadge: 'Chair',
      youBadge: 'You',
    },
    rewards: {
      eyebrow: 'HOUSE RULES · PARTY STAKES & MISSIONS',
      title: 'Boardroom Stakes & Special Missions',
      subtitle: 'Play for bragging rights, coffee, or group prizes — tonight’s Host (or group pot) awards the top 3, the CEO treats their Mentor, and the Auditor co-hosts.',
      topThreeLabel: 'Founder · Chairman · CEO Prizes',
      topThreeValue: 'Hosted by Tonight’s Group / Host',
      mentorLabel: 'Mentor Appreciation',
      mentorValue: 'Treated by the Elected CEO',
      auditorLabel: 'Auditor (Audit) Mission',
      auditorValue: 'Co-host the Awards & Wrap-Up',
      mentorRule: 'Highest score given to the CEO (excl. Chairman & CEO; tie-break by Board rank)',
      auditorRule: 'Lowest score given to the CEO (excl. Chairman & CEO; tie-break by Board rank)',
    },
    final: {
      pressReleaseHeader: 'Series A Board Resolution',
      seriesABanner: 'Executive leadership ratified by the Board of Angels',
      appointedCeo: (brand: string) => `${brand} CEO`,
      originalFounder: 'Original Founder',
      boardChairman: 'Chairman of the Board',
      mentorTitle: 'Mentor',
      mentorSub: (score: string, rank: number) => `Top score to CEO (${score} pts) · Board #${rank}`,
      mentorGiftNote: '🎁 Appreciation: Elected CEO → Mentor',
      auditorTitle: 'Auditor (Audit)',
      auditorSub: (score: string, rank: number) => `Toughest score to CEO (${score} pts) · Board #${rank}`,
      auditorMissionNote: '🤝 Boardroom Mission: Co-host awards & wrap-up with the Host',
      brandWinnerTitle: 'Best Brand Identity · Seed Valuation #1',
      brandWinnerSub: 'Won the room purely on stealth logo & naming',
      pitchWinnerTitle: 'Demo Day MVP · Live Pitch #1',
      pitchWinnerSub: 'Most compelling 2-minute live pitch on stage',
      tieBreakNote: 'Deadlock resolved by the Chairman of the Board’s casting vote.',
      weightedTallyTitle: 'Equity-Weighted Roll Call',
      startupRankingsTitle: 'Complete Startup Standings',
      playAgain: 'Raise the Next Fund (Same Table)',
      downloadCardBtn: 'Save Press Card (PNG)',
      downloadingCard: 'Generating Card…',
      downloadReportBtn: 'Save Full Game Report (PNG)',
      downloadingReport: 'Generating Report…',
      archetypes: {
        TRIPLE_CROWN_MONOPOLY: {
          title: 'The Triple Crown Monopoly',
          tagline: 'Founder · Board Chair · Appointed CEO',
          description: 'Built the #1 brand, topped investor vision, and swept the CEO vote.',
          benchmark: 'Elon Musk Mode',
        },
        FOUNDER_LED_UNICORN: {
          title: 'Founder-Led Unicorn',
          tagline: 'The Board unites behind the original Founder',
          description: 'A sharp Board backed the 0→1 creator to scale the company as CEO.',
          benchmark: 'Jensen Huang / Zuckerberg Style',
        },
        ACTIVIST_BOARDROOM_TAKEOVER: {
          title: 'Activist Boardroom Takeover',
          tagline: 'The Board Chairman takes the executive helm',
          description: 'The sharpest investor in the room stepped into the CEO seat while honoring the original Founder.',
          benchmark: 'Activist Board Mode',
        },
        ERIC_SCHMIDT_PLAY: {
          title: 'The Eric Schmidt Play',
          tagline: 'Founder, Chairman & Outside CEO separation of powers',
          description: 'Just like early Google, the Board recruited a third-party executive as CEO.',
          benchmark: 'Google · Eric Schmidt Playbook',
        },
      },
    },
    sim: {
      title: 'Solo Boardroom Rehearsal',
      tvPane: 'Main Boardroom Screen',
      phonePane: 'My Angel Terminal',
      autoLinked: 'Auto-linked',
      addPlayerHint: 'Press [+5 Angel Bots Join Now] to start rehearsing instantly',
      resetSim: 'New Game',
      addBots: '+5 Angel Bots Join Now',
      advanceNow: 'Close Round Now / Next',
      newGame: 'New Game',
      preparing: 'Setting up your rehearsal boardroom…',
      rehearsalBadge: 'Rehearsal',
      mobileHint: 'Mobile Angel mode · Full split-screen rehearsal on PC & iPad',
      mobileTabPhone: 'My Phone',
      mobileTabHost: 'Boardroom',
      addBotsShort: '+5 Bots',
      advanceShort: 'Next',
    },
    conn: {
      live: 'Boardroom Live',
      compat: 'Boardroom Live · Compat Mode',
      connecting: 'Connecting to Boardroom…',
      offline: 'Reconnecting…',
    },
    hero: {
      eyebrow: 'SAND HILL ROAD · PARTY BOARD GAME',
      lead: 'Gather 3–15 friends (best with 5+):\nstealth founding, Demo Day, and a Board CEO vote — a full Silicon Valley saga in one evening.',
      stepsTitle: 'First time? Start here',
      steps: [
        { title: 'Open the Boardroom Screen', desc: 'On a TV or laptop — it creates a 4-letter deal code and QR' },
        { title: 'Enter with Angel Pass', desc: 'Everyone scans the QR or types the deal code on their phone' },
        { title: 'Play 6 deal rounds', desc: 'Incorporate → Valuation → Diligence → Demo Day → Board → CEO' },
      ],
      quickFlow: [
        { num: '01', label: 'Incorporate', tip: 'Sketch stealth logo' },
        { num: '02', label: 'Blind Rank', tip: 'Judge pure brand' },
        { num: '03', label: 'Diligence', tip: 'Unmask founders' },
        { num: '04', label: 'Demo Day', tip: '2-min live pitch' },
        { num: '05', label: 'Board & CEO', tip: '100% equity vote' },
      ],
      guideToggle: 'Rules & Boardroom Stakes',
      footer: 'No install · No external services · All sound & graphics generated in-browser',
    },
    common: {
      forceAdvance: 'Close Round · Next',
      advance: 'Continue',
      waitingOthers: 'Waiting for other players',
      of: '/',
      players: 'players',
      rankPrefix: '#',
      pts: 'pts',
      disconnected: 'Connection interrupted. Reconnecting...',
      reconnected: 'Reconnected.',
      invalidRoom: 'Deal code not found. Check the 4 letters on the boardroom screen.',
      errorGeneric: 'Something went wrong.',
    },
  },
};
