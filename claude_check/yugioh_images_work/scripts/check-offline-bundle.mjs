#!/usr/bin/env node
/**
 * Offline-bundle gate for the Capacitor/APK build.
 *
 * A WebView-loaded APK breaks when the bundle references server-absolute URLs
 * or remote origins. This script fails loudly instead of shipping an app that
 * shows a white screen on a phone with no network.
 *
 * Run after: npm run build:apk
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.argv[2] || 'capacitor-www';
const errors = [];
const warnings = [];
const info = [];

if (!existsSync(ROOT)) {
  console.error(`FAIL: ${ROOT}/ does not exist. Run "npm run build:apk" first.`);
  process.exit(1);
}

const indexHtml = join(ROOT, 'index.html');
if (!existsSync(indexHtml)) {
  errors.push('index.html missing — Capacitor needs a static entry document');
} else {
  const html = readFileSync(indexHtml, 'utf8');
  if (!/<html[^>]*lang=["']ar["']/i.test(html)) warnings.push('index.html: missing lang="ar"');
  if (!/<html[^>]*dir=["']rtl["']/i.test(html)) warnings.push('index.html: missing dir="rtl"');
  // Absolute-from-root asset URLs break under file:// and under a subdir host.
  const absRefs = [...html.matchAll(/(?:src|href)="(\/[^"\/][^"]*)"/g)].map(m => m[1]);
  if (absRefs.length) {
    errors.push(`index.html uses server-absolute asset URLs (breaks offline): ${absRefs.join(', ')}`);
  }
  info.push(`index.html ${html.length} bytes`);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const js = files.filter(f => f.endsWith('.js'));
const css = files.filter(f => f.endsWith('.css'));

// Remote origins are a hard failure: the spec requires an app with no internet permission.
const REMOTE = /\bhttps?:\/\/(?!localhost|127\.0\.0\.1)(?!schemas\.android\.com)[a-z0-9.-]+\.[a-z]{2,}/gi;
/**
 * Every entry here must be a string that is NEVER fetched automatically.
 * Anything else with a remote origin is a hard failure, so a new accidental
 * CDN/font/analytics reference cannot slip into the offline APK.
 */
const ALLOWED = [
  { re: /^https?:\/\/www\.w3\.org/i, why: 'XML/SVG namespace declarations (not a network fetch)' },
  { re: /^https?:\/\/react\.dev/i, why: 'dev-only error message text' },
  { re: /^https?:\/\/\.?goo\.gl/i, why: 'legacy Node deprecation links in vendored code' },
  { re: /^https?:\/\/tailwindcss\.com/i, why: 'banner comment inside the generated CSS' },
  {
    re: /^https?:\/\/www\.yugioh-card\.com/i,
    why: 'Official rulebook references — rendered as plain text unless navigator.onLine, and only opened by an explicit user tap',
  },
];

let remoteHits = 0;
const allowedHits = new Set();
for (const f of [...js, ...css]) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(REMOTE)) {
    const url = m[0];
    if (ALLOWED.some(a => a.re.test(url))) {
      allowedHits.add(url.replace(/\/+$/, ''));
      continue;
    }
    remoteHits++;
    if (remoteHits <= 12) {
      errors.push(`${relative(ROOT, f)} references a remote origin: ${url}`);
    }
  }
  // Server-absolute asset references inside JS would 404 offline.
  if (js.length) {
    const abs = [...text.matchAll(/["'](\/(?:cards|arena|data|characters|assets)\/[^"']*)["']/g)].map(m => m[1]);
    if (abs.length) {
      errors.push(`${relative(ROOT, f)} uses absolute asset paths: ${abs.slice(0, 3).join(', ')}`);
    }
  }
}

// CSS url() / @import actually trigger a resource load, so they are never
// exempt — an allowlisted domain still breaks the offline app here.
for (const f of css) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(/url\(\s*['"]?(https?:\/\/[^'")]+)/gi)) {
    errors.push(`${relative(ROOT, f)} loads a remote stylesheet resource: ${m[1]}`);
  }
  for (const m of text.matchAll(/@import\s+['"]?(https?:\/\/[^'";)\s]+)/gi)) {
    errors.push(`${relative(ROOT, f)} @import of a remote stylesheet: ${m[1]}`);
  }
}

if (allowedHits.size) {
  info.push(`${allowedHits.size} documented non-loaded remote strings: ${[...allowedHits].join(' , ')}`);
}

// Assets that must be inside the bundle for the game to be playable offline.
const REQUIRED_DIRS = ['cards', 'arena', 'data'];
for (const d of REQUIRED_DIRS) {
  const p = join(ROOT, d);
  if (!existsSync(p)) {
    errors.push(`missing bundled asset directory: ${d}/`);
  } else {
    info.push(`${d}/ → ${walk(p).length} files`);
  }
}

const totalBytes = files.reduce((s, f) => s + statSync(f).size, 0);
info.push(`${files.length} files, ${(totalBytes / 1e6).toFixed(1)} MB uncompressed webDir`);

if (remoteHits > 12) errors.push(`…and ${remoteHits - 12} more remote-origin references`);

console.log('--- offline bundle check ---');
for (const i of info) console.log('  · ' + i);
for (const w of warnings) console.log('  WARN: ' + w);
for (const e of errors) console.log('  FAIL: ' + e);

if (errors.length) {
  console.error(`\nNOT offline-safe: ${errors.length} problem(s).`);
  process.exit(1);
}
console.log('\nOK: bundle is self-contained and safe for an offline WebView.');
