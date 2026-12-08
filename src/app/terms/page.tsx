import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, EFFECTIVE_DATE, SERVICE_NAME } from '@/lib/legal';

export const metadata: Metadata = { title: '이용약관 · aiin' };

/** 이용약관. 로그인하지 않아도 열린다 (Google 로그인 앱 게시에 필요한 공개 주소) */
export default function TermsPage() {
  return (
    <article className="legal">
      <h2>이용약관</h2>
      <p className="muted">시행일: {EFFECTIVE_DATE}</p>

      <h3>1. 서비스</h3>
      <p>
        {SERVICE_NAME}은 지원 직무와 자기소개서로 AI가 면접 질문을 만들고, 답변을 받아 꼬리질문과
        다시 보기를 제공하는 면접 연습 서비스입니다. Google 계정으로 로그인해 씁니다.
      </p>

      <h3>2. 이용자가 지킬 것</h3>
      <ul>
        <li>본인의 Google 계정으로만 로그인합니다.</li>
        <li>다른 사람의 개인정보나 남의 자기소개서를 허락 없이 올리지 않습니다.</li>
        <li>서비스를 방해하거나 자동화된 방법으로 대량 요청하지 않습니다.</li>
      </ul>

      <h3>3. AI 결과물</h3>
      <p>
        질문, 꼬리질문, 피드백은 AI가 만든 연습용 결과입니다. 실제 채용 결과를 보장하지 않으며,
        틀리거나 부적절한 내용이 있을 수 있습니다.
      </p>

      <h3>4. 서비스 변경과 중단</h3>
      <p>
        서비스는 연습용으로 운영되며, 기능을 바꾸거나 점검·운영 사정으로 멈출 수 있습니다. 중요한
        변경은 이 화면에 미리 알립니다.
      </p>

      <h3>5. 개인정보</h3>
      <p>
        개인정보는 <Link href="/privacy">개인정보처리방침</Link>에 따라 다룹니다.
      </p>

      <h3>6. 문의처</h3>
      <p>{CONTACT_EMAIL ? CONTACT_EMAIL : '문의 이메일은 준비 중입니다.'}</p>
    </article>
  );
}
