import 'server-only';
import type { ApiMeta } from '@/types';

/**
 * 테스트 모드 스위치 (PRD #4).
 *
 * 환경변수 AI_MODE
 * - `mock` (기본값): AI를 부르지 않고 가짜 데이터를 돌려준다. API 키가 없어도 된다.
 * - `live`: 실제 OpenAI를 부른다 (#33). OPENAI_API_KEY가 없으면 mock으로 답하며 안내한다.
 *
 * 서버 전용 파일이다. 화면 코드에서 import하면 빌드가 실패한다.
 */
export type AiMode = 'mock' | 'live';

export function getAiMode(): AiMode {
  return process.env.AI_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'mock';
}

export function hasOpenAiKey(): boolean {
  return !!process.env.OPENAI_API_KEY?.trim();
}

/** 실제 AI를 부를 수 있는지: live 모드이고 키가 있을 때 */
export function canCallAi(): boolean {
  return getAiMode() === 'live' && hasOpenAiKey();
}

/** live인데 키가 없어 mock으로 답할 때 붙이는 안내 */
const NO_KEY_NOTICE = '서버에 OpenAI API 키가 없어 테스트 데이터를 보여 드려요.';

/**
 * mock 데이터로 응답할 때의 meta.
 * AI_MODE=live인데 키가 없거나, AI 호출이 실패해 대신 답할 때(fallbackNotice) 화면에 알린다.
 */
export function mockMeta(fallbackNotice?: string): ApiMeta {
  if (fallbackNotice) return { mode: 'mock', notice: fallbackNotice };
  return {
    mode: 'mock',
    notice: getAiMode() === 'live' && !hasOpenAiKey() ? NO_KEY_NOTICE : null,
  };
}

export function liveMeta(): ApiMeta {
  return { mode: 'live', notice: null };
}
