'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { InterviewSessionSchema } from '@/schemas';
import type { InterviewSession, QuestionTurn } from '@/types';

/**
 * 지금 진행 중인 면접 한 회차를 화면끼리 공유한다.
 * 새로고침해도 유지되도록 sessionStorage에 저장한다 (PRD #10에서 IndexedDB로 교체 예정).
 *
 * 서버 렌더링 때는 sessionStorage가 없으므로 처음에는 빈 상태로 그리고,
 * 브라우저에서 저장값을 읽은 뒤 `ready`를 true로 바꾼다.
 * 화면은 `ready` 전에 "면접이 없으니 돌아가기" 같은 판단을 하면 안 된다.
 */
const STORAGE_KEY = 'interview-mvp-session-v2';

interface StoredState {
  session: InterviewSession | null;
  /** 서버가 보낸 안내 (예: 테스트 데이터로 답함). 화면 위쪽에 보여 준다 */
  notice: string | null;
}

const initialState: StoredState = { session: null, notice: null };

interface InterviewContextValue extends StoredState {
  /** sessionStorage에서 저장값을 다 읽었는지 */
  ready: boolean;
  startSession: (session: InterviewSession, notice: string | null) => void;
  /** 질문 하나의 기록을 고친다 */
  updateTurn: (index: number, patch: Partial<QuestionTurn>) => void;
  completeSession: () => void;
  reset: () => void;
}

const InterviewContext = createContext<InterviewContextValue | null>(null);

function loadState(): StoredState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const data = JSON.parse(raw) as Partial<StoredState>;
    // 저장 모양이 바뀌었거나 깨졌으면 버린다
    const session = InterviewSessionSchema.safeParse(data.session);
    return {
      session: session.success ? session.data : null,
      notice: typeof data.notice === 'string' ? data.notice : null,
    };
  } catch {
    return initialState;
  }
}

export function InterviewProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoredState>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // 브라우저 저장소는 마운트 뒤에만 읽을 수 있다 (서버 렌더링과 첫 화면을 맞추기 위함)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loadState());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

  const startSession = (session: InterviewSession, notice: string | null) =>
    setState({ session, notice });

  const updateTurn = (index: number, patch: Partial<QuestionTurn>) =>
    setState((prev) => {
      if (!prev.session) return prev;
      const turns = prev.session.turns.map((t, i) => (i === index ? { ...t, ...patch } : t));
      return { ...prev, session: { ...prev.session, turns } };
    });

  const completeSession = () =>
    setState((prev) =>
      prev.session ? { ...prev, session: { ...prev.session, status: 'completed' } } : prev,
    );

  const reset = () => setState(initialState);

  return (
    <InterviewContext.Provider
      value={{ ...state, ready, startSession, updateTurn, completeSession, reset }}
    >
      {children}
    </InterviewContext.Provider>
  );
}

export function useInterview(): InterviewContextValue {
  const ctx = useContext(InterviewContext);
  if (!ctx) throw new Error('useInterview는 InterviewProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
