import { parcelKeys } from '@taekbae/api';
import type { Parcel } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { useMyParcels } from '../use-my-parcels';

const parcels: Parcel[] = [
  {
    id: 1,
    deliveryCompany: 'CJ대한통운',
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    status: 'ARRIVED',
    unclaimedDays: 2,
    createdAt: '2026-07-05T09:00:00',
    arrivedAt: '2026-07-05T09:00:00',
    elapsedSeconds: 2 * 24 * 3600,
  },
];

describe('useMyParcels', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2026-07-07T09:00:00') }));
  afterEach(() => jest.useRealTimers());

  it('화면을 켜 둔 채 시간이 지나면 경과 시간이 늘어난다', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } },
    });
    queryClient.setQueryData(parcelKeys.mine({}), parcels);
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = await renderHook(() => useMyParcels(), { wrapper });
    expect(result.current.parcels?.[0]?.timeLabel).toBe('2일 00:00');

    await act(async () => {
      jest.advanceTimersByTime(5 * 60_000);
    });
    expect(result.current.parcels?.[0]?.timeLabel).toBe('2일 00:05');
  });
});
