import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, useWindowDimensions } from 'react-native';

/**
 * TOOPLAY 로고(아이콘, 워드마크, 문구). 스플래시와 로그인 화면이 같은 위치에 그려서
 * 화면이 바뀌어도 로고는 제자리에 있고 나머지만 바뀌는 것처럼 보이게 한다.
 * 위치 값은 Figma 시안(360×800 프레임)에서 측정한 값이다.
 */

const LOGO = require('@/assets/images/splash/splash-logo.png');
export const BRAND_LOGO_SIZE = { width: 329, height: 224 };
/** 로고 이미지 안에서 실제 그림(아이콘~문구)의 세로 중심. 그림은 y 34~223에 있다. */
const LOGO_CONTENT_CENTER_Y = 34 + 190 / 2;
/** 시안에서 로고 그림의 세로 중심 위치: 800 중 340.5 */
const LOGO_CENTER_RATIO = 340.5 / 800;

/** 화면 높이에 따른 로고 이미지의 top 값 */
export function getBrandLogoTop(screenHeight: number) {
  return screenHeight * LOGO_CENTER_RATIO - LOGO_CONTENT_CENTER_Y;
}

export function BrandLogo() {
  const { width, height } = useWindowDimensions();
  const { t } = useTranslation();

  return (
    <Image
      source={LOGO}
      style={[
        styles.logo,
        { top: getBrandLogoTop(height), left: (width - BRAND_LOGO_SIZE.width) / 2 },
      ]}
      accessibilityLabel={t('common.brandLabel')}
    />
  );
}

const styles = StyleSheet.create({
  logo: {
    position: 'absolute',
    width: BRAND_LOGO_SIZE.width,
    height: BRAND_LOGO_SIZE.height,
  },
});
