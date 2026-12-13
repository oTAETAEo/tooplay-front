import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { createRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { setupI18n } from '@/shared/i18n';
import { ColorSchemeOverride, colors } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { DetailSheet, type DetailSheetHandle } from './detail-sheet';

const SNAP_POINTS: [number, number, number] = [59, 371, 812];
const sheetTop = { value: 503 } as SharedValue<number>;
/** 아래 상태의 시트 윗변(화면 874 - 아래 높이 63) */
const PEEK_TOP = 811;

beforeAll(() => setupI18n('ko'));

function renderSheet(
  props: { locked?: boolean; onIndexChange?: jest.Mock; sheetTop?: SharedValue<number> } = {},
) {
  return render(
    <DetailSheet
      snapPoints={SNAP_POINTS}
      sheetTop={props.sheetTop ?? sheetTop}
      peekTop={PEEK_TOP}
      onIndexChange={props.onIndexChange ?? jest.fn()}
      locked={props.locked ?? false}
    >
      <AppText>본문</AppText>
    </DetailSheet>,
  );
}

describe('DetailSheet', () => {
  test('중간 높이로 열고, 끌어서 닫히지 않는다', async () => {
    await renderSheet();
    const sheet = screen.getByTestId('bottom-sheet');

    expect(sheet).toHaveProp('index', 1);
    expect(sheet).toHaveProp('snapPoints', SNAP_POINTS);
    expect(sheet).toHaveProp('enablePanDownToClose', false);
    expect(sheet).toHaveProp('animatedPosition', sheetTop);
    expect(screen.getByText('본문')).toBeOnTheScreen();
  });

  test('열 때 아래에서 밀려 올라오지 않고 중간 높이에 바로 놓인다', async () => {
    await renderSheet();
    // 기본값(true)이면 시트가 화면 아래에서 올라오며 사진·지도도 함께 움직인다
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('animateOnMount', false);
  });

  test('잠그면 본문 스크롤만 막고, 시트 끌기 설정은 바꾸지 않는다', async () => {
    const { rerender } = await renderSheet();
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', true);

    await rerender(
      <DetailSheet
        snapPoints={SNAP_POINTS}
        sheetTop={sheetTop}
        peekTop={PEEK_TOP}
        onIndexChange={jest.fn()}
        locked
      >
        <AppText>본문</AppText>
      </DetailSheet>,
    );
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', false);
    // 이 설정이 바뀌면 gorhom이 본문 손짓을 새로 만들며 본문을 다시 그려, 끄던 그래프가 손 뗌을 놓친다
    expect(screen.getByTestId('bottom-sheet').props.enableContentPanningGesture).toBeUndefined();
  });

  test('옆으로 먼저 움직인 손짓(그래프 값 보기)은 시트가 받지 않는다', async () => {
    await renderSheet();
    // 그래프가 값 보기를 시작하는 가로 거리(chart-pointer의 DRAG_START)와 같다
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('failOffsetX', [-6, 6]);
  });

  test('Android에서 위아래 끌기가 실패하지 않게 위아래 시작 거리도 함께 둔다', async () => {
    await renderSheet();
    // gesture-handler는 Android에서 failOffsetX만 두면 곧게 위아래로 끌어도 시트 손짓을 실패로 끝낸다
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('activeOffsetY', [-6, 6]);
  });

  test('아래 상태에서 손잡이를 누르면 중간으로 올라오고 onIndexChange(1)을 부른다', async () => {
    const user = userEvent.setup();
    const onIndexChange = jest.fn();
    await renderSheet({ onIndexChange });
    expect(screen.queryByRole('button', { name: '기록 보기' })).toBeNull();

    await fireEvent(screen.getByTestId('bottom-sheet'), 'change', 0);
    expect(onIndexChange).toHaveBeenLastCalledWith(0);

    await user.press(screen.getByRole('button', { name: '기록 보기' }));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    expect(screen.queryByRole('button', { name: '기록 보기' })).toBeNull();
  });

  test('아래 상태에서는 본문을 감춰 손잡이만 보인다', async () => {
    await renderSheet({ sheetTop: { value: PEEK_TOP } as SharedValue<number> });
    expect(screen.getByTestId('detail-body')).toHaveStyle({ opacity: 0 });
  });

  test('아래 상태로 멈추면 감춘 본문은 눌리지 않고 화면 읽기에서도 빠진다', async () => {
    await renderSheet();
    const body = () => screen.getByTestId('detail-body', { includeHiddenElements: true });
    expect(body()).toHaveProp('pointerEvents', 'auto');
    expect(body()).toHaveProp('accessibilityElementsHidden', false);

    await fireEvent(screen.getByTestId('bottom-sheet'), 'change', 0);
    expect(body()).toHaveProp('pointerEvents', 'none');
    expect(body()).toHaveProp('accessibilityElementsHidden', true);
    expect(body()).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    expect(screen.queryByText('본문')).toBeNull();

    await fireEvent(screen.getByTestId('bottom-sheet'), 'change', 1);
    expect(body()).toHaveProp('pointerEvents', 'auto');
    expect(screen.getByText('본문')).toBeOnTheScreen();
  });

  test('시트는 떠 있는 면 색이라, 아래 상태에서 사진 뒤 바탕(background)과 구분된다', async () => {
    // 라이트는 surface와 surfaceElevated가 같은 흰색이라 다크에서 본다(다크는 바탕과 surface가 같다)
    await render(
      <ColorSchemeOverride scheme="dark">
        <DetailSheet
          snapPoints={SNAP_POINTS}
          sheetTop={sheetTop}
          peekTop={PEEK_TOP}
          onIndexChange={jest.fn()}
          locked={false}
        >
          <AppText>본문</AppText>
        </DetailSheet>
      </ColorSchemeOverride>,
    );
    expect(screen.getByTestId('bottom-sheet').props.backgroundStyle).toMatchObject({
      backgroundColor: colors.dark.surfaceElevated,
    });
  });

  test('ref의 raise()로 중간 높이까지 올리고 onIndexChange(1)을 부른다', async () => {
    const ref = createRef<DetailSheetHandle>();
    const onIndexChange = jest.fn();
    await render(
      <DetailSheet
        ref={ref}
        snapPoints={SNAP_POINTS}
        sheetTop={sheetTop}
        peekTop={PEEK_TOP}
        onIndexChange={onIndexChange}
        locked={false}
      >
        <AppText>본문</AppText>
      </DetailSheet>,
    );
    await fireEvent(screen.getByTestId('bottom-sheet'), 'change', 0);

    await act(() => ref.current?.raise());
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });

  test('중간 높이에서는 본문이 다 보인다', async () => {
    await renderSheet();
    expect(screen.getByTestId('detail-body')).toHaveStyle({ opacity: 1 });
  });
});
