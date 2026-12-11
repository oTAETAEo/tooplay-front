import { render, screen } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import type { ElevationChannel, GraphChannel } from '../types';
import { ChannelChart } from './channel-chart';

jest.mock('react-native-gifted-charts', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    LineChart: (props: object) => createElement(View, { testID: 'line-chart', ...props }),
  };
});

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
});
