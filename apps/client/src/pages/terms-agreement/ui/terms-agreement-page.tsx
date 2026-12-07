import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TermsAgreementForm } from '@/features/agree-terms';
import { logout, useAuthStore } from '@/features/auth';
import { makeStyles, Typography } from '@/shared/ui';

/** 처음 로그인한 사용자(또는 약관이 바뀐 뒤)에게 보이는 약관 동의 화면. 동의해야 홈으로 넘어간다. */
export function TermsAgreementPage() {
  const styles = useStyles();
  const logoutError = useAuthStore((state) => state.error);

  // 로그아웃하면 가드가 로그인 화면으로 보낸다. 실패하면 auth 스토어의 error 를 폼 하단에 보여 준다.
  const handleDecline = () => void logout().catch(() => {});

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Typography variant="titlePage" accessibilityRole="header">
          {'서비스 이용을 위해\n약관에 동의해 주세요'}
        </Typography>
        <Typography variant="bodyM" color="textSecondary">
          택배왔숑을 쓰려면 아래 필수 항목에 동의해야 해요.
        </Typography>
      </View>
      <TermsAgreementForm onDecline={handleDecline} declineError={logoutError} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgSurface },
  header: {
    gap: spacing.sm,
    paddingTop: spacing['4xl'],
    paddingBottom: spacing['2xl'],
    paddingHorizontal: spacing['2xl'],
  },
}));
