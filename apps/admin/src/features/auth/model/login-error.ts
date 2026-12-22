import type { OAuthProvider } from '@taekbae/api';

/** 앞뒤 공백과 끝 마침표를 무시하고 비교한다 — 서버 문구의 마침표 유무가 들쭉날쭉하다. */
function toKey(message: string): string {
  return message.trim().replace(/[.\s]+$/, '');
}

/** 원인을 모르거나 앱이 따로 안내하지 않는 실패. 서버 `error` 원문에는 개발용 안내가 섞일 수 있어 그대로 보여 주지 않는다. */
export const DEFAULT_ADMIN_LOGIN_ERROR_MESSAGE = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

const NOT_ADMIN_MESSAGE =
  "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.";

const LOCAL_ACCOUNT_MESSAGE =
  '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없어요. 다른 계정으로 시도해 주세요.';

/** 서버 `?errorCode=` → 앱 문구. 목록에 없는 코드(`oauth_failed` 등)는 기본 문구로 보여 준다. */
const ADMIN_LOGIN_ERROR_CODES = new Map<string, string>([
  ['not_admin', NOT_ADMIN_MESSAGE],
  [
    'invalid_invite_code',
    '사용할 수 없는 초대 코드예요. 8자리 코드를 다시 확인하거나 새 코드를 받아 주세요.',
  ],
  ['local_account', LOCAL_ACCOUNT_MESSAGE],
  [
    'inactive_account',
    '로그인할 수 없는 상태의 DataGSM 계정이에요. DataGSM에서 계정 상태를 확인해 주세요.',
  ],
  [
    'unverified_email',
    'Apple 계정 이메일이 인증되지 않았어요. 이메일을 인증한 뒤 다시 시도해 주세요.',
  ],
]);

/**
 * 서버 `?error=` 안내 문구 → 앱 문구. `errorCode` 보다 먼저 본다 —
 * 초대 코드 실패는 코드가 하나(`invalid_invite_code`)라 형식 오류와 만료·인원 초과를 문구로만 가를 수 있다.
 */
const ADMIN_LOGIN_ERROR_MESSAGES = new Map(
  (
    [
      ['관리자 계정이 아닙니다', NOT_ADMIN_MESSAGE],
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
        LOCAL_ACCOUNT_MESSAGE,
      ],
    ] as const
  ).map(([server, app]) => [toKey(server), app]),
);

const NOT_ADMIN_KEY = toKey('관리자 계정이 아닙니다');

// Apple 에서 "나의 이메일 가리기"를 고르면 relay 주소가 와 기존 관리자 계정과 이어지지 않고 "관리자 계정이 아닙니다"로 실패한다.
// 이미 관리자인 사람은 초대 코드 안내만 봐서는 원인을 알 수 없어, 이메일 공유로 다시 시도하라고 먼저 알려 준다.
const APPLE_NOT_ADMIN_MESSAGE =
  "Apple 로그인에서 '나의 이메일 가리기'를 고르면 기존 관리자 계정과 연결되지 않아요. '이메일 공유'로 다시 시도해 주세요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.";

/** 로그인 실패 리다이렉트의 쿼리. 서버가 #153 이전 버전이면 `errorCode` 가 없다. */
export interface LoginErrorParams {
  error?: string;
  errorCode?: string;
}

/**
 * 로그인 실패 쿼리 → 앱 문구. 아는 안내 문구 → 아는 `errorCode` → 기본 문구 순으로 고른다.
 * 서버 `error` 원문은 보여 주지 않는다(예전 서버는 내부 예외 문구를, 지금 서버도 개발용 안내를 넣는 경우가 있다).
 */
export function toAdminLoginErrorMessage(
  { error = '', errorCode = '' }: LoginErrorParams,
  provider?: OAuthProvider,
): string {
  const key = toKey(error);
  const code = errorCode.trim().toLowerCase();
  if (provider === 'apple' && (code === 'not_admin' || key === NOT_ADMIN_KEY)) {
    return APPLE_NOT_ADMIN_MESSAGE;
  }
  return (
    ADMIN_LOGIN_ERROR_MESSAGES.get(key) ??
    ADMIN_LOGIN_ERROR_CODES.get(code) ??
    DEFAULT_ADMIN_LOGIN_ERROR_MESSAGE
  );
}
