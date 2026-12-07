/**
 * 가상 면접관 표시 영역
 * TODO(음성/아바타): 나중에 TTS 재생 상태에 맞춰 speaking을 켜고 끄거나,
 *                   이 자리를 영상/3D 아바타 컴포넌트로 교체
 */
export type InterviewerStatus = 'speaking' | 'listening' | 'thinking' | 'idle';

export default function Interviewer({ status }: { status: InterviewerStatus }) {
  const speaking = status === 'speaking';
  const label: string = {
    speaking: '질문하는 중',
    listening: '듣는 중',
    thinking: '생각하는 중',
    idle: '대기 중',
  }[status];

  return (
    <div className="interviewer">
      <div className={`avatar ${speaking ? 'speaking' : ''} ${status}`}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="24" r="12" />
          <path d="M10 58c2-12 11-18 22-18s20 6 22 18z" />
        </svg>
      </div>
      <div className="interviewer-name">AI 면접관</div>
      <div className={`interviewer-status ${status}`}>
        <span className="dot" /> {label}
      </div>
    </div>
  );
}
