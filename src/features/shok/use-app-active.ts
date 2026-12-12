import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * 앱이 화면 앞에 있는지. 백그라운드로 가면 네이티브 플레이어가 스스로 멈추고 돌아와도 다시 틀지 않아서,
 * 쇽 화면이 이 값으로 다시 재생한다.
 */
export function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  return active;
}
