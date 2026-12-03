/**
 * `npm install` 때 자동으로 실행되어(package.json "prepare") 이 저장소의 git 훅을 켠다.
 * 훅 파일은 .githooks/ 에 있고, 팀원 모두 같은 훅을 쓰게 하려는 것이다.
 * git이 없거나 저장소 밖(예: 압축 파일로 받은 경우)이면 조용히 건너뛴다.
 */
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' });
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  console.log('✔ git 훅 연결됨 (.githooks) — 커밋 메시지 검사, main 직접 커밋 차단');
} catch {
  // git 저장소가 아니면 할 일 없음
}
