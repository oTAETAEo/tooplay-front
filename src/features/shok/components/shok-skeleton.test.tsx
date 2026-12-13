import { render, screen } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { BOTTOM } from './shok-item';
import { ShokSkeleton } from './shok-skeleton';

beforeAll(() => setupI18n('ko'));

describe('ShokSkeleton', () => {
  test('화면 낭독기에는 뼈대 묶음이 "불러오는 중" 진행 표시 하나로 읽힌다', async () => {
    await render(<ShokSkeleton />);

    const skeleton = screen.getByTestId('shok-skeleton');
    expect(skeleton).toHaveAccessibleName('불러오는 중');
    expect(skeleton).toHaveProp('accessibilityRole', 'progressbar');
  });

  test('글자와 버튼 뼈대를 실제 글과 같은 높이에 두고, 아래 안전 영역만큼 더 올린다', async () => {
    await render(<ShokSkeleton bottomInset={34} />);

    expect(screen.getByTestId('shok-skeleton-overlay')).toHaveStyle({ bottom: BOTTOM + 34 });
  });
});
