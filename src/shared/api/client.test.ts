import { ApiError, createApiClient, type ApiClientDeps } from './client';

type Route = { status: number; body?: unknown; raw?: string };

/** 백엔드 대신 응답을 돌려주는 가짜 fetch. 받은 요청을 calls에 남긴다. */
function fakeServer(...responses: Route[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const queue = [...responses];
  const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) throw new Error('예상보다 요청이 많다');
    const text = next.raw ?? (next.body === undefined ? '' : JSON.stringify(next.body));
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      text: async () => text,
    } as unknown as Response;
  });
  return { fetchImpl, calls };
}

const ok = (data: unknown): Route => ({
  status: 200,
  body: { result: 'SUCCESS', code: '200', message: '성공', data, timestamp: '2026-12-11T00:00:00' },
});

const fail = (status: number, code: string, data: unknown = null): Route => ({
  status,
  body: { result: 'ERROR', code, message: '서버 문구', data, timestamp: '2026-12-11T00:00:00' },
});

function setup(responses: Route[], deps: Partial<ApiClientDeps> = {}) {
  const server = fakeServer(...responses);
  const api = createApiClient({
    baseUrl: 'https://api.example.test',
    fetch: server.fetchImpl as unknown as typeof fetch,
    getLanguage: () => 'ko',
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
    ...deps,
  });
  return { api, ...server };
}

const header = (init: RequestInit, name: string) =>
  (init.headers as Record<string, string> | undefined)?.[name];

