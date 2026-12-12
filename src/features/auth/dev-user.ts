/**
 * 개발 빌드에서 소셜 로그인 없이 들어갈 회원 id(.env의 EXPO_PUBLIC_DEV_USER_ID).
 * 개발 서버의 임시 토큰(POST /api/v1/users/temp-token)으로 이 회원의 액세스 토큰을 받는다.
 * 출시 빌드(__DEV__ false)에서는 값이 있어도 쓰지 않는다.
 */
export function getDevUserId(
  isDev: boolean = __DEV__,
  value: string | undefined = process.env.EXPO_PUBLIC_DEV_USER_ID,
): number | null {
  if (!isDev || !value) return null;
  const userId = Number(value);
  return Number.isInteger(userId) && userId > 0 ? userId : null;
}
