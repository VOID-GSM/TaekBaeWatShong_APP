/** 앞뒤 공백과 끝 마침표를 무시하고 비교한다 — 서버 문구의 마침표 유무가 들쭉날쭉하다. */
function toKey(message: string): string {
  return message.trim().replace(/[.\s]+$/, '');
}

/** 원인을 모르거나 앱이 따로 안내하지 않는 실패. 서버 `error` 원문에는 개발용 안내가 섞일 수 있어 그대로 보여 주지 않는다. */
export const DEFAULT_LOGIN_ERROR_MESSAGE = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

// 앱에는 이메일 로그인이 없어, 서버 문구의 "이메일 로그인으로 로그인해주세요" 대신 다른 계정을 쓰라고 안내한다.
const LOCAL_ACCOUNT_MESSAGE =
  '이메일로 가입한 계정은 DataGSM 로그인과 연결할 수 없어요. 다른 계정으로 시도해 주세요.';

const INACTIVE_ACCOUNT_MESSAGE =
  '로그인할 수 없는 상태의 DataGSM 계정이에요. DataGSM에서 계정 상태를 확인해 주세요.';

/** 서버 `?errorCode=` → 앱 문구. 목록에 없는 코드(`oauth_failed` 등)는 기본 문구로 보여 준다. */
const LOGIN_ERROR_CODES = new Map<string, string>([
  ['local_account', LOCAL_ACCOUNT_MESSAGE],
  ['inactive_account', INACTIVE_ACCOUNT_MESSAGE],
  ['unsupported_object_type', '학생·선생님 DataGSM 계정으로만 로그인할 수 있어요.'],
]);

// `errorCode` 가 없는 예전 서버(#153 이전)의 안내 문구. 서버 배포가 끝나면 지운다.
const LEGACY_LOCAL_ACCOUNT_KEY = toKey(
  '이메일로 가입한 계정입니다. 이메일 로그인으로 로그인해주세요',
);
// "DataGSM 계정 상태(INACTIVE)로는 로그인할 수 없습니다" — 괄호 안 상태값이 바뀌므로 앞부분으로 본다.
const LEGACY_INACTIVE_ACCOUNT_PREFIX = 'DataGSM 계정 상태(';

function fromLegacyMessage(key: string): string | undefined {
  if (key === LEGACY_LOCAL_ACCOUNT_KEY) return LOCAL_ACCOUNT_MESSAGE;
  if (key.startsWith(LEGACY_INACTIVE_ACCOUNT_PREFIX)) return INACTIVE_ACCOUNT_MESSAGE;
  return undefined;
}

/** 로그인 실패 리다이렉트의 쿼리. 서버가 #153 이전 버전이면 `errorCode` 가 없다. */
export interface LoginErrorParams {
  error?: string;
  errorCode?: string;
}

/**
 * 로그인 실패 쿼리 → 앱 문구. 아는 `errorCode` → 예전 서버의 아는 문구 → 기본 문구 순으로 고른다.
 * 서버 `error` 원문은 보여 주지 않는다(예전 서버는 내부 예외 문구를, 지금 서버도 개발용 안내를 넣는 경우가 있다).
 */
export function toLoginErrorMessage({ error = '', errorCode = '' }: LoginErrorParams): string {
  return (
    LOGIN_ERROR_CODES.get(errorCode.trim().toLowerCase()) ??
    fromLegacyMessage(toKey(error)) ??
    DEFAULT_LOGIN_ERROR_MESSAGE
  );
}
