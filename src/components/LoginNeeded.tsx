'use client';

import { GoogleMark } from '@/components/AccountBox';
import { loginHref } from '@/context/AuthContext';
import { trackLoginClick } from '@/lib/analytics';

/**
 * 로그인이 필요한 화면인데 로그인 정보가 없을 때.
 * 보통은 proxy가 시작 화면으로 보내지만, 브라우저에 끝난 로그인 쿠키가 남아 있으면 화면까지 들어올 수 있다.
 */
export default function LoginNeeded({ next }: { next: string }) {
  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>로그인이 필요해요</h2>
        <p>Google 계정으로 로그인하면 이어서 볼 수 있어요.</p>
      </div>
      <div>
        <a className="btn lg google-btn" href={loginHref(next)} onClick={() => trackLoginClick('login_needed')}>
          <GoogleMark /> Google로 로그인
        </a>
      </div>
    </div>
  );
}
