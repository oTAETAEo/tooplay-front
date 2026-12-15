import { useInfiniteQuery, type InfiniteData, type QueryClient } from '@tanstack/react-query';

import {
  registerPostCache,
  withCommentDelta,
  withLike,
  type PostMapSnapshot,
} from '@/shared/entities/post';

import { getHomeFeed } from './api';
import type { HomeFeedPage } from './types';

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

/** 피드 캐시에서 글 하나의 좋아요 상태를 바꾼다. 소셜 정보가 없는 글은 그대로 둔다. */
function setFeedLiked(queryClient: QueryClient, postId: number, liked: boolean) {
  queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        activitySimples: page.activitySimples.map((post) => {
          if (post.id !== postId || !post.social || post.social.isLiked === liked) return post;
          return { ...post, social: withLike(post.social, liked) };
        }),
      })),
    };
  });
}

function adjustFeedCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        activitySimples: page.activitySimples.map((post) => {
          if (post.id !== postId || !post.social) return post;
          return { ...post, social: withCommentDelta(post.social, delta) };
        }),
      })),
    };
  });
}

function getFeedMap(queryClient: QueryClient, postId: number): PostMapSnapshot | null {
  const data = queryClient.getQueryData<FeedData>(homeKeys.feed());
  for (const page of data?.pages ?? []) {
    const post = page.activitySimples.find((item) => item.id === postId);
    if (post?.map?.encodedPolyline) {
      return {
        encodedPolyline: post.map.encodedPolyline,
        start: post.map.start,
        end: post.map.end,
      };
    }
  }
  return null;
}

registerPostCache({
  cancelQueries: (queryClient) => queryClient.cancelQueries({ queryKey: homeKeys.feed() }),
  setLiked: setFeedLiked,
  adjustCommentCount: adjustFeedCommentCount,
  removePost: (queryClient, postId) => {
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
  },
  invalidatePost: (queryClient) => {
    queryClient.invalidateQueries({ queryKey: homeKeys.feed() });
  },
  getMap: getFeedMap,
});
