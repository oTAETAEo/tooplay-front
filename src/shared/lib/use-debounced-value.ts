import { useEffect, useState } from 'react';

/** 검색창 입력이 이만큼 멈추면 서버에 검색어를 보낸다 */
export const SEARCH_DEBOUNCE_MS = 300;

/** 값이 바뀐 뒤 delayMs 동안 다시 바뀌지 않으면 그 값을 돌려준다. 그전까지는 이전 값 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
