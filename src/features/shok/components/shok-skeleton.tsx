import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type DimensionValue } from 'react-native';

import { typography, useTheme, type TypographyVariant } from '@/shared/theme';
import { SkeletonBone, SkeletonGroup } from '@/shared/ui';

import { COUNT_GAP, GAP as ACTION_GAP, ICON_SIZE } from './shok-actions';
import { AUTHOR_GAP, AVATAR_SIZE } from './shok-author';
import {
  BOTTOM,
  INFO_GAP,
  OVERLAY_GAP,
  RIGHT,
  SCRIM_RATIO,
  TEXT_GAP,
  TEXT_LEFT,
} from './shok-item';

/**
 * 글자 한 줄의 높이 ÷ 글자 크기. 줄 높이가 Figma "Auto"라 지정하지 않으므로 Pretendard JP의 기본 줄 높이(약 1.2배)로 둔다.
 * 뼈대를 이 높이의 줄 안에 두어야 글이 와도 뼈대와 글자 자리가 크게 어긋나지 않는다
 */
const LINE_HEIGHT_RATIO = 1.2;
/** 글자 뼈대 높이 ÷ 글자 크기. 줄 높이 전체를 채우면 글자보다 두꺼워 보인다 */
const BONE_HEIGHT_RATIO = 0.75;
/** 아이콘 뼈대 지름. Material Symbols는 24칸 중 가운데 20칸에 그려져 아이콘 크기보다 작게 둔다 */
const ICON_BONE_SIZE = Math.round((ICON_SIZE * 20) / 24);
/** 좋아요, 댓글 수 자리 너비(세 자리 수 "1,139" 정도) */
const COUNT_WIDTH = 24;
/** 닉네임, 작성 시각, 기록 줄 자리 너비(시안의 "제동은옵션", "2025.01.01 • 23:55", 기록 세 개 정도) */
const NICKNAME_WIDTH = 88;
const DATE_WIDTH = 120;
/** 주소 줄 자리 너비. 운동 글은 대부분 위치가 있어 넣는다(빼면 위의 오른쪽 버튼 줄이 실제보다 한 줄만큼 내려간다) */
const ADDRESS_WIDTH = 150;
const STATS_WIDTH = 168;
/** 제목(한 줄)과 본문 자리 너비. 실제 글처럼 제목이 더 짧다 */
const TITLE_WIDTH: DimensionValue = '50%';
const BODY_WIDTH: DimensionValue = '85%';

type ShokSkeletonProps = {
  /** 아래 글자와 버튼을 더 올릴 높이. ShokItem의 bottomInset과 같다(이어 보기는 아래 안전 영역) */
  bottomInset?: number;
};

/**
 * 쇽 글 한 장을 불러오는 동안의 뼈대(docs/superpowers/specs/2026-12-13-shok-skeleton-design.md).
 * ShokItem과 같은 배치 상수로 오른쪽 버튼, 작성자, 제목·본문, 기록 줄 자리를 그린다.
 * 바탕은 그리지 않는다. 쇽 화면의 검은 바탕이나 이어 보기의 미리보기 사진 위에 겹친다.
 */
export function ShokSkeleton({ bottomInset = 0 }: ShokSkeletonProps) {
  const { colors } = useTheme();

  return (
    <SkeletonGroup
      testID="shok-skeleton"
      style={StyleSheet.absoluteFill}
      // 미리보기 사진 위에서도 뼈대가 보이게 실제 글처럼 아래에 그라데이션을 깐다. 사진이 깜빡이지 않게 숨 쉬지 않는다
      backdrop={
        <LinearGradient colors={[colors.mediaScrimClear, colors.mediaScrim]} style={styles.scrim} />
      }
    >
      <View
        testID="shok-skeleton-overlay"
        style={[styles.overlay, { bottom: BOTTOM + bottomInset }]}
      >
        <View style={styles.actions}>
          <ActionBone withCount />
          <ActionBone withCount />
          <ActionBone />
          <ActionBone />
        </View>
        <View style={styles.info}>
          <View style={styles.author}>
            <SkeletonBone width={AVATAR_SIZE} height={AVATAR_SIZE} />
            <View>
              <TextBone variant="m" width={NICKNAME_WIDTH} />
              <TextBone variant="s" width={DATE_WIDTH} />
              <TextBone variant="xs" width={ADDRESS_WIDTH} />
            </View>
          </View>
          <View style={styles.texts}>
            <TextBone variant="m" width={TITLE_WIDTH} />
            <TextBone variant="s" width={BODY_WIDTH} />
          </View>
          <TextBone variant="xs" width={STATS_WIDTH} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

/** 오른쪽 버튼 하나. 아이콘 칸 가운데에 동그라미, 수가 있으면 그 아래 짧은 줄 */
function ActionBone({ withCount = false }: { withCount?: boolean }) {
  return (
    <View style={styles.action}>
      <View style={styles.iconBox}>
        <SkeletonBone width={ICON_BONE_SIZE} height={ICON_BONE_SIZE} />
      </View>
      {withCount ? <TextBone variant="xs" width={COUNT_WIDTH} /> : null}
    </View>
  );
}

/** 글자 한 줄 자리. 그 글자 스타일의 줄 높이 안 가운데에 뼈대를 둔다 */
function TextBone({ variant, width }: { variant: TypographyVariant; width: DimensionValue }) {
  const { fontSize } = typography[variant];
  return (
    <View style={[styles.line, { height: Math.round(fontSize * LINE_HEIGHT_RATIO) }]}>
      <SkeletonBone width={width} height={Math.round(fontSize * BONE_HEIGHT_RATIO)} />
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: `${SCRIM_RATIO * 100}%` },
  overlay: { position: 'absolute', left: 0, right: 0, gap: OVERLAY_GAP },
  actions: { alignItems: 'flex-end', paddingRight: RIGHT, gap: ACTION_GAP },
  action: { width: ICON_SIZE, alignItems: 'center', gap: COUNT_GAP },
  iconBox: { width: ICON_SIZE, height: ICON_SIZE, alignItems: 'center', justifyContent: 'center' },
  info: { paddingLeft: TEXT_LEFT, paddingRight: RIGHT, gap: INFO_GAP },
  author: { flexDirection: 'row', alignItems: 'center', gap: AUTHOR_GAP },
  texts: { gap: TEXT_GAP },
  line: { justifyContent: 'center' },
});
