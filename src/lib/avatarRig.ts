/**
 * 면접관 사진(public/interviewer.webp)을 캔버스에 그리며 입과 턱을 움직인다.
 *
 * 사진을 얇은 띠로 잘라 띠마다 조금씩 늘이거나 옮겨 그린다.
 * 1) 입 폭: 입술 높이의 가로 띠를 좌우로 늘이거나 줄인다 (ㅣ는 옆으로, ㅜ는 오므리게).
 * 2) 턱: 아랫입술 아래~턱을 통째로 내리고, 목 쪽에서 다시 원래 자리로 이어 붙인다.
 * 3) 입술 틈: 아랫입술은 가운데만 더 내려가 틈이 생기고, 틈에는 입안을 흐리게 그린다.
 *
 * 눈 깜빡임은 같은 인물의 반쯤 감은·감은 사진에서 눈 주변만 잘라 둔 그림(EYES)을 겹쳐 그린다.
 * 잘라 둔 그림은 가장자리가 투명하게 흐려져 있고, 피부색을 원본에 맞춰 두었다.
 *
 * 좌표는 모두 원본 사진(1088×1456) 픽셀 기준이다. 다른 사진으로 바꾸면 FACE 값을 다시 잡아야 한다.
 */

import type { MouthPose } from '@/lib/lipSync';

export const AVATAR_SRC = '/interviewer.webp';

/** 눈 주변만 잘라 둔 그림과 원본에서의 위치 */
export const EYES = { half: '/interviewer-eyes-half.webp', closed: '/interviewer-eyes-closed.webp', x: 360, y: 420 };
export type EyeImages = { half: HTMLImageElement; closed: HTMLImageElement };

/**
 * 화상통화 화면 (16:9). 사진은 세로라서 가운데에 놓고, 양옆은 사진 가장자리를 늘여 배경을 잇는다.
 * srcY~srcY+srcH: 사진에서 보일 높이 (머리 위 여백 ~ 가슴)
 */
export const VIEW = { w: 1456, h: 819, srcY: 50, srcH: 880 };
const SCALE = VIEW.h / VIEW.srcH;
/** 사진 왼쪽 끝이 화면에서 놓이는 x */
const OFFSET_X = (VIEW.w - 1088 * SCALE) / 2;

const FACE = {
  mouth: {
    cx: 528,
    /** 윗입술과 아랫입술이 만나는 선 (가운데) */
    seam: 657,
    /** 입꼬리 쪽 만나는 선이 가운데보다 올라간 정도 */
    seamCurve: 8,
    /** 입꼬리까지 반 폭 */
    halfWidth: 72,
    /** 윗입술 위 고정선 (코 밑) */
    upperTop: 612,
    /** 아랫입술 아래 끝 */
    lowerLip: 684,
    /** 여기까지는 턱과 함께 통째로 내려간다 (턱 끝 아래) */
    chin: 796,
    /** 이 선은 움직이지 않는다. chin~neck 사이를 줄여 이어 붙인다 */
    neck: 850,
    /** 턱이 움직이는 범위의 반 폭 */
    jawHalfWidth: 150,
    /** 최대로 벌렸을 때 턱이 내려가는 거리 */
    maxJaw: 12,
    /** 최대로 벌렸을 때 입술 틈 높이 */
    maxGap: 13,
  },
} as const;

const STRIP = 2;

/** 입 주변을 고쳐 그릴 작업 영역 */
const WORK = { x: 360, y: 600, w: 330, h: 300 };

/** 가운데 1, 가장자리 0인 부드러운 곡선 */
function bump(x: number, cx: number, half: number, power = 1): number {
  const t = (x - cx) / half;
  if (t <= -1 || t >= 1) return 0;
  return Math.pow(1 - t * t, power);
}

let work: HTMLCanvasElement | null = null;

/**
 * 한 장면을 그린다.
 * @param pose  입 모양 (벌림 0~1, 폭 0.85~1.1)
 * @param blink 눈 감김 0~1 (0.5에서 반쯤 감은 눈, 1에서 감은 눈)
 */
export function drawAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pose: MouthPose,
  blink = 0,
  eyes: EyeImages | null = null,
) {
  ctx.save();
  ctx.setTransform(SCALE, 0, 0, SCALE, OFFSET_X, -VIEW.srcY * SCALE);
  // 양옆: 사진 가장자리 몇 줄을 옆으로 늘여 배경·어깨를 잇는다
  const side = OFFSET_X / SCALE + 2;
  const right = img.naturalWidth;
  ctx.drawImage(img, 0, VIEW.srcY, 3, VIEW.srcH, -side, VIEW.srcY, side + 1, VIEW.srcH);
  ctx.drawImage(img, right - 3, VIEW.srcY, 3, VIEW.srcH, right - 1, VIEW.srcY, side + 1, VIEW.srcH);
  ctx.drawImage(img, 0, 0);
  if (pose.open > 0.01 || Math.abs(pose.width - 1) > 0.005) drawMouth(ctx, img, pose);
  if (eyes && blink > 0.01) {
    ctx.globalAlpha = Math.min(1, blink * 2);
    ctx.drawImage(eyes.half, EYES.x, EYES.y);
    if (blink > 0.5) {
      ctx.globalAlpha = (blink - 0.5) * 2;
      ctx.drawImage(eyes.closed, EYES.x, EYES.y);
    }
    ctx.globalAlpha = 1;
  }
  // 카메라 렌즈처럼 가장자리를 살짝 어둡게 (늘인 양옆이 덜 드러나게)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vignette = ctx.createRadialGradient(VIEW.w / 2, VIEW.h * 0.45, VIEW.h * 0.45, VIEW.w / 2, VIEW.h * 0.45, VIEW.w * 0.62);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.restore();
}

