import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createComment, deleteComment, getComments } from '@/features/comments/api';
import { useCreateComment, useDeleteComment } from '@/features/comments/queries';
import { makeCommentPage } from '@/features/comments/test-utils/comment-fixture';
import { homeKeys } from '@/features/home/queries';
import { makePage, makePost } from '@/features/home/test-utils/home-fixture';
import type { HomeFeedPage } from '@/features/home/types';
import { postDetailKeys, useCachedPostFallbackMap } from '@/features/post-detail/queries';
import { makePostDetail } from '@/features/post-detail/test-utils/post-detail-fixture';
import type { PostDetailResponse } from '@/features/post-detail/types';
import { archivePost } from '@/features/post-menu/api';
import { useArchivePost } from '@/features/post-menu/queries';
import { profileKeys } from '@/features/profile/queries';
import type { ProfileGridItem } from '@/features/profile/types';
import { shokKeys } from '@/features/shok/queries';
import { makeShokPage, makeShokPost } from '@/features/shok/test-utils/shok-fixture';
import type { ShokFeedPage, ShokPost } from '@/features/shok/types';
import { likePost } from '@/shared/api/post-actions';
import { shokTileKeys } from '@/shared/api/shok-tiles';
import { useTogglePostLike } from '@/shared/entities/post';

jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn().mockResolvedValue(undefined),
  unlikePost: jest.fn().mockResolvedValue(undefined),
  recordPostView: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/features/comments/api', () => ({
  COMMENT_PAGE_SIZE: 20,
  COMMENT_MAX_LENGTH: 500,
  getComments: jest.fn(),
  createComment: jest.fn().mockResolvedValue({ commentId: 99 }),
  deleteComment: jest.fn().mockResolvedValue(undefined),
  reportComment: jest.fn(),
}));
jest.mock('@/features/post-menu/api', () => ({
  archivePost: jest.fn().mockResolvedValue(undefined),
  deletePost: jest.fn().mockResolvedValue(undefined),
}));

describe('기능 간 게시글·소셜 캐시 통합 동기화 (ADR-0016)', () => {
  let client: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getComments).mockResolvedValue(makeCommentPage([]));
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
    });

    const social = {
      isLiked: false,
      likeCount: 10,
      commentCount: 2,
      isFollowing: false,
      url: null,
    };
    client.setQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed(), {
      pages: [makePage([makePost({ id: 1, social })])],
      pageParams: [0],
    });
    client.setQueryData<InfiniteData<ShokFeedPage, number>>(shokKeys.feed(), {
      pages: [makeShokPage([makeShokPost({ id: 1, social })])],
      pageParams: [0],
    });
    client.setQueryData<ShokPost>(shokKeys.post(1), makeShokPost({ id: 1, social }));
    client.setQueryData<PostDetailResponse>(postDetailKeys.detail(1), {
      activity: makePostDetail({ id: 1, social }),
    });
    const gridItem: ProfileGridItem = {
      postId: 1,
      title: null,
      thumbnail: null,
      contentType: null,
      mediaCount: 0,
      isShok: true,
    };
    client.setQueryData(profileKeys.grid('all'), {
      pages: [{ items: [gridItem], nextCursor: null, hasNext: false }],
      pageParams: [undefined],
    });
    client.setQueryData(shokTileKeys.explore(), {
      pages: [
        {
          posts: [{ postId: 1, previewMedia: null, viewCount: null }],
          nextCursor: null,
          hasNext: false,
        },
      ],
      pageParams: [undefined],
    });
  });

  afterEach(() => client.clear());

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  test('한 화면에서 좋아요를 누르면 홈 피드·쇽(목록·단건)·글 상세 캐시가 모두 함께 바뀐다', async () => {
    const { result } = await renderHook(() => useTogglePostLike(), { wrapper });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));
    await waitFor(() => expect(likePost).toHaveBeenCalledWith(1));

    const homeSocial = client.getQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed())
      ?.pages[0]?.activitySimples[0]?.social;
    const shokFeedSocial = client.getQueryData<InfiniteData<ShokFeedPage, number>>(shokKeys.feed())
      ?.pages[0]?.activitySimples[0]?.social;
    const shokSingleSocial = client.getQueryData<ShokPost>(shokKeys.post(1))?.social;
    const detailSocial = client.getQueryData<PostDetailResponse>(postDetailKeys.detail(1))?.activity
      ?.social;

    expect(homeSocial).toMatchObject({ isLiked: true, likeCount: 11 });
    expect(shokFeedSocial).toMatchObject({ isLiked: true, likeCount: 11 });
    expect(shokSingleSocial).toMatchObject({ isLiked: true, likeCount: 11 });
    expect(detailSocial).toMatchObject({ isLiked: true, likeCount: 11 });
  });

  test('댓글을 쓰고 지우면 라우트 중계 없이 홈·쇽·상세 댓글 수가 모두 함께 바뀐다', async () => {
    const { result } = await renderHook(
      () => ({
        create: useCreateComment(1),
        remove: useDeleteComment(1),
      }),
      { wrapper },
    );

    await act(async () => result.current.create.mutate('새 댓글'));
    await waitFor(() => expect(createComment).toHaveBeenCalledWith(1, '새 댓글'));

    expect(
      client.getQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed())?.pages[0]
        ?.activitySimples[0]?.social?.commentCount,
    ).toBe(3);
    expect(
      client.getQueryData<InfiniteData<ShokFeedPage, number>>(shokKeys.feed())?.pages[0]
        ?.activitySimples[0]?.social?.commentCount,
    ).toBe(3);
    expect(
      client.getQueryData<PostDetailResponse>(postDetailKeys.detail(1))?.activity?.social
        ?.commentCount,
    ).toBe(3);

    await act(async () => result.current.remove.mutate(99));
    await waitFor(() => expect(deleteComment).toHaveBeenCalledWith(1, 99));

    expect(
      client.getQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed())?.pages[0]
        ?.activitySimples[0]?.social?.commentCount,
    ).toBe(2);
    expect(
      client.getQueryData<PostDetailResponse>(postDetailKeys.detail(1))?.activity?.social
        ?.commentCount,
    ).toBe(2);
  });

  test('글 상세는 라우트 도움 없이 홈 피드 캐시의 경로 지도를 폴백으로 읽는다', async () => {
    const { result } = await renderHook(() => useCachedPostFallbackMap(1), { wrapper });

    expect(result.current?.encoded_polyline).toBeTruthy();
  });

  test('메뉴에서 글을 아카이브하면 홈·쇽(목록·단건)·프로필 격자·둘러보기 격자에서 모두 빠진다', async () => {
    const { result } = await renderHook(() => useArchivePost(), { wrapper });

    await act(async () => result.current.mutateAsync(1));
    expect(archivePost).toHaveBeenCalledWith(1);

    expect(
      client.getQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed())?.pages[0]
        ?.activitySimples,
    ).toEqual([]);
    expect(
      client.getQueryData<InfiniteData<ShokFeedPage, number>>(shokKeys.feed())?.pages[0]
        ?.activitySimples,
    ).toEqual([]);
    expect(client.getQueryData(shokKeys.post(1))).toBeUndefined();
    expect(
      client.getQueryData<{ pages: { items: ProfileGridItem[] }[] }>(profileKeys.grid('all'))
        ?.pages[0]?.items,
    ).toEqual([]);
    expect(
      client.getQueryData<{ pages: { posts: unknown[] }[] }>(shokTileKeys.explore())?.pages[0]
        ?.posts,
    ).toEqual([]);
  });
});
