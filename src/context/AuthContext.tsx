'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { MeResponseSchema } from '@/schemas';
import type { MeResponse } from '@/types';

/**
 * 로그인 상태 (#39). 로그인은 Google, 확인은 서버(/api/me)가 Supabase 쿠키로 한다.
 *
 * - loading : 아직 확인 중
 * - disabled: 서버에 Supabase 설정이 없음 → 로그인 없이 기록은 브라우저에만
 * - guest   : 로그인하지 않음 → 기록은 브라우저에만
 * - signedIn: 로그인함 → 기록은 계정(서버)에
 */
export type AuthStatus = 'loading' | 'disabled' | 'guest' | 'signedIn';
export type AuthUser = NonNullable<MeResponse['user']>;

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** 로그인에 실패하고 돌아왔을 때 보여 줄 문장. 로그인은 loginHref()로 가는 링크로 한다 */
  error: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOGIN_MESSAGES: Record<string, string> = {
  failed: '로그인하지 못했어요. 다시 시도해 주세요.',
  disabled: '이 서버에는 로그인 기능이 꺼져 있어요.',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // 로그인에 실패하고 돌아오면 주소에 ?login=failed 가 붙는다. 한 번만 읽고 주소에서 지운다
  // (개발 모드에서 effect가 두 번 돌아도 처음 읽은 값을 쓰도록 ref에 둔다)
  const loginParam = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (loginParam.current === undefined) {
      const url = new URL(window.location.href);
      loginParam.current = url.searchParams.get('login');
      if (loginParam.current) {
        url.searchParams.delete('login');
        window.history.replaceState(window.history.state, '', url);
      }
    }
    const login = loginParam.current;

    let cancelled = false;
    fetch('/api/me', { cache: 'no-store' })
      .then((res) => res.json())
      .then((body: unknown) => {
        if (cancelled) return;
        const me = MeResponseSchema.parse(body);
        setUser(me.user);
        setStatus(!me.enabled ? 'disabled' : me.user ? 'signedIn' : 'guest');
        if (login && !me.user) setError(LOGIN_MESSAGES[login] ?? LOGIN_MESSAGES.failed);
      })
      .catch(() => {
        // 확인하지 못하면 로그인 없이 쓴다 (기록은 브라우저에)
        if (!cancelled) setStatus('disabled');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    await fetch('/auth/logout', { method: 'POST' }).catch(() => {});
    // 로그아웃 상태가 되면 지난 면접 목록은 이 브라우저 기록으로 바뀐다 (HistoryContext)
    setUser(null);
    setStatus('guest');
    setError(null);
    router.push('/');
  }, [router]);

  return (
    <AuthContext.Provider value={{ status, user, error, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}

/** Google 로그인으로 가는 주소. 로그인을 마치면 next 화면으로 돌아온다 */
export const loginHref = (next: string) => `/auth/login?next=${encodeURIComponent(next)}`;
