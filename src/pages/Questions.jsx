import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useInterview } from '../context/InterviewContext.jsx';
import { generateQuestions } from '../services/api.js';

export default function Questions() {
  const navigate = useNavigate();
  const { state, update } = useInterview();
  const { setup, questions, selected } = state;

  const [loading, setLoading] = useState(questions.length === 0);
  const [customText, setCustomText] = useState('');

  const load = () => {
    setLoading(true);
    let alive = true;
    generateQuestions(setup).then((qs) => {
      if (!alive) return;
      update({ questions: qs, selected: qs.filter((q) => q.recommended) });
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  };

  useEffect(() => {
    if (!setup || questions.length > 0) return;
    return load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!setup) return <Navigate to="/setup" replace />;

  const isSelected = (id) => selected.some((q) => q.id === id);

  const toggle = (q) => {
    update({
      selected: isSelected(q.id) ? selected.filter((s) => s.id !== q.id) : [...selected, q],
    });
  };

  const move = (index, dir) => {
    const next = [...selected];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update({ selected: next });
  };

  const addCustom = (e) => {
    e.preventDefault();
    const text = customText.trim();
    if (!text) return;
    const q = { id: `custom-${Date.now()}`, category: '직접 추가', text, source: null };
    update({ questions: [...questions, q], selected: [...selected, q] });
    setCustomText('');
  };

  const start = () => {
    update({ turns: [], result: null });
    navigate('/interview');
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

  return (
    <div className="page wide">
      <div className="page-head row">
        <div>
          <h2>예상 질문 선택</h2>
          <p>
            AI가 추천한 질문이 미리 선택돼 있어요. 연습하고 싶은 질문을 고르고 순서를 정하세요.
          </p>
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
          <button className="btn ghost block" onClick={() => navigate('/setup')}>
            정보 수정
          </button>
        </aside>
      </div>
    </div>
  );
}

export function categoryClass(category) {
  return (
    {
      '자소서 기반': 'resume',
      직무: 'role',
      인성: 'personality',
      꼬리질문: 'follow',
    }[category] ?? 'custom'
  );
}
