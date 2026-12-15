import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { alertSmallXml } from '@/shared/assets/alert-small';
import { makeStyles, Typography, useTheme } from '@/shared/ui';

/** 채팅방 위 분실 신고 요약 (시안 A9 `Report summary`). */
export function ReportBanner({ label }: { label: string }) {
  const styles = useStyles();
  const { colors, size } = useTheme();

  return (
    <View style={styles.container}>
      <SvgXml
        xml={alertSmallXml}
        width={size.iconXs}
        height={size.iconXs}
        color={colors.textDanger}
      />
      <Typography variant="caption" color="textSecondary" style={styles.text}>
        {label}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, spacing }) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
  text: { flex: 1 },
}));
