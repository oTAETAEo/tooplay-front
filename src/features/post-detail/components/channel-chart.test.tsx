import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import * as Haptics from 'expo-haptics';

import { setupI18n } from '@/shared/i18n';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import type { ElevationChannel, GraphChannel } from '../types';
import { ChartCursorProvider } from '../chart-cursor';
import { ChannelChart } from './channel-chart';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  // 진동 사이 최소 간격(32ms)을 넘기도록 부를 때마다 100ms씩 흐르게 한다
  let mockNow = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => (mockNow += 100));
});
afterEach(() => jest.restoreAllMocks());

function chartProps() {
  return screen.getByTestId('line-chart').props;
}

/** 그래프 위에서 왼쪽 끝부터 index번째 점까지 옆으로 끈다(그래프 폭 328 - y축 글자 36 = 292) */
async function dragToPoint(index: number) {
  const count = chartProps().data.length;
  const x = (292 / (count - 1)) * index;
  const area = screen.getByTestId('chart-pointer');
  await fireEvent(area, 'responderGrant', {
    nativeEvent: { locationX: 0, locationY: 50, pageX: 0, pageY: 50 },
  });
  await fireEvent(area, 'responderMove', {
    nativeEvent: { locationX: x, locationY: 50, pageX: x, pageY: 50 },
  });
}

function paceChannel(overrides: Partial<GraphChannel> = {}): GraphChannel {
  return {
    unit: '/km',
    xAxisUnit: 'm',
    avg: 5.5,
    max: 4.25,
    graph: [
      { t: 0, v: 6 },
      { t: 1000, v: 4.25 },
      { t: 2000, v: 5 },
    ],
    ...overrides,
  };
}

