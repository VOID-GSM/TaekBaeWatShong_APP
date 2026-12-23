import { api, ApiError, configureApi } from '@taekbae/api';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';

// 네트워크 대신 axios adapter 를 바꿔 끼운다(api.test.tsx 와 같은 방식).
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

// 재요청은 같은 config 를 다시 쓰므로 보낼 때의 헤더를 따로 적어 둔다.
const sentAuthorizations: unknown[] = [];

function respondOnce(status: number, data: unknown = {}) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => {
    sentAuthorizations.push(config.headers.Authorization);
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

function sentAuthorization(call: number): unknown {
  return sentAuthorizations[call];
}

let accessToken = 'old';
const onUnauthorized = jest.fn();
const refreshAccessToken = jest.fn<Promise<string | null>, []>();

beforeEach(() => {
  adapter.mockReset();
  sentAuthorizations.length = 0;
  onUnauthorized.mockReset();
  refreshAccessToken.mockReset();
  accessToken = 'old';
  configureApi({
    baseURL: 'https://api.example.test',
    getAccessToken: async () => accessToken,
    onUnauthorized,
    refreshAccessToken,
  });
});

describe('401 with refreshAccessToken', () => {
  it('refreshes and retries the request once with the new token', async () => {
    refreshAccessToken.mockImplementation(async () => {
      accessToken = 'new';
      return 'new';
    });
    respondOnce(401, { message: '로그인이 필요합니다.' });
    respondOnce(200, { ok: true });

    await expect(api().get('/parcels')).resolves.toMatchObject({ data: { ok: true } });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(sentAuthorization(0)).toBe('Bearer old');
    expect(sentAuthorization(1)).toBe('Bearer new');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('does not refresh again when the retried request is also 401', async () => {
    refreshAccessToken.mockResolvedValue('new');
    respondOnce(401);
    respondOnce(401);

    await expect(api().get('/parcels')).rejects.toMatchObject({ status: 401 });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('signs out when the session cannot be refreshed', async () => {
    refreshAccessToken.mockResolvedValue(null);
    respondOnce(401);

    await expect(api().get('/parcels')).rejects.toMatchObject({
      status: 401,
      message: '로그인이 만료되었습니다. 다시 로그인해 주세요.',
    });

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('only fails the request when refreshing throws (offline)', async () => {
    refreshAccessToken.mockRejectedValue(new Error('네트워크 오류가 발생했습니다.'));
    respondOnce(401);

    const error: unknown = await api()
      .get('/parcels')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: '네트워크 오류가 발생했습니다.' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('does not refresh other errors', async () => {
    respondOnce(500);

    await expect(api().get('/parcels')).rejects.toMatchObject({ status: 500 });
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it('refreshes on the legacy login redirect too', async () => {
    refreshAccessToken.mockImplementation(async () => {
      accessToken = 'new';
      return 'new';
    });
    adapter.mockImplementationOnce(async (config) => {
      sentAuthorizations.push(config.headers.Authorization);
      return {
        data: '<html></html>',
        status: 200,
        statusText: '',
        headers: { 'content-type': 'text/html' },
        config,
        request: { responseURL: 'https://api.example.test/login' },
      };
    });
    respondOnce(200, { ok: true });

    await expect(api().get('/parcels')).resolves.toMatchObject({ data: { ok: true } });
    expect(sentAuthorization(1)).toBe('Bearer new');
  });
});

describe('getAccessToken failures', () => {
  it('turns a non-API error into an ApiError without signing out', async () => {
    configureApi({
      baseURL: 'https://api.example.test',
      getAccessToken: async () => {
        throw new Error('네트워크 오류가 발생했습니다.');
      },
      onUnauthorized,
      refreshAccessToken,
    });

    const error: unknown = await api()
      .get('/parcels')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(adapter).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('401 without refreshAccessToken', () => {
  it('signs out right away as before', async () => {
    configureApi({
      baseURL: 'https://api.example.test',
      getAccessToken: async () => accessToken,
      onUnauthorized,
    });
    respondOnce(401);

    await expect(api().get('/parcels')).rejects.toMatchObject({ status: 401 });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
