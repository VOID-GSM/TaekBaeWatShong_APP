import { act, renderHook } from '@testing-library/react-native';

import type { AdminParcelOverview, StoredParcel } from '@/entities/parcel';

import { useUnassignedParcels } from '../use-unassigned-parcels';

const parcel = (id: number): StoredParcel => ({
  id,
  alias: `택배 ${id}`,
  ownerName: '박지훈',
  invoiceNumber: '772099450031',
  zone: null,
  isOverdue: false,
});

const overview = (ids: number[]): AdminParcelOverview => ({
  zones: [],
  unassigned: { zone: null, count: ids.length, overdueCount: 0, parcels: ids.map(parcel) },
  storedCount: ids.length,
  overdueCount: 0,
  unassignedCount: ids.length,
});

const ids = (parcels: StoredParcel[] | undefined) => parcels?.map(({ id }) => id);

describe('useUnassignedParcels', () => {
  let now: jest.SpyInstance<number, []>;
  beforeEach(() => {
    now = jest.spyOn(Date, 'now').mockReturnValue(200);
  });
  afterEach(() => now.mockRestore());

  const setup = () =>
    renderHook(
      ({ data, at }: { data: AdminParcelOverview; at: number }) => useUnassignedParcels(data, at),
      { initialProps: { data: overview([1, 2]), at: 100 } },
    );

  it('현황이 없으면 목록과 수가 undefined 다', async () => {
    const { result } = await renderHook(() => useUnassignedParcels(undefined, 0));

    expect(result.current.parcels).toBeUndefined();
    expect(result.current.count).toBeUndefined();
  });

  it('배정한 택배를 숨기고 수에서도 빼며, 그 뒤에 받은 목록은 그대로 따른다', async () => {
    const { result, rerender } = await setup();

    await act(async () => result.current.markAssigned(1));
    expect(ids(result.current.parcels)).toEqual([2]);
    expect(result.current.count).toBe(1);

    // 배정한 시각과 같은 ms 에 받은 목록은 배정 전 것일 수 있어 계속 숨긴다.
    await rerender({ data: overview([1, 2]), at: 200 });
    expect(ids(result.current.parcels)).toEqual([2]);

    await rerender({ data: overview([1, 2]), at: 201 });
    expect(ids(result.current.parcels)).toEqual([1, 2]);
    expect(result.current.count).toBe(2);
  });

  it('재조회 없이 이어서 배정해도 먼저 배정한 택배를 계속 숨긴다', async () => {
    const { result } = await setup();

    await act(async () => result.current.markAssigned(1));
    await act(async () => result.current.markAssigned(2));

    expect(result.current.parcels).toEqual([]);
    expect(result.current.count).toBe(0);
  });
});
