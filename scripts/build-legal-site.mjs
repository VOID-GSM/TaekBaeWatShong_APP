#!/usr/bin/env node
/**
 * 스토어 제출용 약관 웹 페이지를 만든다 — `pnpm legal:build` 로 실행.
 *
 * 1. `packages/legal/src` 의 TS 를 typescript 로 변환해 불러온다(앱과 같은 약관 원본을 쓰기 위해).
 * 2. `dist/legal-site/` 에 정적 HTML 을 쓴다.
 *    - `/privacy/` 개인정보 처리방침 (App Store Connect·Play Console 의 개인정보 처리방침 URL)
 *    - `/terms/`   서비스 이용약관
 *    - `/account-deletion/` 계정 삭제 안내 (Play Console 데이터 보안 양식의 계정 삭제 URL)
 * 3. main 에 머지되면 `.github/workflows/legal-pages.yml` 이 GitHub Pages 로 배포한다.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LEGAL_SRC = join(ROOT, 'packages/legal/src');
const OUT_DIR = join(ROOT, 'dist/legal-site');

const require = createRequire(import.meta.url);
const ts = require('typescript');

/** packages/legal/src 안의 TS 모듈만 CommonJS 로 변환해 불러오는 작은 로더. */
function loadLegalModule(name, cache = new Map()) {
  const file = join(LEGAL_SRC, `${name.replace(/^\.\//, '')}.ts`);
  if (cache.has(file)) return cache.get(file).exports;

  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  cache.set(file, module);
  const localRequire = (request) => {
    if (!request.startsWith('./')) throw new Error(`지원하지 않는 import: ${request}`);
    return loadLegalModule(request, cache);
  };
  new Function('require', 'module', 'exports', outputText)(localRequire, module, module.exports);
  return module.exports;
}

const legal = loadLegalModule('index');

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function renderSection(section, level = 2) {
  const heading = section.heading ? `<h${level}>${escapeHtml(section.heading)}</h${level}>` : '';
  const lines = section.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n');
  return `<section>${heading}\n${lines}</section>`;
}

function page({ title, body }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light dark; --fg: #1a1a1a; --muted: #666; --bg: #fff; --line: #e5e5e5; --accent: #0066cc; }
  @media (prefers-color-scheme: dark) { :root { --fg: #eee; --muted: #aaa; --bg: #121212; --line: #333; --accent: #5aa9ff; } }
  body { margin: 0; background: var(--bg); color: var(--fg);
    font: 16px/1.7 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 32px 16px 64px; word-break: keep-all; }
  h1 { font-size: 1.6rem; margin: 0 0 4px; }
  h2 { font-size: 1.15rem; margin: 32px 0 8px; padding-top: 16px; border-top: 1px solid var(--line); }
  h3 { font-size: 1rem; margin: 20px 0 4px; }
  p { margin: 4px 0; }
  .meta { color: var(--muted); font-size: 0.9rem; margin-bottom: 24px; }
  a { color: var(--accent); }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;
}

function buildPrivacyPage() {
  const policy = legal.getPrivacyPolicy();
  const body = [
    `<h1>${escapeHtml(policy.title)}</h1>`,
    `<p class="meta">시행일: ${legal.formatKoreanDate(policy.effectiveDate)}</p>`,
    `<p>${escapeHtml(policy.intro)}</p>`,
    `<h2>${escapeHtml(policy.collection.heading)}</h2>`,
    ...policy.collection.sections.map((section) => renderSection(section, 3)),
    ...policy.sections.map((section) => renderSection(section)),
  ].join('\n');
  return page({ title: policy.title, body });
}

function buildTermsPage() {
  const terms = legal.getTermsDocument('service');
  const title = `택배왔숑 ${terms.title}`;
  const body = [
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="meta">시행일: ${legal.formatKoreanDate(legal.TERMS_VERSION)}</p>`,
    ...terms.sections.map((section) => renderSection(section)),
  ].join('\n');
  return page({ title, body });
}

function buildAccountDeletionPage() {
  const guide = legal.getAccountDeletionGuide();
  const body = [
    `<h1>${escapeHtml(guide.title)}</h1>`,
    `<p>${escapeHtml(guide.intro)}</p>`,
    ...guide.sections.map((section) => renderSection(section)),
    '<p class="meta"><a href="../privacy/">개인정보 처리방침</a></p>',
  ].join('\n');
  return page({ title: guide.title, body });
}

function buildIndexPage() {
  const body = [
    '<h1>택배왔숑</h1>',
    '<p class="meta">기숙사 택배 알림 서비스 · VOID 팀</p>',
    '<p><a href="./privacy/">개인정보 처리방침</a></p>',
    '<p><a href="./terms/">서비스 이용약관</a></p>',
    '<p><a href="./account-deletion/">계정 삭제 안내</a></p>',
    `<p>문의: <a href="mailto:${legal.PRIVACY_CONTACT_EMAIL}">${legal.PRIVACY_CONTACT_EMAIL}</a></p>`,
  ].join('\n');
  return page({ title: '택배왔숑', body });
}

function write(path, html) {
  const file = join(OUT_DIR, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  console.log(`wrote ${file}`);
}

write('index.html', buildIndexPage());
write('privacy/index.html', buildPrivacyPage());
write('terms/index.html', buildTermsPage());
write('account-deletion/index.html', buildAccountDeletionPage());
// Jekyll 처리를 끈다(정적 파일 그대로 배포).
write('.nojekyll', '');
