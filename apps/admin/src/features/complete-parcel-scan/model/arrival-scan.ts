import type { Parcel } from '@taekbae/types';

/** 보관함 구역. 서버 구역 요약(`GET /parcel/zone/summary`)과 같은 A~F. */
export const PARCEL_ZONES = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export type ParcelZone = (typeof PARCEL_ZONES)[number];

/** 스캔 한 건의 결과. 409(이미 처리됨)는 오류가 아니라 안내로 보여 주려고 따로 둔다. */
export type ArrivalScanResult =
  | { id: number; type: 'success'; parcel: Parcel }
  | { id: number; type: 'notFound'; invoiceNumber: string }
  | { id: number; type: 'alreadyDone'; invoiceNumber: string }
  | { id: number; type: 'error'; invoiceNumber: string; message: string }
  /** 숫자가 하나도 없어 운송장으로 볼 수 없는 입력 — 요청하지 않는다. `invoiceNumber` 는 입력 원문. */
  | { id: number; type: 'invalid'; invoiceNumber: string };

/**
 * 이번 화면의 스캔 기록 한 건. 성공뿐 아니라 실패도 남긴다 — 연속 스캔하면 결과 카드는 다음 결과로 바로 바뀌므로,
 * 화면을 보지 않던 사이 지나간 실패를 기록에서 다시 확인할 수 있게 한다. `scannedAt` 은 `Date.now()`.
 */
export type ScanRecord = ArrivalScanResult & { scannedAt: number };

/** 스캔 기록을 최신순으로 이만큼만 남긴다. */
export const RECENT_LIMIT = 50;
