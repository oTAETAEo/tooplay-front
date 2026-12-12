import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { saveProfileEdit } from './api';
import { toEditFormValues } from './edit-form';
import { profileEditKeys, useSaveProfileEdit } from './queries';
import type { ProfileEditInfo } from './types';

jest.mock('./api', () => ({
  completeSignupWithProfile: jest.fn(),
  getProfileEditInfo: jest.fn(),
  saveProfileEdit: jest.fn(),
}));

const info: ProfileEditInfo = {
  nickName: '토플',
  statusMsg: null,
  profileImage: null,
  email: null,
  isOAuthAccount: true,
  gender: 'OTHER',
  country: 'KR',
  profileScope: 'PUBLIC',
  activityScope: 'PUBLIC',
  gpsHideRangeStart: 'NONE',
  gpsHideRangeEnd: 'NONE',
};

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

afterEach(() => client.clear());

describe('useSaveProfileEdit', () => {
  it('저장하면 편집 정보에 응답을 넣고 내 정보를 다시 부른다', async () => {
    const info2 = { ...info, nickName: '새이름' };
    jest.mocked(saveProfileEdit).mockResolvedValueOnce(info2);
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const initial = toEditFormValues(info);

    const { result } = await renderHook(() => useSaveProfileEdit(), { wrapper });
    result.current.mutate({ initial, form: { ...initial, nickName: '새이름' }, hadImage: false });

    await waitFor(() => expect(client.getQueryData(profileEditKeys.info())).toEqual(info2));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] });
  });

  it('저장이 실패하면 편집 정보와 내 정보를 다시 부른다(사진 삭제만 서버에 반영됐을 수 있다)', async () => {
    jest.mocked(saveProfileEdit).mockRejectedValueOnce(new Error('boom'));
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const initial = toEditFormValues(info);

    const { result } = await renderHook(() => useSaveProfileEdit(), { wrapper });
    result.current.mutate({ initial, form: { ...initial, nickName: '새이름' }, hadImage: true });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: profileEditKeys.info() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] });
  });
});
