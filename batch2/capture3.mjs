// capture2.mjs — multi-piece capture for the video batch.
// usage: node capture2.mjs <piece> <frames "a-b"|"i,j,.."> <outDir>
// pieces: mixer-single mixer-steady mixer-title fabric-body fabric-beads fabric-title
//         timer timer-title fireworks fireworks-title murmuration murmuration-x
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('/workspace/render/src/');
const puppeteer = require('puppeteer-core');

const [piece, rangeArg, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
let frames = [];
for (const part of (rangeArg || '0').split(',')) {
  if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let i = a; i <= b; i++) frames.push(i); }
  else frames.push(Number(part));
}

const CONF = {
  'mixer-single':   { file: 'mixer/two-vortex.html', w: 1280, h: 720, wait: 'window.TB && window.TB.Mixer',
    frame: f => window.TB.Mixer.render({ mode: 'single', ui: 'stats', width: 1280, height: 720 }, f / 30) },
  'mixer-steady':   { file: 'mixer/two-vortex.html', w: 1280, h: 720, wait: 'window.TB && window.TB.Mixer',
    frame: f => window.TB.Mixer.render({ mode: 'steady', ui: 'stats', width: 1280, height: 720 }, f / 30) },
  'mixer-title':    { file: 'mixer/two-vortex.html', w: 1080, h: 1920, wait: 'window.TB && window.TB.Mixer',
    frame: f => window.TB.Mixer.render({ titleCard: true, titleFade: f < 60 ? 0 : (f - 59) / 16, ui: 'stats', width: 1080, height: 1920 }, 0) },
  'fabric-body':    { file: 'fabric/folding-fabric.html', w: 1280, h: 720, wait: 'window.TB && window.TB.renderAt',
    setup: () => window.TB.setConfig({ seed: 20261204, protocol: 'standard', width: 1280, height: 720, showTitleCard: false, view: { body: true, beads: false, clip: 'none' } }),
    frame: f => window.TB.renderAt(f / 30) },
  'fabric-beads':   { file: 'fabric/folding-fabric.html', w: 1280, h: 720, wait: 'window.TB && window.TB.renderAt',
    setup: () => window.TB.setConfig({ seed: 20261204, protocol: 'standard', width: 1280, height: 720, showTitleCard: false, view: { body: false, beads: true, clip: 'none' } }),
    frame: f => window.TB.renderAt(f / 30) },
  'fabric-title':   { file: 'fabric/folding-fabric.html', w: 1280, h: 720, wait: 'window.TB && window.TB.renderAt',
    setup: () => window.TB.setConfig({ seed: 20261204, protocol: 'standard', width: 1280, height: 720, showTitleCard: true }),
    frame: f => window.TB.renderTitleCard() },
  'timer':          { file: 'timer/time-reversal.html', w: 1080, h: 1920, wait: 'window.TB && window.TB.renderAt',
    frame: f => window.TB.renderAt(f / 30) },
  'timer-title':    { file: 'timer/time-reversal.html', w: 1080, h: 1920, wait: 'window.TB && window.TB.renderAt',
    frame: f => window.TB.renderAt(10.6, { showTitle: true, showUI: false }) },
  'fireworks':      { file: 'fireworks/branching-fireworks.html', w: 1080, h: 1920, wait: 'window.TB && window.TB.renderAt',
    setup: () => window.TB.setParams({ size: [1080, 1920, 1] }),
    frame: f => window.TB.renderAt(f / 30) },
  'fireworks-title': { file: 'fireworks/branching-fireworks.html', w: 1080, h: 1920, wait: 'window.TB && window.TB.renderAt',
    setup: () => window.TB.setParams({ size: [1080, 1920, 1] }),
    frame: f => window.TB.renderAt(0, { title: true }) },
  'murmuration':    { file: 'murmuration/murmuration.html?capture', w: 1080, h: 1920, wait: 'window.__murmurationReady === true',
    frame: f => window.renderFrame(f) },
  'murmuration-x':  { file: 'murmuration/murmuration-x.html?capture', w: 1080, h: 1920, wait: 'window.__murmurationReady === true',
        frame: f => window.renderFrame(f) },
};
const C = CONF[piece];
if (!C) { console.error('unknown piece ' + piece); process.exit(2); }

const browser = await puppeteer.launch({
  executablePath: '/workspace/render/chrome/chrome', headless: 'new',
  args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-webgl',
    '--hide-scrollbars', '--mute-audio', '--disable-dev-shm-usage', '--allow-file-access-from-files', `--window-size=${C.w},${C.h}`],
  protocolTimeout: 1800000,
});
const page = await browser.newPage();
await page.setViewport({ width: C.w, height: C.h, deviceScaleFactor: 1 });
await page.setRequestInterception(true);
const MIRROR = '/workspace/render/three-pkg';
page.on('request', req => {
  const url = req.url();
  const marker = 'cdn.jsdelivr.net/npm/three@0.187.0/';
  const i = url.indexOf(marker);
  if (i >= 0) {
    const local = path.join(MIRROR, url.slice(i + marker.length));
    if (fs.existsSync(local)) return req.respond({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(local) });
  }
  if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return req.continue();
  req.abort();
});
let errors = 0;
page.on('pageerror', e => { errors++; console.log('[pageerror] ' + String(e).slice(0, 300)); });
await page.goto('file:///workspace/render/' + C.file, { waitUntil: 'load', timeout: 300000 });
await page.waitForFunction(C.wait, { timeout: 300000, polling: 250 });
if (C.setup) { const r = await page.evaluate(C.setup); console.log('SETUP ' + JSON.stringify(r)); }
console.log('READY ' + piece);
const frameFn = C.frame;
for (const f of frames) {
  const out = path.join(outDir, `f${String(f).padStart(4, '0')}.png`);
  const t1 = Date.now();
  await page.evaluate(frameFn, f);
  await page.screenshot({ path: out, type: 'png' });
  console.log(`frame ${f} ${((Date.now() - t1) / 1000).toFixed(2)}s`);
}
console.log(`DONE ${piece} errors=${errors}`);
await browser.close();
