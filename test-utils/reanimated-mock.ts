// Reanimated는 네이티브 모듈이 있어야 돈다. 라이브러리 목도 실제 모듈을 불러 테스트에서 깨지므로,
// 앱 코드가 쓰는 것(댓글 시트 아래 영역, 쇽 미디어 줄이기, 편집 도구 시트, 스켈레톤)만 가볍게 흉내 낸다. 애니메이션 없이 첫 값으로 그린다.
// jest.setup.ts가 모든 테스트에 쓰고, expo-router 테스트 도구(renderRouter)가 목을 바꿔 넣는 테스트는 다시 넣는다.
export function reanimatedMock() {
  const { View } = jest.requireActual('react-native');
  const sharedValue = <T>(value: T) => ({
    value,
    get() {
      return this.value;
    },
    set(next: T) {
      this.value = next;
    },
  });
  // 들어오고 나가는 애니메이션(편집 도구 시트)은 설정만 받고 아무것도 하지 않는다
  const layoutAnimation = { duration: () => layoutAnimation };
  return {
    __esModule: true,
    SlideInDown: layoutAnimation,
    SlideOutDown: layoutAnimation,
    FadeIn: layoutAnimation,
    FadeOut: layoutAnimation,
    Easing: {
      out: (easing: unknown) => easing,
      inOut: (easing: unknown) => easing,
      cubic: () => 0,
      ease: () => 0,
    },
    LayoutAnimationConfig: ({ children }: { children: unknown }) => children,
    // 제스처 라이브러리가 default.createAnimatedComponent가 있으면 부른다. 애니메이션 없이 그대로 돌려준다
    default: { View, createAnimatedComponent: <C>(component: C) => component },
    useSharedValue: sharedValue,
    makeMutable: sharedValue,
    useAnimatedStyle: (updater: () => object) => updater(),
    withTiming: <T>(value: T) => value,
    // 반복 애니메이션(스켈레톤 숨 쉬기)은 첫 값으로 멈춰 둔다
    withRepeat: <T>(value: T) => value,
    cancelAnimation: () => undefined,
    useReducedMotion: () => false,
    useAnimatedKeyboard: () => ({ height: sharedValue(0), state: sharedValue(0) }),
    useAnimatedReaction: () => undefined,
  };
}
