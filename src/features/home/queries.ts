import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { subscribePostEdits } from '@/shared/api/post-edit-events';
import { subscribePostRemovals } from '@/shared/api/post-removal';

import { getHomeFeed, likePost, unlikePost } from './api';
import type { HomeFeedPage, HomePost } from './types';

export const homeKeys = {
  all: ['home'] as const,
  feed: () => [...homeKeys.all, 'feed'] as const,
};

type FeedData = InfiniteData<HomeFeedPage, number>;

/** 홈 피드. 아래로 내리면 다음 페이지를 붙인다. */
export function useHomeFeed() {
  return useInfiniteQuery({
    queryKey: homeKeys.feed(),
    queryFn: ({ pageParam }) => getHomeFeed(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  });
}

type ToggleLike = { postId: number; liked: boolean };

/** 피드 캐시에서 글 하나의 좋아요 상태를 바꾼다. 소셜 정보가 없는 글은 그대로 둔다. */
function setLiked(data: FeedData | undefined, { postId, liked }: ToggleLike) {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      activitySimples: page.activitySimples.map((post) => {
        if (post.id !== postId || !post.social || post.social.isLiked === liked) return post;
        const likeCount = Math.max(0, post.social.likeCount + (liked ? 1 : -1));
        return { ...post, social: { ...post.social, isLiked: liked, likeCount } };
      }),
    })),
  };
}

/** 피드 캐시의 글 하나 좋아요 상태를 바꾼다. 글 상세에서 누른 좋아요도 피드에 이어 준다. */
export function setFeedLiked(queryClient: QueryClient, postId: number, liked: boolean) {
  queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => setLiked(data, { postId, liked }));
}

/**
 * 피드 캐시에 있는 글 하나의 경로 지도. 글 상세 API는 자세한 경로가 없는 옛 글에 지도를 주지 않아서,
 * 라우트 파일이 이 값을 글 상세에 대신 넘긴다. 캐시에 없으면 null
 */
export function getFeedMap(queryClient: QueryClient, postId: number): HomePost['map'] {
  const data = queryClient.getQueryData<FeedData>(homeKeys.feed());
  for (const page of data?.pages ?? []) {
    const post = page.activitySimples.find((item) => item.id === postId);
    if (post) return post.map;
  }
  return null;
}

/**
 * 좋아요 누르기/취소. 누르자마자 화면에 반영하고(낙관적 업데이트), 서버가 실패하면 되돌린다.
 * 성공해도 목록을 다시 받지 않는다(보던 위치와 다른 글이 흔들리지 않게).
 */
export function useToggleLike({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, liked }: ToggleLike) => (liked ? likePost(postId) : unlikePost(postId)),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: homeKeys.feed() });
      const previous = queryClient.getQueryData<FeedData>(homeKeys.feed());
      setFeedLiked(queryClient, variables.postId, variables.liked);
      return { previous };
    },
    onError: (error, variables, context) => {
      // 실패한 그 동작만 되돌린다. 뒤에 누른 동작이 있어도 지우지 않는다.
      if (context?.previous) {
        setFeedLiked(queryClient, variables.postId, !variables.liked);
      }
      onError?.(error);
    },
  });
}

/**
 * 댓글을 쓰거나 지운 뒤 피드에 보이는 그 글의 댓글 수를 맞춘다.
 * 댓글 시트(다른 기능)는 이 파일을 import하지 않고, 라우트 파일이 이 함수를 이어 준다.
 */
export function adjustCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        activitySimples: page.activitySimples.map((post) => {
          if (post.id !== postId || !post.social) return post;
          const commentCount = Math.max(0, post.social.commentCount + delta);
          return { ...post, social: { ...post.social, commentCount } };
        }),
      })),
    };
  });
}

/** 앱 시작 때 한 번 불러, 아카이브하거나 지운 글을 피드에서 뺀다. 다시 받지 않아 보던 위치가 그대로다. */
export function connectHomeToPostRemovals(queryClient: QueryClient): () => void {
  return subscribePostRemovals((postId) => {
    queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => {
      if (!data) return data;
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          activitySimples: page.activitySimples.filter((post) => post.id !== postId),
        })),
      };
    });
  });
}

/** 앱 시작 때 한 번 불러, 고친 글이 피드에 바로 보이게 피드를 다시 받는다 */
export function connectHomeToPostEdits(queryClient: QueryClient): () => void {
  return subscribePostEdits(() => {
    queryClient.invalidateQueries({ queryKey: homeKeys.feed() });
  });
}
