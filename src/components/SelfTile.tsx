'use client';

import CameraPreview from '@/components/CameraPreview';
import { useAudioLevel } from '@/hooks/useAudioLevel';

/** 말소리로 보는 마이크 크기. 넘으면 '말하는 중' 테두리를 켠다 */
const TALKING_LEVEL = 0.15;

/**
 * 화상통화의 내 화면. 카메라 + 이름표 + 마이크 소리 막대.
 * 답변 중이고 실제로 말소리가 들릴 때 '말하는 사람' 테두리가 켜진다.
 */
export default function SelfTile({ stream, answering }: { stream: MediaStream; answering: boolean }) {
  const { level } = useAudioLevel(stream.getAudioTracks()[0] ?? null);
  const talking = answering && level >= TALKING_LEVEL;

  return (
    <div className={`call-tile me ${talking ? 'speaking' : ''}`}>
      <CameraPreview stream={stream} className="call-video" />
      {answering && (
        <div className="call-status listening">
          <span className="dot" /> 답변 중
        </div>
      )}
      <div className="call-name">
        <span className={`sound-bars ${answering ? 'on' : ''}`} style={{ '--level': level } as React.CSSProperties} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        나
      </div>
    </div>
  );
}
