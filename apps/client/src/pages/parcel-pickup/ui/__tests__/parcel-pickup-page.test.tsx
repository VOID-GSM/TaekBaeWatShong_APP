import AsyncStorage from '@react-native-async-storage/async-storage';
import type * as TaekbaeApi from '@taekbae/api';
import { ApiError, parcelKeys } from '@taekbae/api';
import type { MyParcelListParams, Parcel, ParcelClaimQr } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type * as React from 'react';

import { useAuthStore } from '@/features/auth';

import { ParcelPickupPage } from '../parcel-pickup-page';

/** `GET /parcel/me` 대신 불리는 요청 */
const mockFetchMine = jest.fn<Promise<Parcel[]>, [MyParcelListParams]>();
/** `GET /parcel/delegated` 대신 불리는 요청 */
const mockFetchDelegated = jest.fn<Promise<Parcel[]>, []>();
/** `POST /parcel/claim-qr` 대신 불리는 요청 */
const mockIssueQr = jest.fn<Promise<ParcelClaimQr>, []>();

jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual<typeof TaekbaeApi>('@taekbae/api');
  return {
    ...actual,
    // 요청 함수는 팩토리 안에서 모듈 내부 참조로 불려 export 를 바꿔도 안 바뀐다 — 팩토리째 바꾼다.
    parcelQueries: {
      mine: (params: MyParcelListParams = {}) => ({
        queryKey: actual.parcelKeys.mine(params),
        queryFn: () => mockFetchMine(params),
      }),
      delegated: () => ({
        queryKey: actual.parcelKeys.delegated(),
        queryFn: () => mockFetchDelegated(),
      }),
      // 만료·재발급 간격 같은 옵션은 실제 값을 쓰고 요청만 바꾼다.
      claimQr: () => ({ ...actual.parcelQueries.claimQr(), queryFn: () => mockIssueQr() }),
    },
  };
});

// 내비게이터 없이 렌더하므로 마운트하면 화면에 들어온 것으로 보고, 다른 탭으로 가는 것은 setFocused 로 흉내 낸다.
const mockFocus: { set?: (focused: boolean) => void } = {};
jest.mock('expo-router', () => {
  const { useEffect, useState } = jest.requireActual<typeof React>('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      const [focused, setFocused] = useState(true);
      useEffect(() => {
        mockFocus.set = setFocused;
      }, []);
      useEffect(() => (focused ? effect() : undefined), [effect, focused]);
    },
  };
});

jest.setTimeout(10_000);

const setFocused = (focused: boolean) => act(async () => mockFocus.set?.(focused));

const pad = (value: number) => String(value).padStart(2, '0');
/** 기기 로컬 시각을 서버 LocalDateTime 문자열로 */
const toLocal = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const USER_ID = 3;

const qrA: ParcelClaimQr = {
  qrToken: '8d3c2f4e-1b6a-4c7d-9e0f-2a3b4c5d6e7f',
  qrImageUrl: 'data:image/png;base64,AAAA',
  expiresInSeconds: 300,
};
const qrB: ParcelClaimQr = {
  qrToken: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9',
  qrImageUrl: 'data:image/png;base64,BBBB',
  expiresInSeconds: 300,
};

const QR_IMAGE = '김학생님의 택배 수령 QR 코드';
const REFRESH = { name: 'QR 새로 받기' };
const RETRY = { name: 'QR 다시 받기' };

function claimedToday(id: number): Parcel {
  return {
    id,
    deliveryCompany: 'CJ대한통운',
    invoiceNumber: `55673388110${id}`,
    alias: '운동화',
    ownerName: '김학생',
    status: 'CLAIMED',
    claimedAt: toLocal(new Date(Date.now() - 12_000)),
  };
}

const delegatedParcel: Parcel = {
  id: 9,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  ownerName: '홍길동',
  status: 'ARRIVED',
};

