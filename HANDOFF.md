# Bridge of Angels — 프로젝트 이관 & 유지보수 지침서 (Handoff Guide)

> **목적**: `zinoch/bridge-of-angels` 저장소가 연결된 Antigravity 프로젝트의 새 대화에서 **맥락 손실 없이 바로 수정·개선·배포**할 수 있도록 지금까지의 결정 사항, 설계 규칙, 금지 사항, 검증 절차를 정리한 문서입니다.

---

## 1. 새 대화 시작용 1줄 복사용 프롬프트

```text
연결된 zinoch/bridge-of-angels 저장소(Bridge of Angels)를 기준으로 작업할 거야. 루트의 HANDOFF.md 지침서의 디자인 시스템(Warm Light 전용, 다크모드 금지), 12단계 게임 규칙(이사회 30초 CEO 변론·멘토·감사·부문별 수상 포함), 단일 서버 구조(외부 DB/에셋 0개)를 반드시 유지해 주고, 수정 후에는 항상 `npm run verify` (타입체크 + 전체 테스트 + 빌드)와 `/sim` 확인을 거친 뒤 main 브랜치에 푸시해 줘.
```

---

## 2. 프로젝트 개요 & 절대 불변 원칙

- **서비스명**: **브릿지 오브 엔젤스 (Bridge of Angels)** · GitHub: `zinoch/bridge-of-angels`
- **용도**: 8~15명이 거실 TV(`/host`) + 스마트폰(`/play`)으로 즐기는 실리콘밸리 스타트업 파티 게임 (1인 리허설 `/sim` 지원)
- **기술 스택 (단일 포트 · Zero External Dependencies)**
  - Frontend: `React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Framer Motion + Lucide`
  - Backend: `Node.js 22 + Express 5 + Socket.IO` (인메모리 `Map` 저장 + 2시간 TTL 자동 정리 + `playerToken` 재접속 복구)
  - 개발(`npm run dev`)·프로덕션(`npm run build && npm start`) 모두 **단일 포트(`PORT || 3000`)** 로 동작
  - **외부 DB · 유료 API · 외부 이미지/오디오 파일 0개** (Web Audio API 신디사이저 SFX, 로컬 `qrcode` SVG, 인라인 SVG/HTML5 Canvas, 클라이언트 Canvas PNG 보도자료 카드 저장)
- **네이밍 금지 규칙**: 특정 소그룹명 하드코딩 **절대 금지** (`server/__tests__/security.test.ts`에서 자동 검사). 우승 타이틀은 항상 동적 `[선정 브랜드명] CEO`.

---

## 3. 핵심 파일 맵 (어디를 고치면 되는지)

