import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import type { ReactNode } from 'react';
import { Alert, Linking } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { completeSignupWithProfile } from './api';
import { ProfilePhotoUploadError } from './submit-error';
import { ensurePhotoLibraryPermission } from '@/shared/lib/photo-permission';
import { ProfileSetupScreen } from './profile-setup-screen';
import type { SignupCredentials } from './types';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: 'compatible' },
}));
jest.mock('@/shared/lib/photo-permission', () => ({ ensurePhotoLibraryPermission: jest.fn() }));
jest.mock('./api', () => ({ completeSignupWithProfile: jest.fn() }));

const mockPermission = jest.mocked(ensurePhotoLibraryPermission);
const mockLaunch = jest.mocked(launchImageLibraryAsync);
const mockComplete = jest.mocked(completeSignupWithProfile);

const credentials: SignupCredentials = {
  userId: 7,
  signupTempToken: 'temp',
  email: 'asdf@gmail.com',
};

const clients: QueryClient[] = [];

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

async function renderScreen(
  props: Partial<Parameters<typeof ProfileSetupScreen>[0]> = {},
): Promise<jest.Mock> {
  const onSignupComplete = jest.fn().mockResolvedValue(undefined);
  await render(
    <ProfileSetupScreen credentials={credentials} onSignupComplete={onSignupComplete} {...props} />,
    { wrapper: Providers },
  );
  return onSignupComplete;
}

