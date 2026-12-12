import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';
import { formatDateTimeDot } from '@/shared/lib/date';

import { PostAuthorRow } from './post-author-row';

beforeAll(() => setupI18n('ko'));

describe('PostAuthorRow', () => {
  test('닉네임, 작성 시각, 위치, 더 보기 버튼을 보여 준다', async () => {
    await render(
      <PostAuthorRow
        nickname="제동은옵션"
        createdAt="2025-01-01T14:55:00Z"
        address="경기도 성남시 분당구 삼평동"
      />,
    );
    expect(screen.getByText('제동은옵션')).toBeOnTheScreen();
    expect(screen.getByText(formatDateTimeDot('2025-01-01T14:55:00Z'))).toBeOnTheScreen();
    expect(screen.getByText('경기도 성남시 분당구 삼평동')).toBeOnTheScreen();
    expect(screen.getByLabelText('더 보기 메뉴')).toBeOnTheScreen();
  });

  test('작성자가 없으면 닉네임 칸이 비어도 그려진다', async () => {
    await render(
      <PostAuthorRow nickname={null} createdAt="2025-01-01T14:55:00Z" address="삼평동" />,
    );
    expect(screen.getByText('삼평동')).toBeOnTheScreen();
  });

  test('위치가 없으면 위치 줄을 뺀다', async () => {
    await render(<PostAuthorRow nickname="a" createdAt="2025-01-01T14:55:00Z" address={null} />);
    expect(screen.getByText(formatDateTimeDot('2025-01-01T14:55:00Z'))).toBeOnTheScreen();
    expect(screen.queryByText('삼평동')).not.toBeOnTheScreen();
  });

  test('주소가 없고 addressFallback이 있으면 그 글을 위치 줄에 보인다', async () => {
    await render(
      <PostAuthorRow
        nickname="a"
        createdAt="2025-01-01T14:55:00Z"
        address={null}
        addressFallback="알 수 없음"
      />,
    );
    expect(screen.getByText('알 수 없음')).toBeOnTheScreen();
  });

  test('주소가 있으면 addressFallback 대신 주소를 보인다', async () => {
    await render(
      <PostAuthorRow
        nickname="a"
        createdAt="2025-01-01T14:55:00Z"
        address="삼평동"
        addressFallback="알 수 없음"
      />,
    );
    expect(screen.getByText('삼평동')).toBeOnTheScreen();
    expect(screen.queryByText('알 수 없음')).not.toBeOnTheScreen();
  });

  test('onAuthorPress가 있으면 사진과 닉네임을 눌러 프로필을 연다', async () => {
    const onAuthorPress = jest.fn();
    await render(
      <PostAuthorRow nickname="a" createdAt="2025-01-01T14:55:00Z" onAuthorPress={onAuthorPress} />,
    );
    await userEvent.setup().press(screen.getByLabelText('a 프로필 보기'));
    expect(onAuthorPress).toHaveBeenCalledTimes(1);
  });

  test('onAuthorPress가 없으면 작성자를 누를 수 없다', async () => {
    await render(<PostAuthorRow nickname="a" createdAt="2025-01-01T14:55:00Z" />);
    expect(screen.queryByLabelText('a 프로필 보기')).not.toBeOnTheScreen();
  });
});
