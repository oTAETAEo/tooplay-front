import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { getErrorMessage } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { BrandLogo, getBrandLogoTop, useToast } from '@/shared/ui';

import { SocialLoginButton } from './components/social-login-button';
import { useSocialLogin } from './queries';
import type { SocialProvider } from './types';

/**
 * 로그인 화면. 값은 Figma 시안(360×800 프레임, docs/design/login-mockup.png) 기준.
 * 로고는 스플래시와 같은 위치라서, 스플래시가 사라질 때 로고는 그대로 있고 나머지만 나타난다.
 */

/**
 * 하단 물결 배경은 두 장을 겹친다. 순서가 바뀌면 시안 색과 달라진다.
 * 1) WAVE_BASE: 진한 주황 물결. 원본 360×470, 화면 가로에 맞춰 바닥에 붙인다.
 * 2) WAVE: 반투명 살구색 물결. 화면 전체 크기 그림(위쪽은 투명)이라 화면을 덮도록(cover) 깐다.
 */
const WAVE_BASE = require('@/assets/images/login/login-wave-base.png');
const WAVE_BASE_ASPECT = 470 / 360;
const WAVE = require('@/assets/images/login/login-wave.png');

const ORBIT = require('@/assets/images/login/login-orbit.png');
const ORBIT_SIZE = { width: 340, height: 227 };
/** 궤도 그림은 로고보다 96.5 위에서 시작하고, 화면 가운데에서 왼쪽으로 161 떨어져 있다. */
const ORBIT_OFFSET_FROM_LOGO = 96.5;
const ORBIT_OFFSET_FROM_CENTER = 161;

/** 버튼 묶음은 화면 바닥에서 58 위에 붙는다. */
const BUTTONS_BOTTOM = 58;

export function LoginScreen() {
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const logoTop = getBrandLogoTop(height);

  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();
  const login = useSocialLogin();

  // 신규 회원은 약관 화면으로 간다. 기존 회원은 로그인 상태가 되어 _layout이 홈으로 바꾼다
  const handleLogin = (provider: SocialProvider) => {
    if (login.isPending) return;
    login.mutate(provider, {
      onSuccess: (result) => {
        if (result === 'signup') router.push('/terms');
      },
      // 서버 에러는 코드 문구로, 기기 로그인 창의 실패는 소셜 로그인 실패로 알린다
      onError: (error) =>
        toast.show(error instanceof ApiError ? getErrorMessage(error) : t('errors.A010')),
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.brandBackground }]}>
      <StatusBar style="dark" />
      <Image
        source={WAVE_BASE}
        style={[styles.waveBase, { width, height: width * WAVE_BASE_ASPECT }]}
        accessible={false}
      />
      <Image
        source={WAVE}
        style={[styles.wave, { width, height }]}
        resizeMode="cover"
        accessible={false}
      />
      <Image
        source={ORBIT}
        style={[
          styles.orbit,
          {
            top: logoTop - ORBIT_OFFSET_FROM_LOGO,
            left: width / 2 - ORBIT_OFFSET_FROM_CENTER,
          },
        ]}
        accessible={false}
      />
      <BrandLogo />
      <View style={styles.buttons}>
        <SocialLoginButton
          provider="google"
          onPress={() => handleLogin('GOOGLE')}
          disabled={login.isPending}
        />
        {/* Apple 로그인은 iOS에서만 기기 창으로 할 수 있다(Android는 웹 방식이 필요하다) */}
        {Platform.OS === 'ios' && (
          <SocialLoginButton
            provider="apple"
            onPress={() => handleLogin('APPLE')}
            disabled={login.isPending}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  waveBase: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  wave: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  orbit: {
    position: 'absolute',
    width: ORBIT_SIZE.width,
    height: ORBIT_SIZE.height,
  },
  buttons: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: BUTTONS_BOTTOM,
    gap: 16,
  },
});
