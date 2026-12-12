import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { OptionSheetScreen } from './option-sheet-screen';

const mockDismissTo = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ dismissTo: mockDismissTo }) }));

beforeAll(() => setupI18n('ko'));
beforeEach(() => mockDismissTo.mockClear());

describe('OptionSheetScreen', () => {
  test('운동 활동 공개 범위: 네 선택지와 설명, 지금 값이 골라져 있다', async () => {
    await render(
      <OptionSheetScreen option="activityScope" value="FOLLOWER" returnTo="/profile-setup" />,
    );

    expect(screen.getByRole('header', { name: '운동 활동 공개 범위' })).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /팔로워만/ })).toBeSelected();
    expect(
      screen.getByText('당신의 팔로워만 활동의 세부 정보를 볼 수 있습니다.'),
    ).toBeOnTheScreen();
  });

  test('GPS 숨김범위: 다섯 반경', async () => {
    await render(
      <OptionSheetScreen option="gpsHideRangeStart" value="NONE" returnTo="/profile-setup" />,
    );

    expect(screen.getByRole('header', { name: 'GPS 숨김범위' })).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '숨김안함' })).toBeSelected();
  });

  test('고르고 "선택완료"를 누르면 프로필 화면으로 값을 들고 돌아간다', async () => {
    await render(
      <OptionSheetScreen option="profileScope" value="PUBLIC" returnTo="/profile-setup" />,
    );
    const user = userEvent.setup();

    await user.press(screen.getByRole('radio', { name: /친구만/ }));
    await user.press(screen.getByRole('button', { name: '선택완료' }));

    expect(mockDismissTo).toHaveBeenCalledWith({
      pathname: '/profile-setup',
      params: { field: 'profileScope', value: 'FRIEND' },
    });
  });

  test('편집 화면에서 열면 /profile-edit로 돌아간다', async () => {
    await render(
      <OptionSheetScreen option="profileScope" value="PUBLIC" returnTo="/profile-edit" />,
    );
    const user = userEvent.setup();

    await user.press(screen.getByRole('radio', { name: /친구만/ }));
    await user.press(screen.getByRole('button', { name: '선택완료' }));

    expect(mockDismissTo).toHaveBeenCalledWith({
      pathname: '/profile-edit',
      params: { field: 'profileScope', value: 'FRIEND' },
    });
  });

  test('국가: 한국, 일본', async () => {
    await render(<OptionSheetScreen option="country" value="JP" returnTo="/profile-setup" />);

    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: '일본' })).toBeSelected();
  });
});
