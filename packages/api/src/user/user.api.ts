import { api } from '../client';

/**
 * `DELETE /api/users/me` — 로그인한 본인 계정을 탈퇴한다(204). 되돌릴 수 없다.
 * 서버가 이 계정의 기기 토큰·알림 설정 등을 지우고, 이후 이 액세스 토큰은 401 이 된다.
 * 탈퇴할 수 없는 상태(찾아가지 않은 택배, 마지막 관리자 등)면 409 이고 사유는 `ApiError.message` 로 온다.
 */
export async function withdrawCurrentUser(): Promise<void> {
  await api().delete('/api/users/me');
}
