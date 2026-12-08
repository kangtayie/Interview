import Link from 'next/link';
import { CONTACT_EMAIL, SERVICE_NAME } from '@/lib/legal';

/** 모든 화면 아래의 푸터: 이용약관·개인정보처리방침 링크와 문의 메일 (면접 진행 화면에서는 숨긴다) */
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav className="site-footer-links" aria-label="약관">
        <Link href="/terms">서비스 이용약관</Link>
        <Link href="/privacy" className="strong">
          개인정보처리방침
        </Link>
      </nav>
      {CONTACT_EMAIL && (
        <p>
          문의 메일 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      )}
      <p>© 2026 {SERVICE_NAME} - 모의면접. All rights reserved.</p>
    </footer>
  );
}
