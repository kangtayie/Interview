const STEPS = [
  { path: '/setup', label: '자소서 입력' },
  { path: '/questions', label: '질문 선택' },
  { path: '/interview', label: '면접 진행' },
  { path: '/result', label: '피드백' },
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
