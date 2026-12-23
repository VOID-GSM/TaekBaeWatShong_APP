import {
  confirmEmailVerificationCode,
  resolveApiBaseUrl,
  sendEmailVerificationCode,
} from '@taekbae/api';
import type { EmailVerificationSendResponse } from '@taekbae/types';

/** 회원가입 인증번호를 메일로 보낸다. 실패하면 화면에 보여 줄 문구를 담은 `AuthError` 를 던진다. */
export function requestSignUpCode(email: string): Promise<EmailVerificationSendResponse> {
  return sendEmailVerificationCode(resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL), email);
}

/** 메일로 받은 인증번호를 확인한다. */
export function confirmSignUpCode(email: string, code: string): Promise<void> {
  return confirmEmailVerificationCode(
    resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL),
    email,
    code,
  );
}
