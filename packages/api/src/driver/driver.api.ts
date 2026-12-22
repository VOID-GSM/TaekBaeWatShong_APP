import {
  type DriverQr,
  type DriverQrCreateRequest,
  type DriverQrScanRequest,
  type DriverQrScanResult,
  driverQrScanResultSchema,
  driverQrSchema,
} from '@taekbae/types';

import { api, parseResponse } from '../client';

/**
 * `POST /qr` — 택배기사를 등록하고 그 기사의 QR 을 발급한다. 호출할 때마다 새 기사·새 QR 이 만들어진다.
 * 학생 수령 QR 이 아니다 — 수령 QR 은 `issueParcelClaimQr`(`POST /parcel/claim-qr`).
 */
export async function createDriverQr(request: DriverQrCreateRequest): Promise<DriverQr> {
  const { data } = await api().post('/qr', request);
  return parseResponse(driverQrSchema, data);
}

/**
 * `POST /qr/scan` — 기사 QR 을 스캔해 방문 기록을 남긴다 (관리자).
 * 같은 QR 을 여러 번 스캔하면 기록이 따로 남는다. 404 는 발급된 적 없는 QR 이다.
 */
export async function scanDriverQr(request: DriverQrScanRequest): Promise<DriverQrScanResult> {
  const { data } = await api().post('/qr/scan', request);
  return parseResponse(driverQrScanResultSchema, data);
}
