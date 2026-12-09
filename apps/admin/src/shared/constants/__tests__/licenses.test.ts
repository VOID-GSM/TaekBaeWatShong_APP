import { findOssLicense, OSS_LICENSES } from '../licenses';

describe('OSS_LICENSES', () => {
  it('생성된 목록이 있고, 워크스페이스 패키지는 빠져 있다', () => {
    expect(OSS_LICENSES.length).toBeGreaterThan(0);
    expect(OSS_LICENSES.some(({ name }) => name.startsWith('@taekbae/'))).toBe(false);
  });

  it('id 는 name@version 이고 겹치지 않는다', () => {
    for (const item of OSS_LICENSES) expect(item.id).toBe(`${item.name}@${item.version}`);
    expect(new Set(OSS_LICENSES.map(({ id }) => id)).size).toBe(OSS_LICENSES.length);
  });

  it('이름 오름차순이다', () => {
    const names = OSS_LICENSES.map(({ name }) => name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('저장소 주소는 https 만 남긴다', () => {
    for (const { repository } of OSS_LICENSES) {
      if (repository !== null) expect(repository).toMatch(/^https:\/\//);
    }
  });
});

describe('findOssLicense', () => {
  it('id 로 찾고, 없으면 undefined', () => {
    const [first] = OSS_LICENSES;
    expect(findOssLicense(first!.id)).toBe(first);
    expect(findOssLicense('없는-패키지@0.0.0')).toBeUndefined();
  });
});
