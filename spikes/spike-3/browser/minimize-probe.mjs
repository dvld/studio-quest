// Chromium: does minimizing the window through DevTools make the page hidden?
import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  headless: false,
  ignoreDefaultArgs: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  args: ['--window-size=400,300'],
});
const page = await browser.newPage();
await page.goto('http://localhost:4420/');
const cdp = await page.context().newCDPSession(page);
const { windowId } = await cdp.send('Browser.getWindowForTarget');
await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
await page.waitForTimeout(1500);
console.log('chromium minimized:', await page.evaluate(() => document.visibilityState));
await browser.close();
