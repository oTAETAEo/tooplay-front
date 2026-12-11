import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { setupI18n } from '@/shared/i18n';

import { getTerms } from './api';
import { useTerm } from './queries';
import { TERMS_FIXTURE } from './test-utils/terms-fixture';

jest.mock('./api', () => ({ getTerms: jest.fn() }));
const mockGetTerms = jest.mocked(getTerms);

const clients: QueryClient[] = [];

// 캐시 정리 타이머(gcTime)가 남으면 jest가 끝나지 않는다. 테스트마다 비운다.
function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => mockGetTerms.mockReset().mockResolvedValue({ terms: TERMS_FIXTURE }));
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('useTerm', () => {
  test('약관 목록에서 요청한 종류의 약관만 돌려준다', async () => {
    const { result } = await renderHook(() => useTerm('PRIVACY_POLICY'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.title).toBe('개인정보 처리방침');
  });

  test('두 약관을 따로 열어도 서버에는 한 번만 묻는다(같은 목록을 나눠 쓴다)', async () => {
    const wrapper = createWrapper();
    const { result: first } = await renderHook(() => useTerm('TERMS_OF_SERVICE'), { wrapper });
    await waitFor(() => expect(first.current.isSuccess).toBe(true));

    const { result: second } = await renderHook(() => useTerm('PRIVACY_POLICY'), { wrapper });
    await waitFor(() => expect(second.current.isSuccess).toBe(true));

    expect(mockGetTerms).toHaveBeenCalledTimes(1);
  });

  test('서버에 그 종류의 약관이 없으면 null을 돌려준다', async () => {
    mockGetTerms.mockResolvedValue({ terms: [TERMS_FIXTURE[0]] });

    const { result } = await renderHook(() => useTerm('PRIVACY_POLICY'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
