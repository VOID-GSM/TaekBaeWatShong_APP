import { z } from 'zod';

// 서버(SERVER#165 EmailAuthController)와 같은 검증 규칙. 서버 검증 오류 응답엔 사유 문구가 없어 여기서 먼저 막는다.
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_TEXT_LENGTH = 255;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

/** 서버(BCrypt)는 UTF-8 72바이트까지만 받는다. 한글은 한 글자에 3바이트다. */
export function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const codePoint = char.codePointAt(0) ?? 0;
    bytes += codePoint <= 0x7f ? 1 : codePoint <= 0x7ff ? 2 : codePoint <= 0xffff ? 3 : 4;
  }
  return bytes;
}

/** 앞뒤 공백을 지운 이메일. 보낼 때도 trim 한 값을 보낸다. */
export const emailFieldSchema = z
  .string()
  .trim()
  .min(1, '이메일을 입력해 주세요.')
  .max(MAX_TEXT_LENGTH, `이메일은 ${MAX_TEXT_LENGTH}자 이하로 입력해 주세요.`)
  .regex(EMAIL_PATTERN, '이메일 형식을 확인해 주세요.');

/** 가입할 때 정하는 비밀번호. 로그인은 길이를 검사하지 않는다(예전 규칙으로 만든 비밀번호도 받게). */
export const newPasswordFieldSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 입력해 주세요.`)
  .refine(
    (value) => utf8ByteLength(value) <= PASSWORD_MAX_BYTES,
    '비밀번호가 너무 길어요. 영문 기준 72자, 한글 기준 24자 이하로 입력해 주세요.',
  );

export const nameFieldSchema = z
  .string()
  .trim()
  .min(1, '이름을 입력해 주세요.')
  .max(MAX_TEXT_LENGTH, `이름은 ${MAX_TEXT_LENGTH}자 이하로 입력해 주세요.`);
