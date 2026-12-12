import { useCallback, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/**
 * 가로로 한 장씩 넘기는 목록(pagingEnabled)에서 지금 몇 번째 장인지 센다.
 * 돌려준 onMomentumScrollEnd를 목록에 넘기고, index는 PageDots에 넘긴다.
 */
export function usePageIndex(pageWidth: number) {
  const [index, setIndex] = useState(0);
  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
    },
    [pageWidth],
  );
  return { index, onMomentumScrollEnd };
}
