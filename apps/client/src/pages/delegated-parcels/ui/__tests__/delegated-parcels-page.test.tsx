import { configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError } from 'axios';

import { confirmAsync } from '@/shared/lib';

import { DelegatedParcelsPage } from '../delegated-parcels-page';

// 요청 경로·본문까지 보려고 네트워크 대신 axios adapter 를 바꿔 끼운다.
const requests: { method?: string; url?: string; params?: unknown; data?: string }[] = [];
let handlers: Record<string, () => { status: number; data?: unknown }> = {};
const adapter: AxiosAdapter = async (config) => {
  const { method, url, params, data } = config;
  requests.push({ method, url, params, data });
  const handler = handlers[`${method} ${url}`];
  if (!handler) throw new Error(`예상하지 못한 요청: ${method} ${url}`);
  const response = { statusText: '', headers: {}, config, data: undefined, ...handler() };
  if (response.status >= 400) {
    throw new AxiosError('error', undefined, config, undefined, response);
  }
  return response;
};
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
}));

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const parcel = {
  id: 1,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  ownerName: '홍길동',
  status: 'ARRIVED',
  arrivedAt: '2026-12-08T10:00:00',
  elapsedSeconds: 60,
  delegateName: null as string | null,
};

beforeEach(() => {
  requests.length = 0;
  mockRouter.back.mockClear();
  mockRouter.navigate.mockClear();
  jest.mocked(confirmAsync).mockReset().mockResolvedValue(true);
  configureApi({ baseURL: 'https://api.example.test', getAccessToken: async () => 'token-1' });
});

async function renderPage() {
  // 기본 gcTime(5분) 타이머가 남으면 테스트가 끝나도 jest 가 종료되지 않는다.
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <DelegatedParcelsPage />
    </QueryClientProvider>,
  );
}

const delegated = (parcels: unknown[]) => ({
  'get /parcel/delegated': () => ({ status: 200, data: { parcels } }),
});

describe('DelegatedParcelsPage', () => {
  it('주인·택배·도착 여부를 보여 주고, 도착한 택배만 수령 QR 로 갈 수 있다', async () => {
    handlers = delegated([parcel, { ...parcel, id: 2, alias: '교재', status: 'PENDING' }]);
    await renderPage();

    expect(await screen.findAllByText('홍길동님의 택배')).toHaveLength(2);
    expect(screen.getByText('아직 도착하지 않았어요')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '교재, 수령 QR 보기' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '겨울 패딩, 수령 QR 보기' }));

    expect(mockRouter.navigate).toHaveBeenCalledWith('/pickup');
  });

  it('거절하면 목록을 다시 받아 사라진다', async () => {
    handlers = {
      ...delegated([parcel]),
      'delete /parcel/1/delegate/me': () => {
        handlers = { ...handlers, ...delegated([]) };
        return { status: 204 };
      },
    };
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '겨울 패딩, 부탁 거절' }));

    expect(await screen.findByText('부탁받은 택배가 없어요.')).toBeOnTheScreen();
  });

  it('거절하지 못하면 서버 문구를 보여 준다', async () => {
    handlers = {
      ...delegated([parcel]),
      'delete /parcel/1/delegate/me': () => ({
        status: 409,
        data: { message: '이미 수령 완료된 택배입니다.' },
      }),
    };
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '겨울 패딩, 부탁 거절' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '부탁을 거절하지 못했어요. 이미 수령 완료된 택배입니다.',
    );
  });

  it('불러오지 못하면 에러를 보여 주고, 다시 시도하면 목록을 보여 준다', async () => {
    handlers = {
      'get /parcel/delegated': () => ({ status: 500, data: { message: '서버 점검 중입니다.' } }),
    };
    await renderPage();
    expect(await screen.findByText('부탁받은 택배를 불러오지 못했어요.')).toBeOnTheScreen();

    handlers = delegated([parcel]);
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('겨울 패딩')).toBeOnTheScreen();
  });
});
