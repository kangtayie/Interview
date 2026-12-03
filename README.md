# AI 모의면접 — 프론트엔드 MVP

자소서 기반 예상 질문 생성 → 질문 선택 → 가상 면접관과 면접 → 피드백까지의 **화면 흐름**을 구현한 프론트엔드입니다.
AI/음성 기능은 모두 목업(mock)이며, API 키 없이 동작합니다.

## 팀원용 시작 가이드

### 0. 준비물

- **레포 접근 권한**: private 레포라 초대를 받아야 합니다. GitHub 메일로 온 초대를 수락하세요.
- **Git**: https://git-scm.com
- **Node.js 18 이상** (LTS 권장): https://nodejs.org — 설치 후 `node -v`로 확인

### 1. 처음 한 번: 코드 받고 실행

```bash
git clone https://github.com/kangtayie/Interview.git
cd Interview
npm install
npm run dev
```

브라우저에서 http://localhost:5173 을 열면 됩니다. 종료는 터미널에서 `Ctrl + C`.

> 테스트용 자소서는 `samples/` 폴더에 있습니다. `/setup` 화면에서 txt 파일을 업로드하거나 내용을 붙여넣어 보세요.

### 2. 작업할 때마다: 최신 코드 받기 → 작업 → 올리기

```bash
git pull                          # 작업 시작 전에 항상 최신 코드 받기
npm install                       # package.json이 바뀌었을 때만 필요
# ... 코드 수정 ...
git add .
git commit -m "무엇을 바꿨는지 한 줄 설명"
git push
```

- 푸시하기 전에 `git status`로 올라갈 파일을 확인하세요.
- `node_modules/`, `dist/`, `.env`는 `.gitignore`로 제외되어 있으니 올리지 않습니다.
- `git push`가 거절되면(다른 팀원이 먼저 올린 경우) `git pull` 후 다시 `git push` 하세요.

### 기타 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 (저장하면 화면 자동 갱신) |
| `npm run build` | 배포용 빌드 → `dist/` 생성 |
| `npm run preview` | 빌드 결과를 로컬에서 미리보기 |

## 화면 흐름

| 경로 | 화면 | 현재 상태 |
| --- | --- | --- |
| `/` | 홈 | 완성 |
| `/setup` | 회사·직무·면접유형·자소서 입력 | 완성 (txt/md 업로드 가능, PDF/DOCX 파싱은 서버 필요) |
| `/questions` | AI 질문 후보 선택·순서 변경·직접 추가 | 질문 생성은 목업 |
| `/interview` | 가상 면접관과 질의응답, 꼬리질문 | 면접관 반응·꼬리질문은 목업, 음성 대신 텍스트 입력 |
| `/result` | 종합 점수, 질문별 강점·개선점 | 평가는 목업 (답변 길이 기반 임시 점수) |

## 구조

```
src/
  services/api.js            ← AI 호출 지점 (지금은 전부 목업)
  context/InterviewContext   ← 페이지 간 공유 상태 (sessionStorage 저장)
  components/Interviewer.jsx ← 가상 면접관 (추후 TTS/아바타 연결 지점)
  pages/                     ← Home, Setup, Questions, Interview, Result
```

## 나중에 실제 기능 붙이는 곳

코드에서 `TODO(API)`, `TODO(음성)`으로 검색하면 연결 지점이 모두 나옵니다.

- **질문 생성** — `services/api.js` `generateQuestions()`
- **면접관 반응/꼬리질문** — `services/api.js` `getInterviewerResponse()`
- **평가** — `services/api.js` `evaluateInterview()`
- **자소서 PDF/DOCX 파싱** — `pages/Setup.jsx` `handleFile()`
- **음성 (TTS·STT)** — `pages/Interview.jsx`의 타이핑 효과(→ TTS), `startAnswer`/`finishAnswer`(→ 녹음·STT)

함수의 입력/반환 형태만 유지하면 화면 코드는 고칠 필요가 없습니다.

> ⚠️ API 키는 프론트엔드 코드나 `.env`(VITE_ 접두사)에 넣지 마세요. 브라우저에 그대로 노출됩니다.
> 키는 백엔드(또는 서버리스 함수)에 두고, 프론트는 그 엔드포인트만 호출하세요.
