import { Group, Path, Shadow, Skia, Text, type SkFont } from '@shopify/react-native-skia';

import type { StickerStyle } from './edit-state';
import type { EditorFonts, EditorLook } from './edited-photo';
import type { Size } from './geometry';
import { fitRoute, fitScale, type StickerContent } from './sticker-text';

/** 기록 카드 칸 사이 간격(기준 너비 360) */
const COLUMN_GAP = 10;

/**
 * 스티커 크기는 모두 틀 너비에 대한 비율이다(화면과 결과 파일이 같은 그림).
 * 기준 너비 360에서 기록 카드는 약 288×58, 경로는 162×190, 큰 거리는 180×72.
 */
const SIZES: Record<StickerStyle, { width: number; height: number }> = {
  card: { width: 0.8, height: 0.16 },
  route: { width: 0.45, height: 0.53 },
  distance: { width: 0.5, height: 0.2 },
};

/** 배율 1일 때 스티커 크기(틀 픽셀). 손잡이 영역도 이 크기를 쓴다 */
export function stickerBaseSize(style: StickerStyle, frameWidth: number): Size {
  return {
    width: SIZES[style].width * frameWidth,
    height: SIZES[style].height * frameWidth,
  };
}

type WorkoutStickerProps = {
  style: StickerStyle;
  content: StickerContent;
  /** 크기 기준(틀 너비) */
  frameWidth: number;
  fonts: EditorFonts;
  look: EditorLook;
};

/** 운동 기록 스티커(Skia). (0, 0)을 가운데로 그린다. 사진 위에서 읽히게 흰 글자에 그림자를 둔다 */
export function WorkoutSticker({ style, content, frameWidth, fonts, look }: WorkoutStickerProps) {
  const size = stickerBaseSize(style, frameWidth);
  const left = -size.width / 2;
  const top = -size.height / 2;
  const unit = frameWidth / 360;
  const shadow = <Shadow dx={0} dy={unit} blur={3 * unit} color={look.stickerShadow} />;

  if (style === 'card') {
    const label = Skia.Font(fonts.regular, 11 * unit);
    const column = size.width / Math.max(1, content.card.length);
    // 칸 사이를 띄우고, 값이 칸보다 넓으면(긴 시간 등) 그 칸 글자만 줄인다
    const available = column - COLUMN_GAP * unit;
    return (
      <Group>
        {content.card.map((line, index) => {
          const cx = left + column * index + column / 2;
          const full = Skia.Font(fonts.bold, 20 * unit);
          const fullSmall = Skia.Font(fonts.regular, 12 * unit);
          const measure = (v: SkFont, u: SkFont) =>
            v.measureText(line.value).width +
            (line.unit ? u.measureText(line.unit).width + 2 * unit : 0);
          const scale = fitScale(measure(full, fullSmall), available);
          const value = scale < 1 ? Skia.Font(fonts.bold, 20 * unit * scale) : full;
          const small = scale < 1 ? Skia.Font(fonts.regular, 12 * unit * scale) : fullSmall;
          const valueWidth = value.measureText(line.value).width;
          const valueX = cx - measure(value, small) / 2;
          const baseline = top + 46 * unit;
          return (
            <Group key={line.label}>
              <Text
                font={label}
                text={line.label}
                x={cx - label.measureText(line.label).width / 2}
                y={top + 18 * unit}
                color={look.stickerText}
              >
                {shadow}
              </Text>
              <Text font={value} text={line.value} x={valueX} y={baseline} color={look.stickerText}>
                {shadow}
              </Text>
              {line.unit && (
                <Text
                  font={small}
                  text={line.unit}
                  x={valueX + valueWidth + 2 * unit}
                  y={baseline}
                  color={look.stickerText}
                >
                  {shadow}
                </Text>
              )}
            </Group>
          );
        })}
      </Group>
    );
  }

  if (style === 'route') {
    const routeBox = { width: size.width, height: size.width };
    const points = content.route ? fitRoute(content.route, routeBox) : [];
    const builder = Skia.PathBuilder.Make();
    points.forEach((p, index) =>
      index === 0 ? builder.moveTo(left + p.x, top + p.y) : builder.lineTo(left + p.x, top + p.y),
    );
    const path = builder.build();
    const font = Skia.Font(fonts.bold, 18 * unit);
    const text = content.distance ? `${content.distance.value} ${content.distance.unit ?? ''}` : '';
    return (
      <Group>
        <Path
          path={path}
          style="stroke"
          strokeWidth={4 * unit}
          strokeJoin="round"
          strokeCap="round"
          color={look.stickerText}
        >
          {shadow}
        </Path>
        {text !== '' && (
          <Text
            font={font}
            text={text}
            x={-font.measureText(text).width / 2}
            y={top + size.height - 4 * unit}
            color={look.stickerText}
          >
            {shadow}
          </Text>
        )}
      </Group>
    );
  }

  const big = Skia.Font(fonts.bold, 56 * unit);
  const small = Skia.Font(fonts.bold, 20 * unit);
  const value = content.distance?.value ?? '';
  const unitText = content.distance?.unit ?? '';
  const valueWidth = big.measureText(value).width;
  const total = valueWidth + 4 * unit + small.measureText(unitText).width;
  const baseline = top + size.height * 0.78;
  return (
    <Group>
      <Text font={big} text={value} x={-total / 2} y={baseline} color={look.stickerText}>
        {shadow}
      </Text>
      <Text
        font={small}
        text={unitText}
        x={-total / 2 + valueWidth + 4 * unit}
        y={baseline}
        color={look.stickerText}
      >
        {shadow}
      </Text>
    </Group>
  );
}
