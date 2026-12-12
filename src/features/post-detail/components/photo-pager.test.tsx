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
});
