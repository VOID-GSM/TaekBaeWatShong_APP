import {
  type AdminReport,
  adminReportListResponseSchema,
  chatRoomSchema,
  type Report,
  type ReportCreateRequest,
  reportSchema,
} from '@taekbae/types';

import { api, parseResponse } from '../client';

/** `POST /report` — 분실 신고 생성. */
export async function createReport(request: ReportCreateRequest): Promise<Report> {
  const { data } = await api().post('/report', request);
  return parseResponse(reportSchema, data);
}

/** `GET /report` — 모든 분실 신고 (관리자). */
export async function fetchAllReports(): Promise<AdminReport[]> {
  const { data } = await api().get('/report');
  return parseResponse(adminReportListResponseSchema, data).reports;
}

/**
 * `POST /report/{reportId}/chat` — 신고자와의 채팅을 시작한다(관리자). 신고와 채팅방을 서버에서 연결한다.
 * 이미 연결된 방이 있으면 그 방(200), 없으면 새 방(201). 다른 관리자가 먼저 시작한 신고면 409.
 */
export async function startReportChat(reportId: number) {
  const { data } = await api().post(`/report/${reportId}/chat`);
  return parseResponse(chatRoomSchema, data);
}
