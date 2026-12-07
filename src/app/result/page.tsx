'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { categoryClass } from '@/lib/category';
import { evaluateInterview } from '@/services/api';

export default function ResultPage() {
  const { state, ready } = useInterview();
  if (!ready) return null;
  if (!state.setup || state.turns.length === 0) return <Redirect to="/questions" />;
  return <Result />;
}

function Result() {
  const router = useRouter();
  const { state, update, reset } = useInterview();
  const { turns, result } = state;
  const setup = state.setup!;

  useEffect(() => {
    if (result) return;
    let alive = true;
    evaluateInterview({ setup, turns }).then((r) => {
      if (alive) update({ result: r });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!result) {
    return (
      <div className="page center">
        <div className="loader" />
        <h3>답변을 분석하고 있어요</h3>
        <p className="muted">{turns.length}개 답변에 대한 피드백을 만드는 중…</p>
      </div>
    );
  }

  const totalSec = turns.reduce((s, t) => s + t.durationSec, 0);

  const retry = () => {
    update({ turns: [], result: null });
    router.push('/interview');
  };

  const newInterview = () => {
    reset();
    router.push('/setup');
  };

  return (
    <div className="page">
      <div className="page-head">
        <h2>면접 피드백</h2>
        <p>
          {setup.company} · {setup.role}
        </p>
      </div>

      <section className="card summary">
        <ScoreRing score={result.overall} />
        <div>
          <h3>종합 평가</h3>
          <p>{result.summary}</p>
          <div className="stats">
            <div>
              <b>{turns.length}</b>
              <span>답변한 질문</span>
            </div>
            <div>
              <b>{turns.filter((t) => t.isFollowUp).length}</b>
              <span>꼬리질문</span>
            </div>
            <div>
              <b>
                {Math.floor(totalSec / 60)}분 {totalSec % 60}초
              </b>
              <span>총 답변 시간</span>
            </div>
          </div>
        </div>
      </section>

      <section className="feedback-list">
        {turns.map((t, i) => {
          const fb = result.items[i];
          return (
            <article className="card feedback" key={i}>
              <header>
                <span className={`chip ${categoryClass(t.category)}`}>{t.category}</span>
                <span className="fb-score">{fb?.score ?? '-'}점</span>
              </header>
              <h4>
                Q{i + 1}. {t.question}
              </h4>
              <blockquote>{t.answer || '(답변 없음)'}</blockquote>
              <p className="muted small">답변 시간 {t.durationSec}초</p>
              <div className="fb-cols">
                {fb && fb.strengths.length > 0 && (
                  <div className="fb good">
                    <h5>잘한 점</h5>
                    <ul>
                      {fb.strengths.map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {fb && fb.improvements.length > 0 && (
                  <div className="fb improve">
                    <h5>개선할 점</h5>
                    <ul>
                      {fb.improvements.map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <div className="actions">
        <button className="btn ghost" onClick={() => router.push('/questions')}>
          질문 다시 고르기
        </button>
        <button className="btn ghost" onClick={retry}>
          같은 질문으로 다시
        </button>
        <button className="btn primary" onClick={newInterview}>
          새 면접 시작
        </button>
      </div>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="score-ring">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} className="track" />
        <circle
          cx="60"
          cy="60"
          r={r}
          className="value"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <div className="score-num">
        <b>{score}</b>
        <span>/ 100</span>
      </div>
    </div>
  );
}
