'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { loginHref, useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { useHistory } from '@/context/HistoryContext';
import { trackLoginClick } from '@/lib/analytics';

/** 사이드바 아래 계정 칸 (#39): 로그인 버튼 또는 로그인한 계정과 로그아웃, 기록 저장 안내 */
export default function AccountBox() {
  const { status, user, error: authError, signOut } = useAuth();
  const pathname = usePathname();
  const { error: historyError, clearError } = useHistory();
  const { coins } = useCoins();
  const error = historyError ?? authError;

  return (
    <div className="account-box">
      {error && (
        <p className="account-error" role="alert">
          <span>{error}</span>
          {historyError && (
            <button className="account-dismiss" aria-label="안내 닫기" onClick={clearError}>
              ×
            </button>
          )}
        </p>
      )}

      {status === 'guest' && (
        <>
          {/* 로그인은 서버 라우트(/auth/login)를 거쳐 Google로 가므로 화면 이동이 아닌 링크로 연다 */}
          <a className="btn sm block google-btn" href={loginHref(pathname)} onClick={() => trackLoginClick('sidebar')}>
            <GoogleMark /> Google로 로그인
          </a>
          <p className="account-hint">로그인하면 다른 기기에서도 지난 면접을 볼 수 있어요.</p>
        </>
      )}

      {status === 'signedIn' && coins?.enabled && (
        <div className="coin-box">
          {coins.isAdmin ? (
            <>
              <span className="coin-count">관리자 · 코인 없이 면접</span>
              <Link href="/admin/coins" className="coin-link">
                충전 요청 관리{coins.adminPending > 0 && <b className="coin-badge">{coins.adminPending}</b>}
              </Link>
            </>
          ) : (
            <>
              <span className="coin-count">
                내 코인 <b>{coins.balance}개</b>
                {coins.pendingRequests > 0 && <span className="side-sub"> · 충전 대기 {coins.pendingRequests}건</span>}
              </span>
              <Link href="/coins" className="coin-link">
                코인 구매
              </Link>
            </>
          )}
        </div>
      )}

      {status === 'signedIn' && user && (
        <div className="account-user">
          <span className="account-avatar" aria-hidden="true">
            {(user.name ?? user.email ?? '?').slice(0, 1).toUpperCase()}
          </span>
          <span className="account-name">
            <span className="side-title">{user.name ?? user.email ?? '로그인함'}</span>
            {user.name && user.email && <span className="side-sub">{user.email}</span>}
          </span>
          <button className="account-logout" onClick={() => void signOut()}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
