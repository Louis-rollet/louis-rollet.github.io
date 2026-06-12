/** Dev helper: load a route, scroll through it, report console errors. */
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const route = process.argv[2] ?? '/';
const DIST = path.join(process.cwd(), 'dist');
const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary',
  '.blockymodel': 'application/json',
};
const server = createServer(async (req, res) => {
  try {
    let file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let stat = await fs.stat(file).catch(() => null);
    if (stat?.isDirectory()) file = path.join(file, 'index.html');
    const data = await fs.readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(4399, r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const messages = [];
page.on('console', (msg) => {
  if (['error', 'warning'].includes(msg.type())) messages.push(`${msg.type()}: ${msg.text()}`);
});
page.on('pageerror', (err) => messages.push(`pageerror: ${err.message}`));
await page.goto(`http://localhost:4399${route}`, { waitUntil: 'networkidle' });
// slow scroll through the page to hydrate client:visible islands
await page.evaluate(async () => {
  const step = window.innerHeight / 2;
  for (let y = 0; y < document.body.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 250));
  }
});
await page.waitForTimeout(4000);
const loading = await page.evaluate(
  () => [...document.querySelectorAll('.mv-loading')].map((el) => el.textContent?.trim())
);
const fallbacks = await page.evaluate(
  () => [...document.querySelectorAll('.mv-fallback')].map((el) => el.textContent?.trim())
);
console.log('console issues:', messages.length ? messages.join('\n') : 'none');
console.log('still loading:', loading.length ? loading.join(' | ') : 'none');
console.log('fallbacks:', fallbacks.length ? fallbacks.join(' | ') : 'none');
await browser.close();
server.close();
