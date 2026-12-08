import 'server-only';
import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { MAX_RESUME_CHARS, MAX_ROLE_CHARS, MIN_RESUME_CHARS } from '@/schemas';
import type { ApiError } from '@/types';

/** /api/* 라우트가 함께 쓰는 응답 도우미 */

type ErrorCode = ApiError['error']['code'];

const STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  /** 관리자만 할 수 있는 일 */
  forbidden: 403,
  /** 코인이 없어 면접을 시작할 수 없음 */
  no_coins: 402,
  /** 면접권 없이 AI를 부름 (시작 버튼을 거치지 않음) */
  no_ticket: 402,
  pdf_too_large: 413,
  not_pdf: 415,
  upstream_error: 502,
  internal: 500,
};

export function jsonError(code: ErrorCode, message: string) {
  const body: ApiError = { error: { code, message } };
  return NextResponse.json(body, { status: STATUS[code] });
}

/** 요청 본문을 JSON으로 읽는다. 형식이 틀리면 null */
export async function readJson(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** 어떤 칸이 틀렸는지에 따라 사용자에게 보여 줄 문장 */
const FIELD_MESSAGES: Record<string, string> = {
  role: `지원 직무를 1~${MAX_ROLE_CHARS}자로 입력해 주세요.`,
  'resume.text': `자기소개서를 ${MIN_RESUME_CHARS}자 이상 ${MAX_RESUME_CHARS.toLocaleString()}자 이하로 입력해 주세요.`,
  'resume.fileName': 'PDF 파일 이름이 비어 있어요. 파일을 다시 골라 주세요.',
  'resume.base64': '빈 파일이에요. 자기소개서 PDF를 다시 골라 주세요.',
};

export function validationMessage(error: z.ZodError): string {
  const path = error.issues[0]?.path.join('.') ?? '';
  return FIELD_MESSAGES[path] ?? '요청 형식이 올바르지 않아요. 입력값을 확인해 주세요.';
}
