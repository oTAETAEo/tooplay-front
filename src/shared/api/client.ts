/**
 * 데이터 계층의 공통 HTTP 클라이언트(ADR-0002).
 * - 백엔드 응답 껍데기 `{ result, code, message, data, timestamp }`를 벗겨 `data`만 돌려준다.
 * - 실패는 `ApiError`(status, code, fieldErrors)로 던진다. 화면 문구는 서버 message 대신 code로 찾는다(ADR-0005).
 * - 모든 요청에 `X-Client-Type: app`, `Accept-Language`를 보낸다.
 * - 401 `A004`(액세스 토큰 만료)면 재발급을 한 번만 하고 같은 요청을 한 번만 다시 보낸다.
 * - 출시 빌드는 https 주소에만 보낸다. 토큰이 평문으로 오가지 않게 하기 위해서다.
 *
 * 토큰 저장과 재발급 방법은 이 파일이 모른다. `features/auth`가 앱 시작 때 `configureApiClient`로 넣어 준다.
 * 각 기능의 `api.ts`는 fetch를 직접 쓰지 않고 `api`를 쓴다.
 */

/** 서버가 준 code 외에 클라이언트가 만드는 에러 코드 */
export const CLIENT_ERROR_CODES = {
  /** 서버에 닿지 못함(오프라인, DNS, 타임아웃) */
  network: 'NETWORK_ERROR',
  /** 서버 응답이 약속한 껍데기가 아님(게이트웨이 HTML 등) */
  unknown: 'UNKNOWN',
  /** 파일을 받은 업로드 주소(S3 등)에 올리지 못함 */
  uploadFailed: 'UPLOAD_FAILED',
} as const;

const ACCESS_TOKEN_EXPIRED = 'A004';

export type FieldError = { field: string; code: string; message: string };

export class ApiError extends Error {
  /** HTTP 상태 코드. 서버에 닿지 못했으면 0 */
  readonly status: number;
  /** 백엔드 에러 코드(A004, P001 등) 또는 CLIENT_ERROR_CODES */
  readonly code: string;
  /** 입력값 검증 실패(G002)일 때 필드별 에러 */
  readonly fieldErrors: FieldError[];

  constructor(status: number, code: string, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type Envelope = {
  result: 'SUCCESS' | 'ERROR';
  code: string;
  message: string;
  data: unknown;
};

type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  params?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** 로그인, 토큰 재발급처럼 액세스 토큰 없이 보내고 만료 처리도 하지 않을 요청 */
  skipAuth?: boolean;
};

export type ApiClientDeps = {
  baseUrl: string;
  /** true면 https가 아닌 주소로는 보내지 않는다. 출시 빌드는 true, 개발 빌드는 내 컴퓨터의 http 서버를 위해 false */
  requireHttps?: boolean;
  fetch: typeof fetch;
  /** 'ko' | 'ja'. 서버 문구(푸시 등)의 언어를 정한다 */
  getLanguage: () => string;
  getAccessToken: () => string | null;
  /** 새 액세스 토큰을 돌려준다. 재발급에 실패하면 null(로그아웃 처리는 호출한 쪽 몫) */
  refreshAccessToken: () => Promise<string | null>;
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

function isEnvelope(value: unknown): value is Envelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'result' in value &&
    'code' in value &&
    'data' in value
  );
}

function parseJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function toFieldErrors(data: unknown): FieldError[] {
  if (!Array.isArray(data)) return [];
  return data.map((item: { field?: string; errorCode?: string; message?: string }) => ({
    field: item.field ?? '',
    code: item.errorCode ?? '',
    message: item.message ?? '',
  }));
}

function buildUrl(baseUrl: string, path: string, params?: Record<string, QueryValue>) {
  const query = Object.entries(params ?? {})
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return `${baseUrl}${path}${query ? `?${query}` : ''}`;
}

export function createApiClient(deps: ApiClientDeps) {
  /** 동시에 여러 요청이 만료돼도 재발급은 하나만 돌게 한다 */
  let refreshing: Promise<string | null> | null = null;

  function refreshOnce() {
    refreshing ??= deps.refreshAccessToken().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function send(method: Method, path: string, body: unknown, options: RequestOptions) {
    if (!deps.baseUrl) {
      throw new Error('EXPO_PUBLIC_API_URL is not set. Copy .env.example to .env and fill it in.');
    }
    if (deps.requireHttps && !deps.baseUrl.startsWith('https://')) {
      throw new Error('EXPO_PUBLIC_API_URL must use https in release builds.');
    }

    const token = options.skipAuth ? null : deps.getAccessToken();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Client-Type': 'app',
      'Accept-Language': deps.getLanguage(),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };

    let response: Response;
    try {
      response = await deps.fetch(buildUrl(deps.baseUrl, path, options.params), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: options.signal,
      });
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') throw cause;
      throw new ApiError(0, CLIENT_ERROR_CODES.network, `${method} ${path}: network error`);
    }

    const json = parseJson(await response.text());

    // 좋아요처럼 껍데기 없이 빈 본문으로 성공하는 API가 있다.
    if (response.ok && json === undefined) return undefined;

    if (response.ok && isEnvelope(json) && json.result === 'SUCCESS') {
      return json.data;
    }
    if (isEnvelope(json)) {
      throw new ApiError(response.status, json.code, json.message, toFieldErrors(json.data));
    }
    throw new ApiError(
      response.status,
      CLIENT_ERROR_CODES.unknown,
      `${method} ${path} failed with ${response.status}`,
    );
  }

  async function request<T>(
    method: Method,
    path: string,
    body: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    try {
      return (await send(method, path, body, options)) as T;
    } catch (error) {
      const expired =
        error instanceof ApiError && error.status === 401 && error.code === ACCESS_TOKEN_EXPIRED;
      if (!expired || options.skipAuth) throw error;

      const newToken = await refreshOnce();
      if (!newToken) throw error;
      return (await send(method, path, body, options)) as T;
    }
  }

  return {
    get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>('POST', path, body, options),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>('PUT', path, body, options),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>('PATCH', path, body, options),
    delete: <T>(path: string, options?: RequestOptions) =>
      request<T>('DELETE', path, undefined, options),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

type RuntimeConfig = Pick<ApiClientDeps, 'getLanguage' | 'getAccessToken' | 'refreshAccessToken'>;

/** 로그인 전, 설정 전 기본값: 한국어, 토큰 없음 */
let runtime: RuntimeConfig = {
  getLanguage: () => 'ko',
  getAccessToken: () => null,
  refreshAccessToken: async () => null,
};

/** 앱 시작 때 auth(토큰)와 i18n(언어)이 자기 함수를 넣어 준다. shared가 features를 import하지 않기 위해서다. */
export function configureApiClient(config: Partial<RuntimeConfig>) {
  runtime = { ...runtime, ...config };
}

export const api = createApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  requireHttps: !__DEV__,
  fetch: (input, init) => fetch(input, init),
  getLanguage: () => runtime.getLanguage(),
  getAccessToken: () => runtime.getAccessToken(),
  refreshAccessToken: () => runtime.refreshAccessToken(),
});
