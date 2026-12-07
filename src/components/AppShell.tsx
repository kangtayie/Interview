'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import StepIndicator, { STEPS } from '@/components/StepIndicator';
import { HistoryProvider } from '@/context/HistoryContext';
import { InterviewProvider, useInterview } from '@/context/InterviewContext';
import { MediaProvider } from '@/context/MediaContext';

/** 모든 화면에 공통인 상단 바와 본문 영역 */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <InterviewProvider>
      <HistoryProvider>
        <MediaProvider>
          <Shell>{children}</Shell>
        </MediaProvider>
      </HistoryProvider>
    </InterviewProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { notice } = useInterview();
  // 진행 단계는 면접 한 회차 화면(입력~다시 보기)에서만 보인다
  const inFlow = STEPS.some((s) => s.path === pathname);

  return (
    <div className="app">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">AI</span> 모의면접
        </Link>
        {inFlow ? (
          <StepIndicator pathname={pathname} />
        ) : (
          <Link href="/history" className="btn ghost sm">
            지난 면접
          </Link>
        )}
      </header>

      {inFlow && pathname !== '/setup' && notice && <p className="banner">{notice}</p>}

      <main className="main">{children}</main>
    </div>
  );
}
