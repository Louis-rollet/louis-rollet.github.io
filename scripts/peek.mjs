/**
 * Dev helper: screenshot one viewport at a scroll anchor.
 *   node scripts/peek.mjs <route> <selector> <name> [width] [height]
 */
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const [route = '/', selector = 'body', name = 'peek', width = '1440', height = '900'] =
  process.argv.slice(2);
const DIST = path.join(process.cwd(), 'dist');
const OUT = path.join(process.cwd(), '.screenshots');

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
await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +width, height: +height } });
await page.goto(`http://localhost:4399${route}`, { waitUntil: 'networkidle' });
await page.locator(selector).first().scrollIntoViewIfNeeded();
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT, `${name}.png`) });
await browser.close();
server.close();
console.log(`[peek] saved ${name}.png`);
