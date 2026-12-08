import { NextResponse } from 'next/server';
import { InterviewSessionSchema } from '@/schemas';
import { jsonError, readJson } from '@/server/http';
import { SESSIONS_TABLE, noStore, requireUser } from '@/server/sessionsDb';
import type { InterviewSession, SessionsResponse } from '@/types';

/**
 * 로그인한 사용자의 면접 기록 (#39). 답변 영상은 서버로 보내지 않는다 (브라우저 IndexedDB에만).
 *
 * GET  /api/sessions : 내 기록 전체, 최근 것부터
 * POST /api/sessions : 끝난 면접 하나 저장. 같은 id가 있으면 덮어쓴다
 */

/** 저장된 기록 수 상한. 한 사람이 DB를 가득 채우지 못하게 막는다 */
const MAX_SESSIONS_PER_USER = 200;

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  const { data, error } = await supabase
    .from(SESSIONS_TABLE)
    .select('data')
    .order('created_at', { ascending: false })
    .limit(MAX_SESSIONS_PER_USER);
  if (error) {
    console.error('[sessions:list]', error.message);
    return applyTo(jsonError('upstream_error', '면접 기록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
  }

  // 모양이 맞지 않는 기록은 건너뛴다 (예전 버전에서 저장한 기록 등)
  const sessions = (data ?? []).flatMap((row): InterviewSession[] => {
    const parsed = InterviewSessionSchema.safeParse(row.data);
    return parsed.success ? [parsed.data] : [];
  });
  return noStore(applyTo(NextResponse.json({ sessions } satisfies SessionsResponse)));
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, user, applyTo } = auth;

  // JSON 요청만 받는다. 다른 사이트의 폼이 text/plain으로 몰래 저장 요청을 보내는 것을 막는다
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return applyTo(jsonError('invalid_request', '면접 기록은 JSON으로 보내 주세요.'));
  }
  const body = await readJson(request);
  const parsed = body === null ? null : InterviewSessionSchema.safeParse(body);
  if (!parsed?.success) return applyTo(jsonError('invalid_request', '면접 기록 형식이 올바르지 않아요.'));
  const session = parsed.data;
  if (session.status !== 'completed') return applyTo(jsonError('invalid_request', '끝난 면접만 저장할 수 있어요.'));

  const { count, error: countError } = await supabase
    .from(SESSIONS_TABLE)
    .select('id', { count: 'exact', head: true });
  if (countError) {
    console.error('[sessions:count]', countError.message);
    return applyTo(jsonError('upstream_error', '면접 기록을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
  }
  if ((count ?? 0) >= MAX_SESSIONS_PER_USER) {
    return applyTo(
      jsonError('invalid_request', `면접 기록은 ${MAX_SESSIONS_PER_USER}개까지 저장돼요. 지난 기록을 지운 뒤 다시 시도해 주세요.`),
    );
  }

  const { error } = await supabase.from(SESSIONS_TABLE).upsert(
    {
      user_id: user.id,
      id: session.id,
      role: session.role,
      created_at: session.createdAt,
      data: session,
    },
    { onConflict: 'user_id,id' },
  );
  if (error) {
    console.error('[sessions:save]', error.message);
    return applyTo(jsonError('upstream_error', '면접 기록을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
  }
  return noStore(applyTo(NextResponse.json({ ok: true })));
}
