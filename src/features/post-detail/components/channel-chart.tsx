import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { formatPace } from '@/shared/lib/workout-format';
import { AppText, Icon } from '@/shared/ui';
import { useTheme } from '@/shared/theme';

import { toChartSeries, xAxisTicks } from '../chart-data';
import { cursorIndexFor, useChartCursor } from '../chart-cursor';
import { formatAxisPosition } from '../format';
import type { ChannelKey, ElevationChannel, GraphChannel } from '../types';
import { ChartPointer } from './chart-pointer';

type ChannelChartProps = {
  channelKey: ChannelKey;
  channel: GraphChannel | ElevationChannel;
  /** 그래프 상자 전체 너비 */
  width: number;
  /** 그래프를 끌어 값을 보기 시작하고(true) 끝낼 때(false) 부른다. 화면은 그동안 스크롤을 멈춘다 */
  onScrubbingChange?: (scrubbing: boolean) => void;
};

/** 그래프 위아래 여백(pt). 상자 테두리 없이 화면 여백 안에 바로 그린다 */
const PLOT_PADDING_V = 8;
/** y축 글자가 차지하는 너비(시안의 "600", "1,200" 정도) */
const Y_AXIS_LABEL_WIDTH = 36;
/** 시안에서 잰 그래프 높이(x축 글자 제외) */
const CHART_HEIGHT = 120;
/**
 * 라이브러리가 그래프 그림 위에 두는 여백(pt). 맨 위 눈금선(최댓값)이 이 높이에 그려진다.
 * 기본 yAxisExtraHeight(높이의 1/20)이다. 시뮬레이터 화면에서 맨 위 눈금선과 0 눈금선이 층 위에서 6pt, 126pt에 있었다.
 * 선의 세로 위치 = 이 여백 + 높이 - 값 비율 × 높이
 */
const CHART_TOP_GAP = CHART_HEIGHT / 20;
const X_AXIS_LABEL_WIDTH = 40;
/**
 * 끄는 동안 이만큼(pt) 움직일 때마다 진동한다. 점은 2~3pt 간격이라 점마다 부르면 iOS 한도를 넘긴다.
 * 4pt면 천천히(초당 100pt) 끌어도 1초에 25번쯤 울려 "다다다닥" 이어진다
 */
const HAPTIC_STEP_PT = 4;
/**
 * 두 진동 사이 최소 간격(ms). iOS는 진동 요청이 1초에 약 32번을 넘으면 버린다
 * (Apple Developer Forums 773643의 rate-limit 32Hz 로그). 빠르게 끌어도 한도 안에서 빈틈없이 울리도록 맞춘다
 */
const HAPTIC_MIN_INTERVAL_MS = 32;
const Y_SECTION_COUNT = 4;
/** 평균 점선의 한 칸과 빈칸 길이(pt). 시안(post-detail-mockup.png)의 촘촘한 점선 */
const REFERENCE_DASH = 2;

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

/**
 * 값의 범위를 눈금에 맞춰 넓힌다. 그래프는 lo에서 시작한다(yAxisOffset).
 * 글자를 정수로 보여 주는 채널은 minStep 1로 둬서 "12, 13, 13"처럼 겹치지 않게 한다.
 */
function niceDomain(min: number, max: number, minStep: number) {
  const step = Math.max(niceStep((max - min) / Y_SECTION_COUNT), minStep);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(Math.ceil(max / step) * step, lo + step);
  return { lo, hi, step, sections: Math.round((hi - lo) / step) };
}

/**
 * x축 글자 하나의 자리. 라이브러리는 글자 상자 왼쪽을 (점 - 점 간격/2)에 두므로 marginLeft로 옮긴다.
 * 보통은 글자 가운데가 점 위에 오고, 그래프 양 끝에서 잘릴 만큼 가까우면 끝에 맞춰 붙인다.
 */
