'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchCoinStatus } from '@/services/coins';
import type { CoinStatusResponse } from '@/types';

/**
 * 내 코인 (면접 1회 = 1코인). 로그인했을 때만 서버에서 읽는다.
 * 코인이 바뀌는 화면(시작, 구매 요청, 관리자 승인)은 끝난 뒤 refresh()를 부른다.
 */
interface CoinContextValue {
  /** 아직 읽지 않았거나 로그인하지 않았으면 null */
  coins: CoinStatusResponse | null;
  refresh: () => Promise<void>;
}

const CoinContext = createContext<CoinContextValue | null>(null);

export function CoinProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [coins, setCoins] = useState<CoinStatusResponse | null>(null);

  const refresh = useCallback(async () => {
    try {
      setCoins(await fetchCoinStatus());
    } catch {
      // 읽지 못하면 이전 값을 둔다. 시작 버튼은 서버가 다시 확인한다
    }
  }, []);

  useEffect(() => {
    if (status !== 'signedIn') return;
    let cancelled = false;
    fetchCoinStatus()
      .then((next) => {
        if (!cancelled) setCoins(next);
      })
      .catch(() => {});
    // 다른 탭에서 충전됐을 수 있으니 돌아오면 다시 읽는다
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [status, refresh]);

  // 로그아웃하면 이전 계정의 코인을 보여 주지 않는다
  const value = { coins: status === 'signedIn' ? coins : null, refresh };
  return <CoinContext.Provider value={value}>{children}</CoinContext.Provider>;
}

export function useCoins(): CoinContextValue {
  const ctx = useContext(CoinContext);
  if (!ctx) throw new Error('useCoins는 CoinProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