| 영역 | 파일 경로 | 역할 |
| :--- | :--- | :--- |
| **타입/스키마** | `shared/types.ts` | 12개 `GamePhase`, `HostRoomView`, `PlayerRoomView`, `CapTableEntry`, `DebateTimerState`, `DebateStanceEntry`, `GuessHighlights`, `SpecialRoleAssignment`, `RoundAwardWinner`, `FinalOutcome` |
| **수학/스코어링 엔진** | `shared/scoring.ts` | Borda 점수, 자기 투표 제외, 안목 일치도(40/40/20), 정확히 `100.0%`(`1000` tenths) 캡테이블(`≤50.0%` 상한), CEO 의결·캐스팅보트, 4대 엔딩, **멘토·감사 선정**, **브랜딩/피치 1위**, **실사 하이라이트(변장왕·투명 파운더·최대 오해상)** |
| **파티 프롬프트 뱅크** | `shared/partyPrompts.ts` | 로컬 제로-디펜던시 **랜덤 스타트업 영감 룰렛(18종)** 및 **데모데이 VC 돌발 질문 카드(14종)** |
| **다국어/카피(KR/EN)** | `shared/i18n.ts` | 모든 UI 문구, 12단계 라운드명, 데모데이·이사회 변론 리액션, 1탭 입장 선언 문구, 스페셜 에디션 선물 문구 |
| **서버/소켓/RPC** | `server/index.ts`, `server/roomManager.ts`, `server/pitchTimer.ts`, `server/demoBots.ts` | 단일 포트 서빙, Socket.IO + `/api/rpc` HTTP 폴백, `authorizeHost` 권한 검증, 로비 강퇴, 블라인드 프로젝션, 1:1 실사 중복 차단, 데모데이/30초 변론 서버 타이머, 봇 AI |
| **보도자료 PNG 저장** | `src/lib/pressCardExport.ts` | 외부 서버 없이 브라우저 Canvas로 Warm Light 시리즈 A 보도자료 카드 PNG 다운로드 |
| **디자인 토큰** | `src/styles/tokens.css`, `index.html` | Apple × Claude Warm Light 토큰, `Pretendard` + `JetBrains Mono` |
| **페이지** | `src/pages/TitlePage.tsx`, `HostPage.tsx`, `PlayPage.tsx`, `SimPage.tsx` | 무스크롤 타이틀(`/`), 보드룸 스크린(`/host`), 엔젤 단말기(`/play`), 자동입장 리허설(`/sim`) |
| **로고 마크 & 공통** | `src/components/shared/AngelBridgeMascot.tsx`, `RoleCheatSheet.tsx`, `ConnectionBadge.tsx`, `PhaseCurtainOverlay.tsx` | 5개 웜톤 십자가 + 현수교 애니메이션 SVG, 규칙/선물 모달, 연결 배지, 커튼 전환 |
| **호스트 화면** | `src/components/host/HostEarlyStages.tsx`, `HostLateStages.tsx` | 로비(강퇴 포함)·스텔스·밸류에이션·실사(하이라이트 3종)·데모데이(VC 돌발 Q&A)·캡테이블·**이사회 30초 CEO 변론**·CEO의결·시리즈A 발표(PNG 저장) |
| **폰 화면** | `src/components/play/LogoCanvasStudio.tsx`, `RankBallot.tsx`, `GuessMatcher.tsx`, `PhonePhases.tsx` | 2x Retina 9색 로고 캔버스 + 랜덤 영감 뽑기, 순위표, 1:1 중복 방지 실사 드롭다운, 데모데이/이사회 변론 1탭 입장 선언·리액션·CEO 투표·PNG 저장 |
| **배포 설정** | `Dockerfile`, `render.yaml`, `fly.toml`, `.dockerignore` | Multi-stage Node 22 Alpine 빌드, Render Free Blueprint (`oregon`, `/api/health`) |
| **자동화 테스트** | `shared/__tests__/scoring.test.ts` (11), `server/__tests__/e2e.test.ts` (1), `server/__tests__/security.test.ts` (3) | 총 **15개** 단위·통합·보안 테스트 |

---

## 4. 게임 규칙 & 반드시 유지할 로직

### 12단계 진행 흐름
1. `LOBBY` (엔젤 펀딩 테이블 집합) — QR + 4자리 딜 코드, 피치 시간 설정, `+5명 엔젤 봇`, 호스트 참가자 내보내기(`×`)
2. `BRANDING` (스텔스 스타트업 설립) — 2x Retina 9색 팔레트 로고 드로잉 + 이름/비전/섹터 등록 + **💡 랜덤 영감 뽑기**
3. `BRAND_RANKING` (블라인드 시드 밸류에이션) — 창업자 완전 비공개, 자기 회사 제외 순위표
4. `BRAND_RESULTS` (시드 밸류에이션 발표) — 창업자 여전히 비공개
5. `GUESS_CREATOR` (파운더 실사) — **1:1 중복 선택 방지**(이미 고른 사람은 다른 드롭다운에서 자동 제외 + 서버에서도 차단)
6. `GUESS_RESULTS` (스텔스 해제 · 파운더 공개) — 창업자 공개 + 실사 적중률 순위 + **최고의 변장왕 · 가장 투명한 파운더 · 최대 오해상** 하이라이트
7. `PITCHING` (샌드힐 데모데이 피치장) — 서버 동기화 타이머 + **🎲 랜덤 VC 돌발 질문 카드** + 실시간 리액션(`🚀 10x`, `🦄 유니콘`, `💰 텀시트`, `🔥 피벗각`)
8. `PITCH_RANKING` (데모데이 최종 투자 심사) — 자기 회사 제외 피치 순위표
9. `BOARD_REVEAL` (이사회 소집 & 지분 확정) — 브랜드(100)+피치(100) 1위 스타트업·파운더 확정 + **정확히 `100.0%` 지분표** (`브랜드 안목 40% + 파운더 실사 40% + 피치 안목 20%`, 1인 최대 `50.0%`, 1위 = 이사회 의장)
10. `BOARD_DEBATE` (이사회 30초 CEO 변론) — **소액주주 → 대주주 → 의장 피날레** 순 서버 동기화 30초 타이머 + 발언자 **1탭 TV 속보 입장 선언**(`🤝 파운더 지지`, `🙋 셀프 CEO 출마`, `🎯 깜짝 추천`, `🚫 이 분만은 불가`) + 보드룸 실시간 리액션(`👏 동의`, `🍿 팝콘각`, `🤨 쿠데타각`, `🚨 이해충돌`)
11. `CEO_VOTE` (긴급 이사회 CEO 선임 의결) — 지분 가중 투표, 동률 시 이사회 의장 캐스팅보트
12. `FINAL_RESULTS` (시리즈 A 거버넌스 취임 발표) — 4대 엔딩(`Triple Crown Monopoly`, `Founder-Led Unicorn`, `Activist Boardroom Takeover`, `The Eric Schmidt Play`) + 특수 역할·부문별 수상 공개 + **📸 보도자료 카드 PNG 저장**

