import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { usePreventRemove } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getProfileEditInfo, saveProfileEdit } from './api';
import { ensurePhotoLibraryPermission } from '@/shared/lib/photo-permission';
import { ProfileEditScreen } from './profile-edit-screen';
import type { ProfileEditInfo } from './types';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
  usePreventRemove: jest.fn(),
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: 'compatible' },
}));
jest.mock('@/shared/lib/photo-permission', () => ({ ensurePhotoLibraryPermission: jest.fn() }));
jest.mock('./api', () => ({ getProfileEditInfo: jest.fn(), saveProfileEdit: jest.fn() }));

const mockGet = jest.mocked(getProfileEditInfo);
const mockSave = jest.mocked(saveProfileEdit);
const mockPermission = jest.mocked(ensurePhotoLibraryPermission);
const mockLaunch = jest.mocked(launchImageLibraryAsync);
const mockPrevent = jest.mocked(usePreventRemove);

const info: ProfileEditInfo = {
  nickName: '토플',
  statusMsg: '안녕',
  profileImage: 'https://cdn.test/me.jpg',
  email: 'a@b.com',
  isOAuthAccount: true,
  gender: 'OTHER',
  country: 'KR',
  profileScope: 'FRIEND',
  activityScope: 'PUBLIC',
  gpsHideRangeStart: 'NONE',
  gpsHideRangeEnd: 'NONE',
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

async function renderScreen(over: Partial<ProfileEditInfo> = {}) {
  mockGet.mockResolvedValue({ ...info, ...over });
  await render(<ProfileEditScreen />, { wrapper: Providers });
  await screen.findByDisplayValue('토플');
}

const lastPrevent = () => mockPrevent.mock.calls[mockPrevent.mock.calls.length - 1];

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockSave.mockResolvedValue(info);
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('ProfileEditScreen', () => {
  test('불러오는 동안 LoadingView, 실패하면 ErrorView', async () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const first = await render(<ProfileEditScreen />, { wrapper: Providers });
    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();
    expect(screen.getByLabelText('뒤로 가기')).toBeOnTheScreen();
    await first.unmount();

    mockGet.mockRejectedValue(new Error('boom'));
    await render(<ProfileEditScreen />, { wrapper: Providers });
    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeOnTheScreen();
    expect(screen.getByLabelText('뒤로 가기')).toBeOnTheScreen();
  });

  test('받은 값으로 폼을 채운다', async () => {
    await renderScreen();

    expect(screen.getByDisplayValue('토플')).toBeOnTheScreen();
    expect(screen.getByText('친구만')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '선택안함' })).toBeSelected();
    expect(screen.getByText('a@b.com')).toBeOnTheScreen();
  });

  test('바뀐 것이 없으면 저장 버튼이 꺼져 있다', async () => {
    await renderScreen();

    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  });

  test('닉네임을 바꾸고 저장하면 바뀐 항목만 보내고 뒤로 간다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText('닉네임'));
    await user.type(screen.getByLabelText('닉네임'), '새이름');
    await user.press(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(mockSave).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ nickName: '새이름' }),
      true,
    );
    expect(screen.getByText('프로필을 저장했어요')).toBeOnTheScreen();
  });

  test('저장 중에는 버튼이 꺼진다', async () => {
    mockSave.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '2');
    await user.press(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  });

  test('사진이 있으면 메뉴에 기본 사진으로 변경이 있고, 고르면 사진이 사라진다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    expect(screen.getByTestId('profile-photo')).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

    expect(alert).toHaveBeenCalledWith(
      '프로필 사진',
      undefined,
      expect.arrayContaining([
        expect.objectContaining({ text: '앨범에서 선택' }),
        expect.objectContaining({ text: '기본 사진으로 변경' }),
        expect.objectContaining({ text: '취소' }),
      ]),
    );
    const buttons = alert.mock.calls[0][2] ?? [];
    expect(buttons.map((b) => b.text)).toEqual(['앨범에서 선택', '기본 사진으로 변경', '취소']);

    const remove = buttons.find((b) => b.text === '기본 사진으로 변경');
    await act(async () => remove?.onPress?.());

    await waitFor(() => expect(screen.queryByTestId('profile-photo')).toBeNull());
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    alert.mockRestore();
  });

  test('원래 사진이 없으면 새 사진을 골랐다가 기본 사진으로 되돌려도 바뀐 것이 없다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockPermission.mockResolvedValue('granted');
    mockLaunch.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///new.jpg', fileSize: 100, width: 10, height: 10, mimeType: 'image/jpeg' },
      ],
    });
    await renderScreen({ profileImage: null });
    const user = userEvent.setup();

    await user.press(screen.getByRole('button', { name: '프로필 사진 등록' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());

    await user.press(screen.getByRole('button', { name: '프로필 사진 등록' }));
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => buttons.find((b) => b.text === '기본 사진으로 변경')?.onPress?.());

    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
    expect(lastPrevent()[0]).toBe(false);
    alert.mockRestore();
  });

  test('사진이 없으면 메뉴 없이 바로 앨범을 연다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockPermission.mockResolvedValue('granted');
    mockLaunch.mockResolvedValue({ canceled: true, assets: null });
    await renderScreen({ profileImage: null });

    await userEvent.setup().press(screen.getByRole('button', { name: '프로필 사진 등록' }));

    await waitFor(() => expect(mockLaunch).toHaveBeenCalled());
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test('바꾼 것이 있으면 나가기를 막고 확인 창을 띄운다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    expect(lastPrevent()[0]).toBe(false);

    await userEvent.setup().type(screen.getByLabelText('닉네임'), '2');

    await waitFor(() => expect(lastPrevent()[0]).toBe(true));
    // expo-router의 repeat()은 막기를 풀고 막았던 이동을 다시 보낸다.
    // navigation.dispatch(action)를 바로 부르면 다시 막혀 확인 창이 또 뜬다(시뮬레이터에서 확인)
    const repeat = jest.fn();
    (lastPrevent()[1] as (e: unknown) => void)({ data: { action: { type: 'GO_BACK' } }, repeat });

    expect(alert).toHaveBeenCalledWith(
      '변경사항을 저장하지 않고 나갈까요?',
      undefined,
      expect.any(Array),
    );
    const buttons = alert.mock.calls[0][2] ?? [];
    expect(repeat).not.toHaveBeenCalled();
    buttons.find((b) => b.text === '나가기')?.onPress?.();
    expect(repeat).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  test('저장에 성공하면 나가기를 막지 않는다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '2');
    await user.press(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(lastPrevent()[0]).toBe(false);
  });

  test('저장 직후 막기가 아직 남아 있어도 확인 창 없이 나간다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('닉네임'), '2');
    await user.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());

    const repeat = jest.fn();
    (lastPrevent()[1] as (e: unknown) => void)({ data: { action: { type: 'GO_BACK' } }, repeat });

    expect(repeat).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test('선택 시트에서 돌아온 값을 폼에 넣는다', async () => {
    mockParams = { field: 'country', value: 'JP' };
    await renderScreen();

    expect(await screen.findByText('일본')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });
});
