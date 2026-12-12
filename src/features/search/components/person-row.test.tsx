import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import type { SearchUser } from '../types';
import { PersonRow } from './person-row';

const user: SearchUser = {
  userId: 7,
  nickName: '이레',
  profileImage: null,
  statusMsg: '최이레',
  followStatus: 'FOLLOWING',
};

beforeAll(() => setupI18n('ko'));

describe('PersonRow', () => {
  it('상태 메시지와 관계를 · 로 잇는다', async () => {
    await render(<PersonRow user={user} onPress={jest.fn()} />);

    expect(screen.getByText('최이레 · 팔로잉')).toBeOnTheScreen();
  });

  it('상태 메시지가 없고 관계도 없으면 둘째 줄을 그리지 않는다', async () => {
    await render(
      <PersonRow user={{ ...user, statusMsg: null, followStatus: 'NONE' }} onPress={jest.fn()} />,
    );

    expect(screen.getByText('이레')).toBeOnTheScreen();
    expect(screen.queryByText(/·/)).toBeNull();
    expect(screen.queryByText('팔로잉')).toBeNull();
  });

  it('X를 누르면 onRemove만, 줄을 누르면 onPress만 부른다', async () => {
    const onPress = jest.fn();
    const onRemove = jest.fn();
    const events = userEvent.setup();
    await render(<PersonRow user={user} onPress={onPress} onRemove={onRemove} />);

    await events.press(screen.getByRole('button', { name: '검색 기록 지우기' }));
    expect(onRemove).toHaveBeenCalledWith(user);
    expect(onPress).not.toHaveBeenCalled();

    await events.press(screen.getByRole('button', { name: '이레' }));
    expect(onPress).toHaveBeenCalledWith(user);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
