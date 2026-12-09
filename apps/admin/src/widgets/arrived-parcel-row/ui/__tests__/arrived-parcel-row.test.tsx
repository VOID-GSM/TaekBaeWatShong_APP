import { ApiError } from '@taekbae/api';
import type { ParcelZoneAssignRequest, ParcelZoneAssignResponse } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { StoredParcel } from '@/entities/parcel';
import { useZoneAssignment } from '@/features/assign-parcel-zone';

import { ArrivedParcelRow } from '../arrived-parcel-row';

const mockAssignParcelZone = jest.fn<
  Promise<ParcelZoneAssignResponse>,
  [ParcelZoneAssignRequest]
>();

jest.mock('@taekbae/api', () => {
  const { useMutation } = jest.requireActual('@tanstack/react-query');
  return {
    ...jest.requireActual('@taekbae/api'),
    useAssignParcelZoneMutation: () =>
      useMutation({
        mutationFn: (request: ParcelZoneAssignRequest) => mockAssignParcelZone(request),
      }),
  };
});

// shared/hooks 가 expo-router 를 불러온다 (ESM 이라 jest 에서 그대로 읽지 못한다).
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(30_000);

const parcel: StoredParcel = {
  id: 21,
  alias: '교재 세트',
  ownerName: '박지훈',
  invoiceNumber: '772099450031',
  zone: null,
  arrivedAt: '07.07 09:05',
  deviceArrivedAt: null,
  isOverdue: false,
};
const other: StoredParcel = {
  ...parcel,
  id: 22,
  ownerName: '이서연',
  invoiceNumber: '555566667777',
};

const onAssigned = jest.fn();

function Rows({ parcels }: { parcels: StoredParcel[] }) {
  const assignment = useZoneAssignment(onAssigned);
  return parcels.map((item) => (
    <ArrivedParcelRow key={item.id} parcel={item} zone={item.zone} assignment={assignment} />
  ));
}

async function renderRows(parcels: StoredParcel[] = [parcel]) {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <Rows parcels={parcels} />
    </QueryClientProvider>,
  );
}

async function openPicker() {
  await fireEvent.press(screen.getByRole('button', { name: '박지훈 772099450031 구역 배정' }));
}

describe('ArrivedParcelRow', () => {
  beforeEach(() => {
    mockAssignParcelZone.mockReset();
    onAssigned.mockReset();
  });

  it('구역이 있으면 구역 칩을 보여주고 배정 버튼은 없다', async () => {
    await renderRows([{ ...parcel, zone: 'C' }]);

    expect(screen.getByText('7720 9945 0031')).toBeOnTheScreen();
    expect(screen.getByText('박지훈 · 도착 07.07 09:05')).toBeOnTheScreen();
    expect(screen.getByText('C구역')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('구역을 고르면 배정을 요청하고, 성공하면 알린 뒤 선택지를 닫는다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 21,
      invoiceNumber: '772099450031',
      zone: 'C',
      status: 'ARRIVED',
    });
    await renderRows();
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));

    await waitFor(() => expect(onAssigned).toHaveBeenCalledWith(21, 'C'));
    expect(mockAssignParcelZone).toHaveBeenCalledWith({ parcelId: 21, zone: 'C' });
    await waitFor(() => expect(screen.queryByRole('radio', { name: 'C구역' })).toBeNull());
  });

  it('배정에 실패하면 실패 문구를 보여주고, 고른 구역의 선택을 풀어 다시 고를 수 있게 한다', async () => {
    mockAssignParcelZone.mockRejectedValueOnce(new ApiError('택배를 찾을 수 없습니다.'));
    await renderRows();
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'D구역' }));

    expect(await screen.findByText('택배를 찾을 수 없습니다.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'D구역' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'D구역' })).not.toBeChecked();
    expect(onAssigned).not.toHaveBeenCalled();
  });

  it('구역을 리렌더 전에 연달아 눌러도 배정은 한 번만 요청한다', async () => {
    mockAssignParcelZone.mockImplementation(() => new Promise(() => {}));
    await renderRows();
    await openPicker();

    const zoneC = screen.getByRole('radio', { name: 'C구역' });
    const zoneD = screen.getByRole('radio', { name: 'D구역' });
    // fireEvent 는 누를 때마다 act 로 리렌더하므로, 한 act 안에서 핸들러를 직접 연달아 부른다.
    const event = { nativeEvent: {}, stopPropagation: () => {} };
    await act(async () => {
      zoneC.props.onClick(event);
      zoneD.props.onClick(event);
    });

    expect(await screen.findByText('C구역으로 배정하는 중…')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'C구역' })).toBeChecked();
    expect(mockAssignParcelZone).toHaveBeenCalledTimes(1);
  });

  it('한 택배를 배정하는 동안 다른 택배의 "구역 배정" 버튼은 누를 수 없다', async () => {
    mockAssignParcelZone.mockImplementationOnce(() => new Promise(() => {}));
    await renderRows([parcel, other]);
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'B구역' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '이서연 555566667777 구역 배정' })).toBeDisabled(),
    );
  });
});
