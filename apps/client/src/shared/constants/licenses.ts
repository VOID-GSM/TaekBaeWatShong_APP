import licenses from '../assets/licenses.json';

/** 앱에 포함된 오픈소스 패키지 하나의 라이선스. `pnpm licenses:generate` 스크립트가 만든 JSON 에서 읽는다. */
export interface OssLicense {
  /** `${name}@${version}` — 상세 화면 라우트 파라미터 */
  id: string;
  name: string;
  version: string;
  /** SPDX 식('MIT', 'Apache-2.0' 등). 패키지에 적혀 있지 않으면 'UNKNOWN' */
  license: string;
  /** https 저장소 주소. 없으면 null */
  repository: string | null;
  /** LICENSE·LICENCE·COPYING 파일 본문. 없으면 null */
  text: string | null;
}

/** 이름 오름차순. 워크스페이스 패키지(@taekbae/*)는 빠져 있다. */
export const OSS_LICENSES: readonly OssLicense[] = licenses;

export function findOssLicense(id: string): OssLicense | undefined {
  return OSS_LICENSES.find((license) => license.id === id);
}