function drawMouth(ctx: CanvasRenderingContext2D, img: HTMLImageElement, { open, width }: MouthPose) {
  const m = FACE.mouth;
  if (!work) {
    work = document.createElement('canvas');
    work.width = WORK.w;
    work.height = WORK.h;
  }
  const w = work.getContext('2d');
  if (!w) return;

  // 1) 입 폭: 입술 높이 가로 띠를 좌우로. 바깥 끝(side)은 고정
  w.setTransform(1, 0, 0, 1, -WORK.x, -WORK.y);
  w.drawImage(img, WORK.x, WORK.y, WORK.w, WORK.h, WORK.x, WORK.y, WORK.w, WORK.h);
  if (Math.abs(width - 1) > 0.005) {
    const side = m.halfWidth + 50;
    for (let y = m.seam - 30; y < m.seam + 34; y += STRIP) {
      const s = 1 + (width - 1) * bump(y + STRIP / 2, m.seam + 2, 32, 1.2);
      const inner = m.halfWidth * s;
      const L = m.cx - side;
      w.drawImage(img, L, y, side - m.halfWidth, STRIP, L, y, side - inner, STRIP);
      w.drawImage(img, m.cx - m.halfWidth, y, m.halfWidth * 2, STRIP, m.cx - inner, y, inner * 2, STRIP);
      w.drawImage(img, m.cx + m.halfWidth, y, side - m.halfWidth, STRIP, m.cx + inner, y, side - inner, STRIP);
    }
  }

  // 오므릴수록 위아래로는 조금 더 벌어진다
  const halfW = m.halfWidth * width;
  const gap = (x: number) => open * m.maxGap * (1.15 - width * 0.15) * bump(x, m.cx, halfW, 1.4);
  const jaw = (x: number) => open * m.maxJaw * bump(x, m.cx, m.jawHalfWidth, 1);
  const lift = (x: number) => gap(x) * 0.2;
  // 입술이 만나는 선은 입꼬리 쪽이 조금 올라가 있다
  const seamAt = (x: number) => m.seam - m.seamCurve * Math.min(1, ((x - m.cx) / m.halfWidth) ** 2);
  const left = m.cx - m.jawHalfWidth;
  const right = m.cx + m.jawHalfWidth;

  // 2) 입안: 틈 모양대로, 가장자리는 흐리게
  ctx.save();
  ctx.filter = 'blur(1.2px)';
  ctx.beginPath();
  for (let x = m.cx - halfW; x <= m.cx + halfW; x += STRIP) ctx.lineTo(x, seamAt(x) - lift(x));
  for (let x = m.cx + halfW; x >= m.cx - halfW; x -= STRIP) ctx.lineTo(x, seamAt(x) + gap(x));
  ctx.closePath();
  const depth = ctx.createLinearGradient(0, m.seam - 3, 0, m.seam + m.maxGap);
  depth.addColorStop(0, '#2b1313');
  depth.addColorStop(1, '#5c2a2a');
  ctx.fillStyle = depth;
  ctx.fill();
  if (open > 0.55) {
    // 크게 벌릴 때만 윗니가 살짝
    ctx.clip();
    ctx.globalAlpha = Math.min(1, (open - 0.55) * 2.5) * 0.7;
    ctx.fillStyle = '#d6cec4';
    ctx.beginPath();
    ctx.ellipse(m.cx, m.seam - lift(m.cx), halfW * 0.45, Math.min(5, gap(m.cx) * 0.3), 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.restore();

  // 3) 아래쪽 띠: 아랫입술은 틈만큼, 그 아래 턱은 jaw만큼 내리고 목에서 이어 붙인다
  const src = (sx: number, sy: number, sh: number, dy: number, dh: number) =>
    ctx.drawImage(work!, sx - WORK.x, sy - WORK.y, STRIP, sh, sx, dy, STRIP + 0.5, dh);
  for (let x = left; x < right; x += STRIP) {
    const j = jaw(x + STRIP / 2);
    const g = Math.max(gap(x + STRIP / 2), 0);
    if (j < 0.05 && g < 0.05) {
      src(x, m.upperTop, m.neck - m.upperTop, m.upperTop, m.neck - m.upperTop);
      continue;
    }
    const seam = seamAt(x + STRIP / 2);
    const lipTop = seam + g;
    src(x, seam, m.lowerLip - seam, lipTop, m.lowerLip + j - lipTop);
    src(x, m.lowerLip, m.chin - m.lowerLip, m.lowerLip + j, m.chin - m.lowerLip);
    src(x, m.chin, m.neck - m.chin, m.chin + j, m.neck - m.chin - j);
    // 윗입술은 살짝 올라간다
    const u = lift(x + STRIP / 2);
    src(x, m.upperTop, seam - m.upperTop, m.upperTop, seam - m.upperTop - u);
  }
}
