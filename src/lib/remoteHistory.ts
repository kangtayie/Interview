import { ApiErrorSchema, SessionsResponseSchema } from '@/schemas';
import type { InterviewSession } from '@/types';

/**
 * 로그인한 사용자의 면접 기록을 서버(/api/sessions)에서 읽고 쓴다 (#39).
 * 답변 영상은 보내지 않는다. 영상은 이 브라우저의 IndexedDB(historyStore.ts)에만 있다.
 */

export class RemoteHistoryError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function failure(res: Response): Promise<RemoteHistoryError> {
  const body: unknown = await res.json().catch(() => null);
  const parsed = ApiErrorSchema.safeParse(body);
  const message = parsed.success ? parsed.data.error.message : '면접 기록 서버에 연결하지 못했어요.';
  return new RemoteHistoryError(message, res.status);
}

export async function listRemoteSessions(): Promise<InterviewSession[]> {
  const res = await fetch('/api/sessions', { cache: 'no-store' });
  if (!res.ok) throw await failure(res);
  const parsed = SessionsResponseSchema.safeParse(await res.json());
  if (!parsed.success) throw new RemoteHistoryError('면접 기록 형식이 올바르지 않아요.', 500);
  rememberRemoteIds(parsed.data.sessions.map((s) => s.id));
  return parsed.data.sessions;
}

export async function saveRemoteSession(session: InterviewSession): Promise<void> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(session),
  });
  if (!res.ok) throw await failure(res);
  rememberRemoteIds([session.id]);
}

export async function deleteRemoteSession(id: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw await failure(res);
  forgetRemoteId(id);
}

// ─── 계정에 저장된 면접 id ─────────────────────────────
// 로그아웃 상태에서는 서버 기록을 모르므로, 끝내지 않은 면접의 영상을 정리할 때(pruneVideos)
// 계정에 저장된 면접의 영상까지 지우지 않도록 그 id를 이 브라우저에 적어 둔다.

const REMOTE_IDS_KEY = 'interview-mvp:remote-session-ids';

export function remoteIds(): Set<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(REMOTE_IDS_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeRemoteIds(ids: Set<string>) {
  try {
    localStorage.setItem(REMOTE_IDS_KEY, JSON.stringify([...ids]));
  } catch {
    // 저장 공간을 못 쓰면 정리 때 영상이 지워질 수 있지만 기록 자체는 서버에 남는다
  }
}

function rememberRemoteIds(ids: string[]) {
  const all = remoteIds();
  ids.forEach((id) => all.add(id));
  writeRemoteIds(all);
}

function forgetRemoteId(id: string) {
  const all = remoteIds();
  all.delete(id);
  writeRemoteIds(all);
}
