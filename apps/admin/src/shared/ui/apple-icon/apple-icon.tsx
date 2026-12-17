import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { appleLogoXml } from '../../assets/apple-logo';
import { type ColorToken, useTheme } from '../theme';

export interface AppleIconProps {
  size?: number;
  /** 로고 색. 기본은 흰 테두리 버튼 위 먹색(버튼 라벨과 같은 색). */
  color?: ColorToken;
}

/** Apple 로고. 장식용이라 버튼 라벨이 의미를 전달하고, 스크린리더에서는 숨긴다. */
export function AppleIcon({ size, color = 'textPrimary' }: AppleIconProps) {
  const theme = useTheme();
  const iconSize = size ?? theme.size.iconM;

  // 접근성 속성은 View 에 둔다. SvgXml 에 주면 웹에서 <svg> 의 알 수 없는 DOM 속성이 되어 경고가 난다.
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <SvgXml xml={appleLogoXml} width={iconSize} height={iconSize} color={theme.colors[color]} />
    </View>
  );
}
