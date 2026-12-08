import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import { HEADLINE_SCRIPT } from '@/lib/headline';
import './globals.css';

export const metadata: Metadata = {
  title: 'aiin',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* 웹폰트 (Pretendard CDN) */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
        />
      </head>
      <body>
        <AppShell>{children}</AppShell>
        {/* 시작 화면 제목을 React보다 먼저 채운다 (src/lib/headline.ts) */}
        <script dangerouslySetInnerHTML={{ __html: HEADLINE_SCRIPT }} />
      </body>
    </html>
  );
}
