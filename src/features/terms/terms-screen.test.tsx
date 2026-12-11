import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as rntlRender, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { i18n, setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { agreeTerms } from './api';
import { TermsScreen } from './terms-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./api', () => ({ agreeTerms: jest.fn() }));

const mockAgree = jest.mocked(agreeTerms);
const signup = { userId: 7, signupTempToken: 'temp' };
const clients: QueryClient[] = [];

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

const render = (ui: ReactElement) => rntlRender(ui, { wrapper: Providers });

beforeAll(() => setupI18n('ko'));
beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('TermsScreen', () => {
  test('필수 약관 두 개와 "모두 동의하고 시작하기" 버튼을 보여 준다', async () => {
    await render(<TermsScreen signup={signup} />);

    expect(screen.getByText('이용약관 (필수)')).toBeOnTheScreen();
    expect(screen.getByText('개인정보 처리방침 (필수)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '모두 동의하고 시작하기' })).toBeOnTheScreen();
  });

  test('시안의 "모두 동의하기" 줄은 없다(버튼 하나로 모두 동의)', async () => {
    await render(<TermsScreen signup={signup} />);

    expect(screen.queryByText('모두 동의하기')).not.toBeOnTheScreen();
  });

  test.each([
    ['이용약관 (필수) 보기', '/terms/TERMS_OF_SERVICE'],
    ['개인정보 처리방침 (필수) 보기', '/terms/PRIVACY_POLICY'],
  ])('"%s"를 누르면 약관 바텀시트(%s)를 연다', async (label, href) => {
    await render(<TermsScreen signup={signup} />);

    await userEvent.setup().press(screen.getByRole('button', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(href);
  });

  test('일본어 문구로도 보여 준다', async () => {
    await i18n.changeLanguage('ja');
    try {
      await render(<TermsScreen signup={signup} />);
      expect(screen.getByRole('button', { name: 'すべて同意して始める' })).toBeOnTheScreen();
    } finally {
      await i18n.changeLanguage('ko');
    }
  });

  test('"모두 동의하고 시작하기"를 누르면 두 약관에 동의를 보내고 프로필 등록으로 간다', async () => {
    mockAgree.mockResolvedValue(null);
    await render(<TermsScreen signup={signup} />);

    await userEvent.setup().press(screen.getByRole('button', { name: '모두 동의하고 시작하기' }));

    expect(mockAgree).toHaveBeenCalledWith({
      userId: 7,
      signupTempToken: 'temp',
      agreements: [
        { type: 'TERMS_OF_SERVICE', agreed: true },
        { type: 'PRIVACY_POLICY', agreed: true },
      ],
    });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/profile-setup'));
  });

  test('동의 저장에 실패하면 알리고 넘어가지 않는다', async () => {
    mockAgree.mockRejectedValue(new ApiError(401, 'A004', '만료된 JWT 토큰입니다.'));
    await render(<TermsScreen signup={signup} />);

    await userEvent.setup().press(screen.getByRole('button', { name: '모두 동의하고 시작하기' }));

    expect(
      await screen.findByText('로그인이 만료되었어요. 다시 로그인해 주세요.'),
    ).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalledWith('/profile-setup');
  });

  test('가입 정보(소셜 로그인 응답)가 없으면 보내지 않고 다시 로그인하라고 알린다', async () => {
    await render(<TermsScreen signup={null} />);

    await userEvent.setup().press(screen.getByRole('button', { name: '모두 동의하고 시작하기' }));

    expect(await screen.findByText('가입 정보가 없어요. 다시 로그인해 주세요.')).toBeOnTheScreen();
    expect(mockAgree).not.toHaveBeenCalled();
  });
});
