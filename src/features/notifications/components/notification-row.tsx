import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { formatRelativeTime } from '@/shared/lib/date';
import { keepTogether } from '@/shared/lib/keep-together';
import { fontFamily, radius, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { NotificationView } from '../presentation';
import type { AppNotification } from '../types';
import { deleteButtonScale } from './delete-action-motion';
import { NotificationAvatar } from './notification-avatar';

/** 오른쪽 글 썸네일 한 변. 인스타그램 캡처(3배, 폭 924px)에서 약 120px을 360pt 폭으로 옮긴 값 */
const THUMBNAIL_SIZE = 44;
/**
 * 문장 글자 크기. 인스타그램 알림 캡처(폭 428pt 기기)에서 잰 글자 높이에는 Pretendard 12pt가 가장 가까웠지만
 * (영문 x높이 6.5pt, 한글 10.3pt), 화면에서 읽기에 작아 1pt 키웠다(2026-12-13 사용자 요청).
 * 굵기는 인스타그램처럼 문장은 Regular, 닉네임은 SemiBold, 시간은 같은 크기의 보조 글자로 둔다.
 */
const MESSAGE_FONT_SIZE = 13;
/** 휴지통 버튼. 인스타그램 밀기 캡처(3배 원본)에서 132px 정사각형(44pt), 모서리 약 12pt */
const DELETE_BUTTON_SIZE = 44;
/** 줄과 휴지통 사이, 휴지통과 화면 오른쪽 끝 사이. 같은 캡처에서 48px(16pt) */
const DELETE_GAP = 16;
/** 밀었을 때 나오는 영역 폭 */
const ACTION_WIDTH = DELETE_GAP + DELETE_BUTTON_SIZE + DELETE_GAP;
/** 휴지통 아이콘. 캡처의 휴지통 그림 높이 22pt에 맞춘 크기(Material 아이콘은 24칸 중 18칸을 쓴다) */
const DELETE_ICON_SIZE = 28;
/** 밀고 있는 줄은 오른쪽 모서리가 둥근 카드로 보인다. 같은 캡처에서 약 45px(15pt) */
const SWIPING_CARD_RADIUS = 15;
/**
 * 화면 폭의 이 비율보다 더 민 채 놓으면 휴지통을 누르지 않아도 지운다. 인스타그램 화면 녹화에서
 * 휴지통이 줄 절반 넘게 늘어난 뒤 손을 떼면 지워졌다. 넘는 순간 가볍게 진동한다.
 */
const FULL_SWIPE_RATIO = 0.5;
/** 지운 줄이 접혀 사라지는 시간. 같은 녹화에서 약 0.2~0.3초 */
const COLLAPSE_MS = 250;
/** 문장 줄 수 제한. 인스타그램처럼 길면 셋째 줄에서 자른다 */
const MAX_LINES = 3;
/**
 * 열린 줄을 오른쪽으로 끌어 닫기 시작하는 거리(RNGH 기본값). 닫힌 줄은 오른쪽으로 끌어도 밀기를 시작하지 않아
 * 왼쪽 가장자리에서 끄는 뒤로 가기에 양보한다(인스타그램처럼). 줄은 왼쪽으로만 열리니 닫힌 줄의 오른쪽 끌기는 쓸 데가 없다
 */
const OPEN_ROW_DRAG_OFFSET = 10;
const CLOSED_ROW_DRAG_OFFSET = Number.MAX_SAFE_INTEGER;
/**
 * 누름 표시를 늦추는 시간. 뒤로 가기나 목록 스크롤처럼 끌기로 이어지는 손가락에 줄이 잠깐 회색으로
 * 눌려 보이지 않게, iOS 목록처럼 잠깐 기다렸다가 표시한다. 짧게 톡 누르면 바로 눌림으로 처리된다
 */
const PRESS_HIGHLIGHT_DELAY_MS = 100;

type NotificationRowProps = {
  item: AppNotification;
  view: NotificationView;
  /** 화면을 열었을 때 안 읽은 알림이었는지. 옅은 바탕으로 강조한다 */
  highlighted: boolean;
  /** 누를 곳이 있을 때만 넘긴다 */
  onPress?: () => void;
  onDelete: () => void;
  /** 이 줄을 밀기 시작하면 이 줄을 닫는 함수를 넘긴다. 화면이 먼저 열려 있던 줄을 닫는다(한 번에 한 줄) */
  onSwipeStart?: (close: () => void) => void;
};

/**
 * 알림 한 줄: 사진(종류 표시), 문장과 상대 시간, 글 썸네일.
 * 왼쪽으로 조금 밀면 휴지통이 나오고, 더 밀면 휴지통이 늘어나며 절반 넘게 민 채 놓으면 지운다(인스타그램처럼).
 */
export function NotificationRow({
  item,
  view,
  highlighted,
  onPress,
  onDelete,
  onSwipeStart,
}: NotificationRowProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();
  const swipeRef = useRef<SwipeableMethods>(null);
  const { width: rowWidth } = useWindowDimensions();
  // 미는 동안과 열려 있는 동안은 줄을 카드로 보인다(인스타그램처럼)
  const [swiping, setSwiping] = useState(false);
  // 누르고 있는 동안. 줄 바탕과 종류 표시 테두리를 함께 바꾸려고 상태로 든다
  const [pressed, setPressed] = useState(false);
  // 지우는 중이면 줄 내용을 감추고, 휴지통을 줄 폭만큼 늘린 채 높이를 접는다
  const [removing, setRemoving] = useState(false);
  const removingValue = useSharedValue(0);
  const rowHeight = useSharedValue(0);
  const collapse = useSharedValue(1);
  // 끝까지 밀어 지울 만큼 민 상태인지. 손을 떼는 순간(onSwipeableWillOpen) 읽는다
  const armedRef = useRef(false);
  const time = formatRelativeTime(item.createdAt);
  // 스크린 리더는 굵게 표시 없이 읽는다
  const message =
    view.serverMessage ?? t(view.messageKey, { name: view.name }).replace(/<\/?b>/g, '');
  // 줄 바탕. 종류 표시 테두리도 이 색으로 둘러 사진과 떼어 보인다.
  // 휴지통이 줄 아래에 깔려 있어 줄은 늘 불투명해야 하므로, 눌림도 투명도 대신 이 바탕색으로 보인다
  const background =
    swiping || pressed
      ? colors.surfaceSubtle
      : highlighted
        ? colors.notificationUnread
        : colors.surface;

  // 다른 줄을 밀어 이 줄을 닫을 때는 닫는 애니메이션을 기다리지 않고 회색 카드부터 되돌린다
  const closeRow = useCallback(() => {
    setSwiping(false);
    swipeRef.current?.close();
  }, []);

  const handleArmedChange = useCallback((armed: boolean) => {
    armedRef.current = armed;
    if (armed) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const startRemove = () => {
    if (removing) return;
    setRemoving(true);
    removingValue.set(1);
    collapse.set(
      withTiming(0, { duration: COLLAPSE_MS }, (finished) => {
        if (finished) scheduleOnRN(onDelete);
      }),
    );
  };

  const collapseStyle = useAnimatedStyle(() =>
    removingValue.get() === 1
      ? { height: rowHeight.get() * collapse.get(), overflow: 'hidden' }
      : {},
  );

  return (
    <Animated.View
      style={collapseStyle}
      onLayout={(event) => {
        if (!removing) rowHeight.set(event.nativeEvent.layout.height);
      }}
    >
      <ReanimatedSwipeable
        ref={swipeRef}
        friction={1}
        rightThreshold={ACTION_WIDTH / 2}
        overshootRight
        enabled={!removing}
        dragOffsetFromLeft={swiping ? OPEN_ROW_DRAG_OFFSET : CLOSED_ROW_DRAG_OFFSET}
        onSwipeableOpenStartDrag={() => {
          setSwiping(true);
          onSwipeStart?.(closeRow);
        }}
        onSwipeableWillOpen={() => {
          setSwiping(true);
          if (armedRef.current) startRemove();
        }}
        // 닫히기 시작하면(손을 뗀 순간) 회색 카드를 되돌린다. 닫힘이 다 끝난 뒤(onSwipeableClose)까지 남기지 않는다
        onSwipeableWillClose={() => setSwiping(false)}
        onSwipeableClose={() => setSwiping(false)}
        renderRightActions={(_progress, translation) => (
          <DeleteAction
            translation={translation}
            removing={removingValue}
            rowWidth={rowWidth}
            label={t('notifications.delete')}
            background={colors.swipeDelete}
            iconColor={colors.onPrimary}
            onPress={startRemove}
            onArmedChange={handleArmedChange}
          />
        )}
      >
        <Pressable
          testID={`notification-row-${item.id}`}
          accessible
          accessibilityRole={onPress ? 'button' : undefined}
          // 강조한(안 읽었던) 줄은 "읽지 않음"을 먼저 읽는다
          accessibilityLabel={t(
            highlighted ? 'notifications.rowLabelUnread' : 'notifications.rowLabel',
            { message, time },
          )}
          accessibilityActions={[{ name: 'delete', label: t('notifications.delete') }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'delete') onDelete();
          }}
          disabled={!onPress}
          onPress={onPress}
          unstable_pressDelay={PRESS_HIGHLIGHT_DELAY_MS}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          style={[
            styles.row,
            {
              paddingHorizontal: layout.screenMargin,
              paddingVertical: spacing.sm,
              gap: spacing.md,
              backgroundColor: background,
              borderTopRightRadius: swiping ? SWIPING_CARD_RADIUS : 0,
              borderBottomRightRadius: swiping ? SWIPING_CARD_RADIUS : 0,
              opacity: removing ? 0 : 1,
            },
          ]}
        >
          <NotificationAvatar kind={view.kind} uri={view.avatarUri} ringColor={background} />
          <AppText
            testID={`notification-message-${item.id}`}
            numberOfLines={MAX_LINES}
            // 한국어 문장을 글자 단위가 아니라 단어 단위로 줄 바꾼다(iOS)
            lineBreakStrategyIOS="hangul-word"
            style={[styles.text, styles.message]}
          >
            {view.serverMessage ?? (
              <Trans
                i18nKey={view.messageKey}
                values={{ name: view.name }}
                components={{
                  b: <AppText style={[styles.message, { fontFamily: fontFamily.semiBold }]} />,
                }}
              />
            )}
            <AppText tone="secondary" style={styles.message}>
              {/* 시간은 줄 끝에 걸려도 가운데에서 끊기지 않고 통째로 다음 줄로 넘어간다 */}
              {t('notifications.timeSuffix', { time: keepTogether(time) })}
            </AppText>
          </AppText>
          {view.thumbnailUri ? (
            <Image
              source={{ uri: view.thumbnailUri }}
              style={[styles.thumbnail, { backgroundColor: colors.surfaceSubtle }]}
              contentFit="cover"
            />
          ) : null}
        </Pressable>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}

type DeleteActionProps = {
  /** 줄이 밀린 거리(왼쪽이 음수) */
  translation: SharedValue<number>;
  /** 지우는 중이면 1 */
  removing: SharedValue<number>;
  rowWidth: number;
  label: string;
  background: string;
  iconColor: string;
  onPress: () => void;
  /** 끝까지 밀어 지울 만큼 밀었는지가 바뀔 때 부른다 */
  onArmedChange: (armed: boolean) => void;
};

/**
 * 줄을 밀면 오른쪽에 나오는 휴지통. 제자리에서 작게 시작해 밀린 거리만큼 커지며 앞으로 나오고(인스타그램처럼),
 * 버튼 폭보다 더 밀면 그만큼 왼쪽으로 늘어난다
 */
function DeleteAction({
  translation,
  removing,
  rowWidth,
  label,
  background,
  iconColor,
  onPress,
  onArmedChange,
}: DeleteActionProps) {
  const fullSwipe = rowWidth * FULL_SWIPE_RATIO;

  useAnimatedReaction(
    () => translation.value < -fullSwipe,
    (armed, previous) => {
      if (previous !== null && armed !== previous) scheduleOnRN(onArmedChange, armed);
    },
  );

  const stretchStyle = useAnimatedStyle(() => ({
    width:
      removing.value === 1
        ? rowWidth - DELETE_GAP * 2
        : Math.max(DELETE_BUTTON_SIZE, -translation.value - DELETE_GAP * 2),
    transform: [{ scale: removing.value === 1 ? 1 : deleteButtonScale(-translation.value) }],
  }));

  return (
    <View style={styles.actions}>
      <Animated.View style={[styles.deleteButton, { backgroundColor: background }, stretchStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={({ pressed }) => [styles.deletePress, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Icon name="delete" size={DELETE_ICON_SIZE} color={iconColor} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  thumbnail: { width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE, borderRadius: radius.sm / 2 },
  message: {
    fontFamily: fontFamily.regular,
    fontSize: MESSAGE_FONT_SIZE,
    letterSpacing: MESSAGE_FONT_SIZE * -0.02,
  },
  // 휴지통은 오른쪽 끝에서 DELETE_GAP 띄워 붙이고, 늘어날 때는 왼쪽으로 넘쳐 자란다
  actions: {
    width: ACTION_WIDTH,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: DELETE_GAP,
  },
  deleteButton: {
    height: DELETE_BUTTON_SIZE,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  deletePress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
