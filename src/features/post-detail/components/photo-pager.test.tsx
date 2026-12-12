import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { DetailMedia } from '../types';
import { PhotoPager } from './photo-pager';

const photo = (url: string): DetailMedia => ({
  type: 'PHOTO',
  url,
  thumbnail_url: null,
  order: null,
});

describe('PhotoPager', () => {
  it('사진이 한 장이면 점을 그리지 않는다', async () => {
    await render(<PhotoPager images={[photo('a')]} width={360} height={300} />);
    expect(screen.queryByTestId('photo-dots')).toBeNull();
  });

  it('점은 사진 위에 겹쳐 그려 영역 높이를 늘리지 않는다', async () => {
    await render(<PhotoPager images={[photo('a'), photo('b')]} width={360} height={300} />);
    const style = StyleSheet.flatten(screen.getByTestId('photo-dots').props.style);
    expect(style.position).toBe('absolute');
    expect(StyleSheet.flatten(screen.getByTestId('photo-pager').props.style)).toMatchObject({
      height: 300,
    });
  });

  it('지금 장의 동영상만 소리 없이 재생하고, 보이지 않으면 멈춘다', async () => {
    const players: { source: unknown; muted: boolean; play: jest.Mock; pause: jest.Mock }[] =
      jest.requireMock('expo-video').__players;
    players.splice(0);
    const video = (url: string): DetailMedia => ({
      type: 'VIDEO',
      url,
      thumbnail_url: null,
      order: null,
    });
    const images = [video('a.mp4'), video('b.mp4')];
    const view = await render(<PhotoPager images={images} width={360} height={300} active />);

    const [first, second] = players;
    expect(first?.source).toBe('a.mp4');
    expect(first?.muted).toBe(true);
    expect(first?.play).toHaveBeenCalled();
    // 옆 장은 플레이어만 만들어 두고 재생하지 않는다
    expect(second?.source).toBe('b.mp4');
    expect(second?.play).not.toHaveBeenCalled();

    await view.rerender(<PhotoPager images={images} width={360} height={300} active={false} />);
    expect(first?.pause).toHaveBeenCalled();
  });
});
