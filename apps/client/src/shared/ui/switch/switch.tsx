import { Switch as NativeSwitch, type SwitchProps as NativeSwitchProps } from 'react-native';

import { useTheme } from '../theme';

export interface SwitchProps extends Omit<
  NativeSwitchProps,
  'trackColor' | 'thumbColor' | 'ios_backgroundColor'
> {
  /** 스위치만 따로 초점을 받으므로 무엇을 켜고 끄는지 반드시 적는다. */
  accessibilityLabel: string;
  /** 바꾸는 중 — 비활성 + busy 로 읽힌다. */
  busy?: boolean;
}

/** 토큰 색을 입힌 OS 기본 스위치. 시안 없음 — 디자인 미대조. */
export function Switch({ busy = false, disabled, ...props }: SwitchProps) {
  const { colors } = useTheme();
  const isDisabled = disabled === true || busy;

  return (
    <NativeSwitch
      accessibilityRole="switch"
      accessibilityState={{ checked: props.value === true, disabled: isDisabled, busy }}
      {...props}
      disabled={isDisabled}
      trackColor={{ false: colors.borderStrong, true: colors.bgControlChecked }}
      thumbColor={colors.bgSurface}
      ios_backgroundColor={colors.borderStrong}
    />
  );
}
