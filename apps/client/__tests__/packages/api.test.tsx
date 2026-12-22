import {
  API_TIMEOUT_CODE,
  ApiError,
  assignParcelZone,
  buildOAuthLoginUrl,
  claimQrRefreshDelay,
  configureApi,
  createSessionExpiredError,
  fetchAllParcels,
  fetchAllReports,
  fetchMyParcels,
  fetchParcelsByZone,
  issueAdminInviteCode,
  issueParcelClaimQr,
  parcelKeys,
  parcelQueries,
  useAssignParcelZoneMutation,
  useCreateReportMutation,
  useIssueAdminInviteCodeMutation,
  useRegisterParcelMutation,
} from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

// packages/api 에 jest 가 아직 없어 앱에서 공개 API 로 검증한다.
// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// packages/api 가 default export 의 create 를 쓰므로 같은 객체의 원본을 잡아 둔다.
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(status: number, data: unknown) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => {
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw new AxiosError('error', undefined, config, undefined, response);
    }
    return response;
  });
}

const parcel = {
  id: 1,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  status: 'ARRIVED',
  unclaimedDays: 0,
  createdAt: '2026-07-05T09:00:00',
};

const report = {
  id: 3,
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  lostEstimatedAt: '2026-07-06T15:30:00',
  content: '현관 앞에 없어요',
  progress: 'RECEIVED',
  createdAt: '2026-07-06T16:00:00',
};

const onUnauthorized = jest.fn();

beforeEach(() => {
  adapter.mockReset();
  onUnauthorized.mockReset();
  configureApi({
    baseURL: 'https://api.example.test',
    getAccessToken: async () => 'token-1',
    onUnauthorized,
  });
});

describe('issueParcelClaimQr', () => {
  const claimQr = {
    qrToken: '8d3c2f4e-1b6a-4c7d-9e0f-2a3b4c5d6e7f',
    qrImageUrl: 'data:image/png;base64,AAAA',
    expiresInSeconds: 300,
  };

  it('POST /parcel/claim-qr 를 본문 없이 보내고 응답을 파싱한다', async () => {
    respond(201, claimQr);

    await expect(issueParcelClaimQr()).resolves.toEqual(claimQr);

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('post');
    expect(config?.url).toBe('/parcel/claim-qr');
    expect(config?.data).toBeUndefined();
  });

  it('QR 이미지가 data URL 이 아니면 ApiError 로 실패한다', async () => {
    respond(201, { ...claimQr, qrImageUrl: 'https://example.test/qr.png' });

    await expect(issueParcelClaimQr()).rejects.toBeInstanceOf(ApiError);
  });

  it('만료 30초 전에 다시 받고, 만료가 아주 짧아도 너무 자주 받지 않는다', () => {
    expect(claimQrRefreshDelay({ expiresInSeconds: 300 })).toBe(270_000);
    expect(claimQrRefreshDelay({ expiresInSeconds: 35 })).toBe(10_000);
    expect(claimQrRefreshDelay({ expiresInSeconds: 5 })).toBe(5_000);
  });

  it('수령 QR 캐시는 택배 목록 무효화(parcelKeys.all)에 휩쓸리지 않는다', () => {
    const key = parcelQueries.claimQr().queryKey;
    expect(key.slice(0, parcelKeys.all.length)).not.toEqual([...parcelKeys.all]);
  });
});

