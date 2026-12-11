import { render, screen } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { TermSheetScreen } from './term-sheet-screen';

beforeAll(() => setupI18n('ko'));

describe('TermSheetScreen', () => {
  test.each([
    ['TERMS_OF_SERVICE', '이용약관 (필수)'],
    ['PRIVACY_POLICY', '개인정보 처리방침 (필수)'],
  ])('%s면 "%s" 제목을 보여 준다', async (type, title) => {
    await render(<TermSheetScreen type={type} />);

    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  });

  test('모르는 약관 종류(잘못된 링크)면 아무것도 그리지 않는다', async () => {
    await render(<TermSheetScreen type="UNKNOWN" />);

    expect(screen.queryByRole('header')).not.toBeOnTheScreen();
  });
});
