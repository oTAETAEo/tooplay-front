import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, layout, useTheme, type ThemeColors } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

import { ColorSlider } from './color-slider';
import {
  TEXT_FONTS,
  TEXT_SWATCHES,
  defaultTextStyle,
  nextTextAlign,
  type TextAlign,
  type TextStyle,
  type TextSwatch,
} from './edit-state';
import { hexToHsv, hsvToHex, readableTextOn, type Hsv } from './text-color';
import { textFontSpec } from './text-fonts';
import { TEXT_WRAP_RATIO, textFontSize } from './text-paragraph';
import { textSheetHeight, type TextSheetTab } from './text-sheet-layout';
import { TextSizeSlider } from './text-size-slider';

/** 위 줄 높이(편집 화면과 같다) */
const TOP_BAR_HEIGHT = 52;
/**
 * 녹화(402pt 너비) 기준: 시트 손잡이 32×4(윗변에서 8), 탭 알약 56×30, 글꼴 칸 높이 52(좌우·사이 20),
 * 색 동그라미 지름 24(고른 색은 흰 고리), 판 좌우 여백 20
 */
const HANDLE_WIDTH = 32;
const HANDLE_HEIGHT = 4;
const TAB_WIDTH = 56;
const TAB_HEIGHT = 30;
const TAB_RADIUS = 10;
const TAB_ICON = 22;
const PANEL_MARGIN = 20;
const CHIP_HEIGHT = 52;
const CHIP_RADIUS = 8;
const CHIP_FONT_SIZE = 18;
const SWATCH = 24;
const SWATCH_RING = 30;
const COLOR_WHEEL = 20;
/** 배경을 켠 입력창의 좌우 여백·모서리(글자 크기 비율, 캔버스 글자 배경과 같다) */
const BACKGROUND_PAD_X = 0.3;
const BACKGROUND_RADIUS = 0.28;
/** 색 고리 아이콘과 색조 막대 그라데이션 */
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360].map((h) => hsvToHex({ h, s: 1, v: 1 }));

const SWATCH_COLOR: Record<TextSwatch, keyof ThemeColors> = {
  white: 'mediaText',
  black: 'mediaTextBlack',
  blue: 'mediaTextBlue',
  green: 'mediaTextGreen',
  yellow: 'mediaTextYellow',
  orange: 'mediaTextOrange',
  red: 'mediaTextRed',
  pink: 'mediaTextPink',
  purple: 'mediaTextPurple',
};
const ALIGN_ICON: Record<TextAlign, IconName> = {
  left: 'formatAlignLeft',
  center: 'formatAlignCenter',
  right: 'formatAlignRight',
};
const ALIGN_ITEMS = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

type TextEditorOverlayProps = {
  /** 놓인 글자를 고칠 때 그 글자와 스타일 */
  initial?: { text: string; style: TextStyle };
  /** 캔버스 틀 너비. 입력창 글자 크기와 줄 너비를 캔버스 글자와 맞춘다(0이면 화면 너비) */
  frameWidth: number;
  onDone: (text: string, style: TextStyle) => void;
};

/**
 * 텍스트 도구(인스타그램 녹화처럼): 어두운 막 위 입력창, 왼쪽 글자 크기 막대, 오른쪽 위 완료,
 * 키보드 뒤에서 함께 올라오는 시트(키보드, 글꼴, 색 탭과 글자 배경, 정렬 버튼).
 */
type Ink = { light: string; dark: string };

const inputColorOf = (style: TextStyle, ink: Ink) =>
  style.background ? readableTextOn(style.color, ink) : style.color;

// iOS(RN 0.88)는 떠 있는 입력창의 글자색·글꼴·크기 바꾸기를 이미 쓴 글자에 그리지 않아, 바뀌면 새로 그린다
// (크기는 막대를 끄는 동안 너무 자주 새로 그리지 않게 5% 단위로)
const inputKeyOf = (style: TextStyle, ink: Ink, os: 'ios' | 'android') =>
  `${inputColorOf(style, ink)}|${textFontSpec(style.font, os).native}|${style.background}|${Math.round(style.size * 20)}`;

