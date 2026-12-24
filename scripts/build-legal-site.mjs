#!/usr/bin/env node
/**
 * 스토어 제출용 약관 웹 페이지를 만든다 — `pnpm legal:build` 로 실행.
 *
 * 1. `packages/legal/src` 의 TS 를 typescript 로 변환해 불러온다(앱과 같은 약관 원본을 쓰기 위해).
 * 2. `dist/legal-site/` 에 정적 HTML 을 쓴다.
 *    - `/privacy/` 개인정보 처리방침 (App Store Connect·Play Console 의 개인정보 처리방침 URL)
 *    - `/terms/`   서비스 이용약관
 *    - `/account-deletion/` 계정 삭제 안내 (Play Console 데이터 보안 양식의 계정 삭제 URL)
 *    - `/support/` 지원 안내 (App Store Connect 의 지원 URL)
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

/** 지원 페이지의 자주 묻는 질문. 앱 화면 이름·동작이 바뀌면 함께 고친다. */
const SUPPORT_FAQ = [
  {
    heading: '로그인이 안 돼요',
    lines: [
      '택배왔숑 앱은 학교 DataGSM 계정으로 로그인합니다. DataGSM 에 먼저 로그인되는지 확인한 뒤 다시 시도해 주세요.',
      '택배왔숑 관리자 앱은 초대 코드로 등록한 관리자만 로그인할 수 있습니다.',
      '계속 안 되면 화면에 나온 오류 문구를 적어 이메일로 보내 주세요.',
    ],
  },
  {
    heading: '택배는 어떻게 수령하나요?',
    lines: [
      '앱의 택배 회수 탭에 나오는 수령 QR 코드를 택배함 키오스크에 보여 주고 택배를 가져가면 됩니다.',
      '수령 QR 코드는 일정 시간이 지나면 만료되고 앱이 새로 받아 옵니다. 화면 캡처 대신 앱 화면을 보여 주세요.',
    ],
  },
  {
    heading: '도착한 택배가 보이지 않아요',
    lines: [
      '홈의 택배 카드에서 분실 신고를 누르면 학생생활안전부에 접수됩니다.',
      '채팅 탭에서 학생생활안전부에 바로 문의할 수도 있습니다.',
    ],
  },
  {
    heading: '알림이 오지 않아요',
    lines: [
      '앱 설정의 푸시 알림이 켜져 있는지, 휴대전화 설정에서 택배왔숑 알림이 허용돼 있는지 확인해 주세요.',
    ],
  },
  {
    heading: '회원 탈퇴는 어떻게 하나요?',
    lines: [
      '앱 설정 화면의 회원 탈퇴를 누르면 바로 처리됩니다. 앱을 지웠거나 로그인할 수 없으면 이메일로 요청할 수 있습니다.',
    ],
  },
];

function contactLink() {
  const email = escapeHtml(legal.PRIVACY_CONTACT_EMAIL);
  return `<a href="mailto:${email}">${email}</a>`;
}

function buildSupportPage() {
  const title = '택배왔숑 지원';
  const body = [
    `<h1>${escapeHtml(title)}</h1>`,
    '<p>택배왔숑은 기숙사 택배의 도착을 알려 주고 방치와 분실을 막아 주는 서비스입니다.</p>',
    '<h2>문의하기</h2>',
    `<p>이메일: ${contactLink()}</p>`,
    '<p>사용 중인 앱(택배왔숑 또는 택배왔숑 관리자)과 기기, 겪은 문제를 적어 주시면 확인이 빠릅니다.</p>',
    '<h2>자주 묻는 질문</h2>',
    ...SUPPORT_FAQ.map((section) => renderSection(section, 3)),
    '<h2>계정 삭제와 개인정보</h2>',
    '<p><a href="../account-deletion/">계정 삭제 안내</a></p>',
    '<p><a href="../privacy/">개인정보 처리방침</a></p>',
  ].join('\n');
  return page({ title, body });
}

function buildIndexPage() {
  const body = [
    '<h1>택배왔숑</h1>',
    '<p class="meta">기숙사 택배 알림 서비스 · VOID 팀</p>',
    '<p><a href="./privacy/">개인정보 처리방침</a></p>',
    '<p><a href="./terms/">서비스 이용약관</a></p>',
    '<p><a href="./account-deletion/">계정 삭제 안내</a></p>',
    '<p><a href="./support/">지원 안내</a></p>',
    `<p>문의: ${contactLink()}</p>`,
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
write('support/index.html', buildSupportPage());
// Jekyll 처리를 끈다(정적 파일 그대로 배포).
write('.nojekyll', '');
