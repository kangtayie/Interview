'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useInterview } from '@/context/InterviewContext';
import { deleteSession, listSessions, pruneVideos, saveSession } from '@/lib/historyStore';
import type { InterviewSession } from '@/types';

/**
 * 지난 면접 목록을 화면끼리 공유한다 (사이드바, 지난 면접 화면).
 * 면접이 끝나면(status가 in_progress에서 completed로 바뀌면) 자동으로 저장한다.
 */
interface HistoryContextValue {
  /** 최근 것부터 */
  items: InterviewSession[];
  /** 저장소를 다 읽었는지. 그 전에는 "기록 없음"을 보여 주지 않는다 */
  ready: boolean;
  remove: (id: string) => Promise<void>;
}

const HistoryContext = createContext<HistoryContextValue | null>(null);

/** 사생활 보호 모드 등으로 저장소를 못 쓰면 빈 목록으로 둔다 */
const loadSafely = () => listSessions().catch((): InterviewSession[] => []);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const { session, ready: interviewReady } = useInterview();
  const [items, setItems] = useState<InterviewSession[]>([]);
  const [ready, setReady] = useState(false);

  const apply = useCallback((list: InterviewSession[]) => {
    setItems(list);
    setReady(true);
  }, []);

  useEffect(() => {
    loadSafely().then(apply);
  }, [apply]);

  // 끝내지 않고 나간 면접의 영상을 한 번 정리한다. 저장된 면접과 지금 진행 중인 면접의 영상은 남긴다.
  // 진행 중인 면접은 sessionStorage에서 늦게 읽히므로 interviewReady를 기다린다 (새로고침해도 영상이 남게)
  const pruned = useRef(false);
  useEffect(() => {
    if (!interviewReady || !ready || pruned.current) return;
    pruned.current = true;
    const keep = new Set(items.map((s) => s.id));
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
    saveSession(session)
      .catch(() => {})
      .then(loadSafely)
      .then(apply);
  }, [session, apply]);

  const remove = useCallback(
    async (id: string) => {
      await deleteSession(id).catch(() => {});
      apply(await loadSafely());
    },
    [apply],
  );

  return (
    <HistoryContext.Provider value={{ items, ready, remove }}>{children}</HistoryContext.Provider>
  );
}

export function useHistory(): HistoryContextValue {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory는 HistoryProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
