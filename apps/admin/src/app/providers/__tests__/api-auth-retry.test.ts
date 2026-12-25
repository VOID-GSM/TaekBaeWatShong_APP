// packages/api 에는 테스트 러너가 없어, 401 재발급·재시도를 쓰는 이 앱에서 API 클라이언트 동작을 검증한다.
import { api, configureApi } from '@taekbae/api';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

type Reply = { status: number; data?: unknown; contentType?: string; responseURL?: string };

let token = 'old-token';
const replies: Reply[] = [];
const sentTokens: (string | undefined)[] = [];
const refreshAccessToken = jest.fn<Promise<boolean>, [string | null]>();
const onUnauthorized = jest.fn();

/** 네트워크 대신 응답을 차례로 돌려준다. 2xx 가 아니면 axios 처럼 AxiosError 로 실패시킨다. */
function adapter(config: InternalAxiosRequestConfig) {
  sentTokens.push(config.headers.Authorization as string | undefined);
  const reply = replies.shift() ?? { status: 200, data: {} };
  const response = {
    data: reply.data ?? {},
    status: reply.status,
    statusText: '',
    headers: new AxiosHeaders({ 'content-type': reply.contentType ?? 'application/json' }),
    config,
    request: { responseURL: reply.responseURL ?? `http://test${config.url ?? ''}` },
  };
  if (reply.status >= 200 && reply.status < 300) return Promise.resolve(response);
  return Promise.reject(
    new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, config, response.request, response),
  );
}

beforeEach(() => {
  token = 'old-token';
  replies.length = 0;
  sentTokens.length = 0;
  refreshAccessToken.mockReset();
  onUnauthorized.mockReset();
  configureApi({
    baseURL: 'http://test',
    getAccessToken: async () => token,
    refreshAccessToken,
    onUnauthorized,
  });
  api().defaults.adapter = adapter;
});

describe('configureApi 401 재발급', () => {
  it('401 을 받으면 재발급한 뒤 새 토큰으로 한 번 다시 보낸다', async () => {
    replies.push({ status: 401 }, { status: 200, data: { ok: true } });
    refreshAccessToken.mockImplementation(async () => {
      token = 'new-token';
      return true;
    });

    await expect(api().get('/parcel')).resolves.toMatchObject({ data: { ok: true } });

    expect(refreshAccessToken).toHaveBeenCalledWith('old-token');
    expect(sentTokens).toEqual(['Bearer old-token', 'Bearer new-token']);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('로그인 페이지로 리다이렉트된 응답도 재발급 후 다시 보낸다', async () => {
    replies.push(
      { status: 200, data: '<html>', contentType: 'text/html', responseURL: 'http://test/login' },
      { status: 200, data: { ok: true } },
    );
    refreshAccessToken.mockResolvedValue(true);

    await expect(api().get('/parcel')).resolves.toMatchObject({ data: { ok: true } });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('재발급할 수 없으면 로그아웃시키고 401 로 실패한다', async () => {
    replies.push({ status: 401 });
    refreshAccessToken.mockResolvedValue(false);

    await expect(api().get('/parcel')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(sentTokens).toHaveLength(1);
  });

  it('다시 보낸 요청도 401 이면 또 재발급하지 않고 로그아웃시킨다', async () => {
    replies.push({ status: 401 }, { status: 401 });
    refreshAccessToken.mockResolvedValue(true);

    await expect(api().get('/parcel')).rejects.toMatchObject({ status: 401 });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('재발급이 네트워크 오류로 실패하면 로그아웃시키지 않는다', async () => {
    replies.push({ status: 401 });
    refreshAccessToken.mockRejectedValue(new Error('offline'));

    await expect(api().get('/parcel')).rejects.toThrow('offline');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('401 이 아닌 오류는 재발급하지 않는다', async () => {
    replies.push({ status: 403, data: { message: '권한이 없습니다.' } });

    await expect(api().get('/parcel')).rejects.toMatchObject({ status: 403 });
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });
});