### 특수 역할 & 부문별 수상 규칙
- **멘토 (Mentor)**: 선정된 CEO의 스타트업에 **가장 높은 합산 점수(브랜드+피치)**를 준 멤버 *(이사회 의장·CEO 본인 제외, 원조 파운더·타 이사회원 가능, 동점 시 이사회 순위 우선)*
- **감사 · 오딧 (Auditor)**: 선정된 CEO의 스타트업에 **가장 낮은 합산 점수**를 준 멤버 *(이사회 의장·CEO·멘토 제외, 동점 시 이사회 의결 순위가 가장 높은 사람)*
- **최고 브랜딩상 (`brandWinner`)**: 시드 밸류에이션(`brandRank`) 1위 스타트업 & 창업자
- **데모데이 MVP (`pitchWinner`)**: 라이브 피치(`pitchRank`) 1위 스타트업 & 창업자

### 스페셜 에디션 모티베이션 (현재 적용 문구 — `shared/i18n.ts`에서 언제든 수정 가능)
- **파운더 · 이사회 의장 · CEO 선물**: 브릿지 오브 엔젤스 창작자 **정진호 (Jin Ho Chung)**
- **멘토 (Mentor) 선물**: 최종 선임 **CEO**가 직접 증정
- **감사 / 오딧 (Auditor) 미션**: 브릿지 오브 엔젤스 창작자 **선물하기 돕기**

---

## 5. 디자인 & UX 지침 (엄격 준수)

- **Warm Light 테마 전용 (다크모드 절대 금지)**
  - 캔버스 `#FAF8F5` (상단 미세 피치/샴페인 방사형 그라디언트), 세라믹 카드 `#FFFFFF` (`1px solid rgba(28,25,23,0.08)`), 폰 단말기 `#F3EFE8`
  - 텍스트 `#1C1917` / 보조 `#6E675F`, 메인 포인트 `#D96B43` (테라코타 코럴), 의장·우승 골드 `#C8963E` (텍스트용 `#A87B2D`)
- **폰트 2종 통일**: `Pretendard` (전체 UI/헤딩, `-0.025em`) + `JetBrains Mono` (**오직 숫자·타이머·딜 코드·`%`에만 사용**). 세리프 금지.
- **상단 SVG 심볼 (`AngelBridgeMascot.tsx`)**: 천사/날개 형상 사용 금지 — **테라코타 현수교 위에 조그마한 웜톤 십자가 5개가 부드럽게 둥둥 떠다니는 미니멀 애니메이션 SVG** 유지.
- **무스크롤(Zero-Scroll) 1페이지 원칙**: 데스크톱 `/` 및 모바일 `/play` 첫 화면은 스크롤 없이 한 화면에 들어오도록 유지하고, 상세 규칙·선물은 모달(`RoleCheatSheet`)로 분리.
- **실리콘밸리 보드룸 카피 유지**: "TV 스테이지", "모바일 폰" 같은 개발자 용어 대신 "메인 보드룸 스크린", "엔젤 투자자 패스", "딜 코드" 톤 유지.

---

## 6. Render 배포 & 유지보수 체크리스트

- **수정 후 필수 검증 명령어**:
  ```bash
  npm run verify
  # = tsc --noEmit && tsc -p tsconfig.server.json --noEmit && vitest run && vite build && tsc -p tsconfig.server.json
  ```
- **Render 자동 배포**: `main` 브랜치에 푸시하면 `render.yaml`(`autoDeploy: true`)에 따라 Render가 자동으로 Docker 재빌드 & 무중단 배포를 수행합니다.
- **Render 운영 주의사항**:
  - 인메모리 방 상태 특성상 **단일 인스턴스(1개)** 유지 필수.
  - Free 티어는 15분 무활동 시 슬립(재기동 ~30~50초)되므로, **모임 시작 2~3분 전 `/host`를 미리 열어두기**.
  - 헬스체크 엔드포인트: `GET /api/health` (활성 방 수 `rooms`, 접속 소켓 수 `sockets`, `uptimeSec` 반환).
