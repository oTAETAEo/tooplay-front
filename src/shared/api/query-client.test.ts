import { ApiError } from './client';
import { shouldRetry } from './query-client';

describe('shouldRetry (TanStack Query 재시도 규칙)', () => {
  test('요청이 잘못된 4xx 에러는 다시 보내도 같으므로 재시도하지 않는다', () => {
    expect(shouldRetry(0, new ApiError(404, 'P001', 'not found'))).toBe(false);
    expect(shouldRetry(0, new ApiError(401, 'A004', 'expired'))).toBe(false);
  });

  test('네트워크 오류와 5xx는 두 번까지 재시도한다', () => {
    const network = new ApiError(0, 'NETWORK_ERROR', 'offline');
    const server = new ApiError(503, 'UNKNOWN', 'unavailable');

    expect(shouldRetry(0, network)).toBe(true);
    expect(shouldRetry(1, server)).toBe(true);
    expect(shouldRetry(2, server)).toBe(false);
  });
});
