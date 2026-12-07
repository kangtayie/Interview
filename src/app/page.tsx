'use client';

import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';
import { QUESTION_COUNT } from '@/schemas';

const FEATURES = [
  {
    step: '01',
    title: '정보 입력',
    desc: `지원 직무와 자기소개서를 넣으면 면접 질문 ${QUESTION_COUNT}개를 만들어요.`,
  },
  {
    step: '02',
    title: '장비 점검',
    desc: '카메라와 마이크가 잘 되는지 미리 확인해요.',
    soon: true,
  },
  {
    step: '03',
    title: '면접 진행',
    desc: '면접관이 질문하고, 답변을 들은 뒤 꼬리질문까지 이어서 물어요.',
    soon: true,
  },
  {
    step: '04',
    title: '다시 보기',
    desc: '질문마다 내 영상·받아쓴 답변·말하기 습관·피드백을 확인해요.',
    soon: true,
  },
];

export default function Home() {
  const router = useRouter();
  const { session, reset } = useInterview();
  const inProgress = session?.status === 'in_progress';

  const startNew = () => {
    reset();
    router.push('/setup');
  };

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">내 자소서로 하는 실전 면접 연습</p>
        <h1>
          면접관 앞에 앉기 전에,
          <br />
          <em>AI 면접관</em>과 먼저 연습하세요
        </h1>
        <p className="hero-sub">
          자기소개서를 올리면 면접 질문을 만들어 주고, 가상 면접관이 실제처럼 질문하고
          꼬리질문까지 던집니다.
        </p>
        <div className="hero-actions">
          <button className="btn primary lg" onClick={startNew}>
            면접 연습 시작하기
          </button>
          {inProgress && (
            <button className="btn ghost lg" onClick={() => router.push('/interview')}>
              이어서 하기
            </button>
          )}
        </div>
      </section>

      <section className="feature-grid">
        {FEATURES.map((f) => (
          <div className="feature" key={f.step}>
            <div className="feature-step">{f.step}</div>
            <h3>
              {f.title}
              {f.soon && <span className="tag">준비 중</span>}
            </h3>
            <p>{f.desc}</p>
          </div>
        ))}
      </section>

      <p className="notice">
        개발 중인 MVP입니다. &ldquo;준비 중&rdquo; 표시 기능은 화면 흐름만 동작하며, 음성·영상·실제
        AI 기능은 차례로 연결됩니다.
      </p>
    </div>
  );
}
