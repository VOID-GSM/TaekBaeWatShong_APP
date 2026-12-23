import { filterParcels, type Parcel } from '../parcel';

function parcel(overrides: Partial<Parcel>): Parcel {
  return {
    id: 1,
    name: '겨울 패딩',
    carrier: 'CJ대한통운',
    trackingNumber: '604122378890',
    status: 'inTransit',
    createdAt: new Date(2026, 6, 1, 10),
    ...overrides,
  };
}

describe('filterParcels', () => {
  const parcels = [
    parcel({ id: 1, createdAt: new Date(2026, 6, 1, 10) }),
    parcel({ id: 2, status: 'arrived', createdAt: new Date(2026, 6, 3, 10) }),
    parcel({ id: 3, status: 'claimed', createdAt: new Date(2026, 6, 2, 10) }),
    parcel({ id: 4, status: 'overdue', createdAt: new Date(2026, 6, 4, 10) }),
  ];
  const ids = (filter: Parameters<typeof filterParcels>[1]) =>
    filterParcels(parcels, filter).map((p) => p.id);

  it('최신순은 찾아가지 않은 택배를 위에, 회수한 택배를 아래에 두고 각각 등록일 최신순으로 보여준다', () => {
    expect(ids('latest')).toEqual([4, 2, 1, 3]);
  });

  it('회수한 택배는 더 최근에 등록했어도 찾아가지 않은 택배보다 아래에 둔다', () => {
    const mixed = [
      parcel({ id: 1, status: 'arrived', createdAt: new Date(2026, 6, 1, 10) }),
      parcel({ id: 2, status: 'claimed', createdAt: new Date(2026, 6, 5, 10) }),
      parcel({ id: 3, status: 'claimed', createdAt: new Date(2026, 6, 3, 10) }),
      parcel({ id: 4, status: 'inTransit', createdAt: null }),
    ];
    expect(filterParcels(mixed, 'latest').map((p) => p.id)).toEqual([1, 4, 2, 3]);
  });

  it('상태별로 고른다 — 도착은 방치를 포함한다', () => {
    expect(ids('claimed')).toEqual([3]);
    expect(ids('arrived')).toEqual([4, 2]);
    expect(ids('pending')).toEqual([1]);
  });

  it('등록일이 없으면 id 가 큰 순으로 둔다', () => {
    const noDates = [parcel({ id: 1, createdAt: null }), parcel({ id: 2, createdAt: null })];
    expect(filterParcels(noDates, 'latest').map((p) => p.id)).toEqual([2, 1]);
  });
});