describe('ChannelChart', () => {
  test('파워: 이름, 최대와 평균 값, 기준선, 길게 눌러 값을 보는 설정을 보여 준다', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);

    expect(screen.getByText('파워')).toBeOnTheScreen();
    expect(screen.getByText('파워 (W)')).toBeOnTheScreen();
    expect(screen.getByText('Avg')).toBeOnTheScreen();
    expect(screen.getByText('최대 파워')).toBeOnTheScreen();
    expect(screen.getByText('596 W')).toBeOnTheScreen();
    expect(screen.getByText('평균 파워')).toBeOnTheScreen();
    expect(screen.getByText('104 W')).toBeOnTheScreen();

    const props = chartProps();
    // 값 보기는 그래프 위에 겹친 가벼운 층이 맡는다. 라이브러리 포인터는 손가락이 움직일 때마다 그래프 전체를 다시 그려 느리다
    expect(props.pointerConfig).toBeUndefined();
    expect(screen.getByTestId('chart-pointer')).toBeOnTheScreen();
    expect(props.showReferenceLine1).toBe(true);
    expect(props.referenceLine1Position).toBe(104);
    expect(props.areaChart).toBe(true);
    expect(props.disableScroll).toBe(true);
    expect(props.data.map((p: { value: number }) => p.value)).toEqual([90, 120, 300, 596, 110]);
  });

  test('평균 기준선은 점선이다(시안)', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);

    expect(chartProps().referenceLine1Config.type).toBe('dashed');
  });

  test('가로축 글자는 둥근 정수 눈금이다', async () => {
    const graph = Array.from({ length: 158 }, (_, i) => ({
      t: Math.round((i * 130500) / 157),
      v: 100 + (i % 7),
    }));
    await render(
      <ChannelChart
        channelKey="speed"
        channel={{ unit: 'km/h', xAxisUnit: 'm', avg: 22, max: 40, graph }}
        width={328}
      />,
    );

    const labels = chartProps()
      .data.map((p: { label: string }) => p.label)
      .filter(Boolean);
    expect(labels).toEqual(['0', '20', '40', '60', '80', '100', '120']);
  });

  test('가로축 글자는 가운데가 점 위에 오고, 그래프 양 끝에서는 잘리지 않게 끝에 맞춘다', async () => {
    // 그래프 폭 = 328 - 36(y축 글자) = 292, 점 5개 → 점 간격 73
    const graph = [0, 1000, 2000, 3000, 4000].map((t) => ({ t, v: 10 }));
    await render(
      <ChannelChart
        channelKey="speed"
        channel={{ unit: 'km/h', xAxisUnit: 'm', avg: 10, max: 10, graph }}
        width={328}
      />,
    );
    const spacing = 292 / 4;
    // 라이브러리는 글자 상자 왼쪽을 (점 - 간격/2)에 둔다
    const boxLeft = (i: number) => i * spacing - spacing / 2;
    const style = (i: number) => StyleSheet.flatten(chartProps().data[i].labelTextStyle);

    expect(style(0)).toMatchObject({ textAlign: 'left', marginLeft: 0 - boxLeft(0) });
    expect(style(2)).toMatchObject({
      textAlign: 'center',
      marginLeft: 2 * spacing - 20 - boxLeft(2),
    });
    expect(style(4)).toMatchObject({
      textAlign: 'right',
      marginLeft: 4 * spacing - 40 - boxLeft(4),
    });
  });

  test('말풍선은 값 단위와 가로축 위치를 보여 준다', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);

    await dragToPoint(3);
    expect(screen.getByText('596 W · 3분')).toBeOnTheScreen();
  });

  test('끄는 동안 값은 그래프 머리의 범례 자리에 나오고, 손을 떼면 범례로 돌아온다', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);

    await dragToPoint(3);
    expect(screen.getByTestId('chart-value')).toHaveTextContent('596 W · 3분');
    expect(screen.queryByText('파워 (W)')).toBeNull();

    await fireEvent(screen.getByTestId('chart-pointer'), 'responderRelease', {
      nativeEvent: { locationX: 0, locationY: 50, pageX: 0, pageY: 50 },
    });
    expect(screen.queryByTestId('chart-value')).toBeNull();
    expect(screen.getByText('파워 (W)')).toBeOnTheScreen();
  });

  test('값 보기를 시작하면 가볍게 진동하고, 끄는 동안 가리키는 점이 바뀔 때마다 짧게 진동한다', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);
    // 점 5개가 폭 292에 73 간격으로 놓인다
    const moveTo = (x: number) =>
      fireEvent(screen.getByTestId('chart-pointer'), 'responderMove', {
        nativeEvent: { locationX: x, locationY: 50, pageX: x, pageY: 50 },
      });

    await dragToPoint(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await moveTo(146);
    await moveTo(150); // 같은 점이면 울리지 않는다
    await moveTo(219);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  test('점이 촘촘하면 점마다가 아니라 손가락이 4pt 옮길 때마다 진동한다', async () => {
    const { speed } = makePostDetail();
    // 점 101개가 폭 292에 2.92pt 간격으로 놓인다
    const dense = {
      ...(speed as GraphChannel),
      graph: Array.from({ length: 101 }, (_, i) => ({ t: i * 10, v: 20 + (i % 7) })),
    };
    await render(<ChannelChart channelKey="speed" channel={dense} width={328} />);
    const area = screen.getByTestId('chart-pointer');
    const touch = (x: number) => ({
      nativeEvent: { locationX: x, locationY: 50, pageX: x, pageY: 50 },
    });

    await fireEvent(area, 'responderGrant', touch(0));
    for (let x = 1; x <= 292; x += 1) await fireEvent(area, 'responderMove', touch(x));

    // 점은 98번 바뀌지만 진동은 4pt 칸마다. 6pt 끌어야 시작하니 첫 칸(1)에서 시작해 73칸까지 72번
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(72);
  });

  test('너무 빨리 이어지면(32ms 안) 다음 진동을 건너뛴다', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);
    await dragToPoint(1);
    await fireEvent(screen.getByTestId('chart-pointer'), 'responderMove', {
      nativeEvent: { locationX: 219, locationY: 50, pageX: 219, pageY: 50 },
    });
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  test('점은 선 한가운데에 놓인다(맨 위 눈금선이 그래프 층 위에서 6pt)', async () => {
    const { power } = makePostDetail();
    await render(<ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />);
    // 파워 눈금은 0~600. 3번 점 596 W의 선 높이 = 6 + 120 - 596/600 × 120 = 6.8, 점(지름 8)의 위 = 2.8
    await dragToPoint(3);
    const dot = StyleSheet.flatten(screen.getByTestId('chart-pointer-dot').props.style);
    expect(dot.top).toBeCloseTo(2.8);
  });

  test('한 그래프를 끌면 같은 화면의 다른 그래프도 같은 시점에 선과 값을 보여 준다', async () => {
    const { power, heart_rate } = makePostDetail();
    await render(
      <ChartCursorProvider>
        <ChannelChart channelKey="power" channel={power as GraphChannel} width={328} />
        <ChannelChart channelKey="heartRate" channel={heart_rate as GraphChannel} width={328} />
      </ChartCursorProvider>,
    );
    const [powerArea] = screen.getAllByTestId('chart-pointer');

    await fireEvent(powerArea, 'responderGrant', {
      nativeEvent: { locationX: 0, locationY: 50, pageX: 0, pageY: 50 },
    });
    await fireEvent(powerArea, 'responderMove', {
      nativeEvent: { locationX: 219, locationY: 50, pageX: 219, pageY: 50 },
    });

    // 파워 3번 점(3분)과 같은 시점의 심박수(199)
    const values = screen.getAllByTestId('chart-value');
    expect(values).toHaveLength(2);
    expect(values[0]).toHaveTextContent('596 W · 3분');
    expect(values[1]).toHaveTextContent('199 bpm · 3분');
    expect(screen.getAllByTestId('chart-pointer-dot')).toHaveLength(2);
    // 따라 움직이는 그래프는 진동하지 않는다(끄는 그래프에서 한 번만)
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await fireEvent(powerArea, 'responderRelease', {
      nativeEvent: { locationX: 219, locationY: 50, pageX: 219, pageY: 50 },
    });
    expect(screen.queryAllByTestId('chart-value')).toHaveLength(0);
  });

  test('값을 보는 동안을 알려 준다(화면 스크롤을 멈추게)', async () => {
    const { power } = makePostDetail();
    const onScrubbingChange = jest.fn();
    await render(
      <ChannelChart
        channelKey="power"
        channel={power as GraphChannel}
        width={328}
        onScrubbingChange={onScrubbingChange}
      />,
    );

    await dragToPoint(2);
    expect(onScrubbingChange).toHaveBeenLastCalledWith(true);
    await fireEvent(screen.getByTestId('chart-pointer'), 'responderRelease', {
      nativeEvent: { locationX: 0, locationY: 50, pageX: 0, pageY: 50 },
    });
    expect(onScrubbingChange).toHaveBeenLastCalledWith(false);
  });

  test('페이스: 최고와 평균을 분 초로 보여 주고 데이터를 뒤집어 넣는다', async () => {
    await render(<ChannelChart channelKey="pace" channel={paceChannel()} width={328} />);

    expect(screen.getByText('최고 페이스')).toBeOnTheScreen();
    expect(screen.getByText('4\'15"')).toBeOnTheScreen();
    expect(screen.getByText('평균 페이스')).toBeOnTheScreen();
    expect(screen.getByText('5\'30"')).toBeOnTheScreen();

    const props = chartProps();
    // 눈금 4'00"~6'00"(30초 간격). 빠를수록 위로 오도록 눈금 범위 안에서 뒤집는다(4 + 6 - v)
    expect(props.yAxisOffset).toBe(4);
    expect(props.maxValue).toBe(2);
    expect(props.data.map((p: { value: number }) => p.value)).toEqual([4, 5.75, 5]);
    expect(props.referenceLine1Position).toBeCloseTo(4.5);
    // 아래(느림)에서 위(빠름)로
    expect(props.yAxisLabelTexts).toEqual(['6\'00"', '5\'30"', '5\'00"', '4\'30"', '4\'00"']);

    await dragToPoint(1);
    expect(screen.getByText('4\'15" /km · 1.0km')).toBeOnTheScreen();
  });

  test('평균이 모든 점보다 느린 페이스여도 평균선이 그래프 안에 있다', async () => {
    // 멈춘 시간까지 넣어 계산한 평균은 그래프의 어느 점보다 느릴 수 있다(실제 글: 평균 34'54", 점은 33분대까지)
    await render(<ChannelChart channelKey="pace" channel={paceChannel({ avg: 7 })} width={328} />);
    const props = chartProps();
    expect(props.referenceLine1Position).toBeGreaterThanOrEqual(props.yAxisOffset);
    expect(props.referenceLine1Position).toBeLessThanOrEqual(props.yAxisOffset + props.maxValue);
    expect(props.yAxisLabelTexts[0]).toBe('7\'00"');
  });

  test.each([1000, 10])(
    '평균(%i W)이 모든 점보다 크거나 작아도 평균선이 그래프 안에 있다',
    async (avg) => {
      const { power } = makePostDetail();
      await render(
        <ChannelChart
          channelKey="power"
          channel={{ ...(power as GraphChannel), avg }}
          width={328}
        />,
      );
      const props = chartProps();
      expect(props.referenceLine1Position).toBe(avg);
      expect(props.referenceLine1Position).toBeGreaterThanOrEqual(props.yAxisOffset);
      expect(props.referenceLine1Position).toBeLessThanOrEqual(props.yAxisOffset + props.maxValue);
    },
  );

  test('고도: 총 상승 고도와 최대 고도를 보여 주고 기준선과 Avg 범례는 없다', async () => {
    const { elevation } = makePostDetail();
    await render(
      <ChannelChart channelKey="elevation" channel={elevation as ElevationChannel} width={328} />,
    );

    expect(screen.getByText('총 상승 고도')).toBeOnTheScreen();
    expect(screen.getByText('2,334 m')).toBeOnTheScreen();
    expect(screen.getByText('최대 고도')).toBeOnTheScreen();
    expect(screen.getByText('75 m')).toBeOnTheScreen();
    expect(screen.queryByText('Avg')).not.toBeOnTheScreen();
    expect(chartProps().showReferenceLine1).toBeFalsy();
  });

  test('avg가 null이면 평균 칸은 -이고 기준선이 없다', async () => {
    const { power } = makePostDetail();
    await render(
      <ChannelChart
        channelKey="power"
        channel={{ ...(power as GraphChannel), avg: null }}
        width={328}
      />,
    );

    expect(screen.getByText('-')).toBeOnTheScreen();
    expect(chartProps().showReferenceLine1).toBeFalsy();
  });

  test('값 범위가 좁은 고도(12~13m)도 세로축 숫자가 겹치지 않고 정수 간격이다', async () => {
    const elevation: ElevationChannel = {
      unit: 'm',
      xAxisUnit: 'sec',
      max: 13,
      total_gain: 1,
      graph: [
        { t: 0, v: 12 },
        { t: 60, v: 12.5 },
        { t: 120, v: 13 },
      ],
    };
    await render(<ChannelChart channelKey="elevation" channel={elevation} width={328} />);

    const labels: string[] = chartProps().yAxisLabelTexts;
    expect(new Set(labels).size).toBe(labels.length);
    labels.forEach((label) => expect(Number.isInteger(Number(label))).toBe(true));
    expect(chartProps().yAxisOffset).toBe(12);
  });

  test('x축 단위가 없으면 말풍선 끝에 구분점이 남지 않는다', async () => {
    const { power } = makePostDetail();
    await render(
      <ChannelChart
        channelKey="power"
        channel={{ ...(power as GraphChannel), xAxisUnit: null }}
        width={328}
      />,
    );

    await dragToPoint(1);
    expect(screen.getByText('120 W')).toBeOnTheScreen();
  });
});
