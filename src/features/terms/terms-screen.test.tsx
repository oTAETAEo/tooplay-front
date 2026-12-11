import { render, screen, userEvent } from '@testing-library/react-native';

import { i18n, setupI18n } from '@/shared/i18n';

import { TermsScreen } from './terms-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeAll(() => setupI18n('ko'));
beforeEach(() => mockPush.mockClear());

describe('TermsScreen', () => {
  test('필수 약관 두 개와 "모두 동의하고 시작하기" 버튼을 보여 준다', async () => {
    await render(<TermsScreen />);

    expect(screen.getByText('이용약관 (필수)')).toBeOnTheScreen();
    expect(screen.getByText('개인정보 처리방침 (필수)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '모두 동의하고 시작하기' })).toBeOnTheScreen();
  });

  test('시안의 "모두 동의하기" 줄은 없다(버튼 하나로 모두 동의)', async () => {
    await render(<TermsScreen />);

    expect(screen.queryByText('모두 동의하기')).not.toBeOnTheScreen();
  });

  test.each([
    ['이용약관 (필수) 보기', '/terms/TERMS_OF_SERVICE'],
    ['개인정보 처리방침 (필수) 보기', '/terms/PRIVACY_POLICY'],
  ])('"%s"를 누르면 약관 바텀시트(%s)를 연다', async (label, href) => {
    await render(<TermsScreen />);

    await userEvent.setup().press(screen.getByRole('button', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(href);
  });

  test('일본어 문구로도 보여 준다', async () => {
    await i18n.changeLanguage('ja');
    try {
      await render(<TermsScreen />);
      expect(screen.getByRole('button', { name: 'すべて同意して始める' })).toBeOnTheScreen();
    } finally {
      await i18n.changeLanguage('ko');
    }
  });
});
