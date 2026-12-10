/**
 * Pretendard 폰트. 굵기마다 별도 파일이라 굵기별 이름을 fontFamily로 쓴다.
 * 예: { fontFamily: fontFamily.medium } (fontWeight는 지정하지 않는다)
 */
export const fontFamily = {
  regular: 'Pretendard-Regular',
  medium: 'Pretendard-Medium',
  semiBold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
} as const;

/** useFonts에 넘기는 목록. 키가 곧 style에서 쓰는 fontFamily 이름이다. */
export const fontAssets = {
  [fontFamily.regular]: require('@/assets/fonts/Pretendard-Regular.otf'),
  [fontFamily.medium]: require('@/assets/fonts/Pretendard-Medium.otf'),
  [fontFamily.semiBold]: require('@/assets/fonts/Pretendard-SemiBold.otf'),
  [fontFamily.bold]: require('@/assets/fonts/Pretendard-Bold.otf'),
};
