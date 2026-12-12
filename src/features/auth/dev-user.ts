/**
 * 개발 빌드에서 소셜 로그인 없이 들어갈 회원 id(.env의 EXPO_PUBLIC_DEV_USER_ID).
 * 개발 서버의 임시 토큰(POST /api/v1/users/temp-token)으로 이 회원의 액세스 토큰을 받는다.
 * 출시 빌드(__DEV__ false)에서는 값이 있어도 쓰지 않고, 번들에도 넣지 않는다.
 */
export function getDevUserId(
  isDev: boolean = __DEV__,
  // 출시 빌드는 __DEV__가 false라 이 식이 undefined로 줄어, 번들에 개발 회원 id가 남지 않는다
  value: string | undefined = __DEV__ ? process.env.EXPO_PUBLIC_DEV_USER_ID : undefined,
): number | null {
  if (!isDev || !value) return null;
  const userId = Number(value);
  return Number.isInteger(userId) && userId > 0 ? userId : null;
}
