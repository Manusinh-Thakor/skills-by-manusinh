// Renders the share images from docs/share/*.html.
// Usage: node screens/render-share.mjs
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/share');
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--allow-file-access-from-files'] });
try {
  const jobs = [
    { html: 'tables.html', out: 'supabase-tables.png', w: 760, h: 560 },
    { html: 'share.html', out: 'share-x.png', w: 1600, h: 900 },
  ];
  for (const j of jobs) {
    const page = await browser.newPage();
    await page.setViewport({ width: j.w, height: j.h, deviceScaleFactor: 2 });
    await page.goto(`file://${dir}/${j.html}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `${dir}/${j.out}` });
    await page.close();
    console.log('saved', j.out);
  }
} finally {
  await browser.close();
}
