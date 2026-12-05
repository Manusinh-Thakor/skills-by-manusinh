// Takes the showcase screenshots used in the README and the share image.
// Usage: node screens/showcase.mjs <base-url> <out-dir>
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5180/';
const out = process.argv[3] ?? 'screens/out';
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(out, { recursive: true });

const shots = [
  { name: 'dashboard-light', page: 'overview', w: 1440, h: 1000, theme: 'light' },
  { name: 'dashboard-dark', page: 'overview', w: 1440, h: 1000, theme: 'dark' },
  { name: 'dashboard-phone-dark', page: 'overview', w: 390, h: 844, theme: 'dark', mobile: true },
];

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
try {
  for (const s of shots) {
    const page = await browser.newPage();
    await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2, isMobile: !!s.mobile, hasTouch: !!s.mobile });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: s.theme }]);
    await page.goto(`${base}#/${s.page}`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), { timeout: 15000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: `${out}/${s.name}.png` });
    await page.close();
    console.log('saved', s.name);
  }
} finally {
  await browser.close();
}
