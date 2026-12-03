import { createContext, useContext, useEffect, useState } from 'react';

/**
 * 면접 한 회차의 상태를 페이지 간에 공유한다.
 * 새로고침해도 유지되도록 sessionStorage에 저장 (백엔드 붙이면 서버 세션으로 교체 가능)
 *
 * setup     : 설정 화면 입력값 { company, role, interviewType, count, resumeText, fileName }
 * questions : AI가 뽑은 질문 후보 전체
 * selected  : 사용자가 고른 질문 (순서 = 면접 진행 순서)
 * turns     : 면접 진행 기록 [{ id, question, category, isFollowUp, answer, durationSec }]
 * result    : 평가 결과
 */
const STORAGE_KEY = 'interview-mvp-session';

const initialState = {
  setup: null,
  questions: [],
  selected: [],
  turns: [],
  result: null,
};

const InterviewContext = createContext(null);

export function InterviewProvider({ children }) {
  const [state, setState] = useState(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? { ...initialState, ...JSON.parse(raw) } : initialState;
    } catch {
      return initialState;
    }
  });

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const update = (patch) => setState((prev) => ({ ...prev, ...patch }));
  const reset = () => setState(initialState);

  return (
    <InterviewContext.Provider value={{ state, update, reset }}>
      {children}
    </InterviewContext.Provider>
  );
}

export function useInterview() {
  return useContext(InterviewContext);
}
