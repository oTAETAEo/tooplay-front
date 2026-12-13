/** 줄이 바뀌지 않는 공백(NO-BREAK SPACE) */
const NO_BREAK_SPACE = ' ';
/** 양옆에서 줄이 바뀌지 않게 붙이는 보이지 않는 글자(WORD JOINER) */
const WORD_JOINER = '⁠';

/**
 * 글이 줄 끝에 걸려도 가운데에서 끊기지 않고 통째로 다음 줄로 넘어가게 만든다.
 * 문장 뒤에 붙는 짧은 덩어리("2시간 전", "2026. 6. 8.")에 쓴다. 띄어쓰기는 줄이 바뀌지 않는 공백으로 바꾸고,
 * 한국어 숫자와 글자 사이나 띄어쓰기 없는 일본어 글자 사이에서도 끊기지 않게 모든 글자 사이를 붙인다.
 */
export function keepTogether(text: string): string {
  return Array.from(text, (char) => (char === ' ' ? NO_BREAK_SPACE : char)).join(WORD_JOINER);
}
