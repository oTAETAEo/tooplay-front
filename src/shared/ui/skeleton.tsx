import { useEffect, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/shared/theme';

import { AppText } from './app-text';

/** 숨 쉬기 반 주기. 밝음 → 흐림에 이만큼, 다시 밝음까지 같은 시간(한 주기 1.6초) */
export const SKELETON_PULSE_MS = 800;
/** 가장 흐릴 때 불투명도. 더 낮추면 뼈대가 사라졌다 나타나는 깜빡임으로 보인다 */
const PULSE_MIN_OPACITY = 0.4;
/** 동작 줄이기가 켜져 있을 때 고정 불투명도(밝음과 흐림의 중간) */
const REDUCED_MOTION_OPACITY = 0.7;
/** 뼈대가 나타나고 사라지는 페이드 */
export const SKELETON_FADE_MS = 200;

type SkeletonGroupProps = {
  /** 뼈대들(SkeletonBone). 모두 한 박자로 숨 쉰다 */
  children: ReactNode;
  /** 뼈대 아래에 숨 쉬지 않고 까는 것(글자가 읽히도록 까는 그라데이션 등) */
  backdrop?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * 스켈레톤 묶음(docs/superpowers/specs/2026-12-13-shok-skeleton-design.md).
 * 안의 뼈대 전체의 불투명도 하나를 오가게 해 모든 뼈대가 같은 박자로 흐려졌다 밝아진다.
 * 나타날 때와 사라질 때 페이드하고, 화면 낭독기에는 "불러오는 중" 하나로 읽힌다.
 */
export function SkeletonGroup({
  children,
  backdrop,
  style,
  testID = 'skeleton',
}: SkeletonGroupProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      opacity.set(REDUCED_MOTION_OPACITY);
      return;
    }
    opacity.set(
      withRepeat(
        withTiming(PULSE_MIN_OPACITY, {
          duration: SKELETON_PULSE_MS,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      testID={testID}
      entering={FadeIn.duration(SKELETON_FADE_MS)}
      exiting={FadeOut.duration(SKELETON_FADE_MS)}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      pointerEvents="none"
      style={style}
    >
      {backdrop}
      <Animated.View style={[StyleSheet.absoluteFill, pulseStyle]}>{children}</Animated.View>
    </Animated.View>
  );
}

type SkeletonBoneProps = {
  width: DimensionValue;
  height: number;
  /** 모서리. 기본은 글자 줄처럼 높이의 절반(알약 모양) */
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * 뼈대 한 개. 글자 줄, 아이콘, 사진 자리에 그 크기로 둔다.
 * 지금은 미디어(쇽) 위에만 쓰여 mediaSkeleton 색이다. 밝은 바탕 화면에 쓸 때 appearance를 더한다(WorkoutStats처럼).
 */
export function SkeletonBone({ width, height, radius, style }: SkeletonBoneProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius ?? height / 2,
          backgroundColor: colors.mediaSkeleton,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
