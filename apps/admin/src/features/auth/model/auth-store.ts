import { create } from 'zustand';

import { type AdminUser, isDriverAdmin } from '@/entities/user';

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

/** 로그인한 계정이 택배기사처럼 QR만 쓰는지(`isDriverAdmin`). 그런 계정에는 학생생활안전부 전용 탭·화면을 숨긴다. */
export function useIsDriverAdmin(): boolean {
  return useAdminAuthStore((state) => isDriverAdmin(state.user));
}
