import type { Zone } from '@taekbae/types';
import { create } from 'zustand';

interface AssignedZone {
  zone: Zone;
  /** 배정에 성공한 시각(ms) */
  at: number;
}

interface AssignedZonesState {
  assigned: ReadonlyMap<number, AssignedZone>;
  /** 배정을 기록한다. `dataUpdatedAt` 이전 기록은 그 뒤에 받은 목록에 반영됐으므로 정리한다. */
  mark: (parcelId: number, zone: Zone, dataUpdatedAt: number) => void;
}

/** 배정에 성공했지만 아직 목록에 반영되지 않은 구역. 홈과 구역·방치자 화면이 함께 쓴다. */
export const useAssignedZonesStore = create<AssignedZonesState>((set) => ({
  assigned: new Map(),
  mark: (parcelId, zone, dataUpdatedAt) =>
    set(({ assigned }) => {
      const recent = [...assigned].filter(([, item]) => item.at >= dataUpdatedAt);
      return { assigned: new Map(recent).set(parcelId, { zone, at: Date.now() }) };
    }),
}));
