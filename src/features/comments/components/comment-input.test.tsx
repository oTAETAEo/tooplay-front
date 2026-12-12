import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { CommentInput } from './comment-input';

beforeAll(() => setupI18n('ko'));

async function renderInput(value: string, { submitting = false, onSubmit = jest.fn() } = {}) {
  await render(
    <CommentInput
      value={value}
      onChangeText={jest.fn()}
      onSubmit={onSubmit}
      submitting={submitting}
      placeholder="라이더님에게 댓글 추가"
      avatarUrl={null}
    />,
  );
  return { onSubmit };
}

describe('CommentInput', () => {
  test.each(['', '   '])('내용이 비었거나 공백뿐이면(%j) 게시가 눌리지 않는다', async (value) => {
    const { onSubmit } = await renderInput(value);

    const button = screen.getByRole('button', { name: '게시' });
    expect(button).toBeDisabled();
    await userEvent.press(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('내용이 있으면 게시를 눌러 보낸다', async () => {
    const { onSubmit } = await renderInput('안녕');

    await userEvent.press(screen.getByRole('button', { name: '게시' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('보내는 중이면 게시가 눌리지 않는다', async () => {
    await renderInput('안녕', { submitting: true });

    expect(screen.getByRole('button', { name: '게시' })).toBeDisabled();
  });

  test('500자에서 더 입력되지 않는다', async () => {
    await renderInput('');

    expect(screen.getByPlaceholderText('라이더님에게 댓글 추가').props.maxLength).toBe(500);
  });

  test('줄 높이를 고정해 이모지가 들어가도 글이 위로 밀리지 않는다', async () => {
    await renderInput('안녕😮');

    expect(screen.getByPlaceholderText('라이더님에게 댓글 추가')).toHaveStyle({ lineHeight: 20 });
  });
});
