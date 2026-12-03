#!/usr/bin/env node
/**
 * 커밋 메시지 검사 — CONTRIBUTING.md「1. 커밋 컨벤션」을 강제한다.
 *
 * 쓰는 곳 두 군데:
 *   1) 로컬 commit-msg 훅 (.githooks/commit-msg) — 커밋하는 순간 막는다
 *   2) CI (.github/workflows/ci.yml) — 훅을 안 깐 사람의 커밋도 PR에서 막는다
 *
 * 사용법:
 *   node scripts/check-commit-msg.mjs <메시지 파일>
 *   node scripts/check-commit-msg.mjs --range <base>..<head>   (CI용, 범위 안 커밋 전부 검사)
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const TYPES = ['feat', 'fix', 'hotfix', 'docs', 'style', 'refactor', 'test', 'chore'];
const MAX_SUBJECT = 50;
const PATTERN = new RegExp(`^(${TYPES.join('|')})(\\([^()\\s]+\\))?: \\S.*$`);

/** 문제 목록을 돌려준다. 비어 있으면 통과. */
function check(message) {
  const subject = message
    .split(/\r?\n/)
    .find((line) => line.trim() && !line.startsWith('#'));
  if (!subject) return ['커밋 메시지가 비어 있습니다.'];

  // git이 자동으로 만드는 메시지는 통과
  if (/^(Merge|Revert|fixup!|squash!|amend!)/.test(subject)) return [];

  const problems = [];
  if (!PATTERN.test(subject)) {
    problems.push(
      `형식이 틀렸습니다: "${subject}"\n` +
        `    → <타입>(<범위>): <제목>   예) feat(Interview): 꼬리질문 버튼 추가\n` +
        `    → 타입: ${TYPES.join(' · ')}   (범위는 생략 가능, 콜론 뒤 한 칸 띄우기)`,
    );
  }
  const length = [...subject].length;
  if (length > MAX_SUBJECT) {
    problems.push(`제목이 ${length}자입니다. ${MAX_SUBJECT}자 이내로 줄여 주세요.`);
  }
  if (/[.。]$/.test(subject)) {
    problems.push('제목 끝에 마침표를 붙이지 않습니다.');
  }
  return problems;
}

function report(label, problems) {
  console.error(`\n✖ 커밋 컨벤션 위반${label ? ` (${label})` : ''}`);
  for (const p of problems) console.error(`  - ${p}`);
}

const args = process.argv.slice(2);
let failed = false;

if (args[0] === '--range') {
  const range = args[1];
  const out = execFileSync('git', ['log', '--no-merges', '--format=%H%x00%B%x00%x00', range], {
    encoding: 'utf8',
  });
  for (const entry of out.split('\0\0').map((s) => s.trim()).filter(Boolean)) {
    const [sha, body = ''] = entry.split('\0');
    const problems = check(body);
    if (problems.length) {
      report(sha.slice(0, 7), problems);
      failed = true;
    }
  }
  if (!failed) console.log(`✔ ${range} 범위의 커밋 메시지가 모두 컨벤션을 지킵니다.`);
} else if (args[0]) {
  const problems = check(readFileSync(args[0], 'utf8'));
  if (problems.length) {
    report('', problems);
    console.error('\n  규칙: CONTRIBUTING.md「1. 커밋 컨벤션」\n');
    failed = true;
  }
} else {
  console.error('사용법: check-commit-msg.mjs <메시지 파일> | --range <base>..<head>');
  process.exit(2);
}

process.exit(failed ? 1 : 0);
