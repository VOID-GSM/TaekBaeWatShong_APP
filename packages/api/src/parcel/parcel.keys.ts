import type { AdminParcelListParams, MyParcelListParams } from '@taekbae/types';

export const parcelKeys = {
  all: ['parcel'] as const,
  mine: (params: MyParcelListParams) => [...parcelKeys.all, 'mine', params] as const,
  zoneSummary: () => [...parcelKeys.all, 'zone-summary'] as const,
  unclaimedRanking: () => [...parcelKeys.all, 'unclaimed-ranking'] as const,
  adminList: (params: AdminParcelListParams) => [...parcelKeys.all, 'admin-list', params] as const,
  adminZones: () => [...parcelKeys.all, 'admin-zones'] as const,
  /**
   * 내 수령 QR. `parcelKeys.all` 아래에 두지 않는다 — 택배 등록·회수 때마다 `all` 을 무효화하는데,
   * 그때마다 QR 이 새로 발급되면 키오스크 앞에서 보여 주던 QR 이 갑자기 바뀐다.
   */
  claimQr: () => ['parcel-claim-qr'] as const,
};
