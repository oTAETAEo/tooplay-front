import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { useSessionStore } from '@/features/auth/session-store';
import type { SessionStatus } from '@/features/auth/types';

// expo-router/testing-library는 불러올 때 Reanimated를 라이브러리 목으로 바꾸고 바로 불러 두는데, 그 목은 이 환경에서
// 불러오지 못해 빈 객체로 남는다(쇽 이어 보기 화면이 쓰는 makeMutable, useAnimatedStyle 등이 없다).
// 이미 불러 둔 모듈이라 jest.doMock으로는 바뀌지 않으니, 그 빈 객체에 jest.setup.ts와 같은 가벼운 목을 채운다.
Object.assign(
  jest.requireMock('react-native-reanimated'),
  jest.requireActual('../test-utils/reanimated-mock').reanimatedMock(),
);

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

// 프로필, 팔로우 목록 라우트가 그리는 화면의 서버 데이터. 실제 서버를 부르지 않는다.
jest.mock('@/shared/api/user', () => ({
  ...jest.requireActual('@/shared/api/user'),
  getUserProfile: jest.fn(async (userId: number) => ({
    nickName: `회원${userId}`,
    statusMsg: null,
    profileImage: null,
    followerCount: 1,
    followingCount: 1,
    friendCount: 0,
    galleryCount: 0,
    activityCount: 0,
    profileScope: 'PUBLIC',
    canViewProfileContents: true,
    relationshipStatus: 'NONE',
  })),
}));
// 내 정보는 아래에 깔린 홈 탭도 같은 키로 받는다. shared/api/me 안에서 부르는 함수는 목으로 바꿀 수 없어
// 클라이언트에서 그 경로만 답한다. 나머지 요청은 실제 클라이언트로 보낸다(지금까지처럼 실패한다).
jest.mock('@/shared/api/client', () => {
  const actual = jest.requireActual('@/shared/api/client');
  return {
    ...actual,
    api: {
      ...actual.api,
      get: jest.fn((path: string, ...rest: unknown[]) =>
        path === '/api/v1/users/me'
          ? Promise.resolve({
              nickName: 'TaeTae',
              statusMsg: null,
              profileImage: null,
              followerCount: 1,
              followingCount: 1,
              friendCount: 0,
              galleryCount: 0,
              activityCount: 0,
            })
          : actual.api.get(path, ...rest),
      ),
    },
  };
});
jest.mock('@/features/profile/api', () => ({
  ...jest.requireActual('@/features/profile/api'),
  getUserProfileGrid: jest.fn(async () => ({ items: [], nextCursor: null, hasNext: false })),
  getUserProfileShokGrid: jest.fn(async () => ({ items: [], nextCursor: null, hasNext: false })),
}));
jest.mock('@/features/follows/api', () => ({
  FOLLOW_PAGE_SIZE: 20,
  getFollowList: jest.fn(async () => ({
    items: [
      { userId: 9, nickName: '민지', profileImage: null, statusMsg: null, followStatus: 'NONE' },
    ],
    nextCursor: null,
    hasNext: false,
  })),
  removeFollower: jest.fn(),
  unfollow: jest.fn(),
}));

/** 내 회원 id. 라우트 파일이 이 id와 비교해 내 화면인지 고른다 */
const MY_USER_ID = 1;

/** 세션 복구가 끝나 _layout이 Stack을 그린 뒤 경로를 확인한다 */
async function expectPathname(pathname: string) {
  await waitFor(() => expect(screen).toHavePathname(pathname));
}

beforeEach(() => {
  useSessionStore.setState({
    status: 'restoring',
    accessToken: null,
    signup: null,
    userId: MY_USER_ID,
  });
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

  test('탭은 처음 열 때 그리고, 다른 탭으로 가도 그린 탭은 옆에 남겨 둔다(밀어 넘길 때 바로 보이게)', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/' });
    await expectPathname('/');
    const hidden = { includeHiddenElements: true };
    expect(screen.getByTestId('tab-page-index', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('tab-page-search', hidden)).toBeNull();

    await userEvent.press(await screen.findByRole('tab', { name: '검색' }));

    await expectPathname('/search');
    expect(screen.getByTestId('tab-page-search', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('tab-page-index', hidden)).toBeOnTheScreen();
  });
});

describe('프로필과 팔로우 목록 라우트', () => {
  test('/user/{id}는 그 회원의 프로필을 연다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/user/42' });

    await expectPathname('/user/42');
    expect(await screen.findByText('회원42')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '팔로우' })).toBeOnTheScreen();
  });

  test('/user/{남의 id}/follows는 그 회원의 목록이고 X가 없다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/user/42/follows?tab=followings' });

    expect(await screen.findByText('회원42')).toBeOnTheScreen();
    expect(await screen.findAllByText('민지')).not.toHaveLength(0);
    expect(screen.queryByLabelText('팔로우 취소')).toBeNull();
  });

  test('/user/{내 id}/follows는 내 목록이고 X로 정리할 수 있다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', {
      initialUrl: `/user/${MY_USER_ID}/follows?tab=followings`,
    });

    expect(await screen.findByText('TaeTae')).toBeOnTheScreen();
    expect(await screen.findByLabelText('팔로우 취소')).toBeOnTheScreen();
  });
});

describe('쇽 이어 보기 라우트', () => {
  test('/shok/{id}는 쇽 탭이 아니라 탭 위에 쌓인 이어 보기를 연다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/shok/5?keyword=run' });

    await expectPathname('/shok/5');
    expect(await screen.findByTestId('shok-viewer-screen')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '뒤로 가기' })).toBeOnTheScreen();
  });

  test('/shok/{숫자가 아닌 id}는 에러 화면을 보인다', async () => {
    mockRestoredStatus = 'signedIn';
    await renderRouter('./src/app', { initialUrl: '/shok/abc' });

    expect(
      await screen.findByText('문제가 발생했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('shok-viewer-screen')).toBeNull();
  });
});
