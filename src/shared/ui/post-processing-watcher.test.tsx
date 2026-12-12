import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { api } from '@/shared/api/client';
import { trackPostProcessing } from '@/shared/api/post-processing';
import { setupI18n } from '@/shared/i18n';

import { PostProcessingWatcher } from './post-processing-watcher';
import { ToastProvider } from './toast';

jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { get: jest.fn() },
}));

beforeAll(() => setupI18n('ko'));

const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
afterEach(() => client.clear());

test('처리에 실패한 글이 있으면 토스트로 알린다', async () => {
  jest.mocked(api.get).mockResolvedValueOnce({ postId: 4, status: 'FAILED', pollAfterSeconds: 2 });
  trackPostProcessing(4);

  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <PostProcessingWatcher />
      </ToastProvider>
    </QueryClientProvider>,
  );

  expect(
    await screen.findByText('글에 올린 사진이나 영상을 처리하지 못했어요. 다시 수정해 주세요.'),
  ).toBeOnTheScreen();
});
