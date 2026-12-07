/**
 * 읽는 문장(한국어)으로 입 모양 흐름을 만든다.
 *
 * 글자마다 모음으로 입을 얼마나 벌리고(open) 옆으로 얼마나 넓힐지(width) 정하고,
 * ㅁ·ㅂ·ㅍ에서는 입술을 닫는다. 띄어쓰기·문장부호에서는 잠깐 다문다.
 * 진행 속도는 밖에서 정한다: 실제 소리가 나는 동안만 앞으로 가게 하면 소리와 박자가 맞는다.
 */

export type MouthPose = { open: number; width: number };

export const REST_POSE: MouthPose = { open: 0, width: 1 };

type Unit = {
  /** 이 글자가 차지하는 길이 (음절 1 기준) */
  len: number;
  open: number;
  width: number;
  /** 시작할 때 입술을 닫는 자음 (ㅁ·ㅂ·ㅃ·ㅍ) */
  closeStart: boolean;
  /** 끝날 때 입술을 닫는 받침 (ㅁ·ㅂ·ㅄ·ㅍ) */
  closeEnd: boolean;
  /** 시작할 때 혀·이로 내는 자음이라 입이 덜 열린 채 시작 (ㄱ·ㄴ·ㄷ·ㅅ·ㅈ 등) */
  softStart: boolean;
  /** 받침이 있어 끝이 조금 닫힌다 */
  softEnd: boolean;
  /** 원래 문장에서 몇 번째 글자인지 */
  char: number;
};

/** 중성(모음) 21개: [벌림, 폭]. 폭 1보다 크면 옆으로 넓게(ㅣ·ㅡ), 작으면 오므림(ㅗ·ㅜ) */
const VOWELS: [number, number][] = [
  [0.95, 1.0], // ㅏ
  [0.7, 1.05], // ㅐ
  [0.9, 1.0], // ㅑ
  [0.7, 1.05], // ㅒ
  [0.75, 0.97], // ㅓ
  [0.6, 1.06], // ㅔ
  [0.75, 0.97], // ㅕ
  [0.6, 1.06], // ㅖ
  [0.5, 0.86], // ㅗ
  [0.85, 0.92], // ㅘ
  [0.65, 0.95], // ㅙ
  [0.45, 0.9], // ㅚ
  [0.5, 0.86], // ㅛ
  [0.35, 0.84], // ㅜ
  [0.7, 0.9], // ㅝ
  [0.6, 0.93], // ㅞ
  [0.35, 0.88], // ㅟ
  [0.35, 0.84], // ㅠ
  [0.25, 1.07], // ㅡ
  [0.3, 1.06], // ㅢ
  [0.25, 1.09], // ㅣ
];
const BILABIAL_ONSET = new Set([6, 7, 8, 17]); // ㅁ ㅂ ㅃ ㅍ
const BILABIAL_CODA = new Set([16, 17, 18, 26]); // ㅁ ㅂ ㅄ ㅍ
const OPEN_ONSET = new Set([11, 18]); // ㅇ ㅎ: 입 모양에 영향이 거의 없다

function toUnits(text: string): Unit[] {
  const units: Unit[] = [];
  let char = 0;
  const flat = { closeStart: false, closeEnd: false, softStart: false, softEnd: false };
  const pause = (len: number) => units.push({ len, open: 0, width: 1, ...flat, char });
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 0xac00;
    if (code >= 0 && code < 11172) {
      const onset = Math.floor(code / 588);
      const [open, width] = VOWELS[Math.floor((code % 588) / 28)];
      const coda = code % 28;
      units.push({
        len: 1,
        open,
        width,
        closeStart: BILABIAL_ONSET.has(onset),
        closeEnd: BILABIAL_CODA.has(coda),
        softStart: !BILABIAL_ONSET.has(onset) && !OPEN_ONSET.has(onset),
        softEnd: coda > 0 && !BILABIAL_CODA.has(coda),
        char,
      });
    } else if (/[.?!]/.test(ch)) pause(2.2);
    else if (/[,·]/.test(ch)) pause(1.2);
    else if (/\s/.test(ch)) pause(0.35);
    else if (/[0-9A-Za-z]/.test(ch)) units.push({ len: 0.6, open: 0.5, width: 1, ...flat, softStart: true, char });
    char += ch.length;
  }
  return units;
}

export class LipSyncTrack {
  private units: Unit[];
  private starts: number[] = [];
  readonly length: number;

  constructor(text: string) {
    this.units = toUnits(text);
    let t = 0;
    for (const u of this.units) {
      this.starts.push(t);
      t += u.len;
    }
    this.length = t;
  }

  /** 원래 문장의 글자 위치(charIndex)가 흐름에서 어디쯤인지 */
  posOfChar(charIndex: number): number {
    const i = this.units.findIndex((u) => u.char >= charIndex);
    return i < 0 ? this.length : this.starts[i];
  }

  /** 문장 안의 위치(음절 단위)에서의 입 모양 */
  poseAt(pos: number): MouthPose {
    if (pos < 0 || pos >= this.length) return REST_POSE;
    let i = this.starts.length - 1;
    while (i > 0 && this.starts[i] > pos) i -= 1;
    const u = this.units[i];
    const t = (pos - this.starts[i]) / u.len;
    let open = u.open;
    // 입술소리(ㅁ·ㅂ·ㅍ)는 다물고, 다른 자음은 덜 열린 채 시작해 모음으로 열린다
    if (u.closeStart && t < 0.3) open = 0;
    else if (u.softStart && t < 0.35) open *= 0.35 + (t / 0.35) * 0.65;
    if (u.closeEnd && t > 0.7) open = 0;
    else if (u.softEnd && t > 0.7) open *= 0.6;
    return { open, width: open > 0 ? u.width : 1 };
  }
}
