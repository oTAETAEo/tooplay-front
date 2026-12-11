import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * 화면이 밀려 들어오는 애니메이션(iOS 약 350ms)이 끝났다는 신호가 오지 않아도 이 시간 뒤에는 그린다.
 * 링크로 바로 열거나 애니메이션 없이 열 때를 위한 값이다
 */
const TRANSITION_FALLBACK_MS = 600;

type TransitionEvents = {
  addListener: (type: 'transitionEnd', callback: () => void) => () => void;
};

/**
 * 화면이 다 들어온 뒤 true가 된다. 네이티브 스택은 새 화면의 첫 그리기가 끝나야 밀어 넣기를 시작하니,
 * 무거운 부분을 이 값 뒤로 미루면 누르자마자 화면이 넘어간다.
 */
export function useAfterTransition(): boolean {
  const navigation = useNavigation<TransitionEvents>();
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setDone(true), TRANSITION_FALLBACK_MS);
    const unsubscribe = navigation.addListener('transitionEnd', () => setDone(true));
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [navigation, done]);

  return done;
}

/**
 * ready가 되면 0에서 total까지 한 프레임에 하나씩 늘어나는 수. 그래프처럼 무거운 것을 한꺼번에 그려
 * 화면이 멈추지 않게, 하나씩 나눠 그릴 때 쓴다.
 */
export function useStaggeredCount(total: number, ready: boolean): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!ready || count >= total) return;
    const frame = requestAnimationFrame(() => setCount((n) => n + 1));
    return () => cancelAnimationFrame(frame);
  }, [ready, count, total]);

  return Math.min(count, total);
}
