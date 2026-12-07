'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { InterviewState } from '@/types';

/**
 * 면접 한 회차의 상태를 페이지 간에 공유한다.
 * 새로고침해도 유지되도록 sessionStorage에 저장한다 (PRD #10에서 IndexedDB로 교체 예정).
 *
 * 서버 렌더링 때는 sessionStorage가 없으므로 처음에는 빈 상태로 그리고,
 * 브라우저에서 저장값을 읽은 뒤 `ready`를 true로 바꾼다.
 * 페이지는 `ready` 전에 "입력값이 없으니 돌아가기" 같은 판단을 하면 안 된다.
 */
const STORAGE_KEY = 'interview-mvp-session';

const initialState: InterviewState = {
  setup: null,
  questions: [],
  selected: [],
  turns: [],
  result: null,
};

interface InterviewContextValue {
  state: InterviewState;
  /** sessionStorage에서 저장값을 다 읽었는지 */
  ready: boolean;
  update: (patch: Partial<InterviewState>) => void;
  reset: () => void;
}

const InterviewContext = createContext<InterviewContextValue | null>(null);

function loadState(): InterviewState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...initialState, ...JSON.parse(raw) } : initialState;
  } catch {
    return initialState;
  }
}

export function InterviewProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InterviewState>(initialState);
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

  const update = (patch: Partial<InterviewState>) => setState((prev) => ({ ...prev, ...patch }));
  const reset = () => setState(initialState);

  return (
    <InterviewContext.Provider value={{ state, ready, update, reset }}>
      {children}
    </InterviewContext.Provider>
  );
}

export function useInterview(): InterviewContextValue {
  const ctx = useContext(InterviewContext);
  if (!ctx) throw new Error('useInterview는 InterviewProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
