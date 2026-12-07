'use client';

import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';

/**
 * 새 면접을 시작한다 (홈의 시작 버튼, 사이드바의 새 면접 버튼).
 * 진행 중인 면접이 있으면 한 번 물어본다.
 */
export function useStartNewInterview(): () => void {
  const router = useRouter();
  const { session, reset } = useInterview();

  return () => {
    if (
      session?.status === 'in_progress' &&
      !window.confirm('진행 중인 면접이 있어요. 새 면접을 시작할까요?')
    ) {
      return;
    }
    reset();
    router.push('/setup');
  };
}
