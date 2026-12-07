'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AVATAR_SRC, drawAvatar, EYES, VIEW, type EyeImages } from '@/lib/avatarRig';
import type { MouthPose } from '@/lib/lipSync';

/**
 * 가상 면접관 화상통화 화면.
 *
 * 면접관 사진을 캔버스에 그리고, 말하는 동안 읽는 글자(모음·받침)와 목소리에 맞춰 입을 움직인다.
 * 눈 깜빡임과 숨 쉬듯 미세한 고개 움직임을 더해 영상통화처럼 보이게 한다.
 * children은 화면 위에 겹쳐 띄울 것 (내 카메라 작은 창).
 */
export type InterviewerStatus = 'speaking' | 'listening' | 'thinking' | 'idle';

const LABELS: Record<InterviewerStatus, string> = {
  speaking: '질문하는 중',
  listening: '듣는 중',
  thinking: '생각하는 중',
  idle: '대기 중',
};

export default function Interviewer({
  status,
  getPose,
  children,
}: {
  status: InterviewerStatus;
  /** 지금의 입 모양. 화면을 그릴 때마다 부른다 */
  getPose: () => MouthPose;
  children?: ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barsRef = useRef<HTMLSpanElement>(null);
  const [loaded, setLoaded] = useState(false);
  // 애니메이션 루프가 항상 최신 값을 읽게 한다
  const live = useRef(getPose);
  useEffect(() => {
    live.current = getPose;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.src = AVATAR_SRC;
    // 깜빡임용 눈 그림. 둘 다 받아진 뒤에만 깜빡인다
    let eyes: EyeImages | null = null;
    const half = new Image();
    const closed = new Image();
    half.src = EYES.half;
    closed.src = EYES.closed;
    void Promise.all([half.decode(), closed.decode()])
      .then(() => {
        eyes = { half, closed };
      })
      .catch(() => undefined);
    let raf = 0;
    let open = 0;
    let width = 1;
    let last = performance.now();
    let nextBlink = last + 2000;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const frame = (now: number) => {
      // 입: 목표 모양으로 부드럽게 옮겨 간다 (사람 입술처럼 0.05~0.1초 걸려 바뀌게)
      const dt = Math.min(100, now - last);
      last = now;
      const target = live.current();
      open += (target.open - open) * (1 - Math.exp(-dt / (target.open > open ? 45 : 65)));
      width += (target.width - width) * (1 - Math.exp(-dt / 70));

      // 눈: 3~6초마다 깜빡. 빨리 감고(0.08초) 조금 천천히 뜬다(0.16초)
      let blink = 0;
      if (now >= nextBlink) {
        const t = now - nextBlink;
        if (t >= 240) nextBlink = now + 2800 + Math.random() * 3200;
        else blink = t < 80 ? t / 80 : 1 - (t - 80) / 160;
      }

      drawAvatar(ctx, img, { open, width }, reduceMotion ? 0 : blink, eyes);

      // 고개: 숨 쉬듯 아주 조금 흔들리고, 말할 때는 살짝 끄덕인다
      if (!reduceMotion) {
        const sec = now / 1000;
        const dx = Math.sin(sec * 0.45) * 3 + Math.sin(sec * 1.1) * 1.2;
        const dy = Math.sin(sec * 0.7) * 2 + open * 1.5;
        const rot = Math.sin(sec * 0.33) * 0.5 + Math.sin(sec * 0.9) * 0.2;
        canvas.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(1.06)`;
      }
      barsRef.current?.style.setProperty('--level', open.toFixed(2));
      raf = requestAnimationFrame(frame);
    };

    img.onload = () => {
      setLoaded(true);
      raf = requestAnimationFrame(frame);
    };
    return () => {
      cancelAnimationFrame(raf);
      img.onload = null;
    };
  }, []);

  return (
    <div className={`call-tile ${status}`}>
      <canvas
        ref={canvasRef}
        className={`call-avatar ${loaded ? 'loaded' : ''}`}
        width={VIEW.w}
        height={VIEW.h}
        role="img"
        aria-label={`AI 면접관, ${LABELS[status]}`}
      />
      <div className={`call-status ${status}`}>
        <span className="dot" /> {LABELS[status]}
      </div>
      <div className="call-name">
        <span ref={barsRef} className={`sound-bars ${status === 'speaking' ? 'on' : ''}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        AI 면접관
      </div>
      {children}
    </div>
  );
}