async function renderPage(claimed: Parcel[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  queryClient.setQueryData(parcelKeys.mine({ status: 'CLAIMED' }), claimed);
  await render(
    <QueryClientProvider client={queryClient}>
      <ParcelPickupPage />
    </QueryClientProvider>,
  );
  return queryClient;
}

/** 카드에 보이는 QR 이미지 주소 */
const shownQrUri = () =>
  (screen.getByTestId('pickup-qr-image').props as { source: { uri: string } }).source.uri;

describe('ParcelPickupPage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockIssueQr.mockReset();
    mockIssueQr.mockResolvedValue(qrA);
    mockFetchMine.mockReset();
    mockFetchMine.mockResolvedValue([]);
    mockFetchDelegated.mockReset();
    mockFetchDelegated.mockResolvedValue([]);
    useAuthStore.setState({
      status: 'authenticated',
      user: { id: USER_ID, email: 's@gsm.hs.kr', name: '김학생', role: 'STUDENT' },
      error: null,
    });
  });

  describe('내 수령 QR', () => {
    it('화면에 들어오면 버튼 없이 수령 QR 을 받아 보여 준다', async () => {
      mockIssueQr.mockResolvedValue(qrA);
      await renderPage();

      expect(await screen.findByLabelText(QR_IMAGE)).toBeOnTheScreen();
      expect(mockIssueQr).toHaveBeenCalledTimes(1);
      expect(shownQrUri()).toBe(qrA.qrImageUrl);
      expect(screen.getByText('택배함 스캐너에 이 QR을 보여 주세요')).toBeOnTheScreen();
    });

    it('QR 새로 받기를 누르면 새 QR 로 바꾼다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValueOnce(qrB);
      await renderPage();
      await screen.findByLabelText(QR_IMAGE);

      await fireEvent.press(screen.getByRole('button', REFRESH));

      // 버튼은 받는 중에도(비활성으로) 남아 있어, 버튼이 아니라 QR 이미지가 바뀌기를 기다린다.
      await waitFor(() => expect(shownQrUri()).toBe(qrB.qrImageUrl));
      expect(mockIssueQr).toHaveBeenCalledTimes(2);
    });

    it('회수한 택배가 생기면 찍혀서 폐기된 QR 대신 새 QR 을 받는다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValueOnce(qrB);
      const queryClient = await renderPage();
      await screen.findByLabelText(QR_IMAGE);
      expect(mockIssueQr).toHaveBeenCalledTimes(1);

      await act(async () => {
        queryClient.setQueryData(parcelKeys.mine({ status: 'CLAIMED' }), [claimedToday(1)]);
      });

      expect(await screen.findByText('5567 3388 1101')).toBeOnTheScreen();
      expect(mockIssueQr).toHaveBeenCalledTimes(2);
    });

    it('부탁받은 택배를 회수해 목록에서 빠지면 새 QR 을 받는다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValueOnce(qrB);
      mockFetchDelegated.mockResolvedValue([delegatedParcel]);
      const queryClient = await renderPage();
      await screen.findByLabelText(QR_IMAGE);
      await waitFor(() =>
        expect(queryClient.getQueryData(parcelKeys.delegated())).toEqual([delegatedParcel]),
      );
      // 목록을 처음 받은 것은 회수가 아니다.
      expect(mockIssueQr).toHaveBeenCalledTimes(1);

      await act(async () => {
        queryClient.setQueryData(parcelKeys.delegated(), []);
      });

      await waitFor(() => expect(shownQrUri()).toBe(qrB.qrImageUrl));
      expect(mockIssueQr).toHaveBeenCalledTimes(2);
    });

    it('다른 화면을 보는 동안 목록에서 빠졌으면 돌아왔을 때 새 QR 을 받는다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValue(qrB);
      mockFetchDelegated.mockResolvedValue([delegatedParcel]);
      const queryClient = await renderPage();
      await screen.findByLabelText(QR_IMAGE);

      await setFocused(false);
      await act(async () => {
        queryClient.setQueryData(parcelKeys.delegated(), []);
      });
      expect(mockIssueQr).toHaveBeenCalledTimes(1);
      await setFocused(true);

      await waitFor(() => expect(shownQrUri()).toBe(qrB.qrImageUrl));
    });

    it('화면을 보는 동안 부탁받은 택배 목록을 다시 불러온다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValue(qrB);
      mockFetchDelegated.mockResolvedValueOnce([delegatedParcel]).mockResolvedValue([]);
      await renderPage();
      await screen.findByLabelText(QR_IMAGE);

      // 폴링 간격 5초를 실제로 기다린다.
      await waitFor(() => expect(shownQrUri()).toBe(qrB.qrImageUrl), { timeout: 8000 });
    });

    it('부탁받은 택배를 불러오지 못해도 내 택배를 회수하면 새 QR 을 받는다', async () => {
      mockIssueQr.mockResolvedValueOnce(qrA).mockResolvedValueOnce(qrB);
      mockFetchDelegated.mockRejectedValue(new ApiError('서버 오류', 500));
      const queryClient = await renderPage();
      await screen.findByLabelText(QR_IMAGE);

      await act(async () => {
        queryClient.setQueryData(parcelKeys.mine({ status: 'CLAIMED' }), [claimedToday(1)]);
      });

      await waitFor(() => expect(shownQrUri()).toBe(qrB.qrImageUrl));
    });

    it('받지 못하면 서버 사유를 알리고 다시 받을 수 있게 둔다', async () => {
      mockIssueQr.mockRejectedValueOnce(new ApiError('잠시 후 다시 시도해 주세요.', 500));
      mockIssueQr.mockResolvedValueOnce(qrA);
      await renderPage();

      expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.');
      expect(screen.queryByLabelText(QR_IMAGE)).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', RETRY));

      expect(await screen.findByLabelText(QR_IMAGE)).toBeOnTheScreen();
      expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    });

    it('선생님 계정도 수령 QR 을 받는다', async () => {
      mockIssueQr.mockResolvedValue(qrA);
      useAuthStore.setState({
        status: 'authenticated',
        user: { id: USER_ID, email: 't@gsm.hs.kr', name: '박선생', role: 'TEACHER' },
        error: null,
      });
      await renderPage();

      expect(await screen.findByLabelText('박선생님의 택배 수령 QR 코드')).toBeOnTheScreen();
    });

    it('예전 버전이 이 기기에 저장한 QR 은 지운다', async () => {
      mockIssueQr.mockResolvedValue(qrA);
      await AsyncStorage.setItem(`pickup-qr/${USER_ID}`, '{"qrToken":"old"}');
      await renderPage();
      await screen.findByLabelText(QR_IMAGE);

      expect(await AsyncStorage.getItem(`pickup-qr/${USER_ID}`)).toBeNull();
    });
  });

  it('오늘 회수한 택배만 최근 회수 순으로 보여준다', async () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    await renderPage([
      {
        id: 1,
        deliveryCompany: 'CJ대한통운',
        invoiceNumber: '556733881102',
        alias: '운동화',
        ownerName: '최서준',
        status: 'CLAIMED',
        arrivedAt: '2026-07-07T10:10:00',
        claimedAt: toLocal(new Date(now.getTime() - 12_000)),
      },
      {
        id: 2,
        deliveryCompany: 'CJ대한통운',
        invoiceNumber: '772099450031',
        alias: '책',
        ownerName: '정하윤',
        status: 'CLAIMED',
        claimedAt: toLocal(yesterday),
      },
    ]);

    expect(await screen.findByText('5567 3388 1102')).toBeOnTheScreen();
    expect(screen.getByText('최서준 · 도착 07.07 10:10')).toBeOnTheScreen();
    expect(screen.queryByText(/구역/)).toBeNull();
    expect(screen.getByText('1건')).toBeOnTheScreen();
    expect(screen.queryByText('7720 9945 0031')).not.toBeOnTheScreen();
  });

  it('회수한 택배가 없으면 빈 안내를 보여준다', async () => {
    await renderPage();

    expect(await screen.findByText('오늘 회수한 택배가 아직 없어요')).toBeOnTheScreen();
  });
});
