/** 면접 한 회차의 진행 단계 (입력 → 장비 점검 → 면접 → 다시 보기) */
export const STEPS = [
  { path: '/setup', label: '정보 입력' },
  { path: '/check', label: '장비 점검' },
  { path: '/interview', label: '면접 진행' },
  { path: '/review', label: '다시 보기' },
];

/**
 * 진행 단계를 선으로 이은 동그라미로 보여 준다.
 * 지나온 단계와 지금 단계는 색이 채워지고, 지금 단계에서 다음 단계로 가는 선은 절반만 채워진다.
 */
export default function StepIndicator({ pathname }: { pathname: string }) {
  const current = STEPS.findIndex((s) => s.path === pathname);

  return (
    <ol className="stepper" aria-label="진행 단계">
      {STEPS.map((step, i) => {
        const state = i < current ? 'done' : i === current ? 'active' : 'todo';
        // 이 단계 앞의 선: 이미 도착했으면 다 채움, 지금 단계 바로 다음이면 절반
        const line = i <= current ? 'full' : i === current + 1 ? 'half' : 'empty';
        return (
          <li
            key={step.path}
            className={`stepper-item ${state} line-${line}`}
            aria-current={state === 'active' ? 'step' : undefined}
          >
            <span className="stepper-dot">{i + 1}</span>
            <span className="stepper-label">{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
