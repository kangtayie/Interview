'use client';

import Link from 'next/link';
import { formatDate } from '@/components/ReviewView';
import { useHistory } from '@/context/HistoryContext';
import { useStartNewInterview } from '@/lib/useStartNewInterview';
import { QUESTION_COUNT } from '@/schemas';

const RECENT_COUNT = 3;

/** 시작 화면: 짧은 소개, 시작 버튼, 최근 면접 바로 열기 */
export default function Home() {
  const startNew = useStartNewInterview();
  const { items } = useHistory();
  const recent = items.slice(0, RECENT_COUNT);

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">내 자소서로 하는 실전 면접 연습</p>
        <h1>오늘은 어떤 면접을 연습할까요?</h1>
        <p className="hero-sub">
          지원 직무와 자기소개서를 넣으면 질문 {QUESTION_COUNT}개를 만들고, AI 면접관이 꼬리질문까지
          이어서 물어요.
        </p>
        <button className="btn primary lg" onClick={startNew}>
          면접 연습 시작하기
        </button>
      </section>

      {recent.length > 0 && (
        <section className="recent">
          <div className="recent-head">
            <h4>최근 면접</h4>
            {items.length > RECENT_COUNT && (
              <Link href="/history" className="link-btn">
                전체 보기
              </Link>
            )}
          </div>
          <ul className="history-list">
            {recent.map((s) => (
              <li key={s.id} className="history-card">
                <Link href={`/history/${s.id}`}>
                  <b>{s.role}</b>
                  <span className="muted small">
                    {formatDate(s.createdAt)} · 질문 {s.turns.length}개
                  </span>
                </Link>
                <span className="recent-arrow" aria-hidden="true">
                  →
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
