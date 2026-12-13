import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

// 크기는 사용자가 준 인스타그램 시안(3배 캡처, 폭 1275px)에서 재어 pt로 옮긴 값이다.
/** 아이콘을 두른 동그라미 지름(시안 약 262px) */
const CIRCLE_SIZE = 88;
/** 동그라미 테두리 두께. 아이콘(weight 200) 선 굵기에 맞춰 가늘게 둔다(사용자 요청, 2026-12-12) */
const CIRCLE_BORDER = 1;
/** 아이콘 크기(시안 자물쇠 약 120px) */
const ICON_SIZE = 40;

type ProfileNoticeProps = {
  /** 동그라미 속 아이콘. 선이 동그라미 테두리와 어울리게 weight 200 아이콘을 넘긴다 */
  icon: IconName;
  title: string;
  /** 제목 아래 안내. 없으면 제목만 보인다 */
  guide?: string;
  /** 동그라미에 붙는다. 아이콘은 `<testID>-<아이콘 이름>` */
  testID?: string;
};

/**
 * 프로필 격자 자리에 두는 안내(동그라미 속 아이콘 + 제목 + 안내).
 * 잠긴 프로필(PrivateProfileNotice)과 올린 글이 없는 빈 격자가 같은 모양을 쓴다.
 */
export function ProfileNotice({ icon, title, guide, testID }: ProfileNoticeProps) {
  const { colors, spacing, layout } = useTheme();

  return (
    <View style={[styles.box, { paddingHorizontal: layout.screenMargin }]}>
      <View
        testID={testID}
        style={[styles.circle, { borderColor: colors.text, marginBottom: spacing.lg }]}
      >
        <Icon
          name={icon}
          size={ICON_SIZE}
          color={colors.text}
          testID={testID && `${testID}-${icon}`}
        />
      </View>
      <AppText variant="l" style={styles.center}>
        {title}
      </AppText>
      {guide ? (
        <AppText variant="xs" tone="secondary" style={[styles.center, { marginTop: spacing.sm }]}>
          {guide}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center' },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: CIRCLE_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
