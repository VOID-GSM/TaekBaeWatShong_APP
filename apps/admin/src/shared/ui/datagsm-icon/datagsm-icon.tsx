import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { dataGsmLogoXml } from '../../assets/datagsm-logo';
import { type ColorToken, useTheme } from '../theme';

export interface DataGsmIconProps {
  size?: number;
  /** 로고 색. 기본은 먹색 버튼 위 흰색. */
  color?: ColorToken;
}

/** DataGSM 로고. 장식용이라 버튼 라벨이 의미를 전달하고, 스크린리더에서는 숨긴다. */
export function DataGsmIcon({ size, color = 'textOnDark' }: DataGsmIconProps) {
  const theme = useTheme();
  const iconSize = size ?? theme.size.iconS;

  // 접근성 속성은 View 에 둔다. SvgXml 에 주면 웹에서 <svg> 의 알 수 없는 DOM 속성이 되어 경고가 난다.
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <SvgXml xml={dataGsmLogoXml} width={iconSize} height={iconSize} color={theme.colors[color]} />
    </View>
  );
}
