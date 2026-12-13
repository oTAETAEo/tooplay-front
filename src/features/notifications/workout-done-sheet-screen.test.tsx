import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { WorkoutDoneSheetScreen } from './workout-done-sheet-screen';

beforeAll(() => setupI18n('ko'));

describe('WorkoutDoneSheetScreen', () => {
  test('제목, 안내, 나중에와 기록보기 버튼이 보인다', async () => {
    await render(<WorkoutDoneSheetScreen onView={jest.fn()} onClose={jest.fn()} />);

    expect(screen.getByText('운동 기록 등록 완료')).toBeOnTheScreen();
    expect(screen.getByText(/지금 바로 운동 기록을 확인할 수 있어요/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '나중에' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '기록보기' })).toBeOnTheScreen();
  });

  test('기록보기는 onView를 부르고 시트를 내린다', async () => {
    const onView = jest.fn();
    const onClose = jest.fn();
    await render(<WorkoutDoneSheetScreen onView={onView} onClose={onClose} />);

    await userEvent.press(screen.getByRole('button', { name: '기록보기' }));

    expect(onView).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('나중에는 시트만 내린다', async () => {
    const onView = jest.fn();
    const onClose = jest.fn();
    await render(<WorkoutDoneSheetScreen onView={onView} onClose={onClose} />);

    await userEvent.press(screen.getByRole('button', { name: '나중에' }));

    expect(onView).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
