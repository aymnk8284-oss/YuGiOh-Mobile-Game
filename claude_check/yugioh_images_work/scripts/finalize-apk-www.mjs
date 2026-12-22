#!/usr/bin/env node
/**
 * Post-process the Vite standalone build into a valid Capacitor webDir.
 *
 * 1. Capacitor's WebView always boots <webDir>/index.html. Vite emits the entry
 *    under the input filename (standalone.html), so rename it.
 * 2. public/__grok is platform chrome for the web host (install page, PWA head).
 *    It has no business inside an APK and its links assume a server, so drop it.
 */
import { existsSync, renameSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const WEB_DIR = process.argv[2] || 'capacitor-www';
const from = join(WEB_DIR, 'standalone.html');
const to = join(WEB_DIR, 'index.html');

if (!existsSync(from)) {
  console.error(`FAIL: ${from} not found. Did "vite build --config vite.config.standalone.ts" run?`);
  process.exit(1);
}

renameSync(from, to);
console.log(`renamed ${from} -> ${to}`);

const grok = join(WEB_DIR, '__grok');
if (existsSync(grok)) {
  rmSync(grok, { recursive: true, force: true });
  console.log('removed web-only platform chrome: __grok/');
}

// Sanity: the entry must reference only relative paths.
const html = readFileSync(to, 'utf8');
const abs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map(m => m[1]);
if (abs.length) {
  console.error(`FAIL: index.html still has server-absolute URLs: ${abs.join(', ')}`);
  process.exit(1);
}

const assets = readdirSync(join(WEB_DIR, 'assets'));
console.log(`OK: entry is index.html with relative assets (${assets.length} asset files)`);