describe('fetchMyParcels', () => {
  it('GET /parcel/me 응답을 파싱해 배열을 돌려준다', async () => {
    respond(200, { parcels: [parcel] });

    await expect(fetchMyParcels({ status: 'ARRIVED' })).resolves.toEqual([parcel]);

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.url).toBe('/parcel/me');
    expect(config?.params).toEqual({ status: 'ARRIVED' });
    expect(config?.headers.Authorization).toBe('Bearer token-1');
  });

  it('스펙이 다르면 ApiError 로 실패한다', async () => {
    respond(200, { parcels: [{ id: '1' }] });

    const error = await fetchMyParcels().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: '서버 응답 형식이 올바르지 않습니다.' });
  });

  it('서버 message 를 ApiError 로 정규화한다', async () => {
    respond(404, { message: '택배를 찾을 수 없습니다.' });

    const error = await fetchMyParcels().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: '택배를 찾을 수 없습니다.',
      status: 404,
      serverMessage: '택배를 찾을 수 없습니다.',
    });
  });

  it('message 가 없는 에러 바디는 기본 문구를 쓰고 serverMessage 는 비운다', async () => {
    respond(403, { status: 403, error: 'Forbidden' });

    const error = await fetchMyParcels().catch((e: unknown) => e);
    expect(error).toMatchObject({
      message: '요청을 처리하지 못했습니다. (HTTP 403)',
      status: 403,
    });
    expect((error as ApiError).serverMessage).toBeUndefined();
  });

  it('응답 없이 시간이 초과되면 code 로 구분할 수 있고, 다른 네트워크 오류에는 붙지 않는다', async () => {
    adapter.mockImplementationOnce(async (config) => {
      throw new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED, config);
    });
    await expect(fetchMyParcels()).rejects.toMatchObject({
      code: API_TIMEOUT_CODE,
      status: undefined,
    });

    adapter.mockImplementationOnce(async (config) => {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    });
    const error = await fetchMyParcels().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBeUndefined();
  });

  it('401 이면 onUnauthorized 를 부른다', async () => {
    respond(401, {});

    await expect(fetchMyParcels()).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  function respondHtml(responseURL: string) {
    adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => ({
      data: '<!DOCTYPE html><html></html>',
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'text/html;charset=UTF-8' },
      config,
      request: { responseURL },
    }));
  }

  it('로그인 페이지로 리다이렉트된 HTML 응답은 인증 실패로 본다', async () => {
    respondHtml('https://api.example.test/login?redirect=1');

    await expect(fetchMyParcels()).rejects.toMatchObject({
      message: '로그인이 만료되었습니다. 다시 로그인해 주세요.',
      status: 401,
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('로그인 페이지가 아닌 HTML(캡티브 포털 등)은 로그아웃시키지 않는다', async () => {
    respondHtml('http://captive.portal.test/welcome');

    await expect(fetchMyParcels()).rejects.toMatchObject({
      message: '서버 응답 형식이 올바르지 않습니다.',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('토큰이 만료됐으면 요청을 보내지 않고 onUnauthorized 를 부른다', async () => {
    configureApi({
      baseURL: 'https://api.example.test',
      getAccessToken: async () => {
        throw createSessionExpiredError();
      },
      onUnauthorized,
    });

    await expect(fetchMyParcels()).rejects.toMatchObject({
      message: '로그인이 만료되었습니다. 다시 로그인해 주세요.',
      status: 401,
    });
    expect(adapter).not.toHaveBeenCalled();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('useCreateReportMutation', () => {
  it('POST /report 후 parcel 쿼리를 invalidate 한다', async () => {
    respond(201, report);
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { gcTime: Infinity },
        mutations: { retry: false, gcTime: Infinity },
      },
    });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = await renderHook(() => useCreateReportMutation(), { wrapper });
    const request = {
      invoiceNumber: '604122378890',
      lostEstimatedAt: '2026-07-06T15:30:00',
      content: '현관 앞에 없어요',
    };

    await act(async () => {
      await expect(result.current.mutateAsync(request)).resolves.toEqual(report);
    });

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('post');
    expect(config?.url).toBe('/report');
    expect(JSON.parse(String(config?.data))).toEqual(request);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
  });
});

describe('fetchAllReports', () => {
  const summary = {
    id: 3,
    reporterName: '김민준',
    studentNumber: null,
    alias: '겨울 패딩',
    invoiceNumber: '604122378890',
    lostEstimatedAt: '2026-07-06T15:30:00',
    progress: 'RECEIVED',
    chatRoomId: null,
    createdAt: '2026-07-06T16:00:00',
  };

  it('GET /report 응답의 신고 목록을 돌려준다 (서버가 아직 보내지 않는 필드가 없어도 통과)', async () => {
    respond(200, { reports: [summary] });

    await expect(fetchAllReports()).resolves.toEqual([summary]);
    expect(adapter.mock.calls[0]?.[0].url).toBe('/report');
  });

  it('서버가 택배사·내용·역할을 보내면 함께 돌려준다', async () => {
    const enriched = {
      ...summary,
      deliveryCompany: 'CJ대한통운',
      content: '현관 앞에 없어요',
      reporterRole: 'STUDENT',
    };
    respond(200, { reports: [enriched] });

    await expect(fetchAllReports()).resolves.toEqual([enriched]);
  });

  it('모르는 진행 상태가 와도 목록을 돌려준다', async () => {
    respond(200, { reports: [{ ...summary, progress: 'REJECTED' }] });

    await expect(fetchAllReports()).resolves.toEqual([{ ...summary, progress: 'REJECTED' }]);
  });

  it('응답 형식이 다르면 ApiError 로 실패한다', async () => {
    respond(200, { reports: [{ ...summary, id: '3' }] });

    await expect(fetchAllReports()).rejects.toBeInstanceOf(ApiError);
  });
});

describe('useRegisterParcelMutation', () => {
  function setup() {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { gcTime: Infinity },
        mutations: { retry: false, gcTime: Infinity },
      },
    });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return { invalidate, wrapper };
  }

  const request = {
    invoiceNumber: '604122378890',
    deliveryCompany: 'CJ대한통운',
    alias: '겨울 패딩',
  };

  it('POST /parcel 후 parcel 쿼리를 invalidate 한다', async () => {
    respond(201, { ...parcel, status: 'PENDING' });
    const { invalidate, wrapper } = setup();
    const { result } = await renderHook(() => useRegisterParcelMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(request)).resolves.toMatchObject({
        invoiceNumber: '604122378890',
        status: 'PENDING',
      });
    });

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('post');
    expect(config?.url).toBe('/parcel');
    expect(JSON.parse(String(config?.data))).toEqual(request);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
  });

  it.each([
    [400, '유효하지 않은 운송장 번호이거나 조회할 수 없는 택배입니다.'],
    [409, '이미 등록된 운송장 번호입니다.'],
  ])(
    '%i 응답이면 서버 문구를 ApiError 로 넘기고 invalidate 하지 않는다',
    async (status, message) => {
      respond(status, { message });
      const { invalidate, wrapper } = setup();
      const { result } = await renderHook(() => useRegisterParcelMutation(), { wrapper });

      await act(async () => {
        await expect(result.current.mutateAsync(request)).rejects.toMatchObject({
          status,
          message,
        });
      });

      expect(invalidate).not.toHaveBeenCalled();
    },
  );
});

describe('fetchAllParcels', () => {
  it('GET /parcel 응답을 파싱해 배열을 돌려준다', async () => {
    respond(200, { parcels: [{ ...parcel, status: 'PENDING', ownerName: '홍길동' }] });

    await expect(fetchAllParcels({ status: 'PENDING' })).resolves.toEqual([
      { ...parcel, status: 'PENDING', ownerName: '홍길동' },
    ]);

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.url).toBe('/parcel');
    expect(config?.params).toEqual({ status: 'PENDING' });
  });

  it('응답 형식이 다르면 ApiError 로 실패한다', async () => {
    respond(200, { parcels: [{ ...parcel, id: '1' }] });

    await expect(fetchAllParcels()).rejects.toBeInstanceOf(ApiError);
  });

  it('쿼리 키는 상태별로 나뉘고 parcel 키 아래에 있다', () => {
    expect(parcelQueries.adminList({ status: 'PENDING' }).queryKey).toEqual([
      'parcel',
      'admin-list',
      { status: 'PENDING' },
    ]);
    expect(parcelQueries.adminList().queryKey).toEqual(['parcel', 'admin-list', {}]);
  });
});

describe('fetchParcelsByZone', () => {
  const zoneParcel = {
    id: 1,
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    ownerName: '홍길동',
    arrivedAt: '2026-07-07T09:48:00',
    unclaimedDays: 0,
  };

  it('GET /parcel/zone 응답의 구역 묶음을 돌려준다 (미배정 그룹은 zone: null)', async () => {
    const zones = [
      { zone: 'A', count: 1, parcels: [zoneParcel] },
      { zone: 'B', count: 0, parcels: [] },
      { zone: null, count: 1, parcels: [{ ...zoneParcel, id: 2, arrivedAt: null }] },
    ];
    respond(200, { zones });

    await expect(fetchParcelsByZone()).resolves.toEqual(zones);
    expect(adapter.mock.calls[0]?.[0].url).toBe('/parcel/zone');
    expect(parcelQueries.adminZones().queryKey).toEqual(['parcel', 'admin-zones']);
  });

  it('모르는 구역 값이 와도 파싱한다', async () => {
    respond(200, { zones: [{ zone: 'G', count: 0, parcels: [] }] });

    await expect(fetchParcelsByZone()).resolves.toHaveLength(1);
  });

  it('응답 형식이 다르면 ApiError 로 실패한다', async () => {
    respond(200, {
      zones: [{ zone: 'A', count: 1, parcels: [{ ...zoneParcel, ownerName: null }] }],
    });

    await expect(fetchParcelsByZone()).rejects.toBeInstanceOf(ApiError);
  });
});

describe('assignParcelZone', () => {
  const assigned = {
    id: 7,
    invoiceNumber: '604122378890',
    zone: 'B',
    status: 'ARRIVED',
    arrivedAt: '2026-07-07T09:48:00',
  };

  it('PATCH /parcel/{id}/zone 에 구역만 바디로 보낸다', async () => {
    respond(200, assigned);

    await expect(assignParcelZone({ parcelId: 7, zone: 'B' })).resolves.toEqual(assigned);

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('patch');
    expect(config?.url).toBe('/parcel/7/zone');
    expect(JSON.parse(String(config?.data))).toEqual({ zone: 'B' });
  });

  it('응답 형식이 다르면 ApiError 로 실패한다', async () => {
    respond(200, { ...assigned, id: '7' });

    await expect(assignParcelZone({ parcelId: 7, zone: 'B' })).rejects.toBeInstanceOf(ApiError);
  });

  describe('useAssignParcelZoneMutation', () => {
    function setup() {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: { gcTime: Infinity },
          mutations: { retry: false, gcTime: Infinity },
        },
      });
      const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
      const wrapper = ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      );
      return { invalidate, wrapper };
    }

    it('성공하면 parcel 쿼리를 invalidate 한다', async () => {
      respond(200, assigned);
      const { invalidate, wrapper } = setup();
      const { result } = await renderHook(() => useAssignParcelZoneMutation(), { wrapper });

      await act(async () => {
        await expect(result.current.mutateAsync({ parcelId: 7, zone: 'B' })).resolves.toEqual(
          assigned,
        );
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
    });

    it('실패하면 서버 문구를 ApiError 로 넘기고, 서버에는 배정됐을 수 있어 parcel 쿼리를 invalidate 한다', async () => {
      respond(404, { message: '택배를 찾을 수 없습니다.' });
      const { invalidate, wrapper } = setup();
      const { result } = await renderHook(() => useAssignParcelZoneMutation(), { wrapper });

      await act(async () => {
        await expect(result.current.mutateAsync({ parcelId: 7, zone: 'B' })).rejects.toMatchObject({
          status: 404,
          message: '택배를 찾을 수 없습니다.',
        });
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
    });
  });
});

describe('buildOAuthLoginUrl', () => {
  const baseUrl = 'https://api.example.test';

  it('초대 코드가 없으면 provider 만 붙인다', () => {
    expect(buildOAuthLoginUrl(baseUrl, { audience: 'admin', provider: 'google' })).toBe(
      'https://api.example.test/auth/admin/login?provider=google',
    );
    expect(buildOAuthLoginUrl(baseUrl, { audience: 'client', provider: 'datagsm' })).toBe(
      'https://api.example.test/auth/login?provider=datagsm',
    );
  });

  it('초대 코드를 inviteCode 쿼리로 붙인다', () => {
    expect(
      buildOAuthLoginUrl(baseUrl, {
        audience: 'admin',
        provider: 'datagsm',
        inviteCode: 'K7Q2M9XA',
      }),
    ).toBe('https://api.example.test/auth/admin/login?provider=datagsm&inviteCode=K7Q2M9XA');
  });

  it('초대 코드를 URL 인코딩한다', () => {
    expect(
      buildOAuthLoginUrl(baseUrl, { audience: 'admin', provider: 'google', inviteCode: 'A B&C=1' }),
    ).toBe('https://api.example.test/auth/admin/login?provider=google&inviteCode=A%20B%26C%3D1');
  });

  it('관리자 로그인은 apple 을 provider 로 보낸다', () => {
    expect(buildOAuthLoginUrl(baseUrl, { audience: 'admin', provider: 'apple' })).toBe(
      'https://api.example.test/auth/admin/login?provider=apple',
    );
  });

  it('빈 초대 코드는 보내지 않는다', () => {
    expect(
      buildOAuthLoginUrl(baseUrl, { audience: 'admin', provider: 'google', inviteCode: '' }),
    ).toBe('https://api.example.test/auth/admin/login?provider=google');
  });
});

describe('issueAdminInviteCode', () => {
  const issued = {
    code: 'K7Q2-M9XA',
    expiresAt: '2026-11-27T12:00:00',
    maxUses: 3,
    adminType: 'STAFF',
  };

  it('POST /admin/invite-codes 에 adminType·maxUses 를 보내고 응답을 파싱한다', async () => {
    respond(201, issued);

    await expect(issueAdminInviteCode({ adminType: 'STAFF', maxUses: 3 })).resolves.toEqual(issued);

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('post');
    expect(config?.url).toBe('/admin/invite-codes');
    expect(JSON.parse(String(config?.data))).toEqual({ adminType: 'STAFF', maxUses: 3 });
    expect(config?.headers.Authorization).toBe('Bearer token-1');
  });

  it('maxUses 가 없으면 adminType 만 보낸다(서버 기본 1명)', async () => {
    respond(201, { ...issued, maxUses: 1, adminType: 'DRIVER' });

    await issueAdminInviteCode({ adminType: 'DRIVER' });

    expect(JSON.parse(String(adapter.mock.calls[0]?.[0]?.data))).toEqual({ adminType: 'DRIVER' });
  });

  it('adminType 이 없는 구버전 응답도 받는다', async () => {
    const { adminType: _adminType, ...legacy } = issued;
    respond(201, legacy);

    await expect(issueAdminInviteCode({ adminType: 'STAFF', maxUses: 3 })).resolves.toEqual(legacy);
  });

  it('응답 형식이 다르면 ApiError 로 실패한다', async () => {
    respond(201, { code: 'K7Q2-M9XA', maxUses: '3' });

    await expect(issueAdminInviteCode({ adminType: 'STAFF', maxUses: 3 })).rejects.toMatchObject({
      message: '서버 응답 형식이 올바르지 않습니다.',
    });
  });

  it('useIssueAdminInviteCodeMutation 은 403 서버 문구를 serverMessage 로 넘긴다', async () => {
    const message = '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.';
    respond(403, { message });
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
    });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = await renderHook(() => useIssueAdminInviteCodeMutation(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ adminType: 'STAFF', maxUses: 1 }),
      ).rejects.toMatchObject({
        status: 403,
        message,
        serverMessage: message,
      });
    });
    // mutation 상태는 notifyManager 의 타이머로 늦게 반영되므로 기다린다.
    await waitFor(() => expect(result.current.error?.serverMessage).toBe(message));
  });
});
