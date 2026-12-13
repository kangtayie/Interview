# aiin 모의면접

**내 자기소개서로 하는 실전 면접 연습 서비스**입니다.
지원 직무와 자소서를 넣으면 AI가 내 자소서에 맞춘 면접 질문 3개를 만듭니다. 가상 면접관이 질문을 소리 내어 읽고, 내 답변을 듣고 나면 답변 속 내용을 파고드는 압박형 꼬리질문을 이어서 묻습니다.
면접이 끝나면 질문마다 녹화된 내 영상과 받아쓴 답변을 다시 볼 수 있습니다.

> 개발 중인 MVP입니다. API 키 없이도 테스트 모드(mock)로 처음부터 끝까지 동작합니다.
> 기능 목표, 면접 규칙, 할 일 전체는 [PRD.md](PRD.md)에 있습니다.

## 주요 기능

| 단계 | 하는 일 |
| --- | --- |
| 1. 정보 입력 | 지원 직무를 고르고 자소서를 넣습니다. 붙여넣기, PDF(3MB까지), Word(docx)·한글(hwp·hwpx)·txt(25MB까지)를 받습니다 |
| 2. 장비 점검 | 카메라·마이크를 각각 켜고 끄며 내 얼굴을 미리 봅니다. 권한이 막혔을 때 푸는 방법도 안내합니다 |
| 3. 면접 진행 | 면접관이 질문을 읽어 주면 3초 뒤 답변을 시작합니다(답변 90초, 자기소개는 60초). 답변하는 동안 녹화와 받아쓰기가 함께 돌고, 끝나면 꼬리질문 1개를 이어서 묻습니다 |
| 4. 다시 보기 | 질문별로 녹화 영상(재생·내 컴퓨터에 저장)과 받아쓴 답변을 봅니다 |
| 지난 면접 | 이전 면접 기록을 열거나 지웁니다. Google로 로그인하면 계정에 저장돼 다른 기기에서도 보입니다 |

## 개발 현황

