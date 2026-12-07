import type { OAuthProvider } from '@taekbae/api';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button, GoogleIcon, makeStyles, Typography } from '@/shared/ui';

export interface OAuthLoginButtonsProps {
  onLogin: (provider: OAuthProvider) => void;
  /** 두 버튼을 모두 끈다 (로그인 중, 입력이 덜 됨 등) */
  disabled: boolean;
  /** 이 방식의 버튼에만 로딩을 보여 준다 */
  pendingProvider: OAuthProvider | null;
  /** 실패 문구. 버튼 묶음 맨 아래에 보여 준다 */
  error?: string | null;
  /** 버튼과 실패 문구 사이에 넣을 내용 (예: 초대 코드 링크) */
  footer?: ReactNode;
}

/** 관리자 로그인 버튼 묶음 — DataGSM·Google 버튼과 대상 안내, 실패 문구. 로그인 화면과 초대 코드 화면이 같이 쓴다. */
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
      <View style={styles.option}>
        <Button
          label="DataGSM으로 계속하기"
          labelVariant="buttonL"
          loading={pendingProvider === 'datagsm'}
          disabled={disabled}
          onPress={() => onLogin('datagsm')}
        />
        <Typography variant="caption" color="textTertiary" align="center">
          학생생활안전부 선생님 · 관리자
        </Typography>
      </View>
      <View style={styles.option}>
        <Button
          label="Google로 계속하기"
          labelVariant="buttonL"
          leftIcon={<GoogleIcon />}
          loading={pendingProvider === 'google'}
          disabled={disabled}
          onPress={() => onLogin('google')}
        />
        <Typography variant="caption" color="textTertiary" align="center">
          택배 기사님
        </Typography>
      </View>
      {footer}
      {error !== null && (
        <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
          {error}
        </Typography>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: { gap: spacing.mdPlus },
  option: { gap: spacing.sm },
}));
