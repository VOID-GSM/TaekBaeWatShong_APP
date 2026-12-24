import { configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError } from 'axios';

import { confirmAsync } from '@/shared/lib';

import { DelegateParcelPage } from '../delegate-parcel-page';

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
      <DelegateParcelPage invoiceNumber="604122378890" />
    </QueryClientProvider>,
  );
}

const candidates = [
  { id: 2, name: '김철수', role: 'STUDENT', grade: 2, classNumber: 1 },
  { id: 3, name: '김철수', role: 'STUDENT', grade: 3, classNumber: 4 },
  { id: 4, name: '김철수', role: 'TEACHER', grade: null, classNumber: null },
];

const mine = (overrides: Partial<typeof parcel> = {}) => ({
  'get /parcel/me': () => ({ status: 200, data: { parcels: [{ ...parcel, ...overrides }] } }),
});
const search = (list: unknown[] = candidates) => ({
  'get /parcel/delegate/candidates': () => ({ status: 200, data: { candidates: list } }),
});
const type = async (text: string) =>
  fireEvent.changeText(await screen.findByLabelText('대리 수령인 찾기'), text);

describe('DelegateParcelPage', () => {
  it('두 글자부터 검색하고, 이름이 같은 사람을 학년·반으로 구분해 지정한다', async () => {
    handlers = {
      ...mine(),
      ...search(),
      'patch /parcel/1/delegate': () => ({
        status: 200,
        data: { ...parcel, delegateName: '김철수' },
      }),
    };
    await renderPage();
    await type(' 철수 ');

    expect(await screen.findByRole('button', { name: '김철수, 2학년 1반' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '김철수, 선생님' })).toBeOnTheScreen();
    expect(requests.find(({ url }) => url === '/parcel/delegate/candidates')?.params).toEqual({
      keyword: '철수',
    });

    await fireEvent.press(screen.getByRole('button', { name: '김철수, 3학년 4반' }));

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    const patch = requests.find(({ method }) => method === 'patch');
    expect(JSON.parse(patch?.data ?? '')).toEqual({ userId: 3 });
  });

  it('한 글자면 검색하지 않는다', async () => {
    handlers = { ...mine(), ...search() };
    await renderPage();
    await type('김');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(requests.some(({ url }) => url === '/parcel/delegate/candidates')).toBe(false);
  });

  it('찾는 사람이 없으면 안내한다', async () => {
    handlers = { ...mine(), ...search([]) };
    await renderPage();
    await type('없는사람');

    expect(await screen.findByText(/찾는 사람이 없어요/)).toBeOnTheScreen();
  });

  it('지정에 실패하면 서버 문구를 보여 주고 화면에 남는다', async () => {
    handlers = {
      ...mine(),
      ...search(),
      'patch /parcel/1/delegate': () => ({
        status: 400,
        data: { message: '대리 수령인으로 지정할 수 없는 사용자입니다.' },
      }),
    };
    await renderPage();
    await type('철수');
    await fireEvent.press(await screen.findByRole('button', { name: '김철수, 2학년 1반' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '대리 수령인을 지정하지 못했어요. 대리 수령인으로 지정할 수 없는 사용자입니다.',
    );
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('지금 대리 수령인을 해제하면 목록을 다시 받아 사라진다', async () => {
    handlers = {
      ...mine({ delegateName: '김철수' }),
      'delete /parcel/1/delegate': () => {
        handlers = { ...handlers, ...mine() };
        return { status: 204 };
      },
    };
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '대리 수령인 김철수 해제' }));

    await waitFor(() => expect(screen.queryByText('지금 대리 수령인')).toBeNull());
  });

  it('확인창에서 취소하면 해제하지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    handlers = mine({ delegateName: '김철수' });
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '대리 수령인 김철수 해제' }));

    expect(requests.some(({ method }) => method === 'delete')).toBe(false);
  });

  it('이미 수령한 택배면 지정할 수 없다고 안내한다', async () => {
    handlers = mine({ status: 'CLAIMED' });
    await renderPage();

    expect(await screen.findByText('이미 수령한 택배예요.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('대리 수령인 찾기')).toBeNull();
  });
});
