import { formatDateTimeInput, localDateTimeToDate } from '@taekbae/utils';

import type { ChatReport } from '../model/chat-report';

/** `김민준 · 20614`, `이선생님 · 선생님`. 탈퇴했거나 학번·역할을 알 수 없으면 이름만 보여 준다. */
export function formatChatUser({
  name,
  role,
  studentNumber,
  withdrawn,
}: Pick<ChatReport['reporter'], 'name' | 'role' | 'studentNumber' | 'withdrawn'>): string {
  if (withdrawn) return name;
  if (studentNumber) return `${name} · ${studentNumber}`;
  if (role === 'TEACHER') return `${name} · 선생님`;
  if (role === 'ADMIN') return `${name} · 관리자`;
  return name;
}

/** 서버의 오프셋 없는 시각을 `2026. 07. 06 15:30` 으로 보여 준다. 해석할 수 없으면 원문 그대로. */
export function formatChatReportTime(localDateTime: string): string {
  const date = localDateTimeToDate(localDateTime);
  return date === null ? localDateTime : formatDateTimeInput(date);
}

/** `김택배 · 2026. 07. 06 15:30 처리`. 처리 전이면 null. */
export function formatProcessed({
  processedByName,
  processedAt,
}: Pick<ChatReport, 'processedByName' | 'processedAt'>): string | null {
  if (!processedAt) return null;
  const time = `${formatChatReportTime(processedAt)} 처리`;
  return processedByName ? `${processedByName} · ${time}` : time;
}
