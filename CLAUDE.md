# AI 모의면접 MVP

Next.js(App Router) + TypeScript. 화면은 `src/app/`, AI/음성 기능은 `src/services/api.ts`에서 목업으로 동작한다. 개요는 [README.md](README.md), 만들 기능과 구조는 [PRD.md](PRD.md)가 기준이다. 검사: `npm run lint`, `npm run build`.

## Git·협업 컨벤션

커밋·브랜치·이슈·PR·네이밍 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)가 기준이다. 커밋/브랜치/PR 전 반드시 따른다. 요약:

- **커밋**: `<타입>(<범위>): <제목>` (AngularJS). 타입 `feat·fix·hotfix·docs·style·refactor·test·chore`, 제목 50자·명령형·마침표 없음, 본문은 what·why. 커밋 단위 = 작업 단위. `.githooks/commit-msg`가 검사한다.
- **브랜치**: `{이슈번호}-{타입}/{작업내용}`. **main 직접 커밋 금지**(`.githooks/pre-commit`이 막음), 모든 작업은 이슈 기반, 브랜치는 `origin/main`에서 판다.
- **이슈**: 템플릿 사용, 제목은 접두사 없는 짧은 자연어, 타입 라벨 1개 + 담당자.
- **PR**: 제목 `feat:`/`fix:` + 짧은 자연어(구현 용어·장문 금지), 템플릿 자동 적용, 본문에 `close #번호` 필수, **타입 라벨 1개 + 담당자**(없으면 CI `label` 검사가 막음). 머지 전 `npm run lint`·`npm run build` 통과 + 민감 자료(API 키·`.env`·실제 자소서) 누출 없음.
- **CI 게이트**(`.github/workflows/`): `ci`(커밋 메시지·`.env` 추적·린트·빌드), `label-check`(타입 라벨·담당자). ❌ 상태로 머지 금지.
- **보안**: API 키는 클라이언트 코드나 `NEXT_PUBLIC_` 환경변수에 두지 않는다. `.env.local`(로컬)·Vercel 환경변수(배포)에 두고 서버 코드에서만 읽는다.
