'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GoogleMark } from '@/components/AccountBox';
import { formatDate } from '@/components/ReviewView';
import { loginHref, useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { useHistory } from '@/context/HistoryContext';
import {
  HEADLINE_GREETING_ID,
  HEADLINE_PHRASE_ID,
  pickHeadline,
  type Headline,
} from '@/lib/headline';
import { trackLoginClick } from '@/lib/analytics';
import { useStartNewInterview } from '@/lib/useStartNewInterview';

const RECENT_COUNT = 3;

/**
 * 제목(시간대 인사 + 무작위 문구). 서버는 시각을 모르니 null.
 * 첫 화면에서는 HEADLINE_SCRIPT가 이미 채운 값을 그대로 이어받아 DOM과 어긋나지 않고,
 * 다른 화면에서 돌아오면 새로 뽑는다.
 */
function useHeadline() {
  const [headline] = useState<Headline | null>(() =>
    typeof window === 'undefined' ? null : (window.__homeHeadline ?? pickHeadline()),
  );
  useEffect(() => {
    delete window.__homeHeadline;
  }, []);
  return headline;
}

/**
 * 로그인을 마치면 갈 화면. 면접 화면에서 로그인하라고 돌려보냈으면 그 화면(?next=),
 * 아니면 정보 입력부터 시작한다. 우리 사이트 안의 경로만 받는다.
 */
function useNextPath() {
  const [next] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_NEXT;
    const value = new URL(window.location.href).searchParams.get('next');
    return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
      ? value
      : DEFAULT_NEXT;
  });
  return next;
}

const DEFAULT_NEXT = '/setup';

/**
 * 시작 화면.
 * - 로그인 전: Google로 시작하기 → 로그인하면 정보 입력(/setup) → 장비 점검(/check)으로 이어진다
 * - 로그인 후(또는 로그인 기능이 꺼진 서버): 시작 버튼과 최근 면접
 */
export default function Home() {
  const { start: startNew, starting } = useStartNewInterview();
  const { coins } = useCoins();
  const { status, error } = useAuth();
  const { items } = useHistory();
  const headline = useHeadline();
  const next = useNextPath();
  const canStart = status === 'signedIn' || status === 'disabled';
  const recent = canStart ? items.slice(0, RECENT_COUNT) : [];

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">내 자소서로 하는 실전 면접 연습</p>
        <h1>
          <span id={HEADLINE_GREETING_ID}>{headline?.greeting}</span>{' '}
          <span id={HEADLINE_PHRASE_ID}>{headline?.phrase}</span>
        </h1>
        <p className="hero-sub">
          {status === 'guest'
            ? 'Google 계정으로 로그인하고 지원 직무와 자기소개서를 넣으면 실제 면접처럼 진행돼요.'
            : '지원 직무와 자기소개서만 넣으면 실제 면접처럼 진행돼요.'}
        </p>

        {status === 'loading' && (
          // 로그인 여부를 확인하는 동안 버튼 자리만 잡아 둔다 (로그인 버튼이 잠깐 보였다 사라지지 않게)
          <span className="btn primary lg hero-cta-placeholder" aria-hidden="true">
            면접 연습 시작하기
          </span>
        )}
        {status === 'guest' && (
          <>
            {error && (
              <p className="home-error" role="alert">
                {error}
              </p>
            )}
            {/* 로그인은 서버 라우트(/auth/login)를 거쳐 Google로 가므로 화면 이동이 아닌 링크로 연다 */}
            <a className="btn lg google-btn home-google-btn" href={loginHref(next)} onClick={() => trackLoginClick('home')}>
              <GoogleMark /> Google로 시작하기
            </a>
            <p className="home-legal">
              로그인하면 <Link href="/terms">이용약관</Link>과{' '}
              <Link href="/privacy">개인정보처리방침</Link>에 동의하는 것으로 봐요.
            </p>
          </>
        )}
        {canStart && (
          <>
            <button className="btn primary lg" onClick={() => void startNew()} disabled={starting}>
              {starting ? '시작하는 중…' : '면접 연습 시작하기'}
            </button>
            {coins?.enabled && (
              <p className="home-coin">
                {coins.isAdmin ? (
                  '관리자 계정: 코인 없이 면접할 수 있어요.'
                ) : (
                  <>
                    면접 1회에 코인 1개 · 내 코인 <b>{coins.balance}개</b> ·{' '}
                    <Link href="/coins">코인 구매</Link>
                  </>
                )}
              </p>
            )}
          </>
        )}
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
