// Takes dashboard screenshots with the Chrome already installed on this Mac.
// Usage: node screens/shoot.mjs <base-url> <out-dir>
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'screens/out';
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(out, { recursive: true });

const shots = [
  { name: 'overview-desktop-light', page: 'overview', w: 1440, h: 900, theme: 'light' },
  { name: 'overview-desktop-dark', page: 'overview', w: 1440, h: 900, theme: 'dark' },
  { name: 'users-desktop-light', page: 'users', w: 1440, h: 900, theme: 'light', full: true },
  { name: 'sales-desktop-dark', page: 'sales', w: 1440, h: 900, theme: 'dark', full: true },
  { name: 'health-desktop-light', page: 'health', w: 1440, h: 900, theme: 'light' },
  { name: 'overview-tablet-light', page: 'overview', w: 820, h: 1180, theme: 'light' },
  { name: 'overview-phone-light', page: 'overview', w: 390, h: 844, theme: 'light', full: true, mobile: true },
  { name: 'overview-phone-dark', page: 'overview', w: 390, h: 844, theme: 'dark', full: true, mobile: true },
  { name: 'empty-desktop-light', page: 'overview', w: 1440, h: 900, theme: 'light', q: '?scenario=empty' },
  { name: 'huge-desktop-dark', page: 'overview', w: 1440, h: 900, theme: 'dark', q: '?scenario=huge' },
  { name: 'error-phone-light', page: 'overview', w: 390, h: 844, theme: 'light', q: '?scenario=error', mobile: true },
];

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
try {
  for (const s of shots) {
    const page = await browser.newPage();
    await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2, isMobile: !!s.mobile, hasTouch: !!s.mobile });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: s.theme }]);
    await page.goto(`${base}${s.q ?? ''}#/${s.page}`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), { timeout: 15000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400));
    if (s.full) {
      // Grow the window to the page height so the sticky sidebar spans the whole image.
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewport({ width: s.w, height: Math.max(s.h, h), deviceScaleFactor: 2, isMobile: !!s.mobile, hasTouch: !!s.mobile });
      await new Promise((r) => setTimeout(r, 300));
    }
    await page.screenshot({ path: `${out}/${s.name}.png` });
    await page.close();
    console.log('saved', s.name);
  }
} finally {
  await browser.close();
}
