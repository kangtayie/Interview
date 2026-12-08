/**
 * 시작 화면 제목 = 시간대 인사 + 무작위 문구.
 * 인사·시간대·문구를 바꾸려면 아래 두 목록만 고치면 된다.
 * (HEADLINE_SCRIPT가 두 목록을 그대로 담아 같은 규칙으로 고른다.)
 */

/** from시부터 다음 항목 전까지 쓰는 인사. from 오름차순, 첫 항목은 0시. */
export const GREETINGS = [
  { from: 0, text: '늦은 시간까지 고생 많아요!' },
  { from: 5, text: '이른 아침이네요!' },
  { from: 8, text: '좋은 아침이에요!' },
  { from: 11, text: '안녕하세요!' },
  { from: 17, text: '좋은 저녁이에요!' },
  { from: 21, text: '늦은 밤이네요!' },
];

/** 인사 뒤에 붙는 문구. 들어올 때마다 하나를 무작위로 고른다. */
export const PHRASES = [
  '오늘은 어떤 면접을 연습할까요?',
  '어떤 직무 면접을 준비하고 있나요?',
  '실전처럼 한번 연습해 볼까요?',
  '면접 전에 가볍게 몸 풀어 볼까요?',
  '오늘은 어떤 자소서로 연습해 볼까요?',
];

export type Headline = { greeting: string; phrase: string };

declare global {
  interface Window {
    /** HEADLINE_SCRIPT가 고른 제목. 첫 화면이 React에 넘겨받은 뒤 지운다. */
    __homeHeadline?: Headline;
  }
}

export const HEADLINE_GREETING_ID = 'home-greeting';
export const HEADLINE_PHRASE_ID = 'home-phrase';

export function pickHeadline(): Headline {
  const hour = new Date().getHours();
  let greeting = GREETINGS[0].text;
  for (const g of GREETINGS) if (hour >= g.from) greeting = g.text;
  const phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  return { greeting, phrase };
}

/**
 * 시각과 무작위 값은 서버가 알 수 없어 서버 HTML의 제목은 비어 있다.
 * 이 스크립트가 React보다 먼저 돌아 제목을 채우고 고른 값을 남겨,
 * 제목이 비었다가 바뀌는 깜빡임을 없앤다. 규칙은 pickHeadline과 같다.
 */
export const HEADLINE_SCRIPT = `(function(){
var g=${JSON.stringify(GREETINGS)},p=${JSON.stringify(PHRASES)};
var h=new Date().getHours(),t=g[0].text;
for(var i=0;i<g.length;i++)if(h>=g[i].from)t=g[i].text;
var v={greeting:t,phrase:p[Math.floor(Math.random()*p.length)]};
window.__homeHeadline=v;
var a=document.getElementById(${JSON.stringify(HEADLINE_GREETING_ID)}),b=document.getElementById(${JSON.stringify(HEADLINE_PHRASE_ID)});
if(a&&b){a.textContent=v.greeting;b.textContent=v.phrase;}
})();`;
