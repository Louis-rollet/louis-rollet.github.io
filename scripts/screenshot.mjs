/**
 * Dev verification helper: serves dist/ and captures full-page screenshots
 * at phone / desktop widths.
 *
 *   node scripts/screenshot.mjs [route=/] [name=page]
 */
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const route = process.argv[2] ?? '/';
const name = process.argv[3] ?? 'page';
const DIST = path.join(process.cwd(), 'dist');
const OUT = path.join(process.cwd(), '.screenshots');

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.blockymodel': 'application/json',
};

const server = createServer(async (req, res) => {
  try {
    let file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let stat = await fs.stat(file).catch(() => null);
    if (stat?.isDirectory()) {
      file = path.join(file, 'index.html');
      stat = await fs.stat(file).catch(() => null);
    }
    if (!stat) {
      file = path.join(DIST, '404.html');
    }
    const data = await fs.readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await new Promise((resolve) => server.listen(4399, resolve));
await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
for (const [label, viewport] of [
  ['mobile', { width: 375, height: 800 }],
  ['desktop', { width: 1440, height: 900 }],
]) {
  const page = await browser.newPage({ viewport });
  await page.goto(`http://localhost:4399${route}`, { waitUntil: 'networkidle' });
  // settle scroll-triggered states: jump to bottom, then back to top
  await page.evaluate(async () => {
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 600));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 400));
  });
  await page.screenshot({ path: path.join(OUT, `${name}-${label}.png`), fullPage: true });
  await page.close();
}

await browser.close();
server.close();
console.log(`[screenshot] saved ${name}-mobile.png / ${name}-desktop.png in .screenshots/`);
