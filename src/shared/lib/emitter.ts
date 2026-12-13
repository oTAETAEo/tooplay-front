/**
 * 작은 알림 통로. subscribe가 돌려준 함수를 부르면 그만 듣는다.
 * 기능끼리 import하지 못해서 한 기능의 변화를 다른 기능의 캐시에 알릴 때 쓴다(app/_layout.tsx에서 잇는다).
 */
export function createEmitter<Args extends unknown[]>() {
  const listeners = new Set<(...args: Args) => void>();
  return {
    subscribe(listener: (...args: Args) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(...args: Args) {
      listeners.forEach((listener) => listener(...args));
    },
  };
}
