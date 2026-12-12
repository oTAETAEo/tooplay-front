import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { fontFamily, layout, radius, useTheme } from '@/shared/theme';
import { AppText, Icon, useToast, type IconName } from '@/shared/ui';

import { useArchivePost, useDeletePostPermanently } from './queries';

/**
 * 시안(사용자가 보낸 메뉴 시트 그림, 360 너비 기준 3배) 수치.
 * 시트 높이는 내용에 맞춘다(fitToContents). 손잡이는 시트가 그린다.
 */
/** 시트 위에서 첫 카드까지(손잡이 포함) */
const TOP = 35;
/** 카드 높이 */
const CARD_HEIGHT = 56;
/** 카드 사이 */
const CARD_GAP = 12;
/** 카드 안 좌우 여백(글자 왼쪽, 아이콘 오른쪽) */
const CARD_PADDING = 16;
/** 아이콘 크기 */
const ICON_SIZE = 24;
/**
 * 마지막 카드 아래 여백. iOS는 내용 높이 시트 아래에 안전 영역을 스스로 더하므로 시안의
 * 카드-홈 인디케이터 영역 사이만 둔다. Android는 시트가 더하지 않아 안전 영역을 함께 비운다.
 */
const BOTTOM = 10;

type PostMenuSheetScreenProps = {
  postId: number;
  /** 내 글이면 수정·아카이브·영구 삭제, 아니면 신고 */
  isMine: boolean;
  onClose: () => void;
};

/** 글의 ⋮ 버튼으로 여는 메뉴 시트. 수정하기와 신고하기는 아직 시트만 닫는다. */
export function PostMenuSheetScreen({ postId, isMine, onClose }: PostMenuSheetScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const archive = useArchivePost();
  const remove = useDeletePostPermanently();
  // 상태가 화면에 반영되기 전의 연타도 막는다
  const busyRef = useRef(false);
  const busy = archive.isPending || remove.isPending;

  const run = (mutate: () => Promise<void>, doneMessage: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    mutate()
      .then(() => {
        toast.show(doneMessage);
        onClose();
      })
      .catch((error: unknown) => toast.show(getErrorMessage(error)))
      .finally(() => {
        busyRef.current = false;
      });
  };

  const handleArchive = () => run(() => archive.mutateAsync(postId), t('postMenu.archived'));

  const handleDelete = () => {
    if (busyRef.current) return;
    Alert.alert(t('postMenu.deleteConfirmTitle'), t('postMenu.deleteConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('postMenu.deleteConfirm'),
        style: 'destructive',
        onPress: () => run(() => remove.mutateAsync(postId), t('postMenu.deleted')),
      },
    ]);
  };

  return (
    <View
      accessibilityLabel={t('postMenu.title')}
      style={[
        styles.sheet,
        {
          backgroundColor: colors.background,
          paddingBottom: BOTTOM + (Platform.OS === 'ios' ? 0 : insets.bottom),
        },
      ]}
    >
      {isMine ? (
        <>
          {/* 수정 화면은 다음 작업에서 붙인다 */}
          <MenuCard
            label={t('postMenu.edit')}
            icon="borderColor"
            onPress={onClose}
            disabled={busy}
          />
          <MenuCard
            label={t('postMenu.archive')}
            icon="archive"
            onPress={handleArchive}
            disabled={busy}
          />
          <MenuCard
            label={t('postMenu.deletePermanently')}
            icon="delete"
            danger
            onPress={handleDelete}
            disabled={busy}
          />
        </>
      ) : (
        // 신고는 다음 작업에서 붙인다(POST /api/v1/post/{postId}/report)
        <MenuCard label={t('postMenu.report')} icon="report" danger onPress={onClose} />
      )}
    </View>
  );
}

type MenuCardProps = {
  label: string;
  icon: IconName;
  /** 빨간 글자·아이콘(삭제, 신고) */
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function MenuCard({ label, icon, danger, disabled, onPress }: MenuCardProps) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.surfaceSubtle : colors.surfaceElevated,
          borderColor: colors.border,
        },
      ]}
    >
      <AppText variant="m" style={[styles.label, { color }]}>
        {label}
      </AppText>
      <Icon name={icon} size={ICON_SIZE} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingTop: TOP,
    paddingHorizontal: layout.screenMargin,
    gap: CARD_GAP,
  },
  card: {
    height: CARD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: CARD_PADDING,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontFamily: fontFamily.semiBold,
  },
});
