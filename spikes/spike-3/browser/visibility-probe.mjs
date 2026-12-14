// Can a tab be put in the background in each browser? Headed, window off-screen, throttling enabled.
import { chromium, firefox, webkit } from '@playwright/test';

const url = 'http://localhost:4420/';
const chromiumThrottlingFlags = [
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];
export const launchOptions = {
  chromium: { headless: false, ignoreDefaultArgs: chromiumThrottlingFlags, args: ['--window-position=-2400,-2400', '--window-size=400,300'] },
  firefox: { headless: false, args: ['-width', '400', '-height', '300'] },
  webkit: { headless: false },
};
const only = process.env['PROBE_BROWSERS']?.split(',') ?? ['chromium', 'firefox', 'webkit'];
for (const [name, type] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  if (!only.includes(name)) continue;
  const browser = await type.launch(launchOptions[name]);
  const context = await browser.newContext();
  const a = await context.newPage();
  await a.goto(url);
  const b = await context.newPage();
  await b.goto(url);
  await b.bringToFront();
  await a.waitForTimeout(1000);
  const aState = await a.evaluate(() => document.visibilityState);
  const bState = await b.evaluate(() => document.visibilityState);
  console.log(name, 'background tab:', aState, 'front tab:', bState);
  await browser.close();
}
