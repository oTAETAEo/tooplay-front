/**
 * Pretendard JP 폰트(OFL, assets/fonts/PretendardJP-OFL.txt). 굵기마다 별도 파일이라 굵기별 이름을 fontFamily로 쓴다.
 * 예: { fontFamily: fontFamily.medium } (fontWeight는 지정하지 않는다)
 *
 * Pretendard JP는 Pretendard에 일본어 한자를 더한 판이다. 한글·영문 모양과 수치(높이, 폭)가 Pretendard와 같아서
 * 한국어와 일본어 모두 이 폰트 하나로 그린다(ADR-0005). 기본 Pretendard에는 한자가 없다.
 */
export const fontFamily = {
  regular: 'PretendardJP-Regular',
  medium: 'PretendardJP-Medium',
  semiBold: 'PretendardJP-SemiBold',
  bold: 'PretendardJP-Bold',
} as const;

/** useFonts에 넘기는 목록. 키가 곧 style에서 쓰는 fontFamily 이름이다. */
export const fontAssets = {
  [fontFamily.regular]: require('@/assets/fonts/PretendardJP-Regular.otf'),
  [fontFamily.medium]: require('@/assets/fonts/PretendardJP-Medium.otf'),
  [fontFamily.semiBold]: require('@/assets/fonts/PretendardJP-SemiBold.otf'),
  [fontFamily.bold]: require('@/assets/fonts/PretendardJP-Bold.otf'),
};
