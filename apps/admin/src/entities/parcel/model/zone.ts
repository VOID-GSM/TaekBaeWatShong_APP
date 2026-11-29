import type { Zone } from '@taekbae/types';

/** 보관 구역 표시 순서. A~C 는 1번 선반 상·중·하단, D~F 는 2번 선반 상·중·하단. */
export const ZONES = ['A', 'B', 'C', 'D', 'E', 'F'] as const satisfies readonly Zone[];
