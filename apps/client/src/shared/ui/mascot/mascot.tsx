import { Image, type ImageProps, type ImageSourcePropType } from 'react-native';

/** 해상도별(@2x·@3x) PNG 는 Metro 가 기기 밀도에 맞춰 고른다. 비율은 1x 이미지 크기(가로/세로). */
const poses = {
  /** 택배 상자를 든 모습 — 로그인 등 대표 이미지 */
  box: { source: require('../../assets/mascot/mascot-box.png'), ratio: 240 / 208 },
  /** 신나서 손을 든 모습 — 완료·성공 */
  cheer: { source: require('../../assets/mascot/mascot-cheer.png'), ratio: 200 / 141 },
  /** 엎드려 자는 모습 — 빈 목록 */
  sleep: { source: require('../../assets/mascot/mascot-sleep.png'), ratio: 200 / 120 },
  /** 앉아 있는 모습 — 안내 */
  sit: { source: require('../../assets/mascot/mascot-sit.png'), ratio: 200 / 162 },
} satisfies Record<string, { source: ImageSourcePropType; ratio: number }>;

export type MascotPose = keyof typeof poses;

export interface MascotProps extends Omit<ImageProps, 'source'> {
  pose?: MascotPose;
  /** 가로 크기. 세로는 포즈 비율에 맞춰 정해진다. */
  width: number;
  /** 꾸밈용이면 비워 둔다(스크린 리더가 건너뜀). */
  accessibilityLabel?: string;
}

/** 택배왔숑 마스코트(귤색 고양이). */
export function Mascot({ pose = 'box', width, accessibilityLabel, style, ...props }: MascotProps) {
  const { source, ratio } = poses[pose];

  return (
    <Image
      {...props}
      source={source}
      accessible={accessibilityLabel !== undefined}
      accessibilityRole={accessibilityLabel !== undefined ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={accessibilityLabel === undefined}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'auto'}
      resizeMode="contain"
      style={[{ width, height: width / ratio }, style]}
    />
  );
}
