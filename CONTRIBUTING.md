# 협업 컨벤션 (커밋 · 이슈 · 브랜치 · PR · 코드)

팀 전원이 이 문서를 따른다. 커밋·브랜치·이슈·PR 규칙은 이 문서가 기준이다.

> **자동으로 강제되는 것**
> - `npm install`을 하면 git 훅이 켜진다 → 커밋 메시지 형식이 틀리거나 `main`에 직접 커밋하면 **커밋 자체가 막힌다**.
> - PR을 올리면 CI가 **커밋 메시지 · `.env` 누출 · 빌드 · 라벨/담당자**를 검사한다. ❌가 하나라도 있으면 머지하지 않는다.

---

## 1. 커밋 컨벤션 (AngularJS 규칙 기반)

```
<타입>(<범위>): <제목>

<본문>          ← 선택
<푸터>          ← 선택
```

**타입** (필수):

| 타입 | 용도 |
| --- | --- |
| `feat` | 새로운 기능 추가 |
| `fix` | 버그 수정 |
| `hotfix` | 서비스 중 긴급 수정 |
| `docs` | 문서 수정 (README, 주석 등) |
| `style` | 코드 포맷팅·CSS 등 로직 변경 없는 수정 |
| `refactor` | 기능 변경 없는 리팩터링 |
| `test` | 테스트 코드 추가/수정 |
| `chore` | 빌드 설정·의존성 등 기타 |

**규칙**:
- 제목 **50자 이내**, **마침표 없음**, 명령형("추가", "수정") — 훅이 검사한다
- 콜론(`:`) 뒤에 한 칸 띄운다
- 범위(scope)는 생략 가능, 쓰면 영문: 컴포넌트명(`Interviewer`)·페이지명(`Setup`)·영역명(`api`, `deps`)
- 본문은 어떻게(how)가 아니라 **무엇을(what)·왜(why)** — 변경 동기와 이전 동작과의 차이
- 푸터에 이슈 참조: `Closes #123`, `Resolves #321`, `Related to #100`
- 하위 호환이 깨지면 푸터에 `BREAKING CHANGE:` + 마이그레이션 안내
- **커밋 단위 = 작업(기능) 단위** — 파일 단위 금지, 너무 크거나 작지 않게

**예시**:
```
feat(Questions): 질문 후보 드래그로 순서 바꾸기
fix(Interview): 한글 입력 중 Enter로 답변이 전송되는 버그 수정
refactor(api): 질문 생성 목업 로직 분리
style(Result): 점수 카드 간격 조정
docs: README에 실행 방법 추가
chore(deps): next 업데이트
```

## 2. 이슈 발급

이슈는 **저장소 템플릿으로 만든다** — GitHub → Issues → New issue → `🐛 버그 (fix)` 또는 `✨ 기능 (feat)`.
템플릿이 타입 라벨을 자동으로 달아 준다. **담당자(Assignees)는 본인이 직접 지정한다.**

| 칸 | 내용 |
| --- | --- |
| `## 🌳 브랜치명` | `{이슈번호}-{타입}/{작업내용}` — 이슈를 판 뒤 번호를 채운다 |
| `## 📂 브랜치 타입` | 해당하는 것 하나에 `[x]` |
| `## 📝 상세 내용` | 버그는 **무엇이 잘못됐나 · 어떻게 재현하나 · 원래 어떻게 돼야 하나**, 기능은 무엇을 왜 만드는지 |
| `## ✅ 체크리스트` | 실제로 할 일을 항목으로 |

- **제목**은 접두사 없이 짧은 자연어. `fix:` 같은 접두사도, 함수·컴포넌트 이름도 쓰지 않는다.
  - ✅ `작은 화면에서 답변 입력칸이 가려짐` / ❌ `fix: interview/page.tsx textarea overflow`
- **라벨**은 타입 하나: `✨feat` · `🐛fix` · `🔥hotfix` · `♻️refactor` · `📝docs` · `🔧chore`
- **담당자**는 본인. 아무도 안 맡은 이슈는 목록에서 묻힌다.

`gh` CLI로 만들 때는 템플릿이 안 붙으므로 칸과 라벨·담당자를 직접 채운다:

```bash
gh issue create --title "작은 화면에서 답변 입력칸이 가려짐" \
  --label "🐛fix" --assignee "@me" --body-file issue.md
```

## 3. 브랜치 전략 (GitHub Flow)

흐름: **이슈 생성 → 브랜치 생성 → 작업 → 커밋 → 푸시 → PR → 리뷰 → main 머지**

**브랜치명**: `{이슈번호}-{타입}/{작업내용}`

| 타입 | 용도 | 예시 |
| --- | --- | --- |
| feat | 기능 구현 | `1-feat/질문-순서-변경` |
| fix | 버그 수정 | `2-fix/인터뷰-엔터-버그` |
| hotfix | 긴급 수정 | `3-hotfix/결과-화면-오류` |
| refactor | 리팩터링 | `4-refactor/api-목업-분리` |
| docs | 문서 | `5-docs/README-업데이트` |
| chore | 기타 | `6-chore/의존성-업데이트` |

