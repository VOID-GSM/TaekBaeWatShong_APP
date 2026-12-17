import type { OAuthProvider } from '@taekbae/api';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppleIcon, Button, DataGsmIcon, GoogleIcon, makeStyles, Typography } from '@/shared/ui';

import { isAppleLoginEnabled } from '../model/apple-login';

export interface OAuthLoginButtonsProps {
  onLogin: (provider: OAuthProvider) => void;
  /** 버튼을 모두 끈다 (로그인 중, 입력이 덜 됨 등) */
  disabled: boolean;
  /** 이 방식의 버튼에만 로딩을 보여 준다 */
  pendingProvider: OAuthProvider | null;
  /** 실패 문구. 버튼 묶음 맨 아래에 보여 준다 */
  error?: string | null;
  /** 버튼과 실패 문구 사이에 넣을 내용 (예: 초대 코드 링크) */
  footer?: ReactNode;
}

/** 관리자 로그인 버튼 묶음 — DataGSM·Google·Apple(서버 준비된 환경만) 버튼, 기사님 안내 한 줄, 실패 문구. 로그인 화면과 초대 코드 화면이 같이 쓴다. */
export function OAuthLoginButtons({
  onLogin,
  disabled,
  pendingProvider,
  error = null,
  footer,
}: OAuthLoginButtonsProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <Button
        label="DataGSM으로 계속하기"
        variant="dark"
        leftIcon={<DataGsmIcon />}
        labelVariant="buttonL"
        loading={pendingProvider === 'datagsm'}
        disabled={disabled}
        onPress={() => onLogin('datagsm')}
        style={styles.button}
      />
      <Button
        label="Google로 계속하기"
        variant="outline"
        labelVariant="buttonL"
        leftIcon={<GoogleIcon />}
        loading={pendingProvider === 'google'}
        disabled={disabled}
        onPress={() => onLogin('google')}
        style={styles.button}
      />
      {isAppleLoginEnabled() && (
        <Button
          label="Apple로 계속하기"
          variant="outline"
          labelVariant="buttonL"
          leftIcon={<AppleIcon />}
          loading={pendingProvider === 'apple'}
          disabled={disabled}
          onPress={() => onLogin('apple')}
          style={styles.button}
        />
      )}
      {footer}
      {error !== null && (
        <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
          {error}
        </Typography>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ size, spacing }) => ({
  container: { gap: spacing.smPlus },
  // 버튼 높이를 맞춘다.
  button: { height: size.buttonL },
}));
