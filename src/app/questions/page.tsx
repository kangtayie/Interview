'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { categoryClass } from '@/lib/category';
import { ApiRequestError, generateQuestions } from '@/services/api';
import type { Question } from '@/types';

export default function QuestionsPage() {
  const { state, ready } = useInterview();
  if (!ready) return null;
  if (!state.setup) return <Redirect to="/setup" />;
  return <Questions />;
}

function Questions() {
  const router = useRouter();
  const { state, update } = useInterview();
  const { questions, selected } = state;
  const setup = state.setup!;

  const [loading, setLoading] = useState(questions.length === 0);
  const [customText, setCustomText] = useState('');
  /** 서버 안내 (예: 테스트 데이터로 답함) */
  const [notice, setNotice] = useState<string | null>(null);
  /** 질문 생성 실패 문구 */
  const [error, setError] = useState<string | null>(null);

  // 질문을 받아 오고, 화면이 사라졌으면 결과를 버린다
  const fetchQuestions = () => {
    let alive = true;
    generateQuestions(setup)
      .then(({ questions: qs, notice: n }) => {
        if (!alive) return;
        update({ questions: qs, selected: qs.filter((q) => q.recommended) });
        setNotice(n);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof ApiRequestError ? e.message : '질문을 만들지 못했어요. 다시 시도해 주세요.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  };

  const load = () => {
    setError(null);
    setLoading(true);
    fetchQuestions();
  };

  useEffect(() => {
    if (questions.length > 0) return;
    return fetchQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isSelected = (id: string) => selected.some((q) => q.id === id);

  const toggle = (q: Question) => {
    update({
      selected: isSelected(q.id) ? selected.filter((s) => s.id !== q.id) : [...selected, q],
    });
  };

  const move = (index: number, dir: number) => {
    const next = [...selected];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update({ selected: next });
  };

  const addCustom = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = customText.trim();
    if (!text) return;
    const q: Question = { id: `custom-${Date.now()}`, category: '직접 추가', text, source: null };
    update({ questions: [...questions, q], selected: [...selected, q] });
    setCustomText('');
  };

  const start = () => {
    update({ turns: [], result: null });
    router.push('/interview');
  };

  if (loading) {
    return (
      <div className="page center">
        <div className="loader" />
        <h3>자기소개서를 분석하고 있어요</h3>
        <p className="muted">
          {setup.company} · {setup.role} 면접 예상 질문을 만드는 중…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page center">
        <h3>질문을 만들지 못했어요</h3>
        <p className="muted">{error}</p>
        <div className="actions">
          <button className="btn ghost" onClick={() => router.push('/setup')}>
            정보 수정
          </button>
          <button className="btn primary" onClick={load}>
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page wide">
      <div className="page-head row">
        <div>
          <h2>예상 질문 선택</h2>
          <p>
            AI가 추천한 질문이 미리 선택돼 있어요. 연습하고 싶은 질문을 고르고 순서를 정하세요.
          </p>
          {notice && <p className="hint warn">{notice}</p>}
        </div>
        <button className="btn ghost sm" onClick={load}>
          ↻ 다시 생성
        </button>
      </div>

      <div className="split">
        <section className="question-list">
          {questions.map((q) => (
            <label key={q.id} className={isSelected(q.id) ? 'q-item checked' : 'q-item'}>
              <input type="checkbox" checked={isSelected(q.id)} onChange={() => toggle(q)} />
              <div className="q-body">
                <div className="q-meta">
                  <span className={`chip ${categoryClass(q.category)}`}>{q.category}</span>
                  {q.recommended && <span className="chip ai">AI 추천</span>}
                </div>
                <p className="q-text">{q.text}</p>
                {q.source && <p className="q-source">근거: {q.source}</p>}
              </div>
            </label>
          ))}

          <form className="custom-q" onSubmit={addCustom}>
            <input
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="직접 질문 추가하기"
            />
            <button className="btn sm" type="submit" disabled={!customText.trim()}>
              추가
            </button>
          </form>
        </section>

        <aside className="card sticky">
          <h4>면접 순서 ({selected.length})</h4>
          {selected.length === 0 ? (
            <p className="muted small">왼쪽에서 질문을 선택하세요.</p>
          ) : (
            <ol className="order-list">
              {selected.map((q, i) => (
                <li key={q.id}>
                  <span className="order-num">{i + 1}</span>
                  <span className="order-text">{q.text}</span>
                  <span className="order-ctrl">
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로">
                      ▲
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={i === selected.length - 1}
                      aria-label="아래로"
                    >
                      ▼
                    </button>
                    <button onClick={() => toggle(q)} aria-label="삭제">
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="muted small">답변에 따라 꼬리질문이 추가될 수 있어요.</p>
          <button className="btn primary block" disabled={selected.length === 0} onClick={start}>
            면접 시작하기 →
          </button>
          <button className="btn ghost block" onClick={() => router.push('/setup')}>
            정보 수정
          </button>
        </aside>
      </div>
    </div>
  );
}
