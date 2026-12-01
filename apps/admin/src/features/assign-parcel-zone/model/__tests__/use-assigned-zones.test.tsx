import { act, renderHook } from '@testing-library/react-native';

import { useAssignedZonesStore } from '../assigned-zones-store';
import { useAssignedZones } from '../use-assigned-zones';

const unassigned = (id: number) => ({ id, zone: null });

describe('useAssignedZones', () => {
  let now: jest.SpyInstance<number, []>;
  beforeEach(() => {
    useAssignedZonesStore.setState({ assigned: new Map() });
    now = jest.spyOn(Date, 'now').mockReturnValue(200);
  });
  afterEach(() => now.mockRestore());

  const setup = () =>
    renderHook(({ at }: { at: number }) => useAssignedZones(at), { initialProps: { at: 100 } });

  it('배정한 구역을 목록을 다시 받기 전까지 보여주고, 그 뒤에는 서버 값을 따른다', async () => {
    const { result, rerender } = await setup();
    expect(result.current.zoneOf(unassigned(1))).toBeNull();

    await act(async () => result.current.markAssigned(1, 'C'));
    expect(result.current.zoneOf(unassigned(1))).toBe('C');
    expect(result.current.zoneOf(unassigned(2))).toBeNull();

    // 배정한 시각과 같은 ms 에 받은 목록은 배정 전 것일 수 있어 계속 배정한 구역을 쓴다.
    await rerender({ at: 200 });
    expect(result.current.zoneOf(unassigned(1))).toBe('C');

    await rerender({ at: 201 });
    expect(result.current.zoneOf(unassigned(1))).toBeNull();
    expect(result.current.zoneOf({ id: 1, zone: 'D' })).toBe('D');
  });

  it('다른 화면에서 배정한 구역도 함께 보인다', async () => {
    const { result: home } = await setup();
    const { result: zonePage } = await setup();
    await act(async () => zonePage.current.markAssigned(1, 'E'));

    expect(home.current.zoneOf(unassigned(1))).toBe('E');
  });

  it('재조회 없이 이어서 배정해도 먼저 배정한 구역을 유지한다', async () => {
    const { result } = await setup();
    await act(async () => result.current.markAssigned(1, 'A'));
    await act(async () => result.current.markAssigned(2, 'B'));

    expect(result.current.zoneOf(unassigned(1))).toBe('A');
    expect(result.current.zoneOf(unassigned(2))).toBe('B');
  });
});
