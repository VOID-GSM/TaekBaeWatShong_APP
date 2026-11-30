import { ApiError } from '@taekbae/api';
import type { ParcelZoneAssignRequest, ParcelZoneAssignResponse } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { StoredParcel } from '@/entities/parcel';

import { UnassignedParcelList } from '../unassigned-parcel-list';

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

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const parcel: StoredParcel = {
  id: 21,
  alias: '교재 세트',
  ownerName: '박지훈',
  invoiceNumber: '772099450031',
  zone: null,
  isOverdue: false,
};
const other: StoredParcel = { ...parcel, id: 22, alias: '책상 조명' };

const onAssigned = jest.fn();

async function renderList(parcels: StoredParcel[] = [parcel]) {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <UnassignedParcelList parcels={parcels} count={parcels.length} onAssigned={onAssigned} />
    </QueryClientProvider>,
  );
}

async function openPicker() {
  await fireEvent.press(screen.getByRole('button', { name: '교재 세트 구역 배정' }));
}

describe('UnassignedParcelList', () => {
  beforeEach(() => {
    mockAssignParcelZone.mockReset();
    onAssigned.mockReset();
  });

  it('구역을 고르면 배정을 요청하고, 성공하면 알린 뒤 선택지를 닫는다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 21,
      invoiceNumber: '772099450031',
      zone: 'C',
      status: 'ARRIVED',
    });
    await renderList();
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));

    await waitFor(() => expect(onAssigned).toHaveBeenCalledWith(21));
    expect(mockAssignParcelZone).toHaveBeenCalledWith({ parcelId: 21, zone: 'C' });
    expect(screen.queryByRole('radio', { name: 'C구역' })).toBeNull();
  });

  it('배정에 실패하면 실패 문구를 보여주고, 고른 구역의 선택을 풀어 다시 고를 수 있게 한다', async () => {
    mockAssignParcelZone.mockRejectedValueOnce(new ApiError('택배를 찾을 수 없습니다.'));
    await renderList();
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'D구역' }));

    expect(await screen.findByText('택배를 찾을 수 없습니다.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'D구역' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'D구역' })).not.toBeChecked();
    expect(onAssigned).not.toHaveBeenCalled();
  });

  it('구역을 리렌더 전에 연달아 눌러도 배정은 한 번만 요청한다', async () => {
    mockAssignParcelZone.mockImplementation(() => new Promise(() => {}));
    await renderList();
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
    await renderList([parcel, other]);
    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'B구역' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '책상 조명 구역 배정' })).toBeDisabled(),
    );
  });

  it('미배정 택배가 없으면 빈 안내를 보여준다', async () => {
    await renderList([]);

    expect(screen.getByText('구역을 배정할 택배가 없어요.')).toBeOnTheScreen();
  });
});
