import { renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import { OPEN_POST_LOCK_MS } from './post-routes';
import { parseShokViewerParams, useOpenShokViewer } from './shok-routes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe('useOpenShokViewer', () => {
  test('글 id를 문자열로 넘기고, 잠금 시간 안에 다시 누르면 무시한다', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const { result } = await renderHook(() => useOpenShokViewer());

    result.current({ postId: 7 });
    result.current({ postId: 8 });
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/shok/[postId]',
      params: { postId: '7' },
    });

    now.mockReturnValue(10_000 + OPEN_POST_LOCK_MS);
    result.current({ postId: 8, keyword: 'run' });
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/shok/[postId]',
      params: { postId: '8', keyword: 'run' },
    });
  });
});

describe('parseShokViewerParams', () => {
  test('postId가 숫자가 아니면 null', () => {
    expect(parseShokViewerParams({ postId: 'x' })).toBeNull();
    expect(parseShokViewerParams({})).toBeNull();
  });

  test('postId와 keyword를 읽는다', () => {
    expect(parseShokViewerParams({ postId: '5' })).toEqual({ postId: 5 });
    expect(parseShokViewerParams({ postId: '5', keyword: 'run' })).toEqual({
      postId: 5,
      keyword: 'run',
    });
  });
});
