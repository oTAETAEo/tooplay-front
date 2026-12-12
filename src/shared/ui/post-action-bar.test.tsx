import { render, screen, userEvent } from '@testing-library/react-native';
import { Share } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import { PostActionBar } from './post-action-bar';

beforeAll(() => setupI18n('ko'));
afterEach(() => jest.restoreAllMocks());

const base = {
  liked: false,
  likeCount: 170,
  commentCount: 15,
  shareUrl: null,
  onToggleLike: jest.fn(),
  onOpenComments: jest.fn(),
};

describe('PostActionBar', () => {
  test('좋아요와 댓글 수를 보여 주고, 누르면 알린다', async () => {
    const user = userEvent.setup();
    const onToggleLike = jest.fn();
    const onOpenComments = jest.fn();
    await render(
      <PostActionBar {...base} onToggleLike={onToggleLike} onOpenComments={onOpenComments} />,
    );
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(screen.getByText('15')).toBeOnTheScreen();

    await user.press(screen.getByLabelText('좋아요'));
    expect(onToggleLike).toHaveBeenCalledWith(true);
    await user.press(screen.getByLabelText('댓글'));
    expect(onOpenComments).toHaveBeenCalledTimes(1);
  });

  test('이미 좋아요한 글은 취소를 알린다', async () => {
    const user = userEvent.setup();
    const onToggleLike = jest.fn();
    await render(<PostActionBar {...base} liked onToggleLike={onToggleLike} />);
    await user.press(screen.getByLabelText('좋아요 취소'));
    expect(onToggleLike).toHaveBeenCalledWith(false);
  });

  test('공유 주소가 있으면 공유한다', async () => {
    const user = userEvent.setup();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(<PostActionBar {...base} shareUrl="https://tooplay.app/p/1" />);
    await user.press(screen.getByLabelText('공유하기'));
    expect(share).toHaveBeenCalledWith({ message: 'https://tooplay.app/p/1' });
  });

  test('주소가 없으면 공유 버튼이 없다', async () => {
    await render(<PostActionBar {...base} />);
    expect(screen.queryByLabelText('공유하기')).not.toBeOnTheScreen();
  });
});
