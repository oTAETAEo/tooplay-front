import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { InlineVideo } from './inline-video';

type FakePlayer = {
  source: unknown;
  muted: boolean;
  loop: boolean;
  play: jest.Mock;
  pause: jest.Mock;
};
const players: FakePlayer[] = jest.requireMock('expo-video').__players;

const VIDEO = { url: 'https://cdn.test/ride.mp4', thumbnailUrl: 'https://cdn.test/ride-thumb.jpg' };

const noop = () => undefined;

beforeAll(() => setupI18n('ko'));
beforeEach(() => players.splice(0));

describe('InlineVideo', () => {
  test('소리를 끈 채 반복 재생하는 플레이어를 만들고, 보이는 동안만 재생한다', async () => {
    const view = await render(<InlineVideo {...VIDEO} preload active muted onToggleMuted={noop} />);

    expect(players).toHaveLength(1);
    const player = players[0]!;
    expect(player.source).toBe(VIDEO.url);
    expect(player.loop).toBe(true);
    expect(player.muted).toBe(true);
    expect(player.play).toHaveBeenCalled();

    await view.rerender(
      <InlineVideo {...VIDEO} preload active={false} muted onToggleMuted={noop} />,
    );
    expect(player.pause).toHaveBeenCalled();
  });

  test('소리 버튼을 누르면 onToggleMuted를 부르고, muted가 바뀌면 플레이어 소리를 바꾼다', async () => {
    const onToggleMuted = jest.fn();
    const view = await render(
      <InlineVideo {...VIDEO} preload active muted onToggleMuted={onToggleMuted} />,
    );

    await userEvent.setup().press(screen.getByRole('button', { name: '소리 켜기' }));
    expect(onToggleMuted).toHaveBeenCalledTimes(1);

    await view.rerender(
      <InlineVideo {...VIDEO} preload active muted={false} onToggleMuted={onToggleMuted} />,
    );
    expect(players[0]!.muted).toBe(false);
    expect(screen.getByRole('button', { name: '소리 끄기' })).toBeOnTheScreen();
  });

  test('영상을 누르면 멈추고 다시 누르면 이어서 틀고, 다른 장으로 넘어갔다 돌아오면 다시 재생한다', async () => {
    const user = userEvent.setup();
    const view = await render(<InlineVideo {...VIDEO} preload active muted onToggleMuted={noop} />);
    const player = players[0]!;
    player.play.mockClear();

    await user.press(screen.getByRole('button', { name: '일시 정지' }));
    expect(player.pause).toHaveBeenCalled();
    expect(player.play).not.toHaveBeenCalled();

    await user.press(screen.getByRole('button', { name: '재생' }));
    expect(player.play).toHaveBeenCalledTimes(1);

    await user.press(screen.getByRole('button', { name: '일시 정지' }));
    await view.rerender(
      <InlineVideo {...VIDEO} preload active={false} muted onToggleMuted={noop} />,
    );
    player.play.mockClear();
    await view.rerender(<InlineVideo {...VIDEO} preload active muted onToggleMuted={noop} />);
    expect(player.play).toHaveBeenCalledTimes(1);
  });

  test('썸네일은 플레이어를 만들고 지워도, 첫 장면이 나와도 그대로 두어 다시 그리지 않는다(흰 깜빡임 방지)', async () => {
    const view = await render(
      <InlineVideo {...VIDEO} preload={false} active={false} muted onToggleMuted={noop} />,
    );
    const thumbnail = screen.getByTestId('inline-video-thumbnail');
    // 미리 받지 않는 영상은 플레이어 없이 썸네일과 재생 표시만 그린다
    expect(players).toHaveLength(0);
    expect(screen.queryByTestId('video-view')).toBeNull();

    await view.rerender(
      <InlineVideo {...VIDEO} preload active={false} muted onToggleMuted={noop} />,
    );
    expect(players).toHaveLength(1);
    expect(screen.getByTestId('inline-video-thumbnail')).toBe(thumbnail);

    await act(async () => fireEvent(screen.getByTestId('video-view'), 'firstFrameRender'));
    expect(screen.getByTestId('inline-video-thumbnail')).toBe(thumbnail);

    await view.rerender(
      <InlineVideo {...VIDEO} preload={false} active={false} muted onToggleMuted={noop} />,
    );
    expect(screen.queryByTestId('video-view')).toBeNull();
    expect(screen.getByTestId('inline-video-thumbnail')).toBe(thumbnail);
  });
});