**철칙**:
- **`main`에 직접 커밋 금지** — 항상 브랜치에서 작업 후 PR (훅이 막는다)
- 모든 작업은 이슈 기반 (이슈 없이 브랜치 만들지 않기)
- **브랜치는 로컬 `main`을 거치지 말고 `origin/main`에서 판다**

  ```bash
  git fetch origin
  git switch -c {이슈번호}-{타입}/{작업내용} origin/main
  ```

  `main`과 `origin/main`은 다르다. 다른 사람이 PR을 머지하면 **`origin/main`만** 움직이고
  로컬 `main`은 그 자리에 멈춰 있다(`git fetch`로도 안 따라온다). 로컬 `main`에서 브랜치를
  파면 뒤처진 코드에서 시작하게 되어, 머지할 때 남의 작업이 되돌아갈 수 있다.
- 첫 푸시: `git push -u origin {브랜치명}`
- 푸시한 커밋을 고칠 땐 `--force`가 아니라 `--force-with-lease`
- 머지된 로컬 브랜치는 삭제 (`git branch -d {브랜치명}`)

## 4. Pull Request

- **제목: `feat:`/`fix:` 등 접두사 + 짧은 자연어 요약(10~20자 내외).** 두 가지를 피한다 — ① 과한 개발 용어(컴포넌트명·함수명) ② 장문 서술형 문장.
  - ✅ `fix: 한글 입력 중 답변 전송 막기` / ✅ `feat: 질문 순서 바꾸기 추가`
  - ❌ `fix(Interview): onKeyDown isComposing 체크` (구현 용어) / ❌ `면접 화면에서 한글을 입력하다가 엔터를 누르면 답변이 중간에 전송되는 문제를 해결함` (장문)
- **본문**: 템플릿(`.github/pull_request_template.md`)이 자동으로 붙는다. 변경 사항 상세 + **`close #이슈번호` 필수**
- **Assignee 본인 + 타입 라벨 1개** 지정, 리뷰어 지정. 빠뜨리면 CI `label` 검사가 막는다.
  라벨은 커밋 타입과 같은 것: `✨feat` · `🐛fix` · `🔥hotfix` · `♻️refactor` · `📝docs` · `🔧chore`

```bash
gh pr create --base main --title "fix: 한글 입력 중 답변 전송 막기" \
  --label "🐛fix" --assignee "@me" --body-file pr.md
```

**머지 전 필수**:
- 불필요한 주석·`console.log`·디버깅 코드·미사용 코드 제거
- `npm run lint`·`npm run build` 성공 확인
- **민감 자료 누출 없음**: API 키, `.env`, 실제 개인 자소서·실명이 diff에 없는지 확인
- CI 실패(❌) 상태에서 머지 금지 — 로컬에서 같은 명령으로 재현 후 수정
- 코드 리뷰 지적에는 전부 응답한다 (고침 / 안 고치는 이유 / 이슈 번호)

**UI 변경 PR은 스크린샷 첨부**: 실제 dev 서버에서 재현해 찍은 화면을 PR 본문/코멘트에 붙인다
(private 저장소라 GitHub 웹에서 이미지를 끌어다 놓아야 팀원에게 보인다). 화면 변화가 없으면 "해당 없음".

**충돌 해결**: 작업 브랜치에서 `git pull origin main` → 충돌 해결 → 커밋 → 푸시.

## 5. 코드 네이밍

| 대상 | 표기법 | 예시 |
| --- | --- | --- |
| 컴포넌트 | PascalCase | `Interviewer`, `StepIndicator` |
| 함수/변수/파라미터 | camelCase | `generateQuestions`, `resumeText` |
| 상수 (불변값) | SCREAMING_SNAKE_CASE | `ROLE_QUESTIONS`, `MAX_RETRY_COUNT` |
| 일반 변수의 `const` | camelCase 유지 | `const userId = 123` |

- **한글 발음 영어 표기 금지** — 의미에 맞는 영어 사용 (❌ `jaSoSeo` → ✅ `resume`). 예외: 고유명사/브랜드명
- 함수는 `GetData`/`get_data` 금지 → `getData`

## 6. 파일·폴더 네이밍

- React 컴포넌트 파일: **PascalCase** (`Interviewer.tsx`, `StepIndicator.tsx`)
- 화면(경로): Next.js 규칙대로 `src/app/{경로}/page.tsx` — 폴더명이 곧 URL (소문자, 여러 단어는 kebab-case)
- Hook 파일: **camelCase** + `use` 접두사 (`useTimer.ts`)
- 유틸/서비스 파일: **camelCase** (`api.ts`, `formatDate.ts`)
- 폴더명: 소문자 (`src/app/`, `src/components/`, `src/services/`, `src/lib/`)
- 기존 파일 옆에 새 파일을 만들 땐 주변 파일의 스타일을 따른다

---

## 부록: 하루 작업 흐름 예시

```bash
# 1. GitHub에서 이슈 생성 → 7번 이슈가 생겼다고 하자
# 2. 최신 main에서 브랜치 생성
git fetch origin
git switch -c 7-feat/질문-순서-변경 origin/main

# 3. 작업 후 커밋 (형식이 틀리면 훅이 막는다)
git add .
git commit -m "feat(Questions): 질문 후보 드래그로 순서 바꾸기"

# 4. 푸시 → GitHub에서 PR 생성 (라벨·담당자 지정, 본문에 close #7)
git push -u origin 7-feat/질문-순서-변경

# 5. 머지된 뒤 정리
git switch main && git pull
git branch -d 7-feat/질문-순서-변경
```

훅이 안 켜진 것 같으면(커밋 형식이 틀려도 통과되면) 프로젝트 폴더에서 `npm install`을 한 번 실행한다.
