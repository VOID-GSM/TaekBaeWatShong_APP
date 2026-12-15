import { userSchema } from '@taekbae/types';
import { z } from 'zod';

export const userRoleSchema = z.enum(['STUDENT', 'TEACHER']);

export const appUserSchema = userSchema.extend({ role: userRoleSchema });

export type AppUser = z.infer<typeof appUserSchema>;
export type UserRole = z.infer<typeof userRoleSchema>;

/** 화면에 보여 줄 역할 이름 */
export const USER_ROLE_LABEL: Record<UserRole, string> = { STUDENT: '학생', TEACHER: '선생님' };
