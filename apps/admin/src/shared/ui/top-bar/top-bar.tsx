import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { chevronLeftXml } from '../../assets/chevron-left';
import { makeStyles, useTheme } from '../theme';
import { Typography } from '../typography';

export interface TopBarProps {
  title: string;
  /** center: 뒤로가기 + 가운데 제목, title: 탭 첫 화면의 왼쪽 큰 제목 (Figma `TopBar/Title`). */
  variant?: 'center' | 'title';
  /** 있으면 왼쪽에 뒤로가기 버튼을 그린다. */
  onBack?: () => void;
}

export function TopBar({ title, variant = 'center', onBack }: TopBarProps) {
  const styles = useStyles();

  if (variant === 'title') {
    return (
      <View style={[styles.large, onBack ? styles.titleWithBack : styles.titleContainer]}>
        {onBack && <BackButton onPress={onBack} />}
        <Typography
          variant="titlePage"
          numberOfLines={1}
          accessibilityRole="header"
          style={styles.title}
        >
          {title}
        </Typography>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {onBack ? <BackButton onPress={onBack} /> : <View style={styles.side} />}
      <Typography
        variant="sectionTitle"
        align="center"
        numberOfLines={1}
        accessibilityRole="header"
        style={styles.title}
      >
        {title}
      </Typography>
      {/* 제목을 가운데에 두기 위한 오른쪽 여백 */}
      <View style={styles.side} />
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  const { size } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="뒤로가기"
      onPress={onPress}
      // 시안 크기(40pt)를 유지하면서 터치 영역을 최소 44pt로 넓힌다.
      hitSlop={4}
      style={({ pressed }) => [styles.side, pressed && styles.pressed]}
    >
      <SvgXml xml={chevronLeftXml} width={size.iconL} height={size.iconL} />
    </Pressable>
  );
}

const useStyles = makeStyles(({ opacity, size, spacing }) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: size.topBar,
    paddingHorizontal: spacing.sm,
  },
  // 탭 첫 화면의 큰 제목: 높이를 고정하지 않고 위아래 여백으로 띄운다.
  large: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.topBar,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  titleContainer: { paddingHorizontal: spacing.xl },
  // 뒤로가기 화살표가 본문 왼쪽 끝과 맞도록 버튼 안쪽 여백만큼 당긴다.
  titleWithBack: { gap: spacing.xs, paddingRight: spacing.xl },
  side: {
    width: size.iconButton,
    height: size.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: opacity.pressed },
  title: { flex: 1 },
}));
