import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, EFFECTIVE_DATE, SERVICE_NAME } from '@/lib/legal';

export const metadata: Metadata = { title: '이용약관 · AiiN 모의면접' };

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

      <h3>4. 코인과 환불</h3>
      <ul>
        <li>면접 1회에 코인 1개를 씁니다. 코인은 &lsquo;면접 연습 시작하기&rsquo;를 누를 때 빠집니다.</li>
        <li>
          코인은 계좌이체로 삽니다. 안내된 계좌로 입금하고 입금자 이름으로 구매 요청을 넣으면, 운영자가
          입금을 확인한 뒤 보통 1~12시간 안에 로그인한 계정으로 코인을 넣습니다.
        </li>
        <li>가격은 구매 화면에 표시된 금액을 따릅니다. 할인 가격은 예고 없이 끝날 수 있습니다.</li>
        <li>쓰지 않은 코인은 구매일로부터 7일 안에 문의처로 요청하면 환불합니다. 면접에 쓴 코인은 환불하지 않습니다.</li>
        <li>서비스 오류로 면접을 하지 못했다면 문의처로 알려 주세요. 확인 뒤 코인을 돌려드립니다.</li>
      </ul>

      <h3>5. 서비스 변경과 중단</h3>
      <p>
        서비스는 연습용으로 운영되며, 기능을 바꾸거나 점검·운영 사정으로 멈출 수 있습니다. 중요한
        변경은 이 화면에 미리 알립니다.
      </p>

      <h3>6. 개인정보</h3>
      <p>
        개인정보는 <Link href="/privacy">개인정보처리방침</Link>에 따라 다룹니다.
      </p>

      <h3>7. 문의처</h3>
      <p>{CONTACT_EMAIL ? CONTACT_EMAIL : '문의 이메일은 준비 중입니다.'}</p>
    </article>
  );
}
