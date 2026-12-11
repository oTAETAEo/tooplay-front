import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { getHomeFeed, getMyProfile, likePost, unlikePost } from './api';
import type { HomeFeedPage } from './types';

export const homeKeys = {
  all: ['home'] as const,
  feed: () => [...homeKeys.all, 'feed'] as const,
  me: () => [...homeKeys.all, 'me'] as const,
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

export function useMyProfile() {
  return useQuery({ queryKey: homeKeys.me(), queryFn: getMyProfile });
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
      queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) => setLiked(data, variables));
      return { previous };
    },
    onError: (error, variables, context) => {
      // 실패한 그 동작만 되돌린다. 뒤에 누른 동작이 있어도 지우지 않는다.
      if (context?.previous) {
        queryClient.setQueryData<FeedData>(homeKeys.feed(), (data) =>
          setLiked(data, { ...variables, liked: !variables.liked }),
        );
      }
      onError?.(error);
    },
  });
}
