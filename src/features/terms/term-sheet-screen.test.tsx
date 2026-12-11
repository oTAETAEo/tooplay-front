import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ApiError } from '@/shared/api/client';
import { setupI18n } from '@/shared/i18n';

import { getTerms } from './api';
import { TermSheetScreen } from './term-sheet-screen';
import { TERMS_FIXTURE } from './test-utils/terms-fixture';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('./api', () => ({ getTerms: jest.fn() }));
const mockGetTerms = jest.mocked(getTerms);

const clients: QueryClient[] = [];

async function renderWithQuery(element: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  mockBack.mockClear();
  mockGetTerms.mockReset().mockResolvedValue({ terms: TERMS_FIXTURE });
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('TermSheetScreen', () => {
  test('서버에서 받은 약관의 제목, 시행일, 조항을 보여 준다', async () => {
    await renderWithQuery(<TermSheetScreen type="TERMS_OF_SERVICE" />);

    expect(await screen.findByRole('header', { name: '이용약관' })).toBeOnTheScreen();
    expect(screen.getByText('2026년 11월 14일')).toBeOnTheScreen();
    expect(screen.getByText('목적')).toBeOnTheScreen();
    expect(screen.getByText('이 약관은 서비스 이용 조건을 정합니다.')).toBeOnTheScreen();
  });

  test('소제목("1. …")도 보여 준다', async () => {
    await renderWithQuery(<TermSheetScreen type="PRIVACY_POLICY" />);

    expect(await screen.findByText('1. 회원가입 시 수집 항목')).toBeOnTheScreen();
  });

  test('"확인"을 누르면 시트를 닫는다', async () => {
    await renderWithQuery(<TermSheetScreen type="TERMS_OF_SERVICE" />);

    await userEvent.setup().press(await screen.findByRole('button', { name: '확인' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('불러오지 못하면 에러 문구와 다시 시도를 보여 주고, 다시 시도하면 다시 부른다', async () => {
    mockGetTerms.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'network error'));
    await renderWithQuery(<TermSheetScreen type="TERMS_OF_SERVICE" />);

    await userEvent.setup().press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('header', { name: '이용약관' })).toBeOnTheScreen();
    expect(mockGetTerms).toHaveBeenCalledTimes(2);
  });

  test('모르는 약관 종류(잘못된 링크)면 아무것도 그리지 않고 서버에도 묻지 않는다', async () => {
    await renderWithQuery(<TermSheetScreen type="UNKNOWN" />);

    expect(screen.queryByRole('header')).not.toBeOnTheScreen();
    expect(mockGetTerms).not.toHaveBeenCalled();
  });
});
