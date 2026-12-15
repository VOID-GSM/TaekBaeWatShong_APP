import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { infoSmallXml } from '@/shared/assets/info-small';
import { GlassScreen, makeStyles, Typography, useGlassHeader, useTheme } from '@/shared/ui';

import { HomeHeader } from './home-header';

export const DRIVER_HOME_NOTICE =
  '택배기사 계정은 QR 기능만 쓸 수 있어요. 아래 QR 탭에서 기사 QR을 만들거나 인식해 주세요.';

/**
 * 택배기사 계정의 홈. 택배 현황·구역·신고·채팅은 학생생활안전부 관리자만 쓸 수 있어(서버 403) 안내만 보여 준다.
 * 시안 없음 — 디자인 미대조.
 */
export function DriverHome() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const { colors, size } = useTheme();

  return (
    <GlassScreen style={styles.screen} glass={glass} header={<HomeHeader />}>
      <View style={[styles.content, glass.contentStyle]}>
        <View style={styles.info}>
          <SvgXml
            xml={infoSmallXml}
            width={size.iconXs}
            height={size.iconXs}
            color={colors.textBrand}
          />
          <Typography variant="caption" color="textBrandStrong" style={styles.flex}>
            {DRIVER_HOME_NOTICE}
          </Typography>
        </View>
      </View>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: { paddingTop: spacing.sm, paddingHorizontal: spacing.xl },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgBrandSoft,
  },
  flex: { flex: 1 },
}));
