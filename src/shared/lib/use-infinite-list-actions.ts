import { useState } from 'react';

type FetchResult = { isError: boolean; error: unknown };

/** useInfiniteQuery 결과 가운데 목록 끝 불러오기와 당겨서 새로고침에 쓰는 것 */
type InfiniteList = {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<FetchResult>;
  refetch: () => Promise<FetchResult>;
};

/**
 * 커서 목록 화면의 끝 불러오기(loadMore)와 당겨서 새로고침(pulling, pullToRefresh).
 * 이미 목록이 보이는 상태에서 실패하면 목록은 두고 onError로만 알린다(보통 토스트).
 * 새로고침 표시는 사람이 당겼을 때만 켠다. 다른 이유로 다시 받을 때마다 켜면 목록이 출렁인다.
 */
export function useInfiniteListActions(list: InfiniteList, onError: (error: unknown) => void) {
  const [pulling, setPulling] = useState(false);
  const report = (result: FetchResult) => {
    if (result.isError) onError(result.error);
  };
  return {
    loadMore: () => {
      if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage().then(report);
    },
    pulling,
    pullToRefresh: () => {
      setPulling(true);
      list
        .refetch()
        .then(report)
        .finally(() => setPulling(false));
    },
  };
}
