'use client';

import { useEffect, useState, type SyntheticEvent } from 'react';
import { extensionFor } from '@/hooks/useAnswerRecorder';
import { getVideo } from '@/lib/historyStore';

/**
 * 답변 영상 재생과 "내 컴퓨터에 저장" (#14).
 * 영상은 이 브라우저(IndexedDB)에만 있다. 사용자가 원하는 영상만 파일로 내려받는다.
 */
type State =
  | { kind: 'loading' }
  | { kind: 'none' } // 녹화하지 않은 답변
  | { kind: 'missing' } // 기록에는 있는데 이 브라우저에 영상이 없음
  | { kind: 'ready'; url: string; mimeType: string; size: number };

export default function AnswerVideo({ videoKey, fileName }: { videoKey: string | null; fileName: string }) {
  const [state, setState] = useState<State>(videoKey ? { kind: 'loading' } : { kind: 'none' });

  useEffect(() => {
    if (!videoKey) return;
    let url: string | null = null;
    let cancelled = false;
    getVideo(videoKey)
      .then((video) => {
        if (cancelled) return;
        if (!video) return setState({ kind: 'missing' });
        url = URL.createObjectURL(video.blob);
        setState({ kind: 'ready', url, mimeType: video.mimeType, size: video.blob.size });
      })
      .catch(() => !cancelled && setState({ kind: 'missing' }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [videoKey]);

  if (state.kind === 'loading') return <div className="placeholder">영상 불러오는 중…</div>;
  if (state.kind === 'none') return <div className="placeholder">녹화된 영상이 없어요</div>;
  if (state.kind === 'missing') {
    return <div className="placeholder">이 브라우저에 영상이 없어요. 지웠거나 다른 브라우저에서 한 면접일 수 있어요.</div>;
  }

  const audioOnly = state.mimeType.startsWith('audio/');
  const downloadName = `${fileName}.${extensionFor(state.mimeType)}`;
  return (
    <div className="answer-video">
      {audioOnly ? (
        <audio src={state.url} controls preload="metadata" onLoadedMetadata={fixDuration} />
      ) : (
        <video src={state.url} controls playsInline preload="metadata" onLoadedMetadata={fixDuration} />
      )}
      <div className="answer-video-bar">
        <span className="muted small">
          이 브라우저에만 저장돼요 · {(state.size / (1024 * 1024)).toFixed(1)}MB
        </span>
        <a className="btn sm" href={state.url} download={downloadName}>
          내 컴퓨터에 저장
        </a>
      </div>
    </div>
  );
}

/**
 * MediaRecorder로 만든 webm은 길이 정보가 없어 재생 막대를 움직일 수 없다.
 * 끝으로 한 번 넘겨 브라우저가 길이를 재게 한 뒤 처음으로 되돌린다.
 */
function fixDuration(e: SyntheticEvent<HTMLMediaElement>) {
  const media = e.currentTarget;
  if (Number.isFinite(media.duration)) return;
  const back = () => {
    media.removeEventListener('timeupdate', back);
    media.currentTime = 0;
  };
  media.addEventListener('timeupdate', back);
  media.currentTime = Number.MAX_SAFE_INTEGER;
}
