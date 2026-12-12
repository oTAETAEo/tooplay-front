import { render, screen } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import { ActivityChips } from './activity-chips';
import { StatGrid } from './stat-grid';

beforeAll(() => setupI18n('ko'));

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
