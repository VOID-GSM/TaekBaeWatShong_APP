import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { infoSmallXml } from '@/shared/assets/info-small';
import { GlassScreen, makeStyles, Typography, useGlassHeader, useTheme } from '@/shared/ui';

import { HomeHeader } from './home-header';

export const VOID_TEAM_HOME_NOTICE =
  'VOID 팀 계정은 채팅·알림·설정·관리자 초대만 쓸 수 있어요. 택배 위치·방치자·분실 신고는 학생생활안전부 계정에서 관리해요.';

/**
 * VOID 팀 계정의 홈. 택배 현황·구역 배정·방치자·신고는 학생생활안전부 전용이라 안내만 보여 준다.
 * 알림·설정(관리자 초대)은 헤더에서, 서비스 문의 채팅은 채팅 탭에서 쓴다. 시안 없음 — 디자인 미대조.
 */
export function VoidTeamHome() {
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
            {VOID_TEAM_HOME_NOTICE}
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