export function TextEditorOverlay({ initial, frameWidth, onDone }: TextEditorOverlayProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const width = frameWidth || windowWidth;
  const [text, setText] = useState(initial?.text ?? '');
  const [style, setStyle] = useState<TextStyle>(
    () => initial?.style ?? defaultTextStyle(colors.mediaText),
  );
  // 흰색·검정은 색조가 없어 색에서 다시 구하면 막대 위치를 잃으니 색조·채도·밝기를 따로 든다
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(style.color));
  const [tab, setTab] = useState<TextSheetTab>('keyboard');
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const keyboard = useAnimatedKeyboard();
  const kept = useSharedValue(0);
  useAnimatedReaction(
    () => keyboard.height.value,
    (height) => {
      if (height > kept.get()) kept.set(height);
    },
  );
  const safeBottom = insets.bottom;
  const sheetStyle = useAnimatedStyle(() => ({
    height: textSheetHeight({
      tab,
      keyboard: keyboard.height.value,
      kept: kept.get(),
      safeBottom,
    }),
  }));
  const areaStyle = useAnimatedStyle(() => ({
    bottom: textSheetHeight({
      tab,
      keyboard: keyboard.height.value,
      kept: kept.get(),
      safeBottom,
    }),
  }));

  const os = Platform.OS === 'android' ? 'android' : 'ios';
  const spec = textFontSpec(style.font, os);
  const fontSize = textFontSize(style, width);
  const ink = { light: colors.mediaText, dark: colors.mediaTextBlack };
  const inputColor = inputColorOf(style, ink);
  const inputKey = inputKeyOf(style, ink, os);
  const keyboardHolder = useRef<ComponentRef<typeof TextInput>>(null);
  const update = (patch: Partial<TextStyle>) => {
    // 입력창을 새로 그려야 하는 바꾸기면, 사라지는 입력창이 키보드를 내리지 않게 숨은 입력창이 잠시 키보드를 든다.
    // 입력창끼리 바로 넘기면 iOS는 키보드를 내리지 않고, 새 입력창이 다음 프레임에 다시 받아 간다
    if (tab === 'keyboard' && inputKeyOf({ ...style, ...patch }, ink, os) !== inputKey) {
      keyboardHolder.current?.focus();
    }
    setStyle((s) => ({ ...s, ...patch }));
  };
  const pickColor = (next: Hsv) => {
    setHsv(next);
    update({ color: hsvToHex(next) });
  };
  const openKeyboard = () => {
    setTab('keyboard');
    input.current?.focus();
  };
  const openPanel = (next: TextSheetTab) => {
    setTab(next);
    Keyboard.dismiss();
  };
  const done = () => onDone(text.trim(), style);

  // 글자가 없으면 배경을 켜도 빈 상자를 그리지 않는다(첫 글자를 치면 바로 보인다)
  const showBackground = style.background && text.length > 0;
  const padX = showBackground ? fontSize * BACKGROUND_PAD_X : 0;

  // 키보드 탭이면 입력창이 키보드를 잡는다. 새로 그린 입력창은 autoFocus로 잡으면 앞 입력창이 사라지며
  // 키보드를 내려 버려서, 다음 프레임에 잡는다
  useEffect(() => {
    if (tab !== 'keyboard') return;
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [inputKey, tab]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        accessible={false}
        onPress={done}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.mediaTextScrim }]}
      />
      <View style={[styles.topBar, { marginTop: insets.top }]} pointerEvents="box-none">
        <Pressable onPress={done} accessibilityRole="button" hitSlop={8}>
          <AppText variant="m" style={[styles.done, { color: colors.mediaText }]}>
            {t('postEdit.editor.text.done')}
          </AppText>
        </Pressable>
      </View>

      <Animated.View
        pointerEvents="box-none"
        style={[styles.area, { top: insets.top + TOP_BAR_HEIGHT }, areaStyle]}
      >
        <View
          pointerEvents="box-none"
          style={[
            styles.inputWrap,
            {
              paddingHorizontal: (windowWidth - width * TEXT_WRAP_RATIO) / 2 - padX,
              alignItems: ALIGN_ITEMS[style.align],
            },
          ]}
        >
          {/* 글자는 value로 들고 있어 새로 그려도 남는다 */}
          <TextInput
            key={inputKey}
            ref={input}
            value={text}
            onChangeText={setText}
            onFocus={() => setTab('keyboard')}
            multiline
            // 녹화처럼 빈 입력창에는 안내 글 없이 커서만 보인다. 스크린 리더는 이름으로 읽는다
            accessibilityLabel={t('postEdit.editor.text.placeholder')}
            keyboardAppearance="dark"
            style={[
              styles.input,
              {
                color: inputColor,
                fontFamily: spec.native,
                fontSize,
                textAlign: style.align,
                maxWidth: width * TEXT_WRAP_RATIO + padX * 2,
                paddingHorizontal: padX,
                borderRadius: fontSize * BACKGROUND_RADIUS,
                backgroundColor: showBackground ? style.color : 'transparent',
              },
            ]}
          />
        </View>
        {/* 입력창을 새로 그리는 동안만 키보드를 드는 숨은 입력창 */}
        <TextInput
          ref={keyboardHolder}
          style={styles.keyboardHolder}
          keyboardAppearance="dark"
          caretHidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <View style={styles.sizeSlider}>
          <TextSizeSlider
            label={t('postEdit.editor.text.size')}
            size={style.size}
            onChange={(size) => update({ size })}
            collapseKey={text}
          />
        </View>
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.mediaTextSheet,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
          },
          sheetStyle,
        ]}
      >
        <View
          style={[
            styles.handle,
            { backgroundColor: colors.mediaTextHandle, borderRadius: radius.full },
          ]}
        />
        <View style={styles.tabs}>
          <SheetTab
            label={t('postEdit.editor.text.tabs.keyboard')}
            selected={tab === 'keyboard'}
            onPress={openKeyboard}
          >
            <Icon name="keyboard" size={TAB_ICON} color={colors.mediaText} />
          </SheetTab>
          <SheetTab
            label={t('postEdit.editor.text.tabs.fonts')}
            selected={tab === 'fonts'}
            onPress={() => openPanel('fonts')}
          >
            <Icon name="matchCase" size={TAB_ICON} color={colors.mediaText} />
          </SheetTab>
          <SheetTab
            label={t('postEdit.editor.text.tabs.color')}
            selected={tab === 'color'}
            onPress={() => openPanel('color')}
          >
            <LinearGradient
              colors={HUE_STOPS as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.wheel, { borderRadius: radius.full, borderColor: colors.mediaText }]}
            />
          </SheetTab>
          <View style={styles.tabSlot}>
            <Pressable
              onPress={() => update({ background: !style.background })}
              accessibilityRole="switch"
              accessibilityLabel={t('postEdit.editor.text.tabs.background')}
              accessibilityState={{ checked: style.background }}
              style={styles.tab}
            >
              <Icon
                name={style.background ? 'fontDownloadFilled' : 'fontDownload'}
                size={TAB_ICON}
                color={colors.mediaText}
              />
            </Pressable>
          </View>
          <View style={styles.tabSlot}>
            <Pressable
              onPress={() => update({ align: nextTextAlign(style.align) })}
              accessibilityRole="button"
              accessibilityLabel={t('postEdit.editor.text.tabs.align')}
              accessibilityValue={{ text: t(`postEdit.editor.text.align.${style.align}`) }}
              style={styles.tab}
            >
              <Icon name={ALIGN_ICON[style.align]} size={TAB_ICON} color={colors.mediaText} />
            </Pressable>
          </View>
        </View>

        {tab === 'fonts' && (
          <ScrollView contentContainerStyle={styles.fonts}>
            {TEXT_FONTS.map((font) => {
              const selected = style.font === font;
              return (
                <Pressable
                  key={font}
                  onPress={() => update({ font })}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.chip,
                    {
                      borderRadius: CHIP_RADIUS,
                      backgroundColor: colors.mediaTextChip,
                      borderColor: selected ? colors.mediaText : 'transparent',
                    },
                  ]}
                >
                  <AppText
                    numberOfLines={1}
                    style={{
                      color: colors.mediaText,
                      fontFamily: textFontSpec(font, Platform.OS === 'android' ? 'android' : 'ios')
                        .native,
                      fontSize: CHIP_FONT_SIZE,
                    }}
                  >
                    {t(`postEdit.editor.text.fonts.${font}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {tab === 'color' && (
          <View style={styles.colorPanel}>
            <View style={styles.swatches}>
              {TEXT_SWATCHES.map((swatch) => {
                const value = colors[SWATCH_COLOR[swatch]];
                const selected = style.color.toUpperCase() === value.toUpperCase();
                return (
                  <Pressable
                    key={swatch}
                    onPress={() => pickColor(hexToHsv(value))}
                    accessibilityRole="button"
                    accessibilityLabel={t(`postEdit.editor.text.colors.${swatch}`)}
                    accessibilityState={{ selected }}
                    hitSlop={4}
                    style={[
                      styles.ring,
                      {
                        borderRadius: radius.full,
                        borderColor: selected ? colors.mediaText : 'transparent',
                      },
                    ]}
                  >
                    <View
                      style={[styles.swatch, { borderRadius: radius.full, backgroundColor: value }]}
                    />
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.sliders}>
              <ColorSlider
                label={t('postEdit.editor.text.sliders.hue')}
                value={hsv.h / 360}
                stops={HUE_STOPS}
                knobColor={style.color}
                onChange={(value) => pickColor({ ...hsv, h: value * 360 })}
              />
              <ColorSlider
                label={t('postEdit.editor.text.sliders.saturation')}
                value={hsv.s}
                stops={[hsvToHex({ ...hsv, s: 0 }), hsvToHex({ ...hsv, s: 1 })]}
                knobColor={style.color}
                onChange={(value) => pickColor({ ...hsv, s: value })}
              />
              <ColorSlider
                label={t('postEdit.editor.text.sliders.brightness')}
                value={hsv.v}
                stops={[hsvToHex({ ...hsv, v: 0 }), hsvToHex({ ...hsv, v: 1 })]}
                knobColor={style.color}
                onChange={(value) => pickColor({ ...hsv, v: value })}
              />
            </View>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** 시트 탭(키보드, 글꼴, 색): 고르면 회색 알약 */
function SheetTab({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.tabSlot}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        style={[
          styles.tab,
          { borderRadius: TAB_RADIUS },
          selected && { backgroundColor: colors.mediaTextTabSelected },
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    height: TOP_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenMargin,
  },
  done: { fontFamily: fontFamily.semiBold },
  area: { position: 'absolute', left: 0, right: 0 },
  inputWrap: { flex: 1, justifyContent: 'center' },
  keyboardHolder: { position: 'absolute', width: 1, height: 1, opacity: 0, left: -10 },
  input: { minWidth: 24, padding: 0, paddingTop: 0, paddingBottom: 0 },
  sizeSlider: { position: 'absolute', left: 0, bottom: 16 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  handle: { alignSelf: 'center', marginTop: 8, width: HANDLE_WIDTH, height: HANDLE_HEIGHT },
  tabs: { flexDirection: 'row', marginTop: 26, marginBottom: 20 },
  tabSlot: { flex: 1, alignItems: 'center' },
  tab: { width: TAB_WIDTH, height: TAB_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  wheel: { width: COLOR_WHEEL, height: COLOR_WHEEL, borderWidth: 1.5 },
  fonts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: PANEL_MARGIN,
    paddingHorizontal: PANEL_MARGIN,
    paddingBottom: PANEL_MARGIN,
  },
  chip: {
    width: '47%',
    height: CHIP_HEIGHT,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  colorPanel: { paddingHorizontal: PANEL_MARGIN },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  ring: {
    width: SWATCH_RING,
    height: SWATCH_RING,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: SWATCH, height: SWATCH },
  sliders: { marginTop: 16, gap: 8 },
});
