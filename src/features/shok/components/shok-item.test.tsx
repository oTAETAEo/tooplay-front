import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { setupI18n } from '@/shared/i18n';
import { TabPagerContext, type TabPagerControl } from '@/shared/ui/tab-pager-swipe';

import { makeShokPost } from '../test-utils/shok-fixture';
import { ShokItem } from './shok-item';

beforeAll(() => setupI18n('ko'));
beforeEach(() => jest.clearAllMocks());

/**
 * 그린 제스처를 남겨 둔다. jest.setup.ts의 GestureDetector 목은 자식만 그려 제스처가 네이티브에 붙지 않으니
 * 받은 gesture의 콜백을 직접 부른다(post-item.test.tsx와 같은 방법)
 */
type RecordedGesture = {
  config: { testId?: string; enabled?: boolean };
  handlers: Partial<
    Record<'onBegin' | 'onUpdate' | 'onEnd', (event: never, success: boolean) => void>
  >;
};
type DetectorProps = { gesture: RecordedGesture; children: ReactNode };

function spyAuthorSwipe() {
  const gestures: RecordedGesture[] = [];
  const handler = jest.requireMock<{ GestureDetector: (props: DetectorProps) => ReactNode }>(
    'react-native-gesture-handler',
  );
  jest.spyOn(handler, 'GestureDetector').mockImplementation(({ gesture, children }) => {
    gestures.push(gesture);
    return children;
  });
  // 그릴 때마다 새로 만드니 마지막 것을 본다
  return () => gestures.filter((gesture) => gesture.config.testId === 'shok-author-swipe').at(-1);
}

const event = (translationX: number) => ({ translationX, velocityX: 0, translationY: 0 }) as never;

function item() {
  return (
    <ShokItem
      post={makeShokPost()}
      width={360}
      height={700}
      active
      preload
      canFollow
      dotsTop={50}
      topInset={47}
      onToggleLike={jest.fn()}
      onToggleFollow={jest.fn()}
      onOpen={jest.fn()}
      onAuthorPress={jest.fn()}
    />
  );
}

describe('ShokItem 탭 넘기기', () => {
  test('작성자 줄을 끌면 사진 대신 아래 탭이 손가락을 따라 넘어간다', async () => {
    const swipe = spyAuthorSwipe();
    const pager: TabPagerControl = {
      activeOffsetX: [-15, 15],
      begin: jest.fn(),
      update: jest.fn(),
      end: jest.fn(),
    };
    await render(<TabPagerContext.Provider value={pager}>{item()}</TabPagerContext.Provider>);

    expect(screen.getByText('제동은옵션')).toBeOnTheScreen();
    expect(swipe()?.config.enabled).toBe(true);
    swipe()?.handlers.onBegin?.(event(0), true);
    swipe()?.handlers.onUpdate?.(event(-80), true);
    swipe()?.handlers.onEnd?.(event(-150), true);

    expect(pager.begin).toHaveBeenCalled();
    expect(pager.update).toHaveBeenCalledWith(-80);
    expect(pager.end).toHaveBeenCalledWith(-150, 0);
  });

  test('탭 위에 쌓은 이어 보기에서는 넘길 탭이 없어 끄지 않는다', async () => {
    const swipe = spyAuthorSwipe();
    await render(item());

    expect(swipe()?.config.enabled).toBe(false);
  });
});
