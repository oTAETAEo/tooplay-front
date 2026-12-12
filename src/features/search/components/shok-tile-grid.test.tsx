import { render, screen, userEvent } from '@testing-library/react-native';

import type { ShokTile } from '@/shared/api/shok-tiles';
import { setupI18n } from '@/shared/i18n';

import { ShokTileGrid } from './shok-tile-grid';

function tile(postId: number, type: 'PHOTO' | 'VIDEO', viewCount: number | null): ShokTile {
  return {
    postId,
    viewCount,
    previewMedia: { mediaId: postId, type, previewUrl: 'https://img/x.jpg', videoUrl: null },
  };
}

beforeAll(() => setupI18n('ko'));

function renderGrid(tiles: ShokTile[], onPressTile = jest.fn()) {
  return render(
    <ShokTileGrid
      tiles={tiles}
      onPressTile={onPressTile}
      onEndReached={jest.fn()}
      footerLoading={false}
    />,
  );
}

describe('ShokTileGrid', () => {
  it('동영상 칸에는 줄인 조회수를 보인다', async () => {
    await renderGrid([tile(1, 'VIDEO', 4_050_000)]);

    expect(screen.getByText('405만')).toBeOnTheScreen();
  });

  it('사진 칸에는 조회수를 보이지 않는다', async () => {
    await renderGrid([tile(2, 'PHOTO', 4_050_000)]);

    expect(screen.getByTestId('shok-tile-2')).toBeOnTheScreen();
    expect(screen.queryByText('405만')).toBeNull();
  });

  it('조회수가 보이는 칸은 접근성 이름에도 조회수를 넣는다', async () => {
    await renderGrid([tile(1, 'VIDEO', 4_050_000), tile(2, 'PHOTO', 10)]);

    expect(screen.getByTestId('shok-tile-1').props.accessibilityLabel).toBe(
      '쇽 보기, 조회수 405만',
    );
    expect(screen.getByTestId('shok-tile-2').props.accessibilityLabel).toBe('쇽 보기');
  });

  it('칸을 누르면 postId로 onPressTile을 부른다', async () => {
    const onPressTile = jest.fn();
    await renderGrid([tile(1, 'VIDEO', 10), tile(2, 'PHOTO', null)], onPressTile);

    await userEvent.setup().press(screen.getByTestId('shok-tile-2'));

    expect(onPressTile).toHaveBeenCalledWith(2);
  });
});