function xLabelPosition(index: number, count: number, plotWidth: number): TextStyle {
  // adjustToWidth일 때 라이브러리가 쓰는 점 간격과 같은 식
  const spacing = plotWidth / Math.max(count - 1, 1);
  const x = index * spacing;
  const boxLeft = x - spacing / 2;
  if (x < X_AXIS_LABEL_WIDTH / 2) return { textAlign: 'left', marginLeft: x - boxLeft };
  if (x > plotWidth - X_AXIS_LABEL_WIDTH / 2) {
    return { textAlign: 'right', marginLeft: x - X_AXIS_LABEL_WIDTH - boxLeft };
  }
  return { textAlign: 'center', marginLeft: x - X_AXIS_LABEL_WIDTH / 2 - boxLeft };
}

export const ChannelChart = memo(function ChannelChart({
  channelKey,
  channel,
  width,
  onScrubbingChange,
}: ChannelChartProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const color = colors[CHANNEL_COLORS[channelKey]];
  const isPace = channelKey === 'pace';
  const isElevation = channelKey === 'elevation';
  const name = t(`postDetail.channel.${channelKey}`);

  const series = useMemo(() => toChartSeries(channel), [channel]);
  const formatValue = (v: number) => (isPace ? formatPace(v) : formatCount(v));
  const formatAxis = (pos: number) => {
    const n = formatAxisPosition(pos, channel.xAxisUnit);
    if (channel.xAxisUnit === 'sec') return t('postDetail.axisMinutes', { n });
    if (channel.xAxisUnit === 'm') return t('postDetail.axisKm', { n });
    return '';
  };

  const plotWidth = width - Y_AXIS_LABEL_WIDTH;
  const avg = 'avg' in channel ? channel.avg : null;

  const chart = useMemo(() => {
    if (series.points.length === 0) return null;
    // 평균선도 그래프 안에 오도록 눈금 범위에 평균을 넣는다. 멈춘 시간까지 넣어 계산한 평균 페이스는
    // 그래프의 어느 점보다 느릴 수 있다(평균 34'54", 점은 33분대까지인 글이 있었다)
    const lowest = avg === null ? series.min : Math.min(series.min, avg);
    const highest = avg === null ? series.max : Math.max(series.max, avg);
    const { lo, hi, step, sections } = niceDomain(lowest, highest, isPace ? 0 : 1);
    // 페이스는 낮을수록 빠르니 위로 오도록 눈금 범위 안에서 뒤집는다(lo ↔ hi). 눈금 글자도 그대로 딱 떨어진다
    const plotted = (v: number) => (isPace ? lo + hi - v : v);
    const ticks = xAxisTicks(
      series.points.map((p) => p.t),
      channel.xAxisUnit,
    );
    return {
      lo,
      sections,
      maxValue: hi - lo,
      // 아래 눈금부터. 페이스는 아래가 느린 쪽(hi)이다
      yLabels: Array.from({ length: sections + 1 }, (_, i) =>
        isPace ? formatPace(hi - i * step) : formatCount(lo + i * step),
      ),
      referenceAt: avg === null ? null : plotted(avg),
      data: series.points.map((p, i) => {
        const label = ticks.get(i);
        if (label === undefined) return { value: plotted(p.value), label: '' };
        return {
          value: plotted(p.value),
          label,
          // 라이브러리가 data를 깊이 복사하며 객체에 표시를 붙이므로, 얼어 있는 테마 객체를 넣지 않고 새 객체로 펼친다
          labelTextStyle: {
            ...typography.xs,
            color: colors.textSecondary,
            width: X_AXIS_LABEL_WIDTH,
            ...xLabelPosition(i, series.points.length, plotWidth),
          },
        };
      }),
    };
  }, [series, avg, channel.xAxisUnit, isPace, plotWidth, typography, colors]);

  // 손가락이 움직이면 값 글자와 가리키는 층만 바뀐다. 그래프는 무거우니 같은 요소를 그대로 둬 다시 그리지 않는다
  const lineChart = useMemo(
    () =>
      chart ? (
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
            { color: colors.textSecondary, width: X_AXIS_LABEL_WIDTH },
          ]}
          rulesColor={colors.border}
          rulesType="solid"
          showReferenceLine1={chart.referenceAt !== null}
          referenceLine1Position={chart.referenceAt ?? 0}
          // 시안의 촘촘한 점선. 가는 검정 점선이라 화면에서는 진회색으로 보인다
          referenceLine1Config={{
            type: 'dashed',
            color: colors.text,
            dashWidth: REFERENCE_DASH,
            dashGap: REFERENCE_DASH,
            thickness: 1,
          }}
        />
      ) : null,
    [chart, plotWidth, color, colors, typography],
  );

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

  // 같은 화면의 그래프들이 함께 가리키는 시점. 한 그래프를 끌면 모든 그래프가 같은 시점에 선과 값을 보여 준다
  const [cursor, setCursor] = useChartCursor();
  const pointerIndex = cursorIndexFor(cursor, channelKey, series.points, channel.xAxisUnit);
  const shownIndex = useRef<number | null>(null);
  const lastTick = useRef({ step: 0, at: 0 });
  // 이 그래프를 끌 때만 부른다. 따라 움직이는 그래프는 진동하지 않는다
  const handlePointer = (next: number | null) => {
    const prev = shownIndex.current;
    shownIndex.current = next;
    if (next !== null) {
      // 손가락이 HAPTIC_STEP_PT만큼 옮겨 갈 때마다 한 칸. 점이 듬성하면(간격이 더 넓으면) 점마다 한 칸이다
      const spacing = plotWidth / Math.max(series.points.length - 1, 1);
      const step = Math.round((next * spacing) / HAPTIC_STEP_PT);
      const now = Date.now();
      if (prev === null) {
        // 값 보기를 시작했다는 가벼운 진동
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        lastTick.current = { step, at: now };
      } else if (
        step !== lastTick.current.step &&
        now - lastTick.current.at >= HAPTIC_MIN_INTERVAL_MS
      ) {
        // 끄는 동안 한 칸 옮길 때마다 짧게 진동한다
        void Haptics.selectionAsync();
        lastTick.current = { step, at: now };
      }
    }
    if ((prev === null) !== (next === null)) onScrubbingChange?.(next !== null);
    const point = next === null ? undefined : series.points[next];
    setCursor(
      next === null || !point
        ? null
        : {
            source: channelKey,
            index: next,
            t: point.t,
            unit: channel.xAxisUnit,
            fraction: series.points.length > 1 ? next / (series.points.length - 1) : 0,
          },
    );
  };
  const pointerText = (index: number) => {
    const point = series.points[index];
    if (!point) return '';
    const value = formatValue(point.value);
    const position = formatAxis(point.t);
    return position ? `${value} ${channel.unit} · ${position}` : `${value} ${channel.unit}`;
  };

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.title}>
          <Icon name={ICON_NAMES[channelKey]} size={18} color={color} />
          <AppText variant="m">{name}</AppText>
        </View>
        {pointerIndex !== null ? (
          <AppText testID="chart-value" variant="s" numberOfLines={1} style={styles.value}>
            {pointerText(pointerIndex)}
          </AppText>
        ) : (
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
        )}
      </View>

      <View style={[styles.plot, { width }]}>
        {lineChart}
        {chart && (
          <View style={[styles.pointerArea, { left: Y_AXIS_LABEL_WIDTH }]}>
            <ChartPointer
              count={chart.data.length}
              width={plotWidth}
              height={CHART_TOP_GAP + CHART_HEIGHT}
              plotTop={CHART_TOP_GAP}
              color={color}
              yAt={(i) =>
                CHART_TOP_GAP +
                CHART_HEIGHT -
                ((chart.data[i].value - chart.lo) / chart.maxValue) * CHART_HEIGHT
              }
              index={pointerIndex}
              onIndexChange={handlePointer}
            />
          </View>
        )}
      </View>

      <View style={styles.summary}>
        {summary.map((cell) => (
          <View key={cell.label} style={styles.cell}>
            <AppText variant="xs" tone="secondary">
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
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendSquare: { width: 8, height: 8 },
  legendDash: { width: 12, borderTopWidth: 1, borderStyle: 'dashed', marginLeft: 4 },
  plot: { paddingVertical: PLOT_PADDING_V },
  // 그래프 그림 위에 겹친다. 위는 plot의 위 여백만큼 내려 라이브러리 그래프의 맨 위와 맞춘다
  pointerArea: { position: 'absolute', top: PLOT_PADDING_V },
  summary: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cell: { flex: 1, gap: 4 },
  value: { flexShrink: 1, marginLeft: 8 },
});
