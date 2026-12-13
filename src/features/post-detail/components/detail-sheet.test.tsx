import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { SharedValue } from 'react-native-reanimated';

import { setupI18n } from '@/shared/i18n';
import { AppText } from '@/shared/ui';

import { DetailSheet } from './detail-sheet';

const SNAP_POINTS: [number, number, number] = [59, 371, 812];
const sheetTop = { value: 503 } as SharedValue<number>;

beforeAll(() => setupI18n('ko'));

function renderSheet(props: { locked?: boolean; onIndexChange?: jest.Mock } = {}) {
  return render(
    <DetailSheet
      snapPoints={SNAP_POINTS}
      sheetTop={sheetTop}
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

  test('잠그면 끌기와 스크롤을 막는다', async () => {
    const { rerender } = await renderSheet();
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('enableContentPanningGesture', true);
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', true);

    await rerender(
      <DetailSheet snapPoints={SNAP_POINTS} sheetTop={sheetTop} onIndexChange={jest.fn()} locked>
        <AppText>본문</AppText>
      </DetailSheet>,
    );
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('enableContentPanningGesture', false);
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', false);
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
});
