import { z } from 'zod';

import type { AdminType } from './user';

/**
 * `POST /admin/invite-codes` 요청. maxUses 생략 시 서버 기본 1명. 범위(1~20) 검증은 화면이 맡는다.
 * `adminType` 은 필수(없으면 400)이고, 이 코드로 등록한 관리자는 이 유형이 된다.
 */
export interface AdminInviteCodeIssueRequest {
  adminType: AdminType;
  maxUses?: number;
}

/** `POST /admin/invite-codes` 201 응답 — 코드 원문은 이 응답에서만 볼 수 있다. `expiresAt` 은 타임존 없는 `LocalDateTime`. */
export const adminInviteCodeSchema = z.object({
  code: z.string(),
  expiresAt: z.string(),
  maxUses: z.number(),
  /** 이 코드로 등록할 관리자 유형. 알려진 값은 `adminTypeSchema`. */
  adminType: z.string().nullish(),
});

export type AdminInviteCode = z.infer<typeof adminInviteCodeSchema>;
