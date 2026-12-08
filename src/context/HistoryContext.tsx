'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useInterview } from '@/context/InterviewContext';
import {
  deleteSession,
  deleteSessionRecord,
  deleteVideosOf,
  listSessions,
  pruneVideos,
  saveSession,
} from '@/lib/historyStore';
import { deleteRemoteSession, listRemoteSessions, remoteIds, saveRemoteSession } from '@/lib/remoteHistory';
import type { InterviewSession } from '@/types';

/**
 * 지난 면접 목록을 화면끼리 공유한다 (사이드바, 지난 면접 화면).
 * 면접이 끝나면(status가 in_progress에서 completed로 바뀌면) 자동으로 저장한다.
 *
 * 저장하는 곳 (#39)
 * - 로그인함: 계정(서버). 로그인 전에 이 브라우저에 저장해 둔 기록은 로그인하면 계정으로 옮긴다
 * - 로그인 안 함: 이 브라우저(IndexedDB)
 * 답변 영상은 어느 경우든 이 브라우저에만 둔다.
 */
interface HistoryContextValue {
  /** 최근 것부터 */
  items: InterviewSession[];
  /** 저장소를 다 읽었는지. 그 전에는 "기록 없음"을 보여 주지 않는다 */
  ready: boolean;
  /** 기록을 계정에서 읽거나 저장·삭제하지 못했을 때 보여 줄 문장 */
  error: string | null;
  clearError: () => void;
  remove: (id: string) => Promise<void>;
}

const HistoryContext = createContext<HistoryContextValue | null>(null);

/** 사생활 보호 모드 등으로 저장소를 못 쓰면 빈 목록으로 둔다 */
const loadLocalSafely = () => listSessions().catch((): InterviewSession[] => []);

const messageOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/** 로그인 전에 이 브라우저에 저장한 기록을 계정으로 옮긴다. 옮긴 기록만 브라우저에서 지우고 영상은 남긴다 */
async function moveLocalToAccount(): Promise<void> {
  const local = await loadLocalSafely();
  for (const session of local) {
    await saveRemoteSession(session);
    await deleteSessionRecord(session.id).catch(() => {});
  }
}

export function HistoryProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { session, ready: interviewReady } = useInterview();
  const [items, setItems] = useState<InterviewSession[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remote = status === 'signedIn';

  const apply = useCallback((list: InterviewSession[]) => {
    setItems(list);
    setReady(true);
  }, []);

  /** 지금 저장소에서 목록을 다시 읽는다. 계정에서 못 읽으면 빈 목록과 안내 문장 */
  const reload = useCallback(async () => {
    if (!remote) return apply(await loadLocalSafely());
    try {
      apply(await listRemoteSessions());
    } catch (err) {
      setError(messageOf(err, '면접 기록을 불러오지 못했어요.'));
      apply([]);
    }
  }, [remote, apply]);

  // 로그인 상태를 확인한 뒤 한 번 읽는다. 로그인했으면 브라우저에 있던 기록을 먼저 계정으로 옮긴다
  useEffect(() => {
    if (status === 'loading') return;
    let cancelled = false;
    (async () => {
      if (remote) {
        await moveLocalToAccount().catch((err) => {
          if (!cancelled) setError(messageOf(err, '이 브라우저의 기록을 계정으로 옮기지 못했어요.'));
        });
      }
      if (!cancelled) await reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [status, remote, reload]);

  // 끝내지 않고 나간 면접의 영상을 한 번 정리한다. 저장된 면접과 지금 진행 중인 면접의 영상은 남긴다.
  // 계정에 저장한 면접은 로그아웃 상태에서 목록에 없으므로, 이 브라우저에 적어 둔 id로 함께 남긴다.
  // 진행 중인 면접은 sessionStorage에서 늦게 읽히므로 interviewReady를 기다린다 (새로고침해도 영상이 남게)
  const pruned = useRef(false);
  useEffect(() => {
    if (!interviewReady || !ready || pruned.current) return;
    pruned.current = true;
    const keep = remoteIds();
    items.forEach((s) => keep.add(s.id));
    if (session) keep.add(session.id);
    pruneVideos(keep).catch(() => {});
  }, [interviewReady, ready, items, session]);

  // 면접이 끝나는 순간(진행 중 → 끝남)에만 저장한다.
  // 이미 끝난 면접을 불러온 경우에는 저장하지 않는다 (지운 기록이 새로고침으로 되살아나지 않게)
  const prevSession = useRef(session);
  useEffect(() => {
    const prev = prevSession.current;
    prevSession.current = session;
    const justCompleted =
      session?.status === 'completed' &&
      prev?.id === session.id &&
      prev.status === 'in_progress';
    if (!justCompleted) return;
    (async () => {
      if (remote) {
        try {
          await saveRemoteSession(session);
        } catch (err) {
          // 계정에 못 넣으면 이 브라우저에 남겨 둔다. 다음에 로그인한 채로 열면 계정으로 옮긴다
          await saveSession(session).catch(() => {});
          setError(`${messageOf(err, '계정에 저장하지 못했어요.')} 이번 기록은 이 브라우저에 저장해 두었어요.`);
        }
      } else {
        await saveSession(session).catch(() => {});
      }
      await reload();
    })();
  }, [session, remote, reload]);

  const remove = useCallback(
    async (id: string) => {
      if (remote) {
        try {
          await deleteRemoteSession(id);
          await deleteVideosOf(id).catch(() => {});
        } catch (err) {
          setError(messageOf(err, '면접 기록을 지우지 못했어요.'));
        }
      } else {
        await deleteSession(id).catch(() => {});
      }
      await reload();
    },
    [remote, reload],
  );

  const clearError = useCallback(() => setError(null), []);

  return (
    <HistoryContext.Provider value={{ items, ready, error, clearError, remove }}>{children}</HistoryContext.Provider>
  );
}

export function useHistory(): HistoryContextValue {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory는 HistoryProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
