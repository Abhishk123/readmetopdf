import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'https://www.jsnsworks.site';
const ROUTES_FILE = path.resolve('src/app/app.routes.ts');

function extractRoutes() {
  const content = fs.readFileSync(ROUTES_FILE, 'utf8');
  const matches = [...content.matchAll(/path:\s*'([^']*)'/g)].map((m) => m[1]);
  const unique = new Set();

  for (const route of matches) {
    if (route === '**' || route.includes(':')) continue;
    unique.add(route === '' ? '/' : `/${route}`);
  }
  return [...unique];
}

async function scrollTopToBottomAndBack(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));

    // Scroll from top to bottom
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'smooth' });
      await delay(180);
    }
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    await delay(300);

    // Scroll back to top
    for (let y = document.body.scrollHeight; y > 0; y -= step) {
      window.scrollTo({ top: y, behavior: 'smooth' });
      await delay(150);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await delay(200);
  });
}

async function main() {
  const routes = extractRoutes();
  console.log(`Found ${routes.length} routes to navigate on ${BASE_URL}\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  // Block ad & analytics networks so automated crawls never trigger Invalid Traffic (IVT)
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (
      url.includes('googlesyndication.com') ||
      url.includes('doubleclick.net') ||
      url.includes('googleadservices.com') ||
      url.includes('adservice.google.com') ||
      url.includes('googletagmanager.com')
    ) {
      return route.abort();
    }
    return route.continue();
  });

  const page = await context.newPage();

  const results = [];

  for (const route of routes) {
    const url = `${BASE_URL}${route}`;
    const consoleErrors = [];
    page.removeAllListeners('console');
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(600);
      await scrollTopToBottomAndBack(page);
      const status = response ? response.status() : 0;
      const title = await page.title();
      const textLen = await page.evaluate(() => (document.body?.innerText || '').trim().length);

      const ok = status >= 200 && status < 400 && textLen > 50;
      results.push({ route, status, title, textLen, errors: consoleErrors.length, ok });
      console.log(`${ok ? 'PASS' : 'FAIL'} | ${status} | ${route} | "${title}"`);
    } catch (err) {
      results.push({ route, status: 0, title: 'ERROR', textLen: 0, errors: 1, ok: false });
      console.log(`FAIL | ERR | ${route} | ${err.message}`);
    }
  }

  await browser.close();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\nSummary: ${passed}/${results.length} pages navigated successfully.`);
  if (passed < results.length) {
    process.exitCode = 1;
  }
}

main();
