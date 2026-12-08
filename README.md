# AI 모의면접 MVP

지원 직무와 자소서를 넣으면 질문 3개를 만들고, 가상 면접관이 질문과 압박형 꼬리질문을 이어 가는 모의면접 Next.js + TypeScript 앱입니다.
AI는 테스트 모드(mock)로 동작해 API 키 없이 실행됩니다. 음성·영상 기능은 차례로 붙이는 중입니다. 앞으로 만들 기능과 구조는 [PRD.md](PRD.md)를 보세요.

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

브라우저에서 http://localhost:3000 을 열면 됩니다. 종료는 터미널에서 `Ctrl + C`.

> 테스트용 자소서는 `samples/` 폴더에 있습니다. `/setup` 화면에서 txt 파일을 업로드하거나 내용을 붙여넣어 보세요.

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

`.env.example`을 복사해 `.env.local`을 만들면 됩니다. **아무것도 안 만들어도 테스트 모드로 동작합니다.**

| 이름 | 값 | 설명 |
| --- | --- | --- |
| `AI_MODE` | `mock` (기본) / `live` | `mock`이면 Claude 없이 가짜 데이터로 동작. `live` 실제 연결은 M2에서 |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | (선택) | 넣으면 Google 로그인과 계정별 면접 기록 저장이 켜진다. 비우면 기록은 브라우저에만 (#39) |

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
로그인하지 않고 면접 화면을 열면 시작 화면으로 돌아갑니다(`src/proxy.ts`). 키가 없으면 예전처럼 로그인 없이 쓰고 기록은 브라우저에만 남습니다.
로그인하면 면접 기록(질문·받아쓴 글·피드백)은 계정에 저장되고, 답변 영상은 지금처럼 그 브라우저에만 남습니다.
로그인 전에 브라우저에 저장해 둔 기록은 처음 로그인할 때 계정으로 옮겨집니다.

## 화면 흐름

| 경로 | 화면 | 현재 상태 |
| --- | --- | --- |
| `/` | 홈 (로그인 전: Google로 시작하기) | 완성 |
| `/setup` | 지원 직무·자소서 입력 → 질문 3개 생성 | 질문은 서버 `POST /api/questions` (테스트 모드), PDF(3MB까지)·txt·md 업로드 가능, PDF는 `gpt-6-sol`이 읽고 질문 생성 (#22) |
| `/check` | 장비 점검 | 뼈대만 (카메라 #3, 마이크 미터 #18) |
| `/interview` | 질문 3개 × (본 질문 → 답변 → 꼬리질문 → 답변) | 꼬리질문은 화면 임시 목업(#8), 음성 대신 텍스트 입력(#11·#15) |
| `/review` | 질문별 답변 다시 보기 | 답변 글과 영상(재생·내 컴퓨터에 저장), 지표 #16·피드백 #13 자리만 |
| `/history` | 지난 면접 목록 | 로그인하면 계정, 아니면 브라우저에 저장된 기록 (#39) |
| `/privacy`, `/terms` | 개인정보처리방침, 이용약관 | 로그인 없이 열림. 모든 화면 아래 푸터에서 링크. 문의 메일은 `src/lib/legal.ts` (#39) |

## 구조

```
src/
  app/                       ← 화면(경로) — page.tsx 하나가 화면 하나
    layout.tsx               ← 공통 레이아웃 (상단 바, 진행 단계)
    setup/ check/ interview/ review/ history/
  app/api/questions/         ← 서버 API (질문 생성)
  app/api/me, api/sessions/  ← 로그인 상태, 내 면접 기록 읽기·저장·삭제 (#39)
  app/auth/                  ← Google 로그인·콜백·로그아웃 (#39)
  proxy.ts                   ← 요청마다 로그인 토큰 갱신 (#39)
  server/                    ← 서버 전용 코드 (테스트 모드 스위치, 가짜 데이터)
  services/api.ts            ← 화면이 서버를 부르는 창구
  schemas.ts                 ← 화면·서버 데이터 약속 (zod)
  context/InterviewContext   ← 페이지 간 공유 상태 (sessionStorage 저장)
  context/AuthContext        ← 로그인 상태 (#39)
  context/HistoryContext     ← 지난 면접 목록. 로그인하면 계정, 아니면 브라우저(IndexedDB)
supabase/migrations/         ← DB 테이블과 권한(RLS) SQL
  components/Interviewer.tsx ← 가상 면접관 (추후 TTS/아바타 연결 지점)
  types.ts                   ← 화면·서비스 공통 타입
```

## 나중에 실제 기능 붙이는 곳

코드에서 `TODO(#번호)`로 검색하면 PRD 할 일 번호별 연결 지점이 나옵니다.

- **질문 생성 (Claude)** — `app/api/questions/route.ts` (`TODO(#24)`)
- **꼬리질문** — `services/api.ts` `getFollowUp()` (`TODO(#8)`)
- **자소서 PDF** — `app/setup/page.tsx` `handleFile()` (`TODO(#21)`)
- **카메라·마이크** — `app/check/page.tsx` (`TODO(#3)`, `TODO(#18)`)
- **음성·녹화** — `app/interview/page.tsx` (녹화 `hooks/useAnswerRecorder.ts`, 영상 저장 `lib/historyStore.ts`)
- **다시 보기** — `app/review/page.tsx` (`TODO(#13)` 피드백, `TODO(#16)` 지표. 영상은 `components/AnswerVideo.tsx`)

> ⚠️ API 키는 클라이언트 코드나 `NEXT_PUBLIC_` 접두사 환경변수에 넣지 마세요. 브라우저에 그대로 노출됩니다.
> 키는 로컬은 `.env.local`, 배포는 Vercel 환경변수에 두고, 서버 코드(`/api/*` 라우트)에서만 읽으세요.
