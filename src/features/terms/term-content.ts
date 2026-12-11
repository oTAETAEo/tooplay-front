/**
 * 약관 본문(GET /api/v1/terms의 content)을 화면에 그릴 덩어리로 나눈다.
 * 서버 본문은 서식 없는 글이다. 첫 줄은 제목, 둘째 줄은 "시행일: …", 그 뒤로 "제N조 제목", "1. 소제목", 문단이 줄마다 온다.
 * 모양을 모르는 줄은 버리지 않고 문단으로 둔다. 서버 글이 바뀌어도 내용은 빠짐없이 보이게 하기 위해서다.
 */

export type TermBlock =
  | { kind: 'article'; label: string; title: string }
  | { kind: 'subheading'; text: string }
  | { kind: 'paragraph'; text: string };

export type ParsedTerm = {
  /** "2026년 11월 14일"처럼 본문에 적힌 그대로. 없으면 null */
  effectiveDate: string | null;
  blocks: TermBlock[];
};

const EFFECTIVE_DATE = /^시행일\s*[:：]\s*(.+)$/;
const ARTICLE = /^제\s*(\d+)\s*조\s*(.*)$/;
const SUBHEADING = /^\d+\.\s+\S/;

export function parseTermContent(content: string, title: string): ParsedTerm {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  // 화면 위에 제목이 따로 있어서 본문 첫 줄의 제목은 뺀다.
  if (lines[0] === title.trim()) lines.shift();

  let effectiveDate: string | null = null;
  const blocks: TermBlock[] = [];

  for (const line of lines) {
    const date: RegExpExecArray | null = effectiveDate === null ? EFFECTIVE_DATE.exec(line) : null;
    if (date) {
      effectiveDate = date[1];
      continue;
    }
    const article = ARTICLE.exec(line);
    if (article) {
      blocks.push({ kind: 'article', label: `제 ${article[1]}조`, title: article[2] });
    } else if (SUBHEADING.test(line)) {
      blocks.push({ kind: 'subheading', text: line });
    } else {
      blocks.push({ kind: 'paragraph', text: line });
    }
  }

  return { effectiveDate, blocks };
}