describe('응답 껍데기', () => {
  test('성공 응답에서 data만 돌려준다', async () => {
    const { api } = setup([ok({ id: 1 })]);

    await expect(api.get('/posts/1')).resolves.toEqual({ id: 1 });
  });

  test('에러 응답은 상태 코드, 에러 코드, 메시지를 담은 ApiError로 던진다', async () => {
    const { api } = setup([fail(404, 'P001')]);

    const error = await api.get('/posts/1').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'P001', message: '서버 문구' });
  });

  test('입력값 검증 실패(G002)는 필드별 에러를 fieldErrors로 준다', async () => {
    const { api } = setup([
      fail(400, 'G002', [{ field: 'title', errorCode: 'T001', message: '제목은 필수' }]),
    ]);

    const error = await api.post('/posts', {}).catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: 'G002',
      fieldErrors: [{ field: 'title', code: 'T001', message: '제목은 필수' }],
    });
  });

  test('껍데기가 아닌 에러 응답(게이트웨이 HTML 등)은 UNKNOWN 코드로 던진다', async () => {
    const { api } = setup([{ status: 502, raw: '<html>Bad Gateway</html>' }]);

    await expect(api.get('/posts')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  test('성공 응답의 본문이 비어 있으면 undefined를 돌려준다', async () => {
    // 좋아요 API처럼 껍데기 없이 빈 본문으로 성공하는 API가 있다.
    const { api } = setup([{ status: 200 }]);

    await expect(api.post('/api/v1/post/1/like')).resolves.toBeUndefined();
  });

  test('실패 응답의 본문이 비어 있으면 UNKNOWN 코드로 던진다', async () => {
    const { api } = setup([{ status: 500 }]);

    await expect(api.post('/api/v1/post/1/like')).rejects.toMatchObject({
      status: 500,
      code: 'UNKNOWN',
    });
  });

  test('네트워크 연결이 안 되면 NETWORK_ERROR 코드로 던진다', async () => {
    const api = createApiClient({
      baseUrl: 'https://api.example.test',
      fetch: (async () => {
        throw new TypeError('Network request failed');
      }) as unknown as typeof fetch,
      getLanguage: () => 'ko',
      getAccessToken: () => null,
      refreshAccessToken: async () => null,
    });

    await expect(api.get('/posts')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});

describe('요청 모양', () => {
  test('모든 요청에 X-Client-Type: app과 현재 언어의 Accept-Language를 보낸다', async () => {
    const { api, calls } = setup([ok(null)], { getLanguage: () => 'ja' });

    await api.get('/posts');

    expect(header(calls[0].init, 'X-Client-Type')).toBe('app');
    expect(header(calls[0].init, 'Accept-Language')).toBe('ja');
  });

  test('액세스 토큰이 있으면 Bearer로 붙이고, 없으면 Authorization을 보내지 않는다', async () => {
    let token: string | null = 'token-1';
    const { api, calls } = setup([ok(null), ok(null)], { getAccessToken: () => token });

    await api.get('/me');
    token = null;
    await api.get('/me');

    expect(header(calls[0].init, 'Authorization')).toBe('Bearer token-1');
    expect(header(calls[1].init, 'Authorization')).toBeUndefined();
  });

  test('본문은 JSON 문자열로 보내고 Content-Type을 붙인다', async () => {
    const { api, calls } = setup([ok(null)]);

    await api.post('/posts', { title: '제목' });

    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.body).toBe('{"title":"제목"}');
    expect(header(calls[0].init, 'Content-Type')).toBe('application/json');
  });

  test('params는 쿼리 문자열로 붙이고 값이 없는 항목은 뺀다', async () => {
    const { api, calls } = setup([ok(null)]);

    await api.get('/posts', {
      params: { cursor: '2026-12-11T00:00:00Z|9', size: 20, tag: undefined },
    });

    expect(calls[0].url).toBe(
      'https://api.example.test/posts?cursor=2026-12-11T00%3A00%3A00Z%7C9&size=20',
    );
  });
});

describe('액세스 토큰 만료(A004)', () => {
  test('토큰을 재발급하고 새 토큰으로 한 번 다시 요청한다', async () => {
    let token = 'old';
    const refreshAccessToken = jest.fn(async () => {
      token = 'new';
      return token;
    });
    const { api, calls } = setup([fail(401, 'A004'), ok({ id: 1 })], {
      getAccessToken: () => token,
      refreshAccessToken,
    });

    await expect(api.get('/me')).resolves.toEqual({ id: 1 });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(header(calls[1].init, 'Authorization')).toBe('Bearer new');
  });

  test('다시 보낸 요청도 A004면 더 재시도하지 않고 에러를 던진다', async () => {
    const refreshAccessToken = jest.fn(async () => 'new');
    const { api, calls } = setup([fail(401, 'A004'), fail(401, 'A004')], {
      getAccessToken: () => 'old',
      refreshAccessToken,
    });

    await expect(api.get('/me')).rejects.toMatchObject({ code: 'A004' });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
  });

  test('재발급에 실패하면(null) 다시 요청하지 않고 원래 에러를 던진다', async () => {
    const { api, calls } = setup([fail(401, 'A004')], {
      getAccessToken: () => 'old',
      refreshAccessToken: async () => null,
    });

    await expect(api.get('/me')).rejects.toMatchObject({ code: 'A004' });
    expect(calls).toHaveLength(1);
  });

  test('동시에 여러 요청이 만료되어도 재발급은 한 번만 한다', async () => {
    let token = 'old';
    let finishRefresh: (value: string) => void = () => {};
    const refreshAccessToken = jest.fn(
      () =>
        new Promise<string>((resolve) => {
          finishRefresh = (value) => {
            token = value;
            resolve(value);
          };
        }),
    );
    const { api } = setup([fail(401, 'A004'), fail(401, 'A004'), ok('a'), ok('b')], {
      getAccessToken: () => token,
      refreshAccessToken,
    });

    const both = Promise.all([api.get('/a'), api.get('/b')]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    finishRefresh('new');

    await expect(both).resolves.toEqual(['a', 'b']);
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  test('A004가 아닌 401(A005 등)은 재발급하지 않는다', async () => {
    const refreshAccessToken = jest.fn(async () => 'new');
    const { api } = setup([fail(401, 'A005')], {
      getAccessToken: () => 'old',
      refreshAccessToken,
    });

    await expect(api.get('/me')).rejects.toMatchObject({ code: 'A005' });
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  test('skipAuth 요청(로그인, 재발급)은 토큰을 붙이지 않고 재발급도 하지 않는다', async () => {
    const refreshAccessToken = jest.fn(async () => 'new');
    const { api, calls } = setup([fail(401, 'A004')], {
      getAccessToken: () => 'old',
      refreshAccessToken,
    });

    await expect(api.post('/reissue', {}, { skipAuth: true })).rejects.toMatchObject({
      code: 'A004',
    });
    expect(header(calls[0].init, 'Authorization')).toBeUndefined();
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });
});

describe('운영 빌드의 https 확인', () => {
  test('https가 필요한데 주소가 http면 요청을 보내지 않고 실패한다', async () => {
    const { api, fetchImpl } = setup([ok(null)], {
      baseUrl: 'http://api.example.test',
      requireHttps: true,
    });

    await expect(api.get('/posts/1')).rejects.toThrow('EXPO_PUBLIC_API_URL must use https');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('개발 빌드(https가 필요 없음)에서는 내 컴퓨터의 http 서버에 보낼 수 있다', async () => {
    const { api } = setup([ok({ id: 1 })], {
      baseUrl: 'http://localhost:8080',
      requireHttps: false,
    });

    await expect(api.get('/posts/1')).resolves.toEqual({ id: 1 });
  });

  test('https 주소는 https가 필요해도 보낸다', async () => {
    const { api } = setup([ok({ id: 1 })], { requireHttps: true });

    await expect(api.get('/posts/1')).resolves.toEqual({ id: 1 });
  });
});
