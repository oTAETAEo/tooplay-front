import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { followUser, subscribeFollowChanges, unfollowUser } from '@/shared/api/follow';
import { subscribePostEdits } from '@/shared/api/post-edit-events';
import { subscribePostRemovals } from '@/shared/api/post-removal';

import { getShokFeed, getShokPost, likePost, recordShokView, unlikePost } from './api';
import type { ShokFeedPage, ShokPost, ShokPostSocial } from './types';

export const shokKeys = {
  all: ['shok'] as const,
  feed: () => [...shokKeys.all, 'feed'] as const,
  /** 단건 캐시 전체의 앞부분. 좋아요, 팔로우가 모든 단건을 함께 고칠 때 쓴다 */
  posts: () => [...shokKeys.all, 'post'] as const,
  post: (postId: number) => [...shokKeys.posts(), postId] as const,
};

type FeedData = InfiniteData<ShokFeedPage, number>;

/** 쇽 목록. 끝에 가까워지면 다음 페이지를 붙인다. */
export function useShokFeed() {
  return useInfiniteQuery({
    queryKey: shokKeys.feed(),
    queryFn: ({ pageParam }) => getShokFeed(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  });
}

/** 쇽 글 하나. 검색 격자에서 연 글처럼 목록에 없는 글을 보여 줄 때 쓴다. */
export function useShokPost(postId: number, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: shokKeys.post(postId),
    queryFn: () => getShokPost(postId),
    enabled,
  });
}

/**
 * 이어 보기에서 지금 글이 바뀔 때 조회수를 올린다. 같은 화면에서 같은 글은 한 번만 올린다.
 * 단건 조회는 조회수를 올리지 않아서, 앞뒤 글을 미리 받아도 세지 않는다. 실패해도 화면에는 알리지 않는다.
 */
export function useRecordShokView(postId: number | undefined): void {
  const sent = useRef(new Set<number>());

  // 결과를 화면에 쓰지 않아 useMutation을 쓰지 않는다(상태가 바뀔 때마다 목록 전체가 다시 그려진다)
  useEffect(() => {
    if (postId === undefined || sent.current.has(postId)) return;
    sent.current.add(postId);
    recordShokView(postId).catch(() => undefined);
  }, [postId]);
}

/** 캐시의 모든 글(목록과 단건) 중 고를 글의 소셜 정보만 바꾼다. 소셜 정보가 없는 글은 그대로 둔다. */
function updateSocial(
  queryClient: QueryClient,
  match: (post: ShokPost) => boolean,
  update: (social: ShokPostSocial) => ShokPostSocial,
) {
  const updatePost = (post: ShokPost) =>
    post.social && match(post) ? { ...post, social: update(post.social) } : post;

  queryClient.setQueryData<FeedData>(shokKeys.feed(), (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        activitySimples: page.activitySimples.map(updatePost),
      })),
    };
  });
  queryClient.setQueriesData<ShokPost>({ queryKey: shokKeys.posts() }, (post) =>
    post ? updatePost(post) : post,
  );
}

/** 진행 중인 목록, 단건 조회를 멈춘다. 늦게 온 응답이 방금 바꾼 화면을 덮어쓰지 않게 한다. */
async function cancelShokQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: shokKeys.feed() }),
    queryClient.cancelQueries({ queryKey: shokKeys.posts() }),
  ]);
}

function setLiked(queryClient: QueryClient, postId: number, liked: boolean) {
  updateSocial(
    queryClient,
    (post) => post.id === postId && post.social?.isLiked !== liked,
    (social) => ({
      ...social,
      isLiked: liked,
      likeCount: Math.max(0, social.likeCount + (liked ? 1 : -1)),
    }),
  );
}

function setFollowing(queryClient: QueryClient, userId: number, following: boolean) {
  updateSocial(
    queryClient,
    (post) => post.author?.userId === userId,
    (social) => ({ ...social, isFollowing: following }),
  );
}

/**
 * 앱 시작 때 한 번 불러, 프로필이나 팔로우 목록에서 바꾼 팔로우를 쇽 목록과 단건 글의 팔로우 버튼에 맞춘다.
 * 맞추지 않으면 돌아왔을 때 버튼이 그대로라 다시 누르면 서버가 '이미 팔로우한 사용자'로 거절한다.
 * 쇽에서 누른 팔로우도 알림이 오지만 이미 바꾼 값과 같아 그대로다. 돌려준 함수를 부르면 그만 듣는다.
 */
export function connectShokToFollowChanges(queryClient: QueryClient): () => void {
  return subscribeFollowChanges((userId, following) =>
    setFollowing(queryClient, userId, following),
  );
}

type ToggleLike = { postId: number; liked: boolean };

/**
 * 좋아요 누르기/취소. 누르자마자 화면에 반영하고(낙관적 업데이트), 서버가 실패하면 그 동작만 되돌린다.
 * 성공해도 목록을 다시 받지 않는다(무작위 순서라 다시 받으면 보던 글이 바뀐다).
 */
export function useToggleShokLike({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, liked }: ToggleLike) => (liked ? likePost(postId) : unlikePost(postId)),
    onMutate: async ({ postId, liked }) => {
      await cancelShokQueries(queryClient);
      setLiked(queryClient, postId, liked);
    },
    onError: (error, { postId, liked }) => {
      setLiked(queryClient, postId, !liked);
      onError?.(error);
    },
  });
}

type ToggleFollow = { userId: number; following: boolean };

/**
 * 작성자 팔로우/취소. 같은 작성자의 글이 목록에 여럿 있을 수 있어 모두 함께 바꾼다.
 * 서버가 실패하면 모두 원래대로 되돌린다.
 */
export function useToggleFollow({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, following }: ToggleFollow) =>
      following ? followUser(userId) : unfollowUser(userId),
    onMutate: async ({ userId, following }) => {
      await cancelShokQueries(queryClient);
      setFollowing(queryClient, userId, following);
    },
    onError: (error, { userId, following }) => {
      setFollowing(queryClient, userId, !following);
      onError?.(error);
    },
  });
}

/**
 * 댓글을 쓰거나 지운 뒤 쇽에 보이는 그 글의 댓글 수를 맞춘다.
 * 댓글 시트(다른 기능)는 이 파일을 import하지 않고, 라우트 파일이 이 함수를 이어 준다.
 */
export function adjustShokCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  updateSocial(
    queryClient,
    (post) => post.id === postId,
    (social) => ({ ...social, commentCount: Math.max(0, social.commentCount + delta) }),
  );
}

/** 앱 시작 때 한 번 불러, 아카이브하거나 지운 글을 쇽 목록과 단건 캐시에서 뺀다. */
export function connectShokToPostRemovals(queryClient: QueryClient): () => void {
  return subscribePostRemovals((postId) => {
    queryClient.setQueryData<FeedData>(shokKeys.feed(), (data) => {
      if (!data) return data;
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          activitySimples: page.activitySimples.filter((post) => post.id !== postId),
        })),
      };
    });
    queryClient.removeQueries({ queryKey: shokKeys.post(postId), exact: true });
  });
}

/** 앱 시작 때 한 번 불러, 고친 글(제목, 미디어, 쇽 공개 여부)이 쇽 피드와 단건에 보이게 다시 받는다 */
export function connectShokToPostEdits(queryClient: QueryClient): () => void {
  return subscribePostEdits((postId) => {
    queryClient.invalidateQueries({ queryKey: shokKeys.feed() });
    queryClient.invalidateQueries({ queryKey: shokKeys.post(postId), exact: true });
  });
}
