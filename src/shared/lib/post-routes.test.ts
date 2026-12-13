import { renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import {
  OPEN_POST_LOCK_MS,
  openPostComments,
  openPostEdit,
  openPostMenu,
  useOpenPost,
} from './post-routes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe('useOpenPost', () => {
  test('글 상세를 열고, 잠금 시간 안에 다시 누르면 무시한다', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const { result } = await renderHook(() => useOpenPost());

    result.current(7);
    result.current(8);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '7' },
    });

    now.mockReturnValue(10_000 + OPEN_POST_LOCK_MS);
    result.current(8);
    expect(router.push).toHaveBeenCalledTimes(2);
  });

  test('댓글과 함께 열면 글 상세에 댓글 시트를 띄우라는 표시를 넘긴다', async () => {
    const { result } = await renderHook(() => useOpenPost());

    result.current(7, { comments: true });

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '7', comments: '1' },
    });
  });
});

describe('openPostComments', () => {
  test('글 id와 작성자를 문자열 파라미터로 넘긴다', () => {
    openPostComments({ postId: 3, authorId: 9, authorName: '라이더' });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '3', authorId: '9', authorName: '라이더' },
    });
  });

  test('미디어 위에서 열면(쇽) 그 표시를 함께 넘긴다', () => {
    openPostComments({ postId: 3, authorId: 9, authorName: '라이더', overMedia: true });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '3', authorId: '9', authorName: '라이더', overMedia: '1' },
    });
  });

  test('작성자를 모르면 빈 문자열을 넘긴다', () => {
    openPostComments({ postId: 3, authorId: null, authorName: undefined });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '3', authorId: '', authorName: '' },
    });
  });
});

describe('openPostMenu', () => {
  test('글 id와 작성자 id를 들고 메뉴 시트를 연다', () => {
    openPostMenu({ postId: 3, authorId: 9 });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/menu',
      params: { postId: '3', authorId: '9' },
    });
  });

  test('작성자를 모르면 빈 값으로 넘긴다', () => {
    openPostMenu({ postId: 3, authorId: null });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/menu',
      params: { postId: '3', authorId: '' },
    });
  });
});

describe('openPostEdit', () => {
  test('글 수정 화면을 연다', () => {
    openPostEdit(3);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/edit',
      params: { postId: '3' },
    });
  });
});
