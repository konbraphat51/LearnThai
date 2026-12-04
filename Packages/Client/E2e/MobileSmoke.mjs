// Mobile smoke test: serves the production build, emulates phones, clicks through sessions and saves screenshots.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = join(ROOT, 'E2e', 'Screenshots');
const PORT = 4179;
const BASE_URL = `http://localhost:${PORT}/`;
const DEVICE_NAMES = ['iPhone 13', 'Pixel 7'];
const SESSIONS_PER_DEVICE = Number(process.env.SMOKE_SESSIONS ?? 3);

/** Starts `vite preview` and resolves once it serves. */
async function startPreview() {
  const server = spawn('pnpm', ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      if ((await fetch(BASE_URL)).ok) return server;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  server.kill();
  throw new Error('preview server did not start');
}

/** Fails when the page scrolls horizontally (layout wider than the phone). */
async function checkNoHorizontalScroll(page, label, problems) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) problems.push(`${label}: horizontal overflow ${overflow}px`);
}

/** Answers the visible step with the first available action; returns false when the summary is shown. */
async function actOnStep(page) {
  if (await page.locator('.shell__summary').isVisible()) return false;
  const option = page.locator('.option:enabled').first();
  if (await option.count()) return option.click().then(() => true);
  const rating = page.locator('.step__ratings button').nth(2);
  if (await rating.count()) return rating.click().then(() => true);
  const token = page.locator('.step__token').first();
  if ((await token.count()) && !(await page.locator('.step__token--active').count())) await token.click();
  const footer = page.locator('.footer button:enabled');
  if (await footer.count()) return footer.click().then(() => true);
  const reveal = page.locator('.step .button--block:enabled').first();
  if (await reveal.count()) return reveal.click().then(() => true);
  throw new Error(`no action on step: ${(await page.locator('.shell').innerText()).slice(0, 200)}`);
}

/** Runs one session from the home screen; returns the step types seen. */
async function runSession(page, prefix, problems) {
  await page.goto(`${BASE_URL}#/`);
  await page.locator('.home__start').click();
  await page.locator('.gate__button').click();
  await page.locator('.shell').waitFor();
  const seen = new Set();
  for (let index = 0; index < 400; index += 1) {
    const stepClass = await page
      .locator('.shell [data-step-type]')
      .first()
      .getAttribute('data-step-type')
      .catch(() => null);
    if (stepClass && !seen.has(stepClass)) {
      seen.add(stepClass);
      await checkNoHorizontalScroll(page, `${prefix} ${stepClass}`, problems);
      await page.screenshot({ path: join(SHOTS, `${prefix}-${stepClass}.png`) });
    }
    if (!(await actOnStep(page))) break;
    await page.waitForTimeout(30);
  }
  await page.screenshot({ path: join(SHOTS, `${prefix}-summary.png`) });
  return seen;
}

mkdirSync(SHOTS, { recursive: true });
const server = await startPreview();
const browser = await chromium.launch();
const problems = [];
try {
  for (const name of DEVICE_NAMES) {
    const context = await browser.newContext({ ...devices[name], locale: 'en-US' });
    const page = await context.newPage();
    page.on('pageerror', (error) => problems.push(`${name} pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`${name} console: ${message.text()}`);
    });
    page.on('dialog', (dialog) => dialog.accept());
    const slug = name.replace(/\s+/g, '');
    await page.goto(BASE_URL);
    await page.locator('.home__start').waitFor();
    await page.screenshot({ path: join(SHOTS, `${slug}-home.png`) });
    for (let session = 1; session <= SESSIONS_PER_DEVICE; session += 1) {
      const seen = await runSession(page, `${slug}-s${session}`, problems);
      console.log(`${name} session ${session}: ${[...seen].join(', ')}`);
    }
    for (const route of ['progress', 'settings']) {
      await page.goto(`${BASE_URL}#/${route}`);
      await page.waitForTimeout(300);
      await checkNoHorizontalScroll(page, `${name} ${route}`, problems);
      await page.screenshot({ path: join(SHOTS, `${slug}-${route}.png`), fullPage: true });
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`OK. Screenshots in ${SHOTS}`);
