import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/**
 * 시안(Bottom Sheet Card.svg, 시트 폭 360) 수치.
 * 높이는 내용에 맞춘다. iOS 26의 짧은 formSheet는 가장자리에서 떠 보여서 글 메뉴 시트처럼 gorhom으로 그린다(ADR-0008).
 */
/** 손잡이 아래에서 제목까지. 시안에서 시트 위~제목 위 약 52에서 gorhom 손잡이 영역(24)을 뺀 값 */
const TITLE_TOP = 28;
/** 제목과 본문 사이 */
const BODY_GAP = 12;
/** 본문 아래에서 버튼까지 */
const BUTTONS_TOP = 28;
/** 버튼 높이, 사이, 좌우 여백 */
const BUTTON_HEIGHT = 50;
const BUTTON_GAP = 12;
const SIDE = 24;
/** 버튼 아래. 그 아래로 안전 영역을 더 비운다 */
const BOTTOM = 10;

type WorkoutDoneSheetScreenProps = {
  /** 기록보기를 눌렀을 때 시트를 내리기 전에 부른다. 글 상세는 시트가 다 내려간 뒤 라우트가 연다 */
  onView: () => void;
  /** 시트가 다 내려간 뒤 부른다(라우트를 닫는다) */
  onClose: () => void;
};

/** 새 운동이 저장되면 뜨는 "운동 기록 등록 완료" 시트(ADR-0014). 감시 컴포넌트가 띄운다 */
export function WorkoutDoneSheetScreen({ onView, onClose }: WorkoutDoneSheetScreenProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheet>(null);

  const close = () => sheetRef.current?.close();

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  return (
    <View style={styles.container}>
      <BottomSheet
        ref={sheetRef}
        index={0}
        enableDynamicSizing
        enablePanDownToClose
        onClose={onClose}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
        backgroundStyle={{ backgroundColor: colors.surfaceElevated, borderRadius: radius.lg }}
      >
        <BottomSheetView style={[styles.sheet, { paddingBottom: BOTTOM + insets.bottom }]}>
          <AppText accessibilityRole="header" style={[typography.l, styles.center]}>
            {t('notifications.workoutDone.title')}
          </AppText>
          <AppText variant="s" style={[styles.center, styles.body]}>
            {t('notifications.workoutDone.body')}
          </AppText>
          <View style={styles.buttons}>
            <SheetButton
              label={t('notifications.workoutDone.later')}
              background={colors.primaryFaint}
              foreground={colors.primary}
              onPress={close}
            />
            <SheetButton
              label={t('notifications.workoutDone.view')}
              background={colors.accent}
              foreground={colors.onPrimary}
              onPress={() => {
                onView();
                close();
              }}
            />
          </View>
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

type SheetButtonProps = {
  label: string;
  background: string;
  foreground: string;
  onPress: () => void;
};

function SheetButton({ label, background, foreground, onPress }: SheetButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <AppText variant="m" style={{ color: foreground, fontFamily: fontFamily.semiBold }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  sheet: { paddingTop: TITLE_TOP, paddingHorizontal: SIDE },
  center: { textAlign: 'center' },
  body: { marginTop: BODY_GAP },
  buttons: { flexDirection: 'row', gap: BUTTON_GAP, marginTop: BUTTONS_TOP },
  button: {
    flex: 1,
    height: BUTTON_HEIGHT,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
