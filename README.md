# AI 모의면접 MVP

자소서 기반 예상 질문 생성 → 질문 선택 → 가상 면접관과 면접 → 피드백까지의 **화면 흐름**을 구현한 Next.js + TypeScript 앱입니다.
AI/음성 기능은 모두 목업(mock)이며, API 키 없이 동작합니다. 앞으로 만들 기능과 구조는 [PRD.md](PRD.md)를 보세요.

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

## 화면 흐름

| 경로 | 화면 | 현재 상태 |
| --- | --- | --- |
| `/` | 홈 | 완성 |
| `/setup` | 회사·직무·면접유형·자소서 입력 | 완성 (txt/md 업로드 가능, PDF/DOCX 파싱은 서버 필요) |
| `/questions` | AI 질문 후보 선택·순서 변경·직접 추가 | 질문은 서버 `POST /api/questions`에서 받음 (테스트 모드) |
| `/interview` | 가상 면접관과 질의응답, 꼬리질문 | 면접관 반응·꼬리질문은 목업, 음성 대신 텍스트 입력 |
| `/result` | 종합 점수, 질문별 강점·개선점 | 평가는 목업 (답변 길이 기반 임시 점수) |

## 구조

```
src/
  app/                       ← 화면(경로) — page.tsx 하나가 화면 하나
    layout.tsx               ← 공통 레이아웃 (상단 바, 진행 단계)
    setup/ questions/ interview/ result/
  app/api/questions/         ← 서버 API (질문 생성)
  server/                    ← 서버 전용 코드 (테스트 모드 스위치, 가짜 데이터)
  services/api.ts            ← 화면이 서버를 부르는 창구
  schemas.ts                 ← 화면·서버 데이터 약속 (zod)
  context/InterviewContext   ← 페이지 간 공유 상태 (sessionStorage 저장)
  components/Interviewer.tsx ← 가상 면접관 (추후 TTS/아바타 연결 지점)
  types.ts                   ← 화면·서비스 공통 타입
```

## 나중에 실제 기능 붙이는 곳

코드에서 `TODO(API)`, `TODO(음성)`으로 검색하면 연결 지점이 모두 나옵니다.

- **질문 생성** — `app/api/questions/route.ts` (`TODO(#24)`)
- **면접관 반응/꼬리질문** — `services/api.ts` `getInterviewerResponse()`
- **평가** — `services/api.ts` `evaluateInterview()`
- **자소서 PDF/DOCX 파싱** — `app/setup/page.tsx` `handleFile()`
- **음성 (TTS·STT)** — `app/interview/page.tsx`의 타이핑 효과(→ TTS), `startAnswer`/`finishAnswer`(→ 녹음·STT)

함수의 입력/반환 형태만 유지하면 화면 코드는 고칠 필요가 없습니다.

> ⚠️ API 키는 클라이언트 코드나 `NEXT_PUBLIC_` 접두사 환경변수에 넣지 마세요. 브라우저에 그대로 노출됩니다.
> 키는 로컬은 `.env.local`, 배포는 Vercel 환경변수에 두고, 서버 코드(`/api/*` 라우트)에서만 읽으세요.
