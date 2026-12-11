import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { AppText, Icon } from '@/shared/ui';
import { radius, useTheme } from '@/shared/theme';

import { toChartSeries } from '../chart-data';
import { formatAxisPosition, formatPace } from '../format';
import type { ChannelKey, ElevationChannel, GraphChannel } from '../types';

type ChannelChartProps = {
  channelKey: ChannelKey;
  channel: GraphChannel | ElevationChannel;
  /** 그래프 상자 전체 너비 */
  width: number;
};

/** 시안(360 폭)에서 그래프 상자의 안쪽 여백과 테두리 */
const BOX_PADDING = 12;
const BOX_BORDER = 1;
/** y축 글자가 차지하는 너비(시안의 "600", "1,200" 정도) */
const Y_AXIS_LABEL_WIDTH = 36;
/** 시안에서 잰 그래프 높이(x축 글자 제외) */
const CHART_HEIGHT = 120;
const X_AXIS_LABEL_COUNT = 6;
const X_AXIS_LABEL_WIDTH = 40;
const Y_SECTION_COUNT = 4;
/** 길게 누르고 0.2초 뒤에 말풍선이 뜬다(스크롤과 구분) */
const POINTER_DELAY_MS = 200;
const POINTER_LABEL_WIDTH = 120;
const POINTER_LABEL_HEIGHT = 28;

const ICON_NAMES = {
  power: 'bolt',
  heartRate: 'favoriteFill',
  speed: 'speed',
  pace: 'timer',
  cadence: 'autorenew',
  elevation: 'trendingUp',
} as const;

const CHANNEL_COLORS = {
  power: 'chartPower',
  heartRate: 'chartHeartRate',
  speed: 'chartSpeed',
  pace: 'chartPace',
  cadence: 'chartCadence',
  elevation: 'chartElevation',
} as const;

/** 1, 2, 5 × 10^k 중 raw 이상인 가장 작은 눈금 간격 */
function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 5, 10].find((u) => u * base >= raw) ?? 10;
  return unit * base;
}

/** 값의 범위를 눈금에 맞춰 넓힌다. 그래프는 lo에서 시작한다(yAxisOffset). */
function niceDomain(min: number, max: number) {
  const step = niceStep((max - min) / Y_SECTION_COUNT);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(Math.ceil(max / step) * step, lo + step);
  return { lo, hi, step, sections: Math.round((hi - lo) / step) };
}

/** x축 글자를 붙일 점의 번호. 처음부터 끝까지 고르게 나눈다. */
function labelIndexes(length: number): Set<number> {
  const count = Math.min(X_AXIS_LABEL_COUNT, length);
  if (count <= 1) return new Set([0]);
  return new Set(
    Array.from({ length: count }, (_, i) => Math.round((i * (length - 1)) / (count - 1))),
  );
}

