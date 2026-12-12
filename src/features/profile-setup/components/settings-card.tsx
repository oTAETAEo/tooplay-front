import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

type SettingsCardProps = {
  title: string;
  icon: IconName;
  iconColor: string;
  /** 줄 사이에 구분선을 넣는다 */
  rows: { key: string; content: ReactNode }[];
  note?: string;
};

/**
 * 시안 "공개 설정", "GPS 숨김 설정" 묶음: 제목 줄과 설정 줄들.
 * 시안은 테두리 카드였지만 입력 칸을 밑줄로 바꾸면서 테두리 상자를 없앴다(줄 사이 구분선은 둔다).
 */
export function SettingsCard({ title, icon, iconColor, rows, note }: SettingsCardProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Icon name={icon} color={iconColor} />
        <AppText variant="s" style={styles.title}>
          {title}
        </AppText>
      </View>
      <View style={styles.rows}>
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index > 0 && <View style={[styles.separator, { backgroundColor: colors.border }]} />}
            {row.content}
          </Fragment>
        ))}
      </View>
      {note && (
        <AppText variant="xs" style={[styles.note, { color: colors.textDisabled }]}>
          {note}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    marginLeft: 4,
    fontFamily: fontFamily.semiBold,
  },
  rows: {
    marginTop: 6,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  note: {
    marginTop: 8,
    marginBottom: 6,
  },
});
