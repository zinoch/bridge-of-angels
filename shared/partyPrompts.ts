import type { SectorId } from './types.js';

export interface StartupInspiration {
  nameKo: string;
  taglineKo: string;
  nameEn: string;
  taglineEn: string;
  sector: SectorId;
}

export interface VcWildcardQuestion {
  ko: string;
  en: string;
}

/**
 * Local zero-dependency inspiration bank for BRANDING phase ("Random Idea Roulette").
 */
export const STARTUP_INSPIRATION_BANK: readonly StartupInspiration[] = [
  {
    nameKo: '미루기보험 AI',
    taglineKo: '마감 10분 전까지 안 하면 자동으로 친구에게 커피를 쏘는 동기부여 보험',
    nameEn: 'ProcrastiSure AI',
    taglineEn: 'Auto-buys your friends coffee if you miss your own deadline',
    sector: 'fintech',
  },
  {
    nameKo: '눈치코치',
    taglineKo: '단톡방 읽씹 타이밍과 완벽한 이모지 답장을 추천하는 실시간 에이전트',
    nameEn: 'ReadReceipt OS',
    taglineEn: 'Real-time agent for surviving awkward group chat silences',
    sector: 'ai',
  },
  {
    nameKo: '새벽2시라면',
    taglineKo: '심박수가 야식을 부를 때 5분 만에 끓여주는 초고속 구독 서비스',
    nameEn: '2AM Ramen Club',
    taglineEn: 'Biometric-triggered midnight noodle delivery in 5 minutes',
    sector: 'consumer',
  },
  {
    nameKo: '회식탈출 내비',
    taglineKo: '자연스러운 막차 핑계와 전화벨을 자동 생성하는 직장인 생존 앱',
    nameEn: 'ExitStrategy Maps',
    taglineEn: 'Generates realistic fake phone calls to gracefully leave any party',
    sector: 'community',
  },
  {
    nameKo: '회의3줄컷',
    taglineKo: '1시간짜리 회의를 "결론: 내일 다시 얘기" 한 줄로 압축하는 AI',
    nameEn: 'CouldBeAnEmail',
    taglineEn: 'Compresses 60-minute syncs into one honest sentence',
    sector: 'enterprise',
  },
  {
    nameKo: '식집사 닥터',
    taglineKo: '화분이 시들기 직전 "물 좀 주세요"라고 문자를 보내는 식물 통역기',
    nameEn: 'LeafWhisper',
    taglineEn: 'Translates houseplant thirst into polite guilt-trip text messages',
    sector: 'climate',
  },
  {
    nameKo: '꿀잠펀드',
    taglineKo: '자정 전에 잠들면 이자가 붙고 새벽 3시까지 깨어 있으면 깎이는 수면 적금',
    nameEn: 'SleepYield',
    taglineEn: 'High-yield savings account that pays extra interest for sleeping before midnight',
    sector: 'health',
  },
  {
    nameKo: '주말취소 마켓',
    taglineKo: '서로 약속 취소하고 싶을 때 눈치 안 보고 매칭해 주는 익명 합의 플랫폼',
    nameEn: 'FlakeMatch',
    taglineEn: 'Double-opt-in plan cancellation when both friends secretly want to stay home',
    sector: 'community',
  },
  {
    nameKo: '영어말문 10x',
    taglineKo: '스몰토크가 끊길 때 귀에 날씨·스포츠 드립을 속삭여 주는 이어폰 코치',
    nameEn: 'SmallTalk Copilot',
    taglineEn: 'Whispers charming Silicon Valley icebreakers into your earbuds',
    sector: 'edtech',
  },
  {
    nameKo: '냉장고 구조대',
    taglineKo: '유통기한 임박 재료 3개로 미슐랭 감성 이름을 붙여주는 레시피 AI',
    nameEn: 'FridgeRescue',
    taglineEn: 'Turns three questionable fridge leftovers into a Michelin-named dinner',
    sector: 'climate',
  },
  {
    nameKo: '더치페이 평화조약',
    taglineKo: '누가 1원 덜 냈는지 절대 안 어색하게 정산해 주는 모임 재무 OS',
    nameEn: 'SplitPeace',
    taglineEn: 'Zero-awkwardness group dinner settlement with automatic tip diplomacy',
    sector: 'fintech',
  },
  {
    nameKo: '카페인 밸런스',
    taglineKo: '오늘 마신 커피 잔 수와 남은 마감 시간을 계산해 최적 낮잠 타이밍을 알림',
    nameEn: 'CortisolCloud',
    taglineEn: 'Balances espresso intake against deadline panic for optimal power naps',
    sector: 'health',
  },
  {
    nameKo: '주차천재 베이',
    taglineKo: '식당 앞 3분 안에 빠질 차를 예측해 자리를 찜해 주는 동네 주차 레이더',
    nameEn: 'SpotOracle',
    taglineEn: 'Predicts who is walking to their car before they even grab their keys',
    sector: 'consumer',
  },
  {
    nameKo: '발표떨림 방패',
    taglineKo: '피치 중 머리가 하얘지면 3초 안에 멋진 실리콘밸리 명언을 띄워주는 프롬프터',
    nameEn: 'DeckShield',
    taglineEn: 'Emergency teleprompter that drops impressive VC buzzwords when you blank out',
    sector: 'edtech',
  },
  {
    nameKo: '에이전트 대리출석',
    taglineKo: '내 말투와 고개 끄덕임을 학습해 아침 스탠드업에 대신 들어가는 디지털 쌍둥이',
    nameEn: 'StandupTwin',
    taglineEn: 'An AI twin that nods thoughtfully in 8am standups on your behalf',
    sector: 'ai',
  },
  {
    nameKo: '영수증 고해성사',
    taglineKo: '충동구매 결제 직전 "정말 필요하세요?" 하고 미래의 내가 영상통화를 거는 앱',
    nameEn: 'ImpulseCheck',
    taglineEn: 'Triggers a judgmental pep talk from your future self before one-click checkout',
    sector: 'fintech',
  },
  {
    nameKo: '동네 반찬 셰어',
    taglineKo: '너무 많이 끓인 찌개를 이웃과 1인분씩 맞바꾸는 하이퍼로컬 식탁 네트워크',
    nameEn: 'PotluckLoop',
    taglineEn: 'Hyper-local swaps for when you accidentally cooked soup for twelve people',
    sector: 'community',
  },
  {
    nameKo: '스텔스 칭찬봇',
    taglineKo: '팀원에게 매일 아침 익명으로 구체적인 칭찬 1줄을 배달하는 조직문화 엔진',
    nameEn: 'KudosStealth',
    taglineEn: 'Delivers hyper-specific anonymous compliments to boost team morale',
    sector: 'enterprise',
  },
];