export function ChannelChart({ channelKey, channel, width }: ChannelChartProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const color = colors[CHANNEL_COLORS[channelKey]];
  const isPace = channelKey === 'pace';
  const isElevation = channelKey === 'elevation';
  const name = t(`postDetail.channel.${channelKey}`);

  const series = useMemo(() => toChartSeries(channel, { invert: isPace }), [channel, isPace]);
  const formatValue = (v: number) => (isPace ? formatPace(v) : formatCount(v));
  const formatAxis = (pos: number) => {
    const n = formatAxisPosition(pos, channel.xAxisUnit);
    if (channel.xAxisUnit === 'sec') return t('postDetail.axisMinutes', { n });
    if (channel.xAxisUnit === 'm') return t('postDetail.axisKm', { n });
    return '';
  };

  const plotWidth = width - 2 * (BOX_PADDING + BOX_BORDER) - Y_AXIS_LABEL_WIDTH;
  const avg = 'avg' in channel ? channel.avg : null;
  const referenceAt = avg === null ? null : isPace ? series.min + series.max - avg : avg;

  const chart = useMemo(() => {
    if (series.points.length === 0) return null;
    const { lo, hi, step, sections } = niceDomain(series.min, series.max);
    const shown = labelIndexes(series.points.length);
    return {
      lo,
      sections,
      maxValue: hi - lo,
      yLabels: Array.from({ length: sections + 1 }, (_, i) => {
        const display = series.toDisplay(lo + i * step);
        return isPace ? formatPace(display) : formatCount(display);
      }),
      data: series.points.map((p, i) => ({
        value: p.value,
        label: shown.has(i) ? formatAxisPosition(p.t, channel.xAxisUnit) : '',
      })),
    };
  }, [series, channel.xAxisUnit, isPace]);

  const summary = isElevation
    ? [
        { label: t('postDetail.totalGain'), value: (channel as ElevationChannel).total_gain },
        { label: t('postDetail.maxElevation'), value: channel.max },
      ]
    : isPace
      ? [
          { label: t('postDetail.fastestPace'), value: channel.max },
          { label: t('postDetail.avg', { name }), value: avg },
        ]
      : [
          { label: t('postDetail.max', { name }), value: channel.max },
          { label: t('postDetail.avg', { name }), value: avg },
        ];

  const renderPointerLabel = (_items: unknown, _secondary: unknown, index: number) => {
    const point = series.points[index];
    if (!point) return <View />;
    const value = formatValue(series.toDisplay(point.value));
    return (
      <View
        style={[
          styles.pointerLabel,
          { backgroundColor: colors.surfaceInverse, width: POINTER_LABEL_WIDTH },
        ]}
      >
        <AppText variant="xs" style={{ color: colors.textInverse }} numberOfLines={1}>
          {`${value} ${channel.unit} · ${formatAxis(point.t)}`}
        </AppText>
      </View>
    );
  };

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.title}>
          <Icon name={ICON_NAMES[channelKey]} size={18} color={color} />
          <AppText variant="m">{name}</AppText>
        </View>
        <View style={styles.legend}>
          <View style={[styles.legendSquare, { backgroundColor: color }]} />
          <AppText variant="xs" tone="secondary">
            {`${name} (${channel.unit})`}
          </AppText>
          {isElevation ? null : (
            <>
              <View style={[styles.legendDash, { borderColor: colors.textSecondary }]} />
              <AppText variant="xs" tone="secondary">
                {t('postDetail.legendAvg')}
              </AppText>
            </>
          )}
        </View>
      </View>

      <View
        style={[styles.box, { width, borderColor: colors.border, backgroundColor: colors.surface }]}
      >
        {chart ? (
          <LineChart
            areaChart
            adjustToWidth
            disableScroll
            data={chart.data}
            width={plotWidth}
            height={CHART_HEIGHT}
            initialSpacing={0}
            endSpacing={0}
            color={color}
            thickness={2}
            startFillColor={color}
            endFillColor={color}
            startOpacity={0.4}
            endOpacity={0.02}
            hideDataPoints
            yAxisOffset={chart.lo}
            maxValue={chart.maxValue}
            noOfSections={chart.sections}
            yAxisLabelTexts={chart.yLabels}
            yAxisLabelWidth={Y_AXIS_LABEL_WIDTH}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            yAxisTextStyle={[typography.xs, { color: colors.textSecondary }]}
            xAxisLabelTextStyle={[
              typography.xs,
              { color: colors.textSecondary, width: X_AXIS_LABEL_WIDTH, textAlign: 'center' },
            ]}
            rulesColor={colors.border}
            rulesType="solid"
            showReferenceLine1={referenceAt !== null}
            referenceLine1Position={referenceAt ?? 0}
            referenceLine1Config={{
              color: colors.text,
              dashWidth: 3,
              dashGap: 3,
              thickness: 1,
            }}
            pointerConfig={{
              activatePointersOnLongPress: true,
              activatePointersDelay: POINTER_DELAY_MS,
              showPointerStrip: true,
              pointerStripColor: color,
              pointerStripWidth: 1,
              pointerColor: color,
              radius: 4,
              pointerLabelWidth: POINTER_LABEL_WIDTH,
              pointerLabelHeight: POINTER_LABEL_HEIGHT,
              autoAdjustPointerLabelPosition: true,
              pointerLabelComponent: renderPointerLabel,
            }}
          />
        ) : null}
      </View>

      <View style={styles.summary}>
        {summary.map((cell) => (
          <View
            key={cell.label}
            style={[styles.cell, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText variant="s" tone="secondary">
              {cell.label}
            </AppText>
            <AppText variant="m">
              {cell.value === null
                ? '-'
                : isPace
                  ? formatPace(cell.value)
                  : `${formatCount(cell.value)} ${channel.unit}`}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendSquare: { width: 8, height: 8 },
  legendDash: { width: 12, borderTopWidth: 1, borderStyle: 'dashed', marginLeft: 4 },
  box: {
    borderWidth: BOX_BORDER,
    borderRadius: radius.md,
    padding: BOX_PADDING,
    overflow: 'hidden',
  },
  summary: { flexDirection: 'row', gap: 8, marginTop: 8 },
  cell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: BOX_BORDER,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pointerLabel: {
    height: POINTER_LABEL_HEIGHT,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
