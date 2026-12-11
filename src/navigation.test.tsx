import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { useSessionStore } from '@/features/auth/session-store';
import type { SessionStatus } from '@/features/auth/types';

// 라우트 파일(src/app) 전체와 실제 _layout으로 앱을 열었을 때 나오는 화면을 확인한다.
// 테스트 파일을 src/app 안에 두면 라우트로 잡히므로 바깥에 둔다.
//
// 로그인 상태가 "바뀔 때"의 이동(로그인 → 홈, 로그아웃 → 로그인)은 여기서 확인하지 못한다.
// Stack.Protected가 막힌 화면을 바꾸라고 보내는 요청이 테스트 렌더러에서는 반영되지 않는다
// (expo-router 58). 그 이동은 시뮬레이터에서 확인한다.

// 키체인과 서버 대신, 테스트가 정한 상태로 세션 복구가 끝나게 한다.
let mockRestoredStatus: SessionStatus = 'signedOut';
jest.mock('@/features/auth/token-store', () => {
  const { useSessionStore: store } = jest.requireActual('@/features/auth/session-store');
  return {
    connectAuthToApiClient: jest.fn(),
    restoreSession: jest.fn(async () => {
      store.setState({
        status: mockRestoredStatus,
        accessToken: mockRestoredStatus === 'signedIn' ? 'access-token' : null,
      });
    }),
  };
});

// 구글 로그인 네이티브 모듈은 테스트 환경에 없다. 이 테스트는 로그인 버튼을 누르지 않는다.
jest.mock('@/features/auth/social-sign-in', () => ({
  getGoogleAccessToken: jest.fn(),
  getAppleIdentityToken: jest.fn(),
}));

/** 세션 복구가 끝나 _layout이 Stack을 그린 뒤 경로를 확인한다 */
async function expectPathname(pathname: string) {
  await waitFor(() => expect(screen).toHavePathname(pathname));
}

beforeEach(() => {
  useSessionStore.setState({ status: 'restoring', accessToken: null, signup: null });
});

describe('앱을 열었을 때 나오는 화면', () => {
  test('로그인 전이면 로그인 화면이 나온다', async () => {
    mockRestoredStatus = 'signedOut';
    await renderRouter('./src/app', { initialUrl: '/' });

    await expectPathname('/login');
  });

  test('로그인 상태면 다른 경로를 거치지 않고 첫 경로("/")에서 바로 홈이 나온다', async () => {
    mockRestoredStatus = 'signedIn';
    const router = await renderRouter('./src/app', { initialUrl: '/' });

    await expectPathname('/');
    expect(await screen.findByRole('tab', { name: '홈', selected: true })).toBeOnTheScreen();
    expect(router.getRouterState()?.routes[0]?.state?.routes).toHaveLength(1);
  });

  test('탭 바에서 검색을 누르면 검색 탭으로 간다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/' });
    await expectPathname('/');

    await userEvent.press(await screen.findByRole('tab', { name: '검색' }));

    await expectPathname('/search');
    expect(screen.getByRole('tab', { name: '검색' })).toBeSelected();
  });
});
