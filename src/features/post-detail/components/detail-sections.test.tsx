import { render, screen, userEvent } from '@testing-library/react-native';
import { Share } from 'react-native';

import { setupI18n } from '@/shared/i18n';
import { formatDateTimeDot } from '@/shared/lib/date';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import { ActivityChips } from './activity-chips';
import { DetailHeader } from './detail-header';
import { SocialBox } from './social-box';
import { StatGrid } from './stat-grid';

beforeAll(() => setupI18n('ko'));
afterEach(() => jest.restoreAllMocks());

describe('DetailHeader', () => {
  test('닉네임, 작성 시각, 위치를 보여 준다', async () => {
    await render(<DetailHeader post={makePostDetail()} />);
    expect(screen.getByText('제동은옵션')).toBeOnTheScreen();
    expect(screen.getByText(formatDateTimeDot('2025-01-01T14:55:00Z'))).toBeOnTheScreen();
    expect(screen.getByText('경기도 성남시 분당구 삼평동')).toBeOnTheScreen();
  });

  test('작성자가 없으면 닉네임 칸이 비어도 그려진다', async () => {
    await render(<DetailHeader post={makePostDetail({ author: null })} />);
    expect(screen.queryByText('제동은옵션')).not.toBeOnTheScreen();
    expect(screen.getByText('경기도 성남시 분당구 삼평동')).toBeOnTheScreen();
  });
});

describe('SocialBox', () => {
  test('좋아요와 댓글 수를 보여 주고, 누르면 알린다', async () => {
    const user = userEvent.setup();
    const onToggleLike = jest.fn();
    const onOpenComments = jest.fn();
    await render(
      <SocialBox
        post={makePostDetail()}
        onToggleLike={onToggleLike}
        onOpenComments={onOpenComments}
      />,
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
    const base = makePostDetail();
    await render(
      <SocialBox
        post={makePostDetail({ social: { ...base.social!, isLiked: true } })}
        onToggleLike={onToggleLike}
        onOpenComments={jest.fn()}
      />,
    );
    await user.press(screen.getByLabelText('좋아요 취소'));
    expect(onToggleLike).toHaveBeenCalledWith(false);
  });

  test('공유 주소가 있으면 공유한다', async () => {
    const user = userEvent.setup();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const base = makePostDetail();
    await render(
      <SocialBox
        post={makePostDetail({ social: { ...base.social!, url: 'https://tooplay.app/p/1' } })}
        onToggleLike={jest.fn()}
        onOpenComments={jest.fn()}
      />,
    );
    await user.press(screen.getByLabelText('공유하기'));
    expect(share).toHaveBeenCalledWith({ message: 'https://tooplay.app/p/1' });
  });

  test('주소가 없으면 공유 버튼이 없다', async () => {
    const base = makePostDetail();
    await render(
      <SocialBox
        post={makePostDetail({ social: { ...base.social!, url: null } })}
        onToggleLike={jest.fn()}
        onOpenComments={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText('공유하기')).not.toBeOnTheScreen();
  });

  test('social이 없으면 0으로 보여 준다', async () => {
    await render(
      <SocialBox
        post={makePostDetail({ social: null })}
        onToggleLike={jest.fn()}
        onOpenComments={jest.fn()}
      />,
    );
    expect(screen.getAllByText('0')).toHaveLength(2);
  });
});

describe('StatGrid', () => {
  test('이름, 값, 단위를 보여 준다', async () => {
    await render(<StatGrid stats={makePostDetail().stats} />);
    expect(screen.getByText('총 고도')).toBeOnTheScreen();
    expect(screen.getByText('334')).toBeOnTheScreen();
    expect(screen.getByText('m')).toBeOnTheScreen();
    expect(screen.getByText('운동시간')).toBeOnTheScreen();
    expect(screen.getByText('1:12:30')).toBeOnTheScreen();
  });

  test('아는 key는 서버 label과 달라도 앱 문구를 쓴다', async () => {
    await render(
      <StatGrid stats={[{ key: 'moving_time', label: 'SERVER', value: 4350, unit: null }]} />,
    );
    expect(screen.getByText('운동시간')).toBeOnTheScreen();
    expect(screen.queryByText('SERVER')).not.toBeOnTheScreen();
  });

  test('고도 카드는 서버 이름 "고도" 대신 "총 고도"를 보여 준다', async () => {
    await render(<StatGrid stats={makePostDetail().stats} />);
    expect(screen.getByText('총 고도')).toBeOnTheScreen();
    expect(screen.queryByText('고도')).not.toBeOnTheScreen();
  });

  test('모르는 key는 서버가 준 이름을 쓴다', async () => {
    await render(<StatGrid stats={[{ key: 'foo', label: '서버 이름', value: 3, unit: 'x' }]} />);
    expect(screen.getByText('서버 이름')).toBeOnTheScreen();
  });
});

describe('ActivityChips', () => {
  test('종목과 기기 이름을 보여 준다', async () => {
    await render(<ActivityChips type="Cycling" deviceName="Wahoo ELEMNT BOLT" />);
    expect(screen.getByText('Cycle')).toBeOnTheScreen();
    expect(screen.getByText('Wahoo ELEMNT BOLT')).toBeOnTheScreen();
  });

  test('종목도 기기도 없으면 아무것도 그리지 않는다', async () => {
    await render(<ActivityChips type={null} deviceName={null} />);
    expect(screen.toJSON()).toBeNull();
  });
});
