import { render, screen } from '@testing-library/react-native';

import type { StoredParcel } from '@/entities/parcel';

import { ArrivedParcelRow } from '../arrived-parcel-row';

// shared/hooks 가 expo-router 를 불러온다 (ESM 이라 jest 에서 그대로 읽지 못한다).
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(30_000);

const parcel: StoredParcel = {
  id: 21,
  alias: '교재 세트',
  ownerName: '박지훈',
  invoiceNumber: '772099450031',
  arrivedAt: '07.07 09:05',
  deviceArrivedAt: null,
  isOverdue: false,
};

describe('ArrivedParcelRow', () => {
  it('운송장 번호와 이름·도착 시각을 보여 주고 구역은 표시하지 않는다', async () => {
    await render(<ArrivedParcelRow parcel={parcel} />);

    expect(screen.getByText('7720 9945 0031')).toBeOnTheScreen();
    expect(screen.getByText('박지훈 · 도착 07.07 09:05')).toBeOnTheScreen();
    expect(screen.queryByText(/구역/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('도착 시각이 없으면 그렇게 알린다', async () => {
    await render(<ArrivedParcelRow parcel={{ ...parcel, arrivedAt: undefined }} />);

    expect(screen.getByText('박지훈 · 도착 시각 없음')).toBeOnTheScreen();
  });
});
