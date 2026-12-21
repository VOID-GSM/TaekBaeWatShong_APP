import { BlurView } from 'expo-blur';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme';

const BLUR_INTENSITY = 40;

export interface GlassHeader {
  /** 목록·스크롤 내용의 contentContainerStyle 에 더한다. 헤더 높이만큼 위를 비운다. */
  contentStyle: ViewStyle;
  /** 잰 헤더 높이. 아직 재지 않았으면 0. 내용을 헤더 아래로 스크롤할 때 쓴다. */
  height: number;
  /** 헤더 높이를 잰다. `GlassScreen` 에 넘긴다. */
  onHeaderLayout: (event: LayoutChangeEvent) => void;
}

/** `GlassScreen` 과 함께 쓴다. 헤더 높이를 재서 스크롤 내용이 헤더 아래에서 시작하게 한다. */
export function useGlassHeader(): GlassHeader {
  const { spacing } = useTheme();
  const [height, setHeight] = useState(0);
  const onHeaderLayout = useCallback(
    (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height),
    [],
  );
  const contentStyle = useMemo(() => ({ paddingTop: height + spacing.sm }), [height, spacing.sm]);

  return { contentStyle, height, onHeaderLayout };
}

export interface GlassScreenProps {
  /** 맨 위에 띄울 헤더 (제목 줄 등). 위쪽 SafeArea 는 이 화면이 맡는다. */
  header: ReactNode;
  glass: GlassHeader;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * 헤더가 반투명 유리처럼 떠 있는 화면. 내용을 내리면 헤더 뒤로 흐리게 비친다.
 * 스크롤 내용에는 `glass.contentStyle` 을 더해 처음엔 헤더 아래에서 시작하게 한다.
 */
export function GlassScreen({ header, glass, style, children }: GlassScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, style]}>
      {children}
      {/* 내용 위에 겹치도록 뒤에 그린다. */}
      <View style={[styles.header, { paddingTop: insets.top }]} onLayout={glass.onHeaderLayout}>
        <BlurView tint="light" intensity={BLUR_INTENSITY} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.glass]} />
        {header}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: { flex: 1 },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  glass: { backgroundColor: colors.bgHeaderGlass },
}));
