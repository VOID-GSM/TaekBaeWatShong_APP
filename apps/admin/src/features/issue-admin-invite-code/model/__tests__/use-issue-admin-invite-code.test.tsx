import { configureApi } from '@taekbae/api';
import type { AdminType } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { useIssueAdminInviteCode } from '../use-issue-admin-invite-code';

// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// packages/api 가 default export 의 create 를 쓰므로 같은 객체의 원본을 잡아 둔다.
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(status: number, data: unknown) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => {
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

const issued = { code: 'K7Q2-M9XA', expiresAt: '2026-11-27T12:00:00', maxUses: 3 };

/** 관리자 유형은 기본값이 없어, 발급 테스트는 먼저 고른다. `null` 이면 고르지 않는다. */
async function setup({ adminType = 'STAFF' }: { adminType?: AdminType | null } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useIssueAdminInviteCode(), { wrapper });
  if (adminType !== null) await act(async () => result.current.setAdminType(adminType));
  return result;
}

function requestBody(call: number): unknown {
  return JSON.parse(String(adapter.mock.calls[call]?.[0]?.data));
}

beforeEach(() => {
  adapter.mockReset();
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

describe('useIssueAdminInviteCode', () => {
  it('기본 인원은 1명, 관리자 유형은 고르지 않은 상태이고 결과·에러가 없다', async () => {
    const result = await setup({ adminType: null });

    expect(result.current).toMatchObject({
      adminType: null,
      canIssue: false,
      maxUses: 1,
      inviteCode: null,
      errorMessage: null,
      isPending: false,
    });
  });

  it.each([
    [0, 1],
    [-3, 1],
    [21, 20],
    [100, 20],
    [5, 5],
    [Number.NaN, 1],
  ])('setMaxUses(%s) 는 %s 로 맞춘다', async (value, expected) => {
    const result = await setup();

    await act(async () => result.current.setMaxUses(value));

    expect(result.current.maxUses).toBe(expected);
  });

  it('고른 인원으로 발급하고 결과를 담는다', async () => {
    respond(201, issued);
    const result = await setup();

    await act(async () => result.current.setMaxUses(3));
    await act(async () => result.current.issue());

    await waitFor(() => expect(result.current.inviteCode).toEqual(issued));
    expect(adapter.mock.calls[0]?.[0]?.url).toBe('/admin/invite-codes');
    expect(requestBody(0)).toEqual({ adminType: 'STAFF', maxUses: 3 });
    expect(result.current.isPending).toBe(false);
    expect(result.current.errorMessage).toBeNull();
  });

  it('관리자 유형을 고르지 않으면 발급 요청을 보내지 않는다', async () => {
    const result = await setup({ adminType: null });

    await act(async () => result.current.issue());

    expect(adapter).not.toHaveBeenCalled();
  });

  it('고른 관리자 유형으로 발급한다', async () => {
    respond(201, { ...issued, adminType: 'DRIVER' });
    const result = await setup({ adminType: 'DRIVER' });

    expect(result.current.canIssue).toBe(true);
    await act(async () => result.current.issue());

    await waitFor(() => expect(result.current.inviteCode?.adminType).toBe('DRIVER'));
    expect(requestBody(0)).toEqual({ adminType: 'DRIVER', maxUses: 1 });
  });

  it('다시 발급하면 새 결과로 교체한다', async () => {
    const next = { code: 'ZX81-PQ4W', expiresAt: '2026-11-28T09:00:00', maxUses: 1 };
    respond(201, issued);
    respond(201, next);
    const result = await setup();

    await act(async () => result.current.issue());
    await waitFor(() => expect(result.current.inviteCode).toEqual(issued));
    await act(async () => result.current.issue());

    await waitFor(() => expect(result.current.inviteCode).toEqual(next));
  });

  it('발급 중에 다시 누르면 요청을 한 번만 보낸다', async () => {
    respond(201, issued);
    const result = await setup();

    await act(async () => {
      result.current.issue();
      result.current.issue();
    });

    await waitFor(() => expect(result.current.inviteCode).toEqual(issued));
    expect(adapter).toHaveBeenCalledTimes(1);

    // 끝난 뒤에는 다시 발급할 수 있다.
    respond(201, { ...issued, code: 'ABCD-EFGH' });
    await act(async () => result.current.issue());
    await waitFor(() => expect(result.current.inviteCode?.code).toBe('ABCD-EFGH'));
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it('실패하면 이전 결과를 그대로 두고 문구를 보여준다', async () => {
    const message = '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.';
    respond(201, issued);
    respond(403, { message });
    const result = await setup();

    await act(async () => result.current.issue());
    await waitFor(() => expect(result.current.inviteCode).toEqual(issued));
    await act(async () => result.current.issue());

    await waitFor(() => expect(result.current.errorMessage).toBe(message));
    expect(result.current.inviteCode).toEqual(issued);
  });

  it.each([
    [400, '초대 인원은 1명 이상 20명 이하로 지정해주세요.'],
    [403, '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.'],
  ])('%i 응답이면 서버 문구를 보여준다', async (status, message) => {
    respond(status, { message });
    const result = await setup();

    await act(async () => result.current.issue());

    await waitFor(() => expect(result.current.errorMessage).toBe(message));
    expect(result.current.inviteCode).toBeNull();
  });

  it('문구 없는 403 은 권한 안내 문구를 보여준다', async () => {
    respond(403, { status: 403, error: 'Forbidden' });
    const result = await setup();

    await act(async () => result.current.issue());

    await waitFor(() =>
      expect(result.current.errorMessage).toBe('관리자 권한이 없어요. 다시 로그인해 주세요.'),
    );
  });

  it('문구 없는 다른 실패는 기본 에러 문구를 보여준다', async () => {
    respond(500, {});
    const result = await setup();

    await act(async () => result.current.issue());

    await waitFor(() =>
      expect(result.current.errorMessage).toBe('요청을 처리하지 못했습니다. (HTTP 500)'),
    );
  });
});
