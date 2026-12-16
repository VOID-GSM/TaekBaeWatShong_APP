import { View } from 'react-native';

import { makeStyles, Mascot, Typography, useTheme } from '@/shared/ui';

export interface ChatAvatarProps {
  name: string;
  /** 학생생활안전부면 마스코트 얼굴 */
  isStaff?: boolean;
  /** xs: 말풍선 옆(32), s: 채팅방 헤더(40), m: 채팅 목록(52) */
  size?: 'xs' | 's' | 'm';
}

const DIAMETER = { xs: 'avatarBubble', s: 'avatarM', m: 'avatarL' } as const;
/** 원 지름에 대한 마스코트 가로 비율 */
const MASCOT_SCALE = 0.86;

/** 학생생활안전부는 마스코트, 그 밖에는 이름 첫 글자를 보여 주는 원형 아바타. 이름이 바로 옆에 있어 스크린 리더에서는 숨긴다. */
export function ChatAvatar({ name, isStaff = false, size = 'm' }: ChatAvatarProps) {
  const styles = useStyles();
  const theme = useTheme();
  const a11yHidden = {
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;

  if (isStaff) {
    return (
      <View style={[styles.container, styles.staff, styles[size]]} {...a11yHidden}>
        <Mascot pose="sit" width={theme.size[DIAMETER[size]] * MASCOT_SCALE} />
      </View>
    );
  }

  // 서로게이트 쌍(이모지 등)이 반으로 잘리지 않게 코드 포인트 단위로 자른다.
  const initial = Array.from(name.trim())[0] ?? '';
  return (
    <View style={[styles.container, styles.soft, styles[size]]} {...a11yHidden}>
      <Typography
        variant={size === 'm' ? 'bodyL' : size === 's' ? 'bodyM' : 'caption'}
        color="textSecondary"
      >
        {initial}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, size }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  staff: { backgroundColor: colors.bgBrandSofter },
  soft: { backgroundColor: colors.bgNeutralSoft },
  xs: { width: size.avatarBubble, height: size.avatarBubble },
  s: { width: size.avatarM, height: size.avatarM },
  m: { width: size.avatarL, height: size.avatarL },
}));
