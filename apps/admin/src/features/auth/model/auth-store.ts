import { create } from 'zustand';

import { type AdminUser, canIssueAdminInviteCode, isVoidTeamAdmin } from '@/entities/user';

export type AdminAuthStatus = 'initializing' | 'loading' | 'authenticated' | 'unauthenticated';

interface AdminAuthState {
  status: AdminAuthStatus;
  user: AdminUser | null;
  error: string | null;
  setUser: (user: AdminUser) => void;
  setStatus: (status: AdminAuthStatus) => void;
  setError: (error: string | null) => void;
  clear: () => void;
}

export const useAdminAuthStore = create<AdminAuthState>((set) => ({
  status: 'initializing',
  user: null,
  error: null,
  setUser: (user) => set({ status: 'authenticated', user, error: null }),
  setStatus: (status) => set({ status }),
  setError: (error) => set({ error }),
  clear: () => set({ status: 'unauthenticated', user: null, error: null }),
}));

/** 로그인한 계정이 VOID 팀 계정인지(`isVoidTeamAdmin`). 맞으면 학생생활안전부 전용 탭·화면을 숨긴다. */
export function useIsVoidTeamAdmin(): boolean {
  return useAdminAuthStore((state) => isVoidTeamAdmin(state.user));
}

/** 로그인한 계정이 관리자 초대 코드를 발급할 수 있는지(`canIssueAdminInviteCode`). */
export function useCanIssueAdminInviteCode(): boolean {
  return useAdminAuthStore((state) => canIssueAdminInviteCode(state.user));
}
