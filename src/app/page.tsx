'use client';

import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';

const FEATURES = [
  {
    step: '01',
    title: '자소서 입력',
    desc: '지원 회사·직무와 자기소개서를 입력합니다.',
  },
  {
    step: '02',
    title: 'AI 질문 생성 & 선택',
    desc: '자소서를 분석해 예상 질문을 뽑고, 연습할 질문을 고릅니다.',
    soon: true,
  },
  {
    step: '03',
    title: '가상 면접관과 대화',
    desc: '면접관이 질문하고 꼬리질문까지 이어지는 실전 면접을 진행합니다.',
    soon: true,
  },
  {
    step: '04',
    title: '피드백 리포트',
    desc: '질문별 점수와 강점·개선점을 확인합니다.',
    soon: true,
  },
];

export default function Home() {
  const router = useRouter();
  const { state, reset } = useInterview();
  const hasSession = Boolean(state.setup);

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
          자기소개서를 올리면 예상 질문을 뽑아주고, 가상 면접관이 실제처럼 질문하고
          꼬리질문까지 던집니다.
        </p>
        <div className="hero-actions">
          <button className="btn primary lg" onClick={startNew}>
            면접 연습 시작하기
          </button>
          {hasSession && (
            <button className="btn ghost lg" onClick={() => router.push('/questions')}>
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
              {f.soon && <span className="tag">AI 목업</span>}
            </h3>
            <p>{f.desc}</p>
          </div>
        ))}
      </section>

      <p className="notice">
        현재는 프론트엔드 MVP입니다. &ldquo;AI 목업&rdquo; 표시 기능은 화면 흐름만 동작하며, 실제 AI·음성
        기능은 추후 연결됩니다.
      </p>
    </div>
  );
}
