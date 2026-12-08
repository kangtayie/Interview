'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { useInterview } from '@/context/InterviewContext';
import { track } from '@/lib/analytics';
import { ApiRequestError } from '@/services/api';
import { startInterview } from '@/services/coins';

/**
 * 새 면접을 시작한다 (홈의 시작 버튼, 사이드바의 새 면접 버튼, 기록·다시 보기의 새 면접 버튼).
 * 진행 중인 면접이 있으면 한 번 물어본다.
 *
 * 로그인했으면 서버에서 면접권을 받는다: 코인 1개를 쓰고(관리자는 쓰지 않음) 정보 입력으로 간다.
 * 코인이 없으면 코인 구매 화면으로 보낸다. 로그인 기능이 꺼진 서버는 코인 없이 시작한다.
 */
export function useStartNewInterview(): { start: () => Promise<void>; starting: boolean } {
  const router = useRouter();
  const { session, reset } = useInterview();
  const { status } = useAuth();
  const { refresh } = useCoins();
  const [starting, setStarting] = useState(false);
  const busy = useRef(false);

  const start = async () => {
    if (busy.current) return; // 두 번 눌러도 한 번만
    if (
      session?.status === 'in_progress' &&
      !window.confirm('진행 중인 면접이 있어요. 새 면접을 시작할까요?')
    ) {
      return;
    }
    if (status === 'signedIn') {
      busy.current = true;
      setStarting(true);
      try {
        await startInterview();
      } catch (err) {
        if (err instanceof ApiRequestError && err.code === 'no_coins') {
          track('coin_blocked', { where: 'start' });
          router.push('/coins?empty=1');
        } else {
          window.alert(err instanceof ApiRequestError ? err.message : '면접을 시작하지 못했어요. 다시 시도해 주세요.');
        }
        return;
      } finally {
        busy.current = false;
        setStarting(false);
        void refresh();
      }
    }
    reset();
    router.push('/setup');
  };

  return { start, starting };
}
