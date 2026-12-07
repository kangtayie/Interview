'use client';

import { useEffect, useRef } from 'react';

/** 카메라 스트림을 거울처럼 좌우 반전해 보여 준다. 소리는 내지 않는다 (내 목소리가 되울리지 않게). */
export default function CameraPreview({
  stream,
  className = '',
}: {
  stream: MediaStream | null;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      className={`camera-preview ${className}`}
      autoPlay
      playsInline
      muted
      aria-label="내 카메라 미리보기"
    />
  );
}