/**
 * Local zero-dependency VC wildcard Q&A cards for Demo Day (PITCHING) ice-breaking.
 */
export const VC_WILDCARD_QUESTIONS: readonly VcWildcardQuestion[] = [
  {
    ko: '솔직히 수익 모델이 혹시 "기도 메타"인가요, 아니면 진짜 결제할 사람이 있나요?',
    en: 'Be honest — is the revenue model "vibes and prayers," or will someone actually swipe a card?',
  },
  {
    ko: '빅테크가 다음 주 화요일에 이 기능을 무료로 출시하면 어떻게 살아남으실 건가요?',
    en: 'Big Tech ships this exact feature for free next Tuesday. What is your survival plan?',
  },
  {
    ko: '지금 당장 시드 투자금 10억을 쏴드리면, 오늘 저녁에 제일 먼저 어디에 쓰실 건가요?',
    en: 'If we wire $1M seed funding right now, what is the very first thing you spend it on tonight?',
  },
  {
    ko: '이 방에 앉아 있는 사람 중 딱 1명만 공동창업자로 데려갈 수 있다면 누구를 뽑겠어요?',
    en: 'If you could recruit exactly ONE person in this room as your co-founder, who and why?',
  },
  {
    ko: '고객이 이 서비스를 쓰다가 화가 나서 환불을 요구한다면, 가장 먼저 나올 불만은 뭘까요?',
    en: 'When your very first angry customer demands a refund, what will they be complaining about?',
  },
  {
    ko: '5년 뒤 이 회사가 유니콘이 되었을 때, 뉴스 헤드라인 한 줄을 미리 써 주신다면?',
    en: 'Fast-forward 5 years: you hit unicorn status. What does the TechCrunch headline say?',
  },
  {
    ko: '지금 옆에 앉은 분이 경쟁사 CEO라면, 이길 수 있는 단 하나의 비장의 무기는?',
    en: 'If the person sitting next to you launches a rival tomorrow, what is your unfair advantage?',
  },
  {
    ko: '이 아이디어에 본인의 전 재산 중 정확히 몇 %까지 투자하실 의향이 있으신가요?',
    en: 'Skin in the game: what exact percentage of your own savings would you invest in this?',
  },
  {
    ko: '마케팅 예산이 0원입니다. 내일 아침까지 첫 100명의 유저를 어떻게 데려오실 건가요?',
    en: 'Marketing budget is $0. How do you get your first 100 users by tomorrow morning?',
  },
  {
    ko: '만약 이사회가 "회사는 좋은데 CEO는 다른 사람으로 바꾸자"고 하면 어떻게 설득하시겠어요?',
    en: 'If the Board says "love the startup, let’s hire a different CEO," how do you win them back?',
  },
  {
    ko: '이 회사의 사내 복지 중 직원들이 가장 열광할 단 하나의 복지를 만든다면?',
    en: 'What is the one outrageous company perk that will make top talent join your startup?',
  },
  {
    ko: '솔직히 이 이름과 로고, 방금 30초 만에 즉흥으로 지으신 건 아니죠?',
    en: 'Under oath: did you actually come up with that brand name and logo 30 seconds ago?',
  },
  {
    ko: '이 서비스를 절대 쓰지 않을 것 같은 "최악의 고객 유형"은 어떤 사람인가요?',
    en: 'Who is the absolute worst possible customer for this product — someone you would politely turn away?',
  },
  {
    ko: '초대형 대기업이 지금 당장 50억에 인수하겠다고 합니다. 파시겠어요, 끝까지 가시겠어요?',
    en: 'A tech giant offers a $5M acqui-hire right now. Do you take the cash or keep building?',
  },
];