const pickedImage = (name: string) =>
  ({
    canceled: false,
    assets: [
      {
        uri: `file:///cache/${name}`,
        fileName: name,
        mimeType: 'image/jpeg',
        fileSize: 100,
        width: 10,
        height: 10,
      },
    ],
  }) as Awaited<ReturnType<typeof launchImageLibraryAsync>>;

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('ProfileSetupScreen', () => {
  test('기본값: 전체 공개, 숨김안함, 한국, 가입한 이메일', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: '프로필 등록' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '프로필 공개범위, 전체 공개' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '운동 활동 공개범위, 전체 공개' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: '기록시작 GPS 위치에서, 숨김안함' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: '기록종료 GPS 위치에서, 숨김안함' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '국가설정, 한국' })).toBeOnTheScreen();
    expect(screen.getByText('asdf@gmail.com')).toBeOnTheScreen();
  });

  test('공개 범위를 누르면 지금 값을 들고 선택 시트를 연다', async () => {
    await renderScreen();

    await userEvent
      .setup()
      .press(screen.getByRole('button', { name: '운동 활동 공개범위, 전체 공개' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/profile-setup/[option]',
      params: { option: 'activityScope', value: 'PUBLIC' },
    });
  });

  test('시트에서 고른 값(field, value)이 돌아오면 그 항목에 반영한다', async () => {
    mockParams = { field: 'gpsHideRangeEnd', value: 'WITHIN_1KM' };
    await renderScreen();

    expect(
      screen.getByRole('button', { name: '기록종료 GPS 위치에서, 반경 1km' }),
    ).toBeOnTheScreen();
  });

  test('없는 항목이나 값이 돌아오면 무시한다', async () => {
    mockParams = { field: 'gpsHideRangeEnd', value: 'WITHIN_2KM' };
    await renderScreen();

    expect(
      screen.getByRole('button', { name: '기록종료 GPS 위치에서, 숨김안함' }),
    ).toBeOnTheScreen();
  });

  test('성별을 고르지 않으면 선택안함(OTHER)이 골라져 있다', async () => {
    await renderScreen();

    expect(screen.getByRole('radio', { name: '선택안함' })).toBeSelected();
  });

  test('성별은 하나만 고르고, "선택안함"이면 OTHER를 보낸다', async () => {
    mockComplete.mockResolvedValue({
      isNewUser: false,
      accessToken: 'access',
      userId: 7,
      email: null,
      profileImage: null,
    });
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '토플');
    await user.press(screen.getByRole('radio', { name: '여성' }));
    expect(screen.getByRole('radio', { name: '여성' })).toBeSelected();
    await user.press(screen.getByRole('radio', { name: '선택안함' }));
    await user.press(screen.getByRole('button', { name: '가입완료' }));

    await waitFor(() => expect(mockComplete).toHaveBeenCalled());
    expect(mockComplete.mock.calls[0][1]).toMatchObject({ gender: 'OTHER', nickName: '토플' });
  });

  test('닉네임 없이 가입완료를 누르면 안내하고 보내지 않는다', async () => {
    await renderScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: '가입완료' }));

    expect(await screen.findAllByText('닉네임을 입력해 주세요.')).not.toHaveLength(0);
    expect(mockComplete).not.toHaveBeenCalled();
  });

  test('가입이 끝나면 받은 토큰을 넘긴다(로그인 상태가 된다)', async () => {
    mockComplete.mockResolvedValue({
      isNewUser: false,
      accessToken: 'access',
      refreshToken: 'refresh',
      userId: 7,
      email: 'asdf@gmail.com',
      profileImage: null,
    });
    const onSignupComplete = await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), ' 토플 ');
    await user.type(screen.getByLabelText('상태 메시지'), '안녕');
    await user.press(screen.getByRole('button', { name: '가입완료' }));

    await waitFor(() =>
      expect(onSignupComplete).toHaveBeenCalledWith({
        accessToken: 'access',
        refreshToken: 'refresh',
      }),
    );
    expect(mockComplete).toHaveBeenCalledWith(credentials, {
      nickName: '토플',
      statusMsg: '안녕',
      gender: 'OTHER',
      country: 'KR',
      profileScope: 'PUBLIC',
      activityScope: 'PUBLIC',
      gpsHideRangeStart: 'NONE',
      gpsHideRangeEnd: 'NONE',
      photo: null,
    });
  });

  test('이미 쓰는 닉네임(MEMBER_002)이면 닉네임 아래에 알려 준다', async () => {
    mockComplete.mockRejectedValue(new ApiError(400, 'MEMBER_002', '이미 사용 중'));
    const onSignupComplete = await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '토플');
    await user.press(screen.getByRole('button', { name: '가입완료' }));

    expect(await screen.findAllByText('이미 사용 중인 닉네임이에요.')).not.toHaveLength(0);
    expect(onSignupComplete).not.toHaveBeenCalled();
  });

  test('가입 정보(소셜 로그인 응답)가 없으면 보내지 않고 안내한다', async () => {
    await renderScreen({ credentials: null });
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '토플');
    await user.press(screen.getByRole('button', { name: '가입완료' }));

    expect(await screen.findByText('가입 정보가 없어요. 다시 로그인해 주세요.')).toBeOnTheScreen();
    expect(mockComplete).not.toHaveBeenCalled();
  });

  describe('가입완료 실패를 해당 칸 아래에 알린다', () => {
    test('서버가 상태 메시지를 거절하면(G002) 상태 메시지 아래에 보인다', async () => {
      mockComplete.mockRejectedValue(
        new ApiError(400, 'G002', '입력값 검증에 실패했습니다.', [
          { field: 'statusMsg', code: 'V004', message: '상태메시지는 30자 이하여야 합니다.' },
        ]),
      );
      await renderScreen();
      const user = userEvent.setup();

      await user.type(screen.getByLabelText('닉네임'), '토플');
      await user.press(screen.getByRole('button', { name: '가입완료' }));

      expect(await screen.findByTestId('statusMsg-error')).toHaveTextContent(
        '상태 메시지는 30자까지 입력할 수 있어요.',
      );
    });

    test('사진을 올리지 못하면 사진 아래에 보이고, 새 사진을 고르면 지운다', async () => {
      mockPermission.mockResolvedValue('granted');
      mockLaunch
        .mockResolvedValueOnce(pickedImage('a.jpg'))
        .mockResolvedValueOnce(pickedImage('b.jpg'));
      mockComplete.mockRejectedValue(
        new ProfilePhotoUploadError(new ApiError(403, 'UPLOAD_FAILED', 'PUT failed')),
      );
      await renderScreen();
      const user = userEvent.setup();

      await user.press(screen.getByRole('button', { name: '프로필 사진 등록' }));
      await screen.findByTestId('profile-photo');
      await user.type(screen.getByLabelText('닉네임'), '토플');
      await user.press(screen.getByRole('button', { name: '가입완료' }));

      expect(await screen.findByTestId('photo-error')).toHaveTextContent(
        '사진을 올리지 못했어요. 다시 시도해 주세요.',
      );

      await user.press(screen.getByRole('button', { name: '프로필 사진 등록' }));
      await waitFor(() => expect(screen.queryByTestId('photo-error')).not.toBeOnTheScreen());
    });

    test('가입 토큰이 만료되면 다시 로그인하라고 알린다', async () => {
      mockComplete.mockRejectedValue(new ApiError(401, 'A004', '만료된 JWT 토큰입니다.'));
      await renderScreen();
      const user = userEvent.setup();

      await user.type(screen.getByLabelText('닉네임'), '토플');
      await user.press(screen.getByRole('button', { name: '가입완료' }));

      expect(
        await screen.findByText('가입 시간이 지났어요. 처음부터 다시 로그인해 주세요.'),
      ).toBeOnTheScreen();
    });
  });

  describe('사진 등록', () => {
    test('권한을 허용하면 앨범을 열고, 고른 사진을 보여 준다', async () => {
      mockPermission.mockResolvedValue('granted');
      mockLaunch.mockResolvedValue({
        canceled: false,
        assets: [
          {
            uri: 'file:///cache/a.jpg',
            fileName: 'a.jpg',
            mimeType: 'image/jpeg',
            fileSize: 100,
            width: 10,
            height: 10,
          },
        ],
      } as Awaited<ReturnType<typeof launchImageLibraryAsync>>);
      await renderScreen();

      await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

      expect(mockLaunch).toHaveBeenCalledWith(
        expect.objectContaining({ mediaTypes: ['images'], allowsEditing: true }),
      );
      expect(await screen.findByTestId('profile-photo')).toBeOnTheScreen();
    });

    test('이번에만 거절했으면 앨범을 열지 않고 허용을 안내한다', async () => {
      mockPermission.mockResolvedValue('denied');
      await renderScreen();

      await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

      expect(
        await screen.findByText('프로필 사진을 등록하려면 사진 접근을 허용해 주세요.'),
      ).toBeOnTheScreen();
      expect(mockLaunch).not.toHaveBeenCalled();
    });

    test('다시 물을 수 없으면 설정으로 가는 창을 띄운다', async () => {
      mockPermission.mockResolvedValue('blocked');
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
      await renderScreen();

      await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

      await waitFor(() => expect(alert).toHaveBeenCalled());
      const [title, , buttons] = alert.mock.calls[0];
      expect(title).toBe('사진 접근 권한이 필요해요');
      expect(mockLaunch).not.toHaveBeenCalled();
      buttons?.find((button) => button.text === '설정 열기')?.onPress?.();
      expect(openSettings).toHaveBeenCalled();
    });

    test('서버가 받지 않는 형식이면 안내하고 사진을 바꾸지 않는다', async () => {
      mockPermission.mockResolvedValue('granted');
      mockLaunch.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file:///a.gif', fileName: 'a.gif', fileSize: 10, width: 1, height: 1 }],
      } as Awaited<ReturnType<typeof launchImageLibraryAsync>>);
      await renderScreen();

      await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

      expect(
        await screen.findByText('JPG, PNG, WEBP, HEIC 사진만 등록할 수 있어요.'),
      ).toBeOnTheScreen();
      expect(screen.queryByTestId('profile-photo')).not.toBeOnTheScreen();
    });
  });
});
