'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import StepIndicator from '@/components/StepIndicator';
import { InterviewProvider } from '@/context/InterviewContext';

/** 모든 화면에 공통인 상단 바와 본문 영역 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const showSteps = pathname !== '/';

  return (
    <InterviewProvider>
      <div className="app">
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark">AI</span> 모의면접
          </Link>
          {showSteps && <StepIndicator pathname={pathname} />}
        </header>

        <main className="main">{children}</main>
      </div>
    </InterviewProvider>
  );
}
