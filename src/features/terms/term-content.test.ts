import { parseTermContent } from './term-content';

/** 테스트 서버(GET /api/v1/terms) 응답과 같은 모양: CRLF 줄바꿈, 첫 줄 제목, 둘째 줄 시행일 */
const PRIVACY = [
  '개인정보 처리방침',
  '시행일: 2026년 11월 14일',
  '회사는 관련 법령을 준수합니다.',
  '',
  '제1조 수집하는 개인정보 항목 및 수집 방법',
  '1. 회원가입 시 수집 항목',
  '회사는 소셜 로그인으로만 가입을 제공합니다.',
  '',
  '제12조 개인정보 보호책임자 및 문의처',
  '- 이메일 : support@tooplay.app',
  '',
].join('\r\n');

describe('parseTermContent', () => {
  test('시행일 줄에서 날짜를 꺼내고, 본문에서는 뺀다', () => {
    const { effectiveDate, blocks } = parseTermContent(PRIVACY, '개인정보 처리방침');

    expect(effectiveDate).toBe('2026년 11월 14일');
    expect(blocks.some((block) => 'text' in block && block.text.includes('시행일'))).toBe(false);
  });

  test('첫 줄이 약관 제목과 같으면 본문에서 뺀다(화면 위에 제목이 따로 있다)', () => {
    const { blocks } = parseTermContent(PRIVACY, '개인정보 처리방침');

    expect(blocks[0]).toEqual({ kind: 'paragraph', text: '회사는 관련 법령을 준수합니다.' });
  });

  test('"제N조 제목"은 조항, "1. 제목"은 소제목, 나머지 줄은 문단이 된다', () => {
    const { blocks } = parseTermContent(PRIVACY, '개인정보 처리방침');

    expect(blocks).toEqual([
      { kind: 'paragraph', text: '회사는 관련 법령을 준수합니다.' },
      { kind: 'article', label: '제 1조', title: '수집하는 개인정보 항목 및 수집 방법' },
      { kind: 'subheading', text: '1. 회원가입 시 수집 항목' },
      { kind: 'paragraph', text: '회사는 소셜 로그인으로만 가입을 제공합니다.' },
      { kind: 'article', label: '제 12조', title: '개인정보 보호책임자 및 문의처' },
      { kind: 'paragraph', text: '- 이메일 : support@tooplay.app' },
    ]);
  });

  test('모르는 모양이어도 글을 버리지 않고 문단으로 보여 준다', () => {
    const { effectiveDate, blocks } = parseTermContent('첫 줄\n둘째 줄', '이용약관');

    expect(effectiveDate).toBeNull();
    expect(blocks).toEqual([
      { kind: 'paragraph', text: '첫 줄' },
      { kind: 'paragraph', text: '둘째 줄' },
    ]);
  });
});
