import AsyncStorage from '@react-native-async-storage/async-storage';
import type * as TaekbaeApi from '@taekbae/api';
import { ApiError, parcelKeys } from '@taekbae/api';
import type { DriverQr, DriverQrCreateRequest, MyParcelListParams, Parcel } from '@taekbae/types';
import type * as ReactQuery from '@tanstack/react-query';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { useEffect as ReactUseEffect } from 'react';

import { useAuthStore } from '@/features/auth';

import { ParcelPickupPage, TEACHER_QR_NOTICE } from '../parcel-pickup-page';

/** `GET /parcel/me` 대신 불리는 요청 */
const mockFetchMine = jest.fn<Promise<Parcel[]>, [MyParcelListParams]>();
/** `POST /qr` 대신 불리는 요청 */
const mockCreateQr = jest.fn<Promise<DriverQr>, [DriverQrCreateRequest]>();

jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual<typeof TaekbaeApi>('@taekbae/api');
  const query = jest.requireActual<typeof ReactQuery>('@tanstack/react-query');
  return {
    ...actual,
    // 요청 함수는 훅 안에서 모듈 내부 참조로 불려 export 를 바꿔도 안 바뀐다 — 훅·팩토리째 바꾼다.
    useCreateDriverQrMutation: () => query.useMutation({ mutationFn: mockCreateQr }),
    parcelQueries: {
      mine: (params: MyParcelListParams = {}) => ({
        queryKey: actual.parcelKeys.mine(params),
        queryFn: () => mockFetchMine(params),
      }),
    },
  };
});

// 화면 포커스는 내비게이터 없이 렌더하므로 마운트 시 한 번 들어온 것으로 본다.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<{ useEffect: typeof ReactUseEffect }>('react');
  return { useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]) };
});

jest.setTimeout(10_000);

const pad = (value: number) => String(value).padStart(2, '0');
/** 기기 로컬 시각을 서버 LocalDateTime 문자열로 */
const toLocal = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const USER_ID = 3;

const issuedQr: DriverQr = {
  id: 11,
  driverName: '김학생',
  deliveryCompany: '학생',
  qrToken: '8d3c2f4e-1b6a-4c7d-9e0f-2a3b4c5d6e7f',
  qrImageUrl: 'data:image/png;base64,AAAA',
  createdAt: '2026-12-21T09:00:00',
};

const ISSUE = { name: '내 QR 발급받기' };
const QR_IMAGE = '김학생님의 택배 수령 QR 코드';

async function renderPage(claimed: Parcel[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  queryClient.setQueryData(parcelKeys.mine({ status: 'CLAIMED' }), claimed);
  return await render(
    <QueryClientProvider client={queryClient}>
      <ParcelPickupPage />
    </QueryClientProvider>,
  );
}

describe('ParcelPickupPage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockCreateQr.mockReset();
    mockFetchMine.mockReset();
    mockFetchMine.mockResolvedValue([]);
    useAuthStore.setState({
      status: 'authenticated',
      user: { id: USER_ID, email: 's@gsm.hs.kr', name: '김학생', role: 'STUDENT' },
      error: null,
    });
  });

  describe('내 수령 QR', () => {
    it('아직 발급하지 않았으면 발급 버튼을 보여 준다', async () => {
      await renderPage();

      expect(await screen.findByRole('button', ISSUE)).toBeOnTheScreen();
      expect(screen.queryByLabelText(QR_IMAGE)).not.toBeOnTheScreen();
    });

    it('발급하면 이름·역할로 QR 을 요청하고, QR 을 보여 주며 이 기기에 저장한다', async () => {
      mockCreateQr.mockResolvedValue(issuedQr);
      await renderPage();

      await fireEvent.press(await screen.findByRole('button', ISSUE));

      expect(await screen.findByLabelText(QR_IMAGE)).toBeOnTheScreen();
      expect(mockCreateQr).toHaveBeenCalledTimes(1);
      expect(mockCreateQr.mock.calls[0]?.[0]).toEqual({
        driverName: '김학생',
        deliveryCompany: '학생',
      });
      expect(screen.getByText('택배함 스캐너에 이 QR을 보여 주세요')).toBeOnTheScreen();
      // 계정당 하나 — 발급한 뒤에는 다시 발급할 수 없다.
      expect(screen.queryByRole('button', ISSUE)).not.toBeOnTheScreen();
      expect(JSON.parse((await AsyncStorage.getItem(`pickup-qr/${USER_ID}`)) ?? 'null')).toEqual(
        issuedQr,
      );
    });

    it('이 기기에 저장된 QR 이 있으면 발급하지 않고 그대로 보여 준다', async () => {
      await AsyncStorage.setItem(`pickup-qr/${USER_ID}`, JSON.stringify(issuedQr));
      await renderPage();

      expect(await screen.findByLabelText(QR_IMAGE)).toBeOnTheScreen();
      expect(mockCreateQr).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', ISSUE)).not.toBeOnTheScreen();
    });

    it('다른 계정이 이 기기에 저장한 QR 은 쓰지 않는다', async () => {
      await AsyncStorage.setItem(`pickup-qr/${USER_ID + 1}`, JSON.stringify(issuedQr));
      await renderPage();

      expect(await screen.findByRole('button', ISSUE)).toBeOnTheScreen();
    });

    it('저장된 값이 깨졌으면 지우고 다시 발급받게 한다', async () => {
      await AsyncStorage.setItem(`pickup-qr/${USER_ID}`, '{"broken":true}');
      await renderPage();

      expect(await screen.findByRole('button', ISSUE)).toBeOnTheScreen();
      expect(await AsyncStorage.getItem(`pickup-qr/${USER_ID}`)).toBeNull();
    });

    it('발급에 실패하면 서버 사유를 알리고 다시 시도할 수 있게 둔다', async () => {
      mockCreateQr.mockRejectedValue(new ApiError('권한이 없습니다.', 403));
      await renderPage();

      await fireEvent.press(await screen.findByRole('button', ISSUE));

      expect(await screen.findByRole('alert')).toHaveTextContent('권한이 없습니다.');
      expect(screen.getByRole('button', ISSUE)).toBeOnTheScreen();
      expect(await AsyncStorage.getItem(`pickup-qr/${USER_ID}`)).toBeNull();
    });
  });

  it('선생님 계정은 QR 을 발급할 수 없어 발급 버튼 대신 안내한다', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: { id: USER_ID, email: 't@gsm.hs.kr', name: '박선생', role: 'TEACHER' },
      error: null,
    });
    await renderPage();

    expect(await screen.findByText(TEACHER_QR_NOTICE)).toBeOnTheScreen();
    expect(screen.queryByRole('button', ISSUE)).not.toBeOnTheScreen();
    expect(mockCreateQr).not.toHaveBeenCalled();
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
        zone: 'F',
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
        zone: 'E',
        status: 'CLAIMED',
        claimedAt: toLocal(yesterday),
      },
    ]);

    expect(await screen.findByText('5567 3388 1102')).toBeOnTheScreen();
    expect(screen.getByText('최서준 · 도착 07.07 10:10')).toBeOnTheScreen();
    expect(screen.getByLabelText('F구역')).toBeOnTheScreen();
    expect(screen.getByText('1건')).toBeOnTheScreen();
    expect(screen.queryByText('7720 9945 0031')).not.toBeOnTheScreen();
  });

  it('회수한 택배가 없으면 빈 안내를 보여준다', async () => {
    await renderPage();

    expect(await screen.findByText('오늘 회수한 택배가 아직 없어요')).toBeOnTheScreen();
  });
});
