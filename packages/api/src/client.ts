import axios, {
  type AxiosError,
  AxiosHeaders,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

export interface ApiConfig {
  baseURL: string;
  /** 요청에 붙일 토큰. 세션이 만료됐으면 `createSessionExpiredError()` 를 던져 요청 전에 막는다. */
  getAccessToken: () => Promise<string | null>;
  /** 401 이 났을 때 앱이 할 일 (토큰 삭제, 로그인 화면 이동 등) */
  onUnauthorized?: () => void;
  /**
   * 401 이 나면 부르는 토큰 재발급. 새 액세스 토큰을 돌려주면 원래 요청을 그 토큰으로 한 번만 다시 보낸다.
   * - null: 다시 로그인해야 한다 → `onUnauthorized` 후 로그인 만료 에러.
   * - throw: 재발급을 확인하지 못했다(네트워크 등) → 로그아웃하지 않고 이 요청만 실패시킨다.
   * 동시에 여러 요청이 401 을 받아도 재발급은 한 번만 보내도록 앱이 묶어야 한다(single-flight).
   * 없으면 401 에 바로 `onUnauthorized` 를 부른다.
   */
  refreshAccessToken?: () => Promise<string | null>;
}

/** 재발급 후 다시 보낸 요청 표시. 다시 보낸 요청이 또 401 이면 더 재발급하지 않는다. */
interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _authRetried?: boolean;
}

/** 서버 응답을 기다리다 시간이 초과된 `ApiError` 의 `code`. 문구 대신 이 값으로 구분한다. */
export const API_TIMEOUT_CODE = 'TIMEOUT';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
    /** 서버가 본문 `message` 로 준 문구. 없으면 undefined — `message` 가 기본 문구인지 구분할 때 쓴다. */
    readonly serverMessage?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** 로그인 만료 에러. 요청 전 만료 확인과 서버의 로그인 리다이렉트 응답이 같은 에러를 쓴다. */
export function createSessionExpiredError(): ApiError {
  return new ApiError('로그인이 만료되었습니다. 다시 로그인해 주세요.', 401);
}

let instance: AxiosInstance | null = null;

/** 앱이 던진 에러(재발급 실패 등)를 화면이 그대로 보여 줄 수 있는 `ApiError` 로 맞춘다. */
function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const message = error instanceof Error && error.message ? error.message : '';
  return new ApiError(message || '네트워크 오류가 발생했습니다.');
}

export function configureApi(config: ApiConfig) {
  const client = axios.create({ baseURL: config.baseURL, timeout: 10_000 });
  instance = client;

  /**
   * 인증 실패한 요청을 재발급한 토큰으로 한 번 다시 보낸다. 재발급할 수 없으면 기존처럼 로그아웃시키고 만료 에러로 끝낸다.
   * `fallback` 은 재발급을 쓰지 않을 때 돌려줄 에러다.
   */
  const retryWithNewToken = async (
    request: RetriableRequestConfig | undefined,
    fallback: ApiError,
  ): Promise<AxiosResponse> => {
    if (!config.refreshAccessToken || !request || request._authRetried) {
      config.onUnauthorized?.();
      throw fallback;
    }

    let token: string | null;
    try {
      token = await config.refreshAccessToken();
    } catch (error) {
      // 재발급 결과를 모른다 — 로그아웃하지 않고 이 요청만 실패시킨다.
      throw toApiError(error);
    }

    if (!token) {
      config.onUnauthorized?.();
      throw createSessionExpiredError();
    }

    request._authRetried = true;
    request.headers.Authorization = `Bearer ${token}`;
    return client.request(request);
  };

  client.interceptors.request.use(async (req) => {
    let token: string | null;
    try {
      token = await config.getAccessToken();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) config.onUnauthorized?.();
      throw toApiError(error);
    }
    if (token) req.headers.Authorization = `Bearer ${token}`;
    return req;
  });

  client.interceptors.response.use(
    (res) => {
      // 예전 서버는 인증 실패 시 401 대신 302 로 로그인 페이지(HTML)를 돌려준다.
      // 캡티브 포털·프록시 오류 페이지 같은 다른 HTML 은 로그아웃 사유가 아니므로, 최종 주소가 /login 일 때만 인증 실패로 본다.
      if (isLoginRedirect(res)) {
        return retryWithNewToken(res.config, createSessionExpiredError());
      }
      return res;
    },
    (error: AxiosError<unknown> | ApiError) => {
      // 요청 인터셉터가 던진 에러(세션 만료)도 이 핸들러를 거친다 — 이미 정규화된 에러는 그대로 넘긴다.
      if (error instanceof ApiError) return Promise.reject(error);
      const status = error.response?.status;
      const body = readErrorBody(error.response?.data);
      const apiError = new ApiError(
        getErrorMessage(error, body),
        status,
        isTimeout(error) ? API_TIMEOUT_CODE : body.code,
        body.message,
      );
      if (status === 401) return retryWithNewToken(error.config, apiError);
      return Promise.reject(apiError);
    },
  );
}

function isLoginRedirect(res: AxiosResponse): boolean {
  if (!isHtmlResponse(res.headers)) return false;
  const responseURL = (res.request as { responseURL?: unknown } | undefined)?.responseURL;
  // RN 의 URL 폴리필은 pathname 을 지원하지 않아 문자열로 본다. 쿼리·해시를 떼고 경로 끝이 /login 인지 확인.
  return typeof responseURL === 'string' && /^[^?#]*\/login\/?(?:[?#]|$)/.test(responseURL);
}

function isHtmlResponse(headers: unknown): boolean {
  const contentType =
    headers instanceof AxiosHeaders
      ? headers.getContentType()
      : (headers as Record<string, unknown> | undefined)?.['content-type'];
  return typeof contentType === 'string' && contentType.includes('text/html');
}

function readErrorBody(data: unknown): { message?: string; code?: string } {
  if (typeof data !== 'object' || data === null) return {};
  const { message, code } = data as Record<string, unknown>;
  return {
    message: typeof message === 'string' && message.trim() ? message : undefined,
    code: typeof code === 'string' ? code : undefined,
  };
}

function isTimeout(error: AxiosError): boolean {
  return !error.response && error.code === 'ECONNABORTED';
}

function getErrorMessage(error: AxiosError, body: { message?: string }): string {
  if (body.message) return body.message;
  if (error.response) return `요청을 처리하지 못했습니다. (HTTP ${error.response.status})`;
  if (isTimeout(error)) return '요청 시간이 초과되었습니다.';
  return '네트워크 오류가 발생했습니다.';
}

interface ResponseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

/** 응답을 스키마로 검증한다. 스펙이 다르면 화면이 아니라 여기서 `ApiError` 로 실패한다. */
export function parseResponse<T>(schema: ResponseSchema<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError('서버 응답 형식이 올바르지 않습니다.');
  return parsed.data;
}

export function api(): AxiosInstance {
  if (!instance) throw new ApiError('configureApi() 가 먼저 호출되어야 합니다.');
  return instance;
}
