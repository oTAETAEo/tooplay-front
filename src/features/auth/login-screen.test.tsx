import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { LoginScreen } from './login-screen';
import { signInWithProvider } from './social-login';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./social-login', () => ({ signInWithProvider: jest.fn() }));

const mockSignIn = jest.mocked(signInWithProvider);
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

const renderScreen = () => render(<LoginScreen />, { wrapper: Providers });
const originalOS = Platform.OS;

beforeAll(() => setupI18n('ko'));
beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  Platform.OS = originalOS;
});

describe('LoginScreen', () => {
  test('신규 회원이면 약관 화면으로 간다', async () => {
    mockSignIn.mockResolvedValue('signup');
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Google 로 계속하기' }));

    expect(mockSignIn).toHaveBeenCalledWith('GOOGLE');
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/terms'));
  });

  test('기존 회원이면 화면을 옮기지 않는다(로그인 상태가 되면 홈으로 바뀐다)', async () => {
    mockSignIn.mockResolvedValue('signedIn');
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Google 로 계속하기' }));

    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('창을 닫으면 아무것도 하지 않는다', async () => {
    mockSignIn.mockResolvedValue('cancelled');
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Google 로 계속하기' }));

    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('서버가 거절하면 에러 코드의 문구를 보여 준다', async () => {
    mockSignIn.mockRejectedValue(new ApiError(403, 'A021', '탈퇴 후 일정 기간'));
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Google 로 계속하기' }));

    expect(
      await screen.findByText('탈퇴 후 일정 기간이 지나야 다시 가입할 수 있어요.'),
    ).toBeOnTheScreen();
  });

  test('기기 로그인 창에서 실패하면 소셜 로그인 실패를 알린다', async () => {
    mockSignIn.mockRejectedValue(new Error('native failure'));
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Google 로 계속하기' }));

    expect(
      await screen.findByText('소셜 로그인에 실패했어요. 다시 시도해 주세요.'),
    ).toBeOnTheScreen();
  });

  test('iOS에서는 Apple 로그인을 보여 주고 APPLE로 로그인한다', async () => {
    Platform.OS = 'ios';
    mockSignIn.mockResolvedValue('signup');
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Apple 로 계속하기' }));

    expect(mockSignIn).toHaveBeenCalledWith('APPLE');
  });

  test('Android에서는 Apple 로그인을 보여 주지 않는다', async () => {
    Platform.OS = 'android';
    await renderScreen();

    expect(screen.queryByRole('button', { name: 'Apple 로 계속하기' })).not.toBeOnTheScreen();
  });
});
