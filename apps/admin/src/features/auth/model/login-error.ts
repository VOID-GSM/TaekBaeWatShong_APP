import type { OAuthProvider } from '@taekbae/api';

/** 앞뒤 공백과 끝 마침표를 무시하고 비교한다 — 서버 문구의 마침표 유무가 들쭉날쭉하다. */
function toKey(message: string): string {
  return message.trim().replace(/[.\s]+$/, '');
}

const ADMIN_LOGIN_ERROR_MESSAGES = new Map(
  (
    [
      [
        '관리자 계정이 아닙니다',
        "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.",
      ],
      [
        '초대 코드 형식이 올바르지 않습니다.',
        '초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.',
      ],
      [
        '유효하지 않은 초대 코드입니다. 만료되었거나 사용 인원이 다 찬 코드일 수 있습니다.',
        '사용할 수 없는 초대 코드예요. 만료됐거나 인원이 다 찼을 수 있으니 새 코드를 받아 주세요.',
      ],
      [
        // 앱은 이메일 가입을 지원하지 않아 "이메일 관리자 가입에서…" 안내는 빼고 바꾼다.
        '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없습니다. 이메일 관리자 가입에서 초대 코드를 입력해주세요',
        '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없어요. 다른 계정으로 시도해 주세요.',
      ],
    ] as const
  ).map(([server, app]) => [toKey(server), app]),
);

const NOT_ADMIN_KEY = toKey('관리자 계정이 아닙니다');

// Apple 에서 "나의 이메일 가리기"를 고르면 relay 주소가 와 기존 관리자 계정과 이어지지 않고 "관리자 계정이 아닙니다"로 실패한다.
// 이미 관리자인 사람은 초대 코드 안내만 봐서는 원인을 알 수 없어, 이메일 공유로 다시 시도하라고 먼저 알려 준다.
const APPLE_NOT_ADMIN_MESSAGE =
  "Apple 로그인에서 '나의 이메일 가리기'를 고르면 기존 관리자 계정과 연결되지 않아요. '이메일 공유'로 다시 시도해 주세요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.";

/** 로그인 `?error=` 서버 문구 → 앱 문구. 모르는 문구는 원문을 그대로 돌려준다. */
export function toAdminLoginErrorMessage(serverMessage: string, provider?: OAuthProvider): string {
  const key = toKey(serverMessage);
  if (provider === 'apple' && key === NOT_ADMIN_KEY) return APPLE_NOT_ADMIN_MESSAGE;
  return ADMIN_LOGIN_ERROR_MESSAGES.get(key) ?? serverMessage;
}
