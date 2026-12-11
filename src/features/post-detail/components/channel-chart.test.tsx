import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import type { ElevationChannel, GraphChannel } from '../types';
import { ChannelChart } from './channel-chart';

beforeAll(() => setupI18n('ko'));

function chartProps() {
  return screen.getByTestId('line-chart').props;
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
    expect(props.pointerConfig.activatePointersOnLongPress).toBe(true);
    expect(props.pointerConfig.activatePointersDelay).toBe(200);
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
    // 그래프 폭 = 328 - 2 × (12 + 1) - 36 = 266, 점 5개 → 점 간격 66.5
    const graph = [0, 1000, 2000, 3000, 4000].map((t) => ({ t, v: 10 }));
    await render(
      <ChannelChart
        channelKey="speed"
        channel={{ unit: 'km/h', xAxisUnit: 'm', avg: 10, max: 10, graph }}
        width={328}
      />,
    );
    const spacing = 266 / 4;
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

    const label = chartProps().pointerConfig.pointerLabelComponent([{ value: 596 }], [], 3);
    await render(label);
    expect(screen.getByText('596 W · 3분')).toBeOnTheScreen();
  });

  test('페이스: 최고와 평균을 분 초로 보여 주고 데이터를 뒤집어 넣는다', async () => {
    await render(<ChannelChart channelKey="pace" channel={paceChannel()} width={328} />);

    expect(screen.getByText('최고 페이스')).toBeOnTheScreen();
    expect(screen.getByText('4\'15"')).toBeOnTheScreen();
    expect(screen.getByText('평균 페이스')).toBeOnTheScreen();
    expect(screen.getByText('5\'30"')).toBeOnTheScreen();

    const props = chartProps();
    // min 4.25, max 6 → 뒤집은 값 = 10.25 - v
    expect(props.data.map((p: { value: number }) => p.value)).toEqual([4.25, 6, 5.25]);
    expect(props.referenceLine1Position).toBeCloseTo(4.75);

    const label = props.pointerConfig.pointerLabelComponent([{ value: 6 }], [], 1);
    await render(label);
    expect(screen.getByText('4\'15" /km · 1.0km')).toBeOnTheScreen();
  });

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

    const label = chartProps().pointerConfig.pointerLabelComponent([], [], 1);
    await render(label);
    expect(screen.getByText('120 W')).toBeOnTheScreen();
  });
});
