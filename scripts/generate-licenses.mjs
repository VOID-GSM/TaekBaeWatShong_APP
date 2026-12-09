#!/usr/bin/env node
/**
 * 앱별 오픈소스 라이선스 목록을 만든다 — `pnpm licenses:generate` 로 실행.
 *
 * 1. `pnpm --filter @taekbae/<app> licenses list --json --prod` 로 앱에 들어가는 패키지(name@version)를 받는다.
 * 2. 이 레포는 `nodeLinker: hoisted` 라 pnpm 이 알려 주는 경로(.pnpm/...)에 패키지가 없다.
 *    그래서 node_modules 를 직접 훑어 name@version → 설치 폴더를 찾고, 그 package.json·LICENSE 파일을 읽는다.
 * 3. `apps/<app>/src/shared/assets/licenses.json` 에 쓴다. 워크스페이스 패키지(@taekbae/*)는 뺀다.
 *
 * 의존성을 바꾸면 다시 실행해 결과를 커밋한다.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APPS = ['client', 'admin'];
const WORKSPACE_SCOPE = '@taekbae/';
const LICENSE_FILE = /^(licen[cs]e|copying)([.-].*)?$/i;

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function isDirectory(path) {
  try {
    // 워크스페이스 링크(심볼릭 링크·정션)는 따라가지 않는다 — 순환을 막고 @taekbae/* 는 어차피 뺀다.
    const stat = lstatSync(path);
    return stat.isDirectory() && !stat.isSymbolicLink();
  } catch {
    return false;
  }
}

/** node_modules 아래(중첩 포함)에 설치된 패키지를 name@version → 폴더로 모은다. 먼저 찾은 것을 쓴다. */
function indexInstalledPackages(nodeModulesDirs) {
  const index = new Map();
  const queue = [...nodeModulesDirs];

  while (queue.length > 0) {
    const nodeModules = queue.shift();
    if (!isDirectory(nodeModules)) continue;

    for (const entry of readdirSync(nodeModules)) {
      if (entry.startsWith('.')) continue;
      const entryPath = join(nodeModules, entry);
      const packageDirs = entry.startsWith('@')
        ? isDirectory(entryPath)
          ? readdirSync(entryPath).map((name) => join(entryPath, name))
          : []
        : [entryPath];

      for (const dir of packageDirs) {
        if (!isDirectory(dir)) continue;
        const pkg = readJson(join(dir, 'package.json'));
        if (pkg?.name && pkg.version) {
          const id = `${pkg.name}@${pkg.version}`;
          if (!index.has(id)) index.set(id, dir);
        }
        queue.push(join(dir, 'node_modules'));
      }
    }
  }
  return index;
}

/** pnpm licenses 결과에서 앱에 들어가는 name@version 목록을 꺼낸다. */
function listProdPackages(app) {
  const output = execFileSync(
    'pnpm',
    ['--filter', `@taekbae/${app}`, 'licenses', 'list', '--json', '--prod'],
    {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      shell: process.platform === 'win32',
    },
  );
  const byLicense = JSON.parse(output);
  const packages = [];
  for (const entries of Object.values(byLicense)) {
    for (const { name, versions } of entries) {
      if (name.startsWith(WORKSPACE_SCOPE)) continue;
      for (const version of versions) packages.push({ name, version });
    }
  }
  return packages;
}

function normalizeLicense(pkg) {
  const { license, licenses } = pkg;
  if (typeof license === 'string' && license.trim()) return license.trim();
  if (license && typeof license.type === 'string') return license.type;
  if (Array.isArray(licenses) && licenses.length > 0) {
    const types = licenses
      .map((item) => (typeof item === 'string' ? item : item?.type))
      .filter((type) => typeof type === 'string' && type);
    if (types.length === 1) return types[0];
    if (types.length > 1) return `(${types.join(' OR ')})`;
  }
  return 'UNKNOWN';
}

/** package.json 의 repository 를 https 주소로 바꾼다. 바꿀 수 없으면 null. */
function normalizeRepository(repository) {
  let url = typeof repository === 'string' ? repository : repository?.url;
  if (typeof url !== 'string' || !url.trim()) return null;
  url = url.trim();

  const shorthand = /^(?:(github|gitlab|bitbucket):)?([\w.-]+\/[\w.-]+)$/.exec(url);
  if (shorthand) {
    const host = { github: 'github.com', gitlab: 'gitlab.com', bitbucket: 'bitbucket.org' }[
      shorthand[1] ?? 'github'
    ];
    return `https://${host}/${shorthand[2]}`;
  }

  url = url
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@/, 'https://')
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/\.git$/, '')
    .replace(/#.*$/, '');

  return /^https:\/\/[^\s]+$/.test(url) ? url : null;
}

function readLicenseText(dir) {
  const files = readdirSync(dir)
    .filter((name) => LICENSE_FILE.test(name))
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  for (const file of files) {
    try {
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n?/g, '\n').trim();
      if (text) return text;
    } catch {
      // 폴더 등 읽을 수 없는 항목은 건너뛴다.
    }
  }
  return null;
}

function compareLicenses(a, b) {
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.version.localeCompare(b.version, 'en', { numeric: true });
}

function generate(app, installed) {
  const missing = [];
  const licenses = listProdPackages(app).map(({ name, version }) => {
    const id = `${name}@${version}`;
    const dir = installed.get(id);
    const pkg = dir ? readJson(join(dir, 'package.json')) : null;
    if (!dir || !pkg) missing.push(id);
    return {
      id,
      name,
      version,
      license: pkg ? normalizeLicense(pkg) : 'UNKNOWN',
      repository: pkg ? normalizeRepository(pkg.repository) : null,
      text: dir ? readLicenseText(dir) : null,
    };
  });

  const unique = [...new Map(licenses.map((item) => [item.id, item])).values()].sort(
    compareLicenses,
  );
  const outFile = join(ROOT, 'apps', app, 'src', 'shared', 'assets', 'licenses.json');
  writeFileSync(outFile, `${JSON.stringify(unique, null, 2)}\n`);

  console.log(`${app}: ${unique.length}개 → ${outFile}`);
  if (missing.length > 0) {
    console.warn(`  설치 폴더를 찾지 못한 패키지 ${missing.length}개: ${missing.join(', ')}`);
  }
}

const nodeModulesDirs = [
  join(ROOT, 'node_modules'),
  ...['apps', 'packages'].flatMap((group) =>
    existsSync(join(ROOT, group))
      ? readdirSync(join(ROOT, group)).map((name) => join(ROOT, group, name, 'node_modules'))
      : [],
  ),
];
const installed = indexInstalledPackages(nodeModulesDirs);
for (const app of APPS) generate(app, installed);
