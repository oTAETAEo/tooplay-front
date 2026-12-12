/**
 * 서버가 주는 한국어 약관 본문(GET /api/v1/terms의 content)의 형식. 화면 문구가 아니라 데이터 형식이라
 * 다국어 린트 규칙(eslint.config.js)에서 이 파일만 뺀다. 백엔드가 언어별 약관을 주면 여기를 늘린다(ADR-0005).
 */

/** "시행일: 2026년 11월 14일" */
export const EFFECTIVE_DATE = /^시행일\s*[:：]\s*(.+)$/;

/** "제1조 목적" */
export const ARTICLE = /^제\s*(\d+)\s*조\s*(.*)$/;

/** 조 번호 표시: 1 → "제 1조". 본문과 같은 언어(한국어)로 쓴다. */
export function articleLabel(number: string): string {
  return `제 ${number}조`;
}
