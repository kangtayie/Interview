'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import StepIndicator, { STEPS } from '@/components/StepIndicator';
import { AuthProvider } from '@/context/AuthContext';
import { HistoryProvider } from '@/context/HistoryContext';
import { InterviewProvider, useInterview } from '@/context/InterviewContext';
import { MediaProvider } from '@/context/MediaContext';

/** 모든 화면에 공통인 왼쪽 사이드바, 상단 바, 본문 영역 */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <InterviewProvider>
        <HistoryProvider>
          <MediaProvider>
            <Shell>{children}</Shell>
          </MediaProvider>
        </HistoryProvider>
      </InterviewProvider>
    </AuthProvider>
  );
}

const MOBILE_QUERY = '(max-width: 900px)';

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { notice } = useInterview();
  // 넓은 화면: 사이드바를 접고 펴기. 좁은 화면: 사이드바를 본문 위에 열고 닫기
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // 진행 단계는 면접 한 회차 화면(입력~다시 보기)에서만 보인다
  const inFlow = STEPS.some((s) => s.path === pathname);
  // 면접 중에는 집중할 수 있게 사이드바를 숨긴다
  const showSidebar = pathname !== '/interview';

  const toggleSidebar = () => {
    if (window.matchMedia(MOBILE_QUERY).matches) setMobileOpen((open) => !open);
    else setCollapsed((c) => !c);
  };

  const appClass = [
    'app',
    !showSidebar && 'no-sidebar',
    collapsed && 'collapsed',
    mobileOpen && 'mobile-open',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={appClass}>
      {showSidebar && <Sidebar onNavigate={() => setMobileOpen(false)} />}
      {showSidebar && mobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      <div className="content">
        <header className="topbar">
          <div className="topbar-left">
            {showSidebar && (
              <button className="icon-btn" aria-label="사이드바 열고 닫기" onClick={toggleSidebar}>
                ☰
              </button>
            )}
            <Link href="/" className="brand topbar-brand">
              <span className="brand-mark">AI</span> 모의면접
            </Link>
          </div>
          {inFlow && <StepIndicator pathname={pathname} />}
        </header>

        {inFlow && pathname !== '/setup' && notice && <p className="banner">{notice}</p>}

        <main className="main">{children}</main>
      </div>
    </div>
  );
}
