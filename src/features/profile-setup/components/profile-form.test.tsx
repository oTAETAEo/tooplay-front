import { render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useForm } from 'react-hook-form';

import { setupI18n } from '@/shared/i18n';

import { toEditFormValues, type ProfileEditFormInput } from '../edit-form';
import { ProfileForm } from './profile-form';

beforeAll(() => setupI18n('ko'));

const onOpenOption = jest.fn();

function EditHarness({ verified }: { verified: boolean }) {
  // 편집 폼(removePhoto가 더해진 타입)의 control을 ProfileForm이 받는지 컴파일 때 확인한다
  const { control } = useForm<ProfileEditFormInput>({
    defaultValues: toEditFormValues({
      nickName: '달리기',
      statusMsg: null,
      gender: 'WOMAN',
      country: 'JP',
      profileScope: 'FRIEND',
      activityScope: 'PUBLIC',
      gpsHideRangeStart: 'NONE',
      gpsHideRangeEnd: 'NONE',
      email: 'a@b.c',
      profileImage: null,
      isOAuthAccount: true,
    }),
  });
  return (
    <ProfileForm
      control={control}
      photoUri={null}
      onPhotoPress={jest.fn()}
      email={{ address: 'a@b.c', verified }}
      onOpenOption={onOpenOption}
      footer={<Text>footer-slot</Text>}
    />
  );
}

describe('ProfileForm', () => {
  test('편집 폼 control로 값과 footer를 그리고, 국가를 누르면 onOpenOption으로 알린다', async () => {
    await render(<EditHarness verified={false} />);

    expect(screen.getByDisplayValue('달리기')).toBeOnTheScreen();
    expect(screen.getByText('footer-slot')).toBeOnTheScreen();
    expect(screen.queryByText('연동완료')).not.toBeOnTheScreen();
    expect(screen.queryByText(/연동하여 가입한 이메일/)).not.toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: /국가/ }));
    expect(onOpenOption).toHaveBeenCalledWith('country');
  });

  test('이메일 칸의 연동완료는 verified일 때만 보인다', async () => {
    await render(<EditHarness verified />);
    expect(screen.getByText('연동완료')).toBeOnTheScreen();
    expect(screen.getByText(/연동하여 가입한 이메일/)).toBeOnTheScreen();
  });
});
