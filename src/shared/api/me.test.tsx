import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { api } from './client';
import { getMyProfile, useMyProfile } from './me';

jest.mock('./client', () => ({ api: { get: jest.fn() } }));
const mockApi = jest.mocked(api);

const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => client.clear());

describe('내 정보', () => {
  test('내 정보는 /api/v1/users/me', async () => {
    await getMyProfile();

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/me');
  });

  test('useMyProfile은 내 정보를 돌려준다', async () => {
    mockApi.get.mockResolvedValueOnce({ nickName: '나', profileImage: 'https://cdn.test/me.png' });

    const { result } = await renderHook(() => useMyProfile(), { wrapper: Wrapper });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        nickName: '나',
        profileImage: 'https://cdn.test/me.png',
      }),
    );
  });
});
