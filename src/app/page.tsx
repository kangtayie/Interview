'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { formatDate } from '@/components/ReviewView';
import { useHistory } from '@/context/HistoryContext';
import { useStartNewInterview } from '@/lib/useStartNewInterview';

const RECENT_COUNT = 3;

/** 접속한 시간대에 맞는 인사. 서버에서는 시간을 모르니 null을 돌려준다. */
function greetingFor(hour: number) {
  if (hour >= 5 && hour < 11) return '좋은 아침이에요!';
  if (hour >= 11 && hour < 17) return '좋은 오후예요!';
  if (hour >= 17 && hour < 22) return '좋은 저녁이에요!';
  return '늦은 시간까지 고생 많아요!';
}

const noopSubscribe = () => () => {};

function useGreeting() {
  return useSyncExternalStore(
    noopSubscribe,
    () => greetingFor(new Date().getHours()),
    () => null,
  );
}

/** 시작 화면: 짧은 소개, 시작 버튼, 최근 면접 바로 열기 */
export default function Home() {
  const startNew = useStartNewInterview();
  const { items } = useHistory();
  const recent = items.slice(0, RECENT_COUNT);
  const greeting = useGreeting();

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">내 자소서로 하는 실전 면접 연습</p>
        <h1>
          {greeting && `${greeting} `}오늘은 어떤 면접을 연습할까요?
        </h1>
        <p className="hero-sub">
          지원 직무와 자기소개서만 넣으면 실제 면접처럼 진행돼요.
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
