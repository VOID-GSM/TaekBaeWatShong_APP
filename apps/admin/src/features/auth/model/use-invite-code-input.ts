import { useRef, useState } from 'react';
import type { TextInputProps } from 'react-native';

import {
  formatInviteCodeInput,
  hasExcludedInviteCodeChars,
  INVITE_CODE_EXCLUDED_CHARS_MESSAGE,
  INVITE_CODE_GROUP_LENGTH,
  isInviteCodeComplete,
  normalizeInviteCode,
} from './invite-code';

type SelectionChangeHandler = NonNullable<TextInputProps['onSelectionChange']>;

export interface InviteCodeInput {
  /** 입력창 표시값 ('XXXX-XXXX') */
  code: string;
  /** 서버로 보낼 값 (하이픈 없는 대문자) */
  normalizedCode: string;
  /** 8자이고 서버가 쓰지 않는 글자가 없어 로그인할 수 있는지 */
  isComplete: boolean;
  /** 입력값 형식 안내. 없으면 null */
  formatError: string | null;
  onChangeText: (text: string) => void;
  onSelectionChange: SelectionChangeHandler;
}

/**
 * 초대 코드 입력창 상태. 대문자·자동 하이픈으로 맞추고, 하이픈을 지울 수 있게 한다.
 * 반환값을 TextField 의 value·onChangeText·onSelectionChange 에 그대로 넘긴다.
 */
export function useInviteCodeInput(initialCode = ''): InviteCodeInput {
  const [code, setCode] = useState(() => formatInviteCodeInput(initialCode));
  // 바뀌기 직전의 커서 위치. 하이픈을 지운 것인지, 하이픈 없는 코드를 붙여넣은 것인지 텍스트만으로는 구분할 수 없다.
  const selectionRef = useRef({ start: 0, end: 0 });

  const onSelectionChange: SelectionChangeHandler = (event) => {
    selectionRef.current = event.nativeEvent.selection;
  };

  const onChangeText = (text: string) => {
    // 커서를 하이픈 바로 뒤에 두고 지우면 하이픈이 다시 붙어 지워지지 않으므로, 하이픈 앞 글자를 지운다.
    // 전체 선택 후 하이픈 없는 코드를 붙여넣은 경우는 선택 영역이 있어 여기에 걸리지 않는다.
    const hyphen = INVITE_CODE_GROUP_LENGTH;
    const { start, end } = selectionRef.current;
    const isHyphenBackspace =
      start === end &&
      end === hyphen + 1 &&
      code[hyphen] === '-' &&
      text === code.slice(0, hyphen) + code.slice(hyphen + 1);

    if (isHyphenBackspace) {
      const raw = normalizeInviteCode(code);
      setCode(formatInviteCodeInput(raw.slice(0, hyphen - 1) + raw.slice(hyphen)));
      return;
    }
    setCode(formatInviteCodeInput(text));
  };

  return {
    code,
    normalizedCode: normalizeInviteCode(code),
    isComplete: isInviteCodeComplete(code),
    formatError: hasExcludedInviteCodeChars(code) ? INVITE_CODE_EXCLUDED_CHARS_MESSAGE : null,
    onChangeText,
    onSelectionChange,
  };
}
