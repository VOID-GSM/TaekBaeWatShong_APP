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
 * `POST /qr` — 식별 QR 을 발급한다. 호출할 때마다 새 QR 이 만들어진다.
 * 학생이 계정마다 하나씩 발급받아 택배함 스캐너에 보여 주는 수령 QR 로 쓴다(client 회수 탭).
 * 지금 서버는 관리자만 부를 수 있다 — 학생 발급은 백엔드 반영 후 동작한다.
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
