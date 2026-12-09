import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, EFFECTIVE_DATE, SERVICE_NAME } from '@/lib/legal';

export const metadata: Metadata = { title: '개인정보처리방침 · AiiN 모의면접' };

/** 개인정보처리방침. 로그인하지 않아도 열린다 (Google 로그인 앱 게시에 필요한 공개 주소) */
export default function PrivacyPage() {
  return (
    <article className="legal">
      <h2>개인정보처리방침</h2>
      <p className="muted">시행일: {EFFECTIVE_DATE}</p>
      <p>
        {SERVICE_NAME}(이하 &lsquo;서비스&rsquo;)은 면접 연습에 꼭 필요한 정보만 받고, 아래 목적
        밖으로 쓰지 않습니다.
      </p>

      <h3>1. 받는 정보와 쓰는 곳</h3>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>정보</th>
              <th>쓰는 곳</th>
              <th>보관</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Google 계정의 이메일, 이름, 계정 식별값</td>
              <td>로그인과 내 면접 기록 구분</td>
              <td>계정을 지울 때까지</td>
            </tr>
            <tr>
              <td>지원 직무, 붙여 넣은 자기소개서 글, PDF 파일 이름</td>
              <td>면접 질문 만들기, 지난 면접 다시 보기</td>
              <td>내가 그 기록을 지울 때까지</td>
            </tr>
            <tr>
              <td>질문, 답변을 받아쓴 글, 피드백</td>
              <td>꼬리질문 만들기, 지난 면접 다시 보기</td>
              <td>내가 그 기록을 지울 때까지</td>
            </tr>
            <tr>
              <td>코인 구매 요청(입금자 이름, 금액, 요청·처리 시각)과 코인 사용 내역</td>
              <td>입금 확인, 코인 충전, 환불</td>
              <td>계정을 지울 때까지</td>
            </tr>
            <tr>
              <td>
                서비스 이용 기록(방문·이용 단계, 유입 경로, 기기 종류, 브라우저에 저장한 무작위 방문자 번호, 로그인했으면
                계정 식별값)
              </td>
              <td>방문·이용 통계</td>
              <td>1년 뒤 자동 삭제</td>
            </tr>
            <tr>
              <td>답변 영상</td>
              <td>다시 보기</td>
              <td>서버로 보내지 않고 내 브라우저에만 저장</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        올린 자기소개서 PDF 파일은 질문을 만드는 데에만 쓰고 저장하지 않습니다. 카메라와 마이크는
        면접 중에만 켜고, 장비 점검 화면에서 먼저 허락을 받습니다.
      </p>
      <p>
        서비스 이용 기록에는 IP 주소, 이름, 이메일을 넣지 않습니다. 브라우저 설정에서 이 사이트의 데이터를 지우면
        방문자 번호도 지워집니다.
      </p>

      <h3>2. 처리를 맡기는 곳</h3>
      <ul>
        <li>Supabase: 로그인, 면접 기록, 이용 기록 저장 (서버 위치: 대한민국 서울)</li>
        <li>OpenAI: 자기소개서와 답변 글로 질문·꼬리질문 만들기, 면접관 음성 만들기</li>
        <li>Microsoft Azure: 면접관 음성 만들기 (질문 글만 보냅니다)</li>
        <li>Google: 로그인, 그리고 브라우저의 음성 받아쓰기 기능(Chrome 등)</li>
      </ul>
      <p>위 목적 밖으로 개인정보를 다른 곳에 팔거나 넘기지 않습니다.</p>

      <h3>3. 지우기와 멈추기</h3>
      <ul>
        <li>지난 면접은 사이드바나 지난 면접 화면에서 하나씩 지울 수 있습니다.</li>
        <li>계정과 모든 기록을 지우고 싶으면 아래 문의처로 알려 주세요. 확인 뒤 지체 없이 지웁니다.</li>
        <li>로그아웃하면 이 기기에서 로그인 정보가 지워집니다.</li>
      </ul>

      <h3>4. 안전하게 지키는 방법</h3>
      <p>
        면접 기록은 로그인한 본인만 읽고 쓸 수 있게 데이터베이스 권한을 걸어 둡니다. 서비스와의
        통신은 암호화(HTTPS)합니다.
      </p>

      <h3>5. 문의처</h3>
      <p>{CONTACT_EMAIL ? CONTACT_EMAIL : '문의 이메일은 준비 중입니다.'}</p>

      <p className="muted small">
        이 방침이 바뀌면 시행일을 고치고 이 화면에 알립니다. <Link href="/terms">이용약관 보기</Link>
      </p>
    </article>
  );
}
