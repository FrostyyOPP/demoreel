// Records the self-playing demo page to a video using Playwright (headless, deterministic).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * @param {string} htmlPath  player HTML file
 * @param {[number,number]} size  [width, height]
 * @param {number} totalSec  expected total play time (for the wait timeout)
 * @param {string} outDir  directory for the raw recording
 * @returns {Promise<string>} path to the recorded .webm
 */
export async function recordPage(htmlPath, size, totalSec, outDir) {
  const { chromium } = await import('playwright');
  fs.mkdirSync(outDir, { recursive: true });
  const [width, height] = size;

  const browser = await chromium.launch({ args: ['--force-color-profile=srgb'] });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    recordVideo: { dir: outDir, size: { width, height } },
  });
  const page = await context.newPage();
  await page.goto(pathToFileURL(htmlPath).href);

  // The page auto-starts; wait until the director marks itself done (plus a safety margin).
  await page.waitForFunction(() => document.body.dataset.done === '1', null, {
    timeout: Math.ceil(totalSec * 1000) + 20000,
  });
  await page.waitForTimeout(400); // let the final frame settle

  const video = page.video();
  await context.close();
  await browser.close();
  const webm = await video.path();
  // normalize the filename
  const dest = path.join(outDir, 'recording.webm');
  if (webm !== dest) fs.renameSync(webm, dest);
  return dest;
}
