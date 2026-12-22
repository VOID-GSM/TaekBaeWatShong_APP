/** 앞뒤 공백과 끝 마침표를 무시하고 비교한다 — 서버 문구의 마침표 유무가 들쭉날쭉하다. */
function toKey(message: string): string {
  return message.trim().replace(/[.\s]+$/, '');
}

/** 서버 `error` 를 보여 줄 수 없을 때 쓰는 문구. */
export const DEFAULT_LOGIN_ERROR_MESSAGE = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

// 앱에는 이메일 로그인이 없어, 서버 문구의 "이메일 로그인으로 로그인해주세요" 대신 다른 계정을 쓰라고 안내한다.
const LOCAL_ACCOUNT_MESSAGE =
  '이메일로 가입한 계정은 DataGSM 로그인과 연결할 수 없어요. 다른 계정으로 시도해 주세요.';

const INACTIVE_ACCOUNT_MESSAGE =
  '로그인할 수 없는 상태의 DataGSM 계정이에요. DataGSM에서 계정 상태를 확인해 주세요.';

/** 서버 `?errorCode=` → 앱 문구. 목록에 없는 코드는 서버 `error` 문구를 그대로 보여 준다. */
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

/** 로그인 시작 주소가 잘못됐을 때(앱 버그)의 코드. 서버 문구가 `/auth/login?role=…` 같은 개발용 안내라 기본 문구로 보여 준다. */
const DEV_ONLY_ERROR_CODES = new Set(['role_required', 'login_type_required']);

/**
 * 로그인 실패 쿼리 → 앱 문구.
 * - `errorCode` 가 있으면(SERVER#153 이후): 아는 코드 → 서버 `error` 문구 → 기본 문구. 서버가 `error` 에 사용자용 문구만 넣으므로 그대로 보여 줘도 된다.
 * - `errorCode` 가 없으면(예전 서버): 아는 문구 → 기본 문구. `error` 가 내부 예외 원문일 수 있어 보여 주지 않는다.
 */
export function toLoginErrorMessage({ error = '', errorCode = '' }: LoginErrorParams): string {
  const code = errorCode.trim().toLowerCase();
  if (!code) return fromLegacyMessage(toKey(error)) ?? DEFAULT_LOGIN_ERROR_MESSAGE;
  const known = LOGIN_ERROR_CODES.get(code);
  if (known) return known;
  return !DEV_ONLY_ERROR_CODES.has(code) && error.trim()
    ? error.trim()
    : DEFAULT_LOGIN_ERROR_MESSAGE;
}
