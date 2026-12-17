import type * as TaekbaeApi from '@taekbae/api';
import { ApiError, parcelKeys, useClaimParcelMutation } from '@taekbae/api';
import type {
  MyParcelListParams,
  Parcel,
  ParcelClaimRequest,
  ParcelClaimResponse,
} from '@taekbae/types';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { useEffect as ReactUseEffect } from 'react';
import { AppState, type AppStateStatus, type View } from 'react-native';

import { SAME_BARCODE_COOLDOWN_MS } from '@/features/claim-parcel';

import { ParcelPickupPage } from '../parcel-pickup-page';

/** `GET /parcel/me` 대신 불리는 요청 */
const mockFetchMine = jest.fn<Promise<Parcel[]>, [MyParcelListParams]>();

jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual<typeof TaekbaeApi>('@taekbae/api');
  return {
    ...actual,
    useClaimParcelMutation: jest.fn(),
    // queryOptions 안의 요청 함수는 모듈 내부 참조라 export 를 바꿔도 안 바뀐다 — 팩토리째 바꾼다.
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

type MockPermission = { granted: boolean; canAskAgain: boolean } | null;
let mockPermission: MockPermission = { granted: true, canAskAgain: true };
const mockRequestPermission = jest.fn();
const mockGetPermission = jest.fn();

// 카메라는 네이티브 뷰라 View 로 바꾸고, 바코드 인식은 onBarcodeScanned 를 직접 불러 흉내 낸다.
jest.mock('expo-camera', () => {
  const { View: MockView } = jest.requireActual<{ View: typeof View }>('react-native');
  return {
    CameraView: (props: object) => <MockView {...props} />,
    useCameraPermissions: () => [mockPermission, mockRequestPermission, mockGetPermission],
  };
});

jest.setTimeout(10_000);

const pad = (value: number) => String(value).padStart(2, '0');
/** 기기 로컬 시각을 서버 LocalDateTime 문자열로 */
const toLocal = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const claimParcel = jest.fn<Promise<ParcelClaimResponse>, [ParcelClaimRequest]>();

const earphone: Parcel = {
  id: 7,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '338811025567',
  alias: '무선 이어폰',
  zone: 'A',
  status: 'ARRIVED',
};

function renderPage(claimed: Parcel[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  queryClient.setQueryData(parcelKeys.mine({ status: 'CLAIMED' }), claimed);
  return render(
    <QueryClientProvider client={queryClient}>
      <ParcelPickupPage />
    </QueryClientProvider>,
  );
}

/** 카메라가 바코드 한 건을 읽는다. 같은 바코드면 실제 카메라처럼 연달아 여러 번 보낼 수 있다. */
async function scan(data: string) {
  await fireEvent(screen.getByTestId('invoice-camera'), 'barcodeScanned', {
    type: 'code128',
    data,
  });
}

const CONFIRM = { name: '회수 완료 처리' };

describe('ParcelPickupPage', () => {
  beforeEach(() => {
    mockPermission = { granted: true, canAskAgain: true };
    mockRequestPermission.mockReset();
    mockGetPermission.mockReset();
    claimParcel.mockReset();
    mockFetchMine.mockReset();
    mockFetchMine.mockImplementation(async (params) =>
      params.status === 'CLAIMED' ? [] : [earphone],
    );
    jest.mocked(useClaimParcelMutation).mockImplementation(() =>
      useMutation<ParcelClaimResponse, ApiError, ParcelClaimRequest>({
        mutationFn: (request) => claimParcel(request),
      }),
    );
  });

  it('스캔하면 회수 전에 택배 정보를 확인 카드로 보여준다', async () => {
    await renderPage();

    await scan('338811025567');

    expect(await screen.findByText('무선 이어폰')).toBeOnTheScreen();
    expect(screen.getByText('A구역 · 3388 1102 5567')).toBeOnTheScreen();
    expect(screen.getByRole('button', CONFIRM)).toBeOnTheScreen();
    expect(screen.queryByText('방금 회수한 택배')).not.toBeOnTheScreen();
    expect(claimParcel).not.toHaveBeenCalled();
  });

  it('회수 완료 처리를 누르면 회수를 요청하고 완료 안내를 띄운 뒤 카드를 닫는다', async () => {
    claimParcel.mockResolvedValue({
      id: 7,
      invoiceNumber: '338811025567',
      alias: '무선 이어폰',
      status: 'CLAIMED',
      message: '회수가 완료되었습니다!',
    });
    await renderPage();
    await scan('338811025567');

    await fireEvent.press(await screen.findByRole('button', CONFIRM));

    expect(claimParcel).toHaveBeenCalledWith({ invoiceNumber: '338811025567' });
    expect(await screen.findByText('회수가 완료되었습니다!')).toBeOnTheScreen();
    expect(screen.queryByRole('button', CONFIRM)).not.toBeOnTheScreen();
    expect(screen.getByText('방금 회수한 택배')).toBeOnTheScreen();
  });

  it('바코드 값을 숫자만 남긴 운송장 번호로 바꿔 조회한다', async () => {
    await renderPage();

    await scan('3388-1102-5567');

    expect(await screen.findByText('무선 이어폰')).toBeOnTheScreen();
  });

  it('카메라가 같은 바코드를 연달아 보내도 한 번만 조회한다', async () => {
    await renderPage();

    await scan('338811025567');
    await scan('338811025567');
    await scan('338811025567');

    expect(await screen.findByText('무선 이어폰')).toBeOnTheScreen();
    expect(mockFetchMine.mock.calls.filter(([params]) => !params.status)).toHaveLength(1);
  });

  it('바코드가 화면에서 벗어났다가 다시 잡히면 새로 조회한다', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      mockFetchMine.mockImplementation(async (params) =>
        params.status === 'CLAIMED' ? [] : [{ ...earphone, status: 'CLAIMED' }],
      );
      await renderPage();
      await scan('338811025567');
      expect(await screen.findByText('이미 회수한 택배예요.')).toBeOnTheScreen();

      now.mockReturnValue(1_000_000 + SAME_BARCODE_COOLDOWN_MS);
      await scan('338811025567');

      await act(async () => {});
      expect(mockFetchMine.mock.calls.filter(([params]) => !params.status)).toHaveLength(2);
    } finally {
      now.mockRestore();
    }
  });

  describe('확인 카드가 떠 있을 때', () => {
    const charger: Parcel = { ...earphone, id: 8, invoiceNumber: '556677889900', alias: '충전기' };
    const lookups = () => mockFetchMine.mock.calls.filter(([params]) => !params.status);

    beforeEach(() => {
      mockFetchMine.mockImplementation(async (params) =>
        params.status === 'CLAIMED' ? [] : [earphone, charger],
      );
    });

    it('다른 택배 라벨이 잡혀도 카드를 바꾸지 않는다', async () => {
      await renderPage();
      await scan('338811025567');
      expect(await screen.findByText('무선 이어폰')).toBeOnTheScreen();

      await scan('556677889900');
      await act(async () => {});

      expect(screen.getByText('무선 이어폰')).toBeOnTheScreen();
      expect(screen.queryByText('충전기')).not.toBeOnTheScreen();
      expect(lookups()).toHaveLength(1);
      expect(screen.getByText('아래 택배를 처리하면 다음 택배를 스캔해요')).toBeOnTheScreen();
    });

    it('다른 택배 스캔하기를 누르면 카드를 닫고 다시 스캔한다', async () => {
      await renderPage();
      await scan('338811025567');

      await fireEvent.press(await screen.findByRole('button', { name: '다른 택배 스캔하기' }));
      expect(screen.queryByRole('button', CONFIRM)).not.toBeOnTheScreen();
      await scan('556677889900');

      expect(await screen.findByText('충전기')).toBeOnTheScreen();
    });

    it('회수 처리 중에는 카드를 닫을 수 없다', async () => {
      claimParcel.mockReturnValue(new Promise(() => {}));
      await renderPage();
      await scan('338811025567');

      await fireEvent.press(await screen.findByRole('button', CONFIRM));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: '다른 택배 스캔하기' })).toBeDisabled(),
      );
    });

    it('회수를 마친 뒤에도 계속 비추고 있는 라벨은 다시 조회하지 않는다', async () => {
      claimParcel.mockResolvedValue({
        id: 7,
        invoiceNumber: '338811025567',
        alias: '무선 이어폰',
        status: 'CLAIMED',
        message: '회수가 완료되었습니다!',
      });
      await renderPage();
      await scan('338811025567');
      await fireEvent.press(await screen.findByRole('button', CONFIRM));
      expect(await screen.findByText('회수가 완료되었습니다!')).toBeOnTheScreen();

      await scan('338811025567');
      await act(async () => {});

      expect(lookups()).toHaveLength(1);
      expect(screen.queryByText('이미 회수한 택배예요.')).not.toBeOnTheScreen();
    });
  });

  it('회수 요청이 거절되면 그 사유를 안내하고 카드는 남겨 둔다', async () => {
    claimParcel.mockRejectedValue(new ApiError('본인의 택배만 수령 처리할 수 있습니다.', 403));
    await renderPage();
    await scan('338811025567');

    await fireEvent.press(await screen.findByRole('button', CONFIRM));

    expect(await screen.findByText('본인의 택배만 수령 처리할 수 있습니다.')).toBeOnTheScreen();
    expect(screen.getByRole('button', CONFIRM)).toBeOnTheScreen();
  });

  it.each([
    [404, '택배를 찾을 수 없습니다.'],
    [409, '이미 수령 처리된 택배입니다.'],
  ])('회수 요청이 %i 로 실패하면 다시 눌러도 같으므로 카드를 닫는다', async (status, message) => {
    claimParcel.mockRejectedValue(new ApiError(message, status));
    await renderPage();
    await scan('338811025567');

    await fireEvent.press(await screen.findByRole('button', CONFIRM));

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByRole('button', CONFIRM)).not.toBeOnTheScreen();
    expect(screen.getByText('방금 회수한 택배')).toBeOnTheScreen();
  });

  it.each([
    ['내 택배가 아니면', '999988887777', '내 택배 목록에 없는 운송장이에요.'],
    ['도착 전이면', '111122223333', '아직 도착하지 않은 택배예요.'],
    ['이미 회수했으면', '444455556666', '이미 회수한 택배예요.'],
  ])('%s 카드 없이 안내만 띄운다', async (_, invoiceNumber, message) => {
    mockFetchMine.mockResolvedValue([
      earphone,
      { ...earphone, id: 8, invoiceNumber: '111122223333', status: 'PENDING' },
      { ...earphone, id: 9, invoiceNumber: '444455556666', status: 'CLAIMED' },
    ]);
    await renderPage();

    await scan(invoiceNumber);

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByRole('button', CONFIRM)).not.toBeOnTheScreen();
  });

  it('조회에 실패한 바코드는 계속 비추면 바로 다시 조회한다', async () => {
    mockFetchMine.mockImplementation(async (params) =>
      params.status === 'CLAIMED' ? [] : [earphone],
    );
    mockFetchMine.mockImplementationOnce(async () => {
      throw new Error('네트워크 연결을 확인해 주세요.');
    });
    await renderPage();

    await scan('338811025567');
    expect(await screen.findByText('네트워크 연결을 확인해 주세요.')).toBeOnTheScreen();
    await scan('338811025567');

    expect(await screen.findByText('무선 이어폰')).toBeOnTheScreen();
  });

  it('운송장 번호보다 짧은 바코드는 조회하지도 안내하지도 않는다', async () => {
    await renderPage();

    await scan('2A15');

    expect(mockFetchMine).not.toHaveBeenCalledWith({});
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(screen.getByText('방금 회수한 택배')).toBeOnTheScreen();
  });

  it('운송장 번호보다 긴 바코드는 조회하지 않고 읽지 못했다고 안내한다', async () => {
    await renderPage();

    await scan('1234567890123456');

    expect(mockFetchMine).not.toHaveBeenCalledWith({});
    expect(
      screen.getByText('운송장 번호를 읽지 못했어요. 운송장 바코드를 비춰 주세요.'),
    ).toBeOnTheScreen();
  });

  it('조회 중에 다른 바코드가 함께 잡혀도 찾은 택배는 확인 카드에 올린다', async () => {
    let resolveLookup: (parcels: Parcel[]) => void = () => {};
    mockFetchMine.mockImplementation((params) =>
      params.status === 'CLAIMED'
        ? Promise.resolve([])
        : new Promise((resolve) => {
            resolveLookup = resolve;
          }),
    );
    await renderPage();
    await scan('338811025567');

    // 운송장의 분류 코드 같은 짧은 바코드
    await scan('2A15');
    await act(async () => resolveLookup([earphone]));

    expect(await screen.findByRole('button', CONFIRM)).toBeOnTheScreen();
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

    expect(screen.getByText('5567 3388 1102')).toBeOnTheScreen();
    expect(screen.getByText('최서준 · 도착 07.07 10:10')).toBeOnTheScreen();
    expect(screen.getByLabelText('F구역')).toBeOnTheScreen();
    expect(screen.getByText('1건')).toBeOnTheScreen();
    expect(screen.queryByText('7720 9945 0031')).not.toBeOnTheScreen();
  });

  it('회수한 택배가 없으면 빈 안내를 보여준다', async () => {
    await renderPage();

    expect(screen.getByText('오늘 회수한 택배가 아직 없어요')).toBeOnTheScreen();
  });

  it('iOS 카메라가 준비되면 배율을 다시 적용해 초광각으로 보이지 않게 한다', async () => {
    await renderPage();
    const camera = () => screen.getByTestId('invoice-camera');
    expect(camera()).toHaveProp('zoom', 0);

    await fireEvent(camera(), 'cameraReady');

    expect(camera().props.zoom).toBeGreaterThan(0);
    expect(camera().props.zoom).toBeLessThan(0.001);
  });

  describe('카메라 권한', () => {
    it('권한이 없으면 화면을 열 때 바로 권한을 요청한다', async () => {
      mockPermission = { granted: false, canAskAgain: true };
      await renderPage();

      expect(mockRequestPermission).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('invoice-camera')).toBeNull();
      expect(screen.getByText('카메라 권한이 필요해요')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: '카메라 허용' })).toBeOnTheScreen();
    });

    it('다시 물을 수 없으면 설정으로 안내한다', async () => {
      mockPermission = { granted: false, canAskAgain: false };
      await renderPage();

      expect(mockRequestPermission).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: '설정 열기' })).toBeOnTheScreen();
    });

    it('설정에 다녀와 앱으로 돌아오면 권한을 다시 읽는다', async () => {
      const listeners: ((state: AppStateStatus) => void)[] = [];
      const addListener = jest
        .spyOn(AppState, 'addEventListener')
        .mockImplementation((type, listener) => {
          if (type === 'change') listeners.push(listener as (state: AppStateStatus) => void);
          return { remove: jest.fn() };
        });
      try {
        mockPermission = { granted: false, canAskAgain: false };
        await renderPage();

        await act(async () => listeners.forEach((listener) => listener('active')));

        expect(mockGetPermission).toHaveBeenCalled();
      } finally {
        addListener.mockRestore();
      }
    });
  });
});
