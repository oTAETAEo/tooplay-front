import { render, screen } from '@testing-library/react-native';
import { processColor, StyleSheet } from 'react-native';

import { PageDots } from './page-dots';

/** 마지막 점 자리 아이콘의 칠. react-native-svg는 색을 { type: 0, payload: 숫자 }로 바꿔 넘긴다 */
const lastIconFill = () =>
  screen.getByTestId('dots-last-icon-path', { includeHiddenElements: true }).props.fill;
const svgColor = (color: string) => ({ type: 0, payload: processColor(color) });

/** 점 묶음 안의 점 하나하나의 스타일 */
const dotStyles = () =>
  screen
    .getByTestId('dots')
    .children.map((dot) => (typeof dot === 'string' ? {} : StyleSheet.flatten(dot.props.style)));

describe('PageDots', () => {
  it('한 장 이하면 그리지 않는다', async () => {
    await render(
      <PageDots testID="dots" count={1} index={0} activeColor="red" inactiveColor="gray" />,
    );
    expect(screen.queryByTestId('dots')).toBeNull();
  });

  it('장 수만큼 점을 그리고 지금 장만 다른 색으로 칠한다', async () => {
    await render(
      <PageDots testID="dots" count={3} index={1} activeColor="red" inactiveColor="gray" />,
    );
    expect(dotStyles().map((style) => style.backgroundColor)).toEqual(['gray', 'red', 'gray']);
  });

  it('그림자 색을 주면 점마다 그림자를 깐다', async () => {
    await render(
      <PageDots
        testID="dots"
        count={2}
        index={0}
        activeColor="red"
        inactiveColor="gray"
        shadowColor="black"
      />,
    );
    expect(dotStyles()[0]).toMatchObject({ shadowColor: 'black' });
  });

  it('lastIcon을 주면 마지막 점 자리에 그 아이콘을 지금 장 여부에 맞는 색으로 그린다', async () => {
    const view = await render(
      <PageDots
        testID="dots"
        count={3}
        index={0}
        activeColor="red"
        inactiveColor="gray"
        lastIcon="mapFill"
      />,
    );
    expect(screen.getByTestId('dots').children).toHaveLength(3);
    expect(lastIconFill()).toEqual(svgColor('gray'));

    await view.rerender(
      <PageDots
        testID="dots"
        count={3}
        index={2}
        activeColor="red"
        inactiveColor="gray"
        lastIcon="mapFill"
      />,
    );
    expect(lastIconFill()).toEqual(svgColor('red'));
  });

  it('위치는 쓰는 쪽이 style로 정한다', async () => {
    await render(
      <PageDots
        testID="dots"
        count={2}
        index={0}
        activeColor="red"
        inactiveColor="gray"
        style={{ position: 'absolute', bottom: 12 }}
      />,
    );
    expect(StyleSheet.flatten(screen.getByTestId('dots').props.style)).toMatchObject({
      position: 'absolute',
      bottom: 12,
    });
  });
});
