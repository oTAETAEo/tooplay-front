import { render, screen, userEvent } from '@testing-library/react-native';

import { ApiError } from '@/shared/api/client';
import { i18n, setupI18n } from '@/shared/i18n';

import { EmptyView } from './empty-view';
import { ErrorView } from './error-view';
import { LoadingView } from './loading-view';

beforeAll(() => setupI18n('ko'));

describe('LoadingView', () => {
  test('스크린 리더가 "불러오는 중"이라고 읽는 로딩 표시를 보여 준다', async () => {
    await render(<LoadingView />);

    expect(screen.getByLabelText(i18n.t('common.loading'))).toBeOnTheScreen();
  });
});

describe('ErrorView', () => {
  test('에러 코드에 맞는 현재 언어 문구를 보여 준다', async () => {
    await render(
      <ErrorView error={new ApiError(0, 'NETWORK_ERROR', 'GET /posts: network error')} />,
    );

    expect(screen.getByText(i18n.t('errors.NETWORK_ERROR'))).toBeOnTheScreen();
  });

  test('"다시 시도"를 누르면 onRetry를 부른다', async () => {
    const onRetry = jest.fn();
    await render(<ErrorView error={new Error('boom')} onRetry={onRetry} />);

    await userEvent.setup().press(screen.getByRole('button', { name: i18n.t('common.retry') }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('actionLabel을 주면 버튼 이름으로 쓴다', async () => {
    const onRetry = jest.fn();
    await render(<ErrorView error={new Error('boom')} onRetry={onRetry} actionLabel="돌아가기" />);

    await userEvent.setup().press(screen.getByRole('button', { name: '돌아가기' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('onRetry가 없으면 버튼을 그리지 않는다', async () => {
    await render(<ErrorView error={new Error('boom')} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('EmptyView', () => {
  test('제목과 설명을 보여 주고, 버튼을 누르면 onPress를 부른다', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyView
        title="아직 글이 없어요"
        description="첫 운동을 기록해 보세요"
        action={{ label: '글쓰기', onPress }}
      />,
    );

    expect(screen.getByText('아직 글이 없어요')).toBeOnTheScreen();
    expect(screen.getByText('첫 운동을 기록해 보세요')).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('button', { name: '글쓰기' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('설명과 버튼은 넘기지 않으면 그리지 않는다', async () => {
    await render(<EmptyView title="비어 있어요" />);

    expect(screen.getByText('비어 있어요')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
