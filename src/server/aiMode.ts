import 'server-only';
import type { ApiMeta } from '@/types';

/**
 * 테스트 모드 스위치 (PRD #4).
 *
 * 환경변수 AI_MODE
 * - `mock` (기본값): Claude를 부르지 않고 가짜 데이터를 돌려준다. API 키가 없어도 된다.
 * - `live`: 실제 Claude를 부른다. (M2 #23~#26에서 연결. 그 전까지는 mock으로 돌아가며 안내한다)
 *
 * 서버 전용 파일이다. 화면 코드에서 import하면 빌드가 실패한다.
 */
export type AiMode = 'mock' | 'live';

export function getAiMode(): AiMode {
  return process.env.AI_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'mock';
}

/** 아직 Claude 연결 전이라 live를 요청해도 mock으로 답할 때 붙이는 안내 */
const LIVE_NOT_READY_NOTICE = '실제 AI 연결 전이라 테스트 데이터를 보여 드려요.';

/**
 * mock 데이터로 응답할 때의 meta.
 * AI_MODE=live인데 실제 연결이 없으면 화면에 그 사실을 알린다.
 */
export function mockMeta(): ApiMeta {
  return {
    mode: 'mock',
    notice: getAiMode() === 'live' ? LIVE_NOT_READY_NOTICE : null,
  };
}
