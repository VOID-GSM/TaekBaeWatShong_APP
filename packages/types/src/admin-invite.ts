import { z } from 'zod';

/** `POST /admin/invite-codes` 요청. maxUses 생략 시 서버 기본 1명. 범위(1~20) 검증은 화면이 맡는다. */
export interface AdminInviteCodeIssueRequest {
  maxUses?: number;
}

/** `POST /admin/invite-codes` 201 응답 — 코드 원문은 이 응답에서만 볼 수 있다. `expiresAt` 은 타임존 없는 `LocalDateTime`. */
export const adminInviteCodeSchema = z.object({
  code: z.string(),
  expiresAt: z.string(),
  maxUses: z.number(),
});

export type AdminInviteCode = z.infer<typeof adminInviteCodeSchema>;
