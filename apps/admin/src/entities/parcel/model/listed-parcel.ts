import type { Parcel } from '@taekbae/types';
import { formatMonthDayTime, localDateTimeToDate } from '@taekbae/utils';

import { formatDeleteIn } from '../lib/format';

/** 미도착·가져감 목록의 택배 한 건. */
export interface ListedParcel {
  id: number;
  invoiceNumber: string;
  ownerName?: string;
  /** 회수 시각 `07.06 15:12`. 가져간 택배만. */
  claimedAt?: string;
  /** 목록에서 사라질 때까지 남은 날 `D-2 삭제`. 가져간 택배만. */
  deleteIn?: string;
}

export function toListedParcels(parcels: readonly Parcel[], now: Date): ListedParcel[] {
  return parcels.map((parcel) => {
    const claimedAt = parcel.claimedAt ? localDateTimeToDate(parcel.claimedAt) : null;
    return {
      id: parcel.id,
      invoiceNumber: parcel.invoiceNumber,
      ownerName: parcel.ownerName ?? undefined,
      claimedAt: claimedAt ? formatMonthDayTime(claimedAt) : undefined,
      deleteIn: claimedAt ? formatDeleteIn(claimedAt, now) : undefined,
    };
  });
}
