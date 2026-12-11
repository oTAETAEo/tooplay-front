import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';
import { formatRelativeTime } from '@/shared/lib/date';

import { makeComment } from '../test-utils/comment-fixture';
import { CommentItem } from './comment-item';

beforeAll(() => setupI18n('ko'));

describe('CommentItem', () => {
  test('닉네임, 상대 시간, 내용을 보여 준다', async () => {
    const comment = makeComment();
    await render(<CommentItem comment={comment} onLongPress={jest.fn()} />);

    expect(screen.getByText('라이더')).toBeOnTheScreen();
    expect(screen.getByText(formatRelativeTime(comment.createdAt))).toBeOnTheScreen();
    expect(screen.getByText('오늘도 멋진 라이딩이네요')).toBeOnTheScreen();
  });

  test('작성자가 없으면(탈퇴) "알 수 없음"으로 보여 준다', async () => {
    await render(<CommentItem comment={makeComment({ author: null })} onLongPress={jest.fn()} />);

    expect(screen.getByText('알 수 없음')).toBeOnTheScreen();
  });

  test('길게 누르면 그 댓글로 onLongPress를 부른다', async () => {
    const comment = makeComment();
    const onLongPress = jest.fn();
    await render(<CommentItem comment={comment} onLongPress={onLongPress} />);

    await userEvent.longPress(screen.getByText('오늘도 멋진 라이딩이네요'));

    expect(onLongPress).toHaveBeenCalledWith(comment);
  });
});
