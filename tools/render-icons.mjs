#!/usr/bin/env node
// Renders the application icons (PNG) from the SVG sources with the Playwright Chromium that is
// already installed for the end-to-end tests. Run it only when the icon design changes, and commit
// the PNG files it writes to apps/web/public/icons.
//
// Usage: node tools/render-icons.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'apps', 'web', 'public', 'icons');

const BACKGROUND = '#09090b';
const MARK = '#818cf8';

/** The level-meter mark from the wordmark. `inset` shrinks it so maskable icons keep a safe zone. */
function svg(size, inset) {
  const scale = (size - inset * 2) / 28;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${BACKGROUND}"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})" fill="none">
    <rect x="1" y="1" width="26" height="26" rx="7" stroke="${MARK}" stroke-width="2"/>
    <rect x="7" y="13" width="3" height="8" rx="1.5" fill="${MARK}"/>
    <rect x="12.5" y="7" width="3" height="14" rx="1.5" fill="${MARK}"/>
    <rect x="18" y="10" width="3" height="11" rx="1.5" fill="${MARK}"/>
  </g>
</svg>`;
}

const icons = [
  { file: 'icon-192.png', size: 192, inset: 16 },
  { file: 'icon-512.png', size: 512, inset: 40 },
  // Maskable icons need the artwork inside the central 80 percent.
  { file: 'icon-maskable-512.png', size: 512, inset: 112 },
];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const { file, size, inset } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<body style="margin:0">${svg(size, inset)}</body>`);
    const png = await page.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: size, height: size },
    });
    writeFileSync(join(outDir, file), png);
    await page.close();
    console.log(`Wrote ${file} (${String(png.length)} bytes)`);
  }
} finally {
  await browser.close();
}