| 경로 | 화면 | 지금 되는 것 |
| --- | --- | --- |
| `/` | 홈 | ✅ Google로 시작하기 (로그인을 켰을 때) |
| `/setup` | 정보 입력 | ✅ 질문 3개 생성. PDF는 AI가 직접 읽고, docx·hwp는 브라우저에서 글자만 뽑아 보냄 |
| `/check` | 장비 점검 | ✅ 카메라·마이크 켜기, 장치 고르기, 권한 거부 안내 |
| `/interview` | 면접 진행 | ✅ 음성 질문 → 답변 녹화·받아쓰기 → 꼬리질문. 🚧 준비 30초 타이머는 아직 없음 |
| `/review` | 다시 보기 | ✅ 영상·받아쓴 글. 🚧 말하기 지표(#16)·AI 피드백(#13)은 준비 중 |
| `/feedback` | 실전 피드백 | 🟡 보고서 샘플 1개 (질문별 내 답변·모범답안·한 줄 피드백, PDF로 저장). 내용은 `lib/sampleReport.ts` |
| `/coins` | 코인 구매 | ✅ 계좌이체 구매 요청(1~10개), 내 요청 내역. 면접 1회 = 1코인 |
| `/admin/coins` | 코인 충전 관리 | ✅ 관리자가 입금 확인 후 충전·거절, 이메일로 직접 넣기·빼기 |
| `/admin/stats` | 방문·이탈 통계 | ✅ 관리자만. 날짜별 방문·방문자·가입자, 유입 경로, 기기, 단계별 이탈, 코인 부족 이탈 |
| `/history` | 지난 면접 | ✅ 목록 열기·삭제. 🚧 점수 요약(#20)은 준비 중 |
| `/privacy`, `/terms` | 개인정보처리방침, 이용약관 | ✅ 모든 화면 아래 푸터에서 링크 |

받아쓰기는 Chrome의 Web Speech API를 씁니다. 다른 브라우저에서는 받아쓰기 없이 안내 문구가 나옵니다.

## 기술 스택

- **앱**: Next.js (App Router) · React · TypeScript
- **데이터 검사**: zod (화면과 서버가 주고받는 데이터 모양을 `src/schemas.ts` 한곳에서 정의)
- **AI**: OpenAI API, 서버에서만 호출
  - 자소서 분석·질문 생성: `gpt-6-sol`
  - 꼬리질문: `gpt-5.4-mini`
  - 면접관 음성: `gpt-realtime-2.1-mini`
- **면접관 음성**: Azure 음성(키가 있으면 1순위) → OpenAI Realtime → 브라우저 음성 → 글로만, 순서로 쓸 수 있는 것을 고릅니다
- **로그인·기록**: Supabase (Google 로그인, Postgres + RLS). 영상은 항상 브라우저(IndexedDB)에만 저장
- **품질 관리**: ESLint, GitHub Actions CI, git 훅

## 팀원용 시작 가이드

### 0. 준비물

- **레포 접근 권한**: private 레포라 초대를 받아야 합니다. GitHub 메일로 온 초대를 수락하세요.
- **Git**: https://git-scm.com
- **Node.js 20.9 이상** (LTS 권장): https://nodejs.org — 설치 후 `node -v`로 확인

### 1. 처음 한 번: 코드 받고 실행

```bash
git clone https://github.com/kangtayie/Interview.git
cd Interview
npm install
npm run dev
```

브라우저(Chrome 권장)에서 http://localhost:3000 을 열면 됩니다. 종료는 터미널에서 `Ctrl + C`.

> 테스트용 자소서는 `samples/` 폴더에 있습니다. `/setup` 화면에서 파일을 올리거나 내용을 붙여넣어 보세요.

### 2. 작업할 때마다: 이슈 → 브랜치 → 커밋 → PR

> **커밋·이슈·브랜치·PR 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)를 꼭 읽어 주세요.**
> `npm install`을 하면 git 훅이 켜져서, 커밋 메시지 형식이 틀리거나 `main`에 직접 커밋하면 커밋이 막힙니다.

```bash
# GitHub에서 이슈를 만든 뒤 (예: 7번)
git fetch origin
git switch -c 7-feat/작업내용 origin/main     # 최신 main에서 브랜치 생성
npm install                                  # package.json이 바뀌었을 때만 필요
# ... 코드 수정 ...
git add .
git commit -m "feat(Questions): 질문 순서 바꾸기"   # <타입>(<범위>): <제목>
git push -u origin 7-feat/작업내용
# → GitHub에서 PR 생성 (타입 라벨 + 담당자 지정, 본문에 close #7)
```

- 푸시하기 전에 `git status`로 올라갈 파일을 확인하세요.
- `node_modules/`, `.next/`, `.env*`는 `.gitignore`로 제외되어 있으니 올리지 않습니다.
- PR은 CI(커밋 메시지·린트·빌드·라벨/담당자 검사)가 모두 ✅여야 머지합니다.

### 기타 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 (저장하면 화면 자동 갱신) |
| `npm run build` | 배포용 빌드 (타입 검사 포함) → `.next/` 생성 |
| `npm run start` | 빌드 결과를 로컬에서 실행 |
| `npm run lint` | ESLint 검사 |

## 환경변수

`.env.example`을 복사해 `.env.local`을 만들면 됩니다. **아무것도 안 만들어도 테스트 모드로 동작합니다.** 항목마다 자세한 설명은 `.env.example`에 있습니다.

| 이름 | 값 | 설명 |
| --- | --- | --- |
| `AI_MODE` | `mock` (기본) / `live` | `mock`이면 AI를 부르지 않고 테스트 데이터로 동작. `live`면 OpenAI를 부르고, 키가 없거나 호출이 실패하면 테스트 데이터로 답하며 화면에 알림 |
| `OPENAI_API_KEY` | (`live`일 때) | OpenAI API 키 |
| `OPENAI_RESUME_MODEL`, `OPENAI_TEXT_MODEL`, `OPENAI_REALTIME_MODEL`, `OPENAI_REALTIME_VOICE` | (선택) | 모델·목소리를 바꿀 때만. 비우면 위 기술 스택의 기본값 |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_VOICE` | (선택) | 면접관 음성. 키가 있으면 `AI_MODE`와 상관없이 1순위로 씀 (무료 F0 등급, 매달 50만 자) |
| `COIN_BANK_NAME`, `COIN_BANK_ACCOUNT`, `COIN_BANK_HOLDER` | (선택) | 코인 계좌이체 입금 계좌. 로그인한 사용자의 구매 화면에만 보이고, 계좌번호를 누르면 '은행 계좌번호'로 복사됨. 은행·계좌번호가 비면 구매 요청을 받지 않음(예금주는 선택) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | (선택) | 넣으면 Google 로그인과 계정별 면접 기록 저장이 켜짐. 비우면 기록은 브라우저에만 (#39) |

> ⚠️ API 키는 화면 코드나 `NEXT_PUBLIC_` 접두사 환경변수에 넣지 마세요. 브라우저에 그대로 노출됩니다.
> 키는 로컬은 `.env.local`, 배포는 Vercel 환경변수에 두고, 서버 코드(`/api/*` 라우트)에서만 읽으세요.

### 로그인 설정 (#39, 선택)

키가 없어도 앱은 그대로 동작합니다. 로그인을 켜려면 한 번만 아래를 합니다.

1. [Supabase](https://supabase.com)에서 새 프로젝트를 만든다 (Free 등급, 지역은 Seoul).
2. SQL Editor에 `supabase/migrations/20261208000000_interview_sessions.sql`을 붙여 넣고 Run → `interview_sessions` 테이블과 본인 기록만 보이게 하는 권한(RLS)이 생긴다.
3. Google Cloud Console → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹 애플리케이션)를 만든다.
   승인된 리디렉션 URI에 `https://<프로젝트 id>.supabase.co/auth/v1/callback`을 넣는다.
4. Supabase → Authentication → Sign In / Providers → Google을 켜고 3의 클라이언트 ID·보안 비밀번호를 넣는다.
5. Supabase → Authentication → URL Configuration
   - Site URL: `http://localhost:3000` (배포 뒤에는 배포 주소)
   - Redirect URLs: `http://localhost:3000/auth/callback` (배포 주소도 `https://<배포 주소>/auth/callback`으로 추가)
6. Project Settings → API Keys에서 URL과 publishable 키를 `.env.local`의 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`에 넣고 `npm run dev`를 다시 켠다.
7. Google Cloud → Google 인증 플랫폼 → 대상: 앱이 '테스트 중'이면 테스트 사용자로 넣은 계정만 로그인된다(최대 100명).
   누구나 로그인하게 하려면 배포 뒤 브랜딩에 홈페이지, `/privacy`(개인정보처리방침), `/terms`(이용약관) 주소와 승인된 도메인을 넣고 '앱 게시'를 누른다.

키를 넣으면 로그인해야 면접을 할 수 있습니다. 시작 화면(`/`)에서 Google로 로그인하면 정보 입력(`/setup`) → 장비 점검(`/check`)으로 이어지고,
로그인하지 않고 면접 화면을 열면 시작 화면으로 돌아갑니다(`src/proxy.ts`). 키가 없으면 로그인 없이 쓰고 기록은 브라우저에만 남습니다.
로그인하면 면접 기록(질문·받아쓴 글)은 계정에 저장되고, 답변 영상은 그 브라우저에만 남습니다.
로그인 전에 브라우저에 저장해 둔 기록은 처음 로그인할 때 계정으로 옮겨집니다.

### 코인 설정 (면접 1회 = 1코인)

로그인을 켜면 코인도 함께 켜집니다. 로그인 기능이 꺼진 서버(로컬 개발)는 코인 없이 면접합니다.

1. SQL Editor에 `supabase/migrations/20261208120000_coins.sql`을 붙여 넣고 Run → 지갑·구매 요청·면접권·코인 내역 표와 DB 함수가 생긴다.
   코인은 사용자가 표를 직접 고칠 수 없고 DB 함수로만 바뀐다. 관리자 계정은 이 파일의 `app_admins`에 적는다.
2. `.env.local`과 Vercel 환경변수에 입금 계좌 `COIN_BANK_NAME`, `COIN_BANK_ACCOUNT`, `COIN_BANK_HOLDER`를 넣는다.

흐름
- 가격: 정가 5,000원, 지금은 80% 할인해 1코인 990원. 실제 금액은 DB 함수 `coin_unit_price()`(최신 값은 `supabase/migrations/20261208170000_coin_price_990.sql`)가 정하고,
  정가는 `src/services/coins.ts`의 `COIN_LIST_PRICE`. 할인율은 화면이 둘을 비교해 계산한다(반올림).
- 시작: '면접 연습 시작하기'를 누르면 `POST /api/coins/start`가 코인 1개를 쓰고 면접권을 준다. 관리자는 차감하지 않는다.
  코인이 없으면 `/coins`(구매)로 간다. 질문을 만들기 전에 나갔다면 24시간 안에 다시 눌러도 다시 차감하지 않는다.
  로그인하고 바로 정보 입력으로 와서 면접권이 없으면, '다음'을 누를 때 면접권을 받고(코인 1개) 코인이 없으면 `/coins`로 간다.
- AI: 질문 만들기(`/api/questions`)는 면접권을 1번 쓴다(1장으로 3번까지, 24시간). 꼬리질문·면접관 음성은 질문을 만든 면접권이 있어야 한다.
- 구매: `/coins`에서 코인 수(1~10개)를 고르고 계좌로 입금한 뒤 입금자 이름으로 요청한다.
- 충전: 관리자가 `/admin/coins`에서 통장의 입금자·금액을 확인하고 '입금 확인 · 충전'을 누르면 그 계정에 코인이 들어간다.
  안내 기한은 요청 후 1~12시간이고, 12시간이 지난 요청은 빨갛게 보인다. 요청 없이 이메일로 코인을 넣거나 뺄 수도 있다.

### 방문 통계 설정 (#55)

1. SQL Editor에 `supabase/migrations/20261209000000_analytics.sql`을 붙여 넣고 Run → 이용 기록 표(`analytics_events`, `analytics_excluded_visitors`)와
   DB 함수 `log_event()`, `admin_analytics()`가 생긴다. 코인 SQL(`20261208120000_coins.sql`) 다음에 실행한다. 여러 번 실행해도 된다.
2. 관리자 계정(`app_admins`)으로 `/admin/stats`를 연다. `/admin/coins` 머리에도 링크가 있다.

흐름
- 기록: 화면이 단계마다 `POST /api/events`로 보내고, 서버가 `log_event()`로 넣는다. 표는 누구도 직접 읽거나 쓰지 못한다.
  IP·이름·이메일은 넣지 않는다. 방문자는 브라우저에 저장한 무작위 번호로만 구분하고, 30분 넘게 쉬었다가 오면 새 방문으로 센다.
- 관리자 제외: 관리자 계정의 기록은 넣지 않고, 그 브라우저의 로그인 전 기록도 통계에서 뺀다.
- 보관: 1년 지난 기록은 `log_event()`가 지운다.
- 유입 경로: 처음 들어온 경로만 기억한다. `?from=값` > 에브리타임에서 온 링크 > 다른 사이트 주소 > `direct`(주소 입력·QR 등).
  홍보 링크는 루트 주소에 붙인다: 에브리타임 `https://aiin.ai.kr/?from=eta`, 포스터 QR `https://aiin.ai.kr/?from=qr`
  (영문 소문자·숫자·`-`·`_` 30자까지).

## 서버 API

| 경로 | 하는 일 |
| --- | --- |
| `POST /api/questions` | 직무·자소서(글 또는 PDF)로 질문 3개 생성 |
| `POST /api/follow-up` | 질문과 받아쓴 답변으로 꼬리질문 1개 생성 |
| `GET /api/tts`, `POST /api/tts` | Azure 음성을 쓸 수 있는지 확인, 문장을 음성으로 변환 |
| `POST /api/realtime-token` | OpenAI Realtime 음성용 임시 토큰 발급 |
| `GET /api/me` | 로그인 상태 |
| `/api/sessions`, `/api/sessions/[id]` | 내 면접 기록 읽기·저장·삭제 (로그인했을 때) |
| `GET /api/coins`, `POST /api/coins/start` | 내 코인·구매 요청 조회, 면접 시작(코인 1개 차감) |
| `POST /api/coins/requests`, `DELETE /api/coins/requests/[id]` | 계좌이체 구매 요청, 취소 |
| `GET /api/admin/coins`, `POST /api/admin/coins/[id]`, `POST /api/admin/coins/adjust` | 관리자: 요청 목록, 승인·거절, 직접 넣기·빼기 |
| `POST /api/events` | 이용 기록 1건 (항상 204) |
| `GET /api/admin/stats?range=today\|7d\|all` | 관리자: 방문·이탈 통계 |

AI 응답에는 `meta { mode, notice }`가 붙고, 실패하면 `{ error: { code, message } }`를 돌려줍니다. `message`는 화면에 그대로 보여 줄 수 있는 한국어 문구입니다.

## 폴더 구조

```
src/
  app/                       ← 화면(경로) — page.tsx 하나가 화면 하나
    layout.tsx               ← 공통 레이아웃
    setup/ check/ interview/ review/ history/ privacy/ terms/
    api/                     ← 서버 API (위 표)
    auth/                    ← Google 로그인·콜백·로그아웃
  proxy.ts                   ← 요청마다 로그인 토큰 갱신, 로그인 안 했으면 시작 화면으로
  server/                    ← 서버 전용 코드 (테스트 모드 스위치, OpenAI·Azure·Supabase 호출, 프롬프트, 테스트 데이터)
  services/api.ts            ← 화면이 서버를 부르는 창구
  context/                   ← 페이지 간 공유 상태 (면접 회차, 카메라·마이크, 로그인, 지난 면접)
  hooks/                     ← 녹화, 받아쓰기, 면접관 음성, 마이크 소리 크기
  lib/                       ← 문서 글자 뽑기, PDF 검사, 기록 저장(IndexedDB·서버), 이용 기록, 입 모양 등
  components/                ← 가상 면접관, 다시 보기, 사이드바·푸터 등 화면 조각
  schemas.ts                 ← 화면·서버 데이터 약속 (zod), 질문 수·시간 같은 상수
  types.ts                   ← 공통 타입
supabase/migrations/         ← DB 테이블과 권한(RLS) SQL
samples/                     ← 테스트용 자소서
```

## 남은 작업 찾기

코드에서 `TODO(#번호)`로 검색하면 PRD 할 일 번호별로 아직 비어 있는 곳이 나옵니다.

- **말하기 지표** — `components/ReviewView.tsx` (`TODO(#16)`)
- **AI 피드백** (기준별 점수, 문장 단위 개선점) — `components/ReviewView.tsx` (`TODO(#13)`)
- **지난 면접 점수 요약** — `app/history/page.tsx` (`TODO(#20)`)
- **AI 호출 횟수 상한** — `app/api/tts/route.ts`, `app/api/realtime-token/route.ts` (`TODO(#27)`)

## 문서

- [PRD.md](PRD.md): 기능 목표, 면접 규칙, 할 일 목록
- [CONTRIBUTING.md](CONTRIBUTING.md): 이슈·브랜치·커밋·PR 규칙
