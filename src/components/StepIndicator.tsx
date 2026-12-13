/** 면접 한 회차의 진행 단계 (입력 → 장비 점검 → 면접 → 다시 보기 → 피드백 보고서) */
export const STEPS = [
  { path: '/setup', label: '정보 입력' },
  { path: '/check', label: '장비 점검' },
  { path: '/interview', label: '면접 진행' },
  { path: '/review', label: '다시 보기' },
  { path: '/feedback', label: '실전 피드백' },
];

export default function StepIndicator({ pathname }: { pathname: string }) {
  const current = STEPS.findIndex((s) => s.path === pathname);

  return (
    <ol className="steps">
      {STEPS.map((step, i) => (
        <li
          key={step.path}
          className={i === current ? 'step active' : i < current ? 'step done' : 'step'}
        >
          <span className="step-num">{i < current ? '✓' : i + 1}</span>
          <span className="step-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
