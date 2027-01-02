/**
 * Exports every logo file and app icon from the shapes in packages/design-tokens/src/brand.ts.
 *
 *   node apps/web/scripts/brand-assets.mjs             all files except the presentation picture
 *   node apps/web/scripts/brand-assets.mjs --preview   also assets/brand/dwell-east-brand-preview.jpg
 *                                                      (needs a browser, and the internet for the two typefaces)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { brandColors as C, brandLockup as L, brandMark as M, brandWordmark as W } from '../../../packages/design-tokens/src/brand.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = (path, data) => { const f = join(ROOT, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); console.log(path, data.length); };
const mark = (color) => `<path fill="${color}" d="${M.building}"/><path fill="${color}" d="${M.arc}"/><path fill="${C.orange}" d="${M.sun}"/>`;
const name = (color) => `<g fill="${color}" fill-rule="evenodd">${W.letters.map(([x, d]) => `<path transform="translate(${x} 0)" d="${d}"/>`).join('')}</g>`;
const lockup = (color) => `${mark(color)}<g transform="translate(${L.nameX} ${L.nameY}) scale(${L.nameScale})">${name(color)}</g>`;
/** An SVG document. `pad` is clear space on every side; `bg` fills it. */
const svg = (w, h, body, { pad = 0, bg, title = 'Dwell East' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}" width="${w + pad * 2}" height="${h + pad * 2}" role="img" aria-label="${title}"><title>${title}</title>${bg ? `<rect x="${-pad}" y="${-pad}" width="100%" height="100%" fill="${bg}"/>` : ''}${body}</svg>\n`;
const raster = (source, width) => { const w = Number(/ width="([\d.]+)"/.exec(source)[1]); return sharp(Buffer.from(source), { density: Math.min(2400, (72 * width) / w) }).resize(width); };
const png = (source, width) => raster(source, width).png({ compressionLevel: 9 }).toBuffer();

const LOGO = (color, o) => svg(L.width, L.height, lockup(color), o);
/** The symbol on green, filling `share` of a square. */
const tile = (share, { bg = C.green, color = C.ivory, round = 0 } = {}) => {
  const side = 100 / share, gap = (side - 100) / 2;
  return svg(side, side, `${bg ? `<rect width="${side}" height="${side}" rx="${side * round}" fill="${bg}"/>` : ''}<g transform="translate(${gap} ${gap})">${mark(color)}</g>`);
};

const light = LOGO(C.green), dark = LOGO(C.ivory);
out('assets/brand/dwell-east-logo.svg', light);
out('assets/brand/dwell-east-logo-light.svg', light);
out('assets/brand/dwell-east-logo-dark.svg', dark);
out('assets/brand/dwell-east-icon.svg', tile(0.56, { round: 0.22 }));
out('assets/brand/dwell-east-logo.png', await png(light, 2100));
out('assets/brand/dwell-east-logo.jpg', await raster(LOGO(C.green, { pad: 50, bg: C.ivory }), 2100).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer());
out('assets/brand/dwell-east-icon.png', await png(tile(0.56, { round: 0.22 }), 1024));

// Small sizes give the symbol more of the square, so it stays clear in a browser tab.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(tile(0.72, { round: 0.2 }), s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((s, i) => { const e = 6 + i * 16; head[e] = s; head[e + 1] = s; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(images[i].length, e + 8); head.writeUInt32LE(at, e + 12); at += images[i].length; });
const ico = Buffer.concat([head, ...images]);
out('assets/brand/dwell-east-favicon.ico', ico);

// Website. Next.js adds the tags for these from their file names.
out('apps/web/src/app/favicon.ico', ico);
out('apps/web/src/app/icon.png', await png(tile(0.72, { round: 0.2 }), 192));
out('apps/web/src/app/apple-icon.png', await png(tile(0.6), 180));
out('apps/web/public/icons/icon-192.png', await png(tile(0.56, { round: 0.22 }), 192));
out('apps/web/public/icons/icon-512.png', await png(tile(0.56, { round: 0.22 }), 512));
out('apps/web/public/icons/icon-maskable-512.png', await png(tile(0.5), 512));
const social = svg(1200, 630, `<rect width="1200" height="630" fill="${C.green}"/><g transform="translate(174 234) scale(1.62)">${lockup(C.ivory)}</g>`);
out('apps/web/src/app/opengraph-image.png', await png(social, 1200));
out('apps/web/src/app/opengraph-image.alt.txt', 'Dwell East');

// Phone apps. Android cuts the adaptive icon to its own shape, so the symbol stays inside the middle two thirds.
out('apps/mobile/assets/icon.png', await raster(tile(0.56), 1024).flatten({ background: C.green }).png().toBuffer());
out('apps/mobile/assets/adaptive-icon.png', await png(tile(0.42, { bg: null }), 1024));
out('apps/mobile/assets/splash.png', await png(tile(0.74, { bg: null }), 512));
out('apps/mobile/assets/favicon.png', await png(tile(0.72, { round: 0.2 }), 64));

if (process.argv.includes('--preview')) {
  const { chromium } = await import('@playwright/test');
  const swatch = (hex, label, ink) => `<div class="sw" style="background:${hex};color:${ink}"><b>${label}</b><span>${hex.toUpperCase()}</span></div>`;
  const html = `<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Manrope:wght@700;800&display=block"><style>
*{box-sizing:border-box;margin:0}body{width:1920px;height:1280px;font-family:Inter;color:#202D2A;background:#F8F7F2;display:grid;grid-template:620px 340px 320px/repeat(12,1fr)}svg{display:block}
.c{display:grid;place-items:center}.big{grid-column:1/8}.dk{grid-column:8/13;background:${C.green}}.q{grid-column:span 3}.h{font:800 92px/1 Manrope;color:${C.green}}small{font-size:20px;color:#616C67;display:block;margin-top:14px}
.row{grid-column:1/13;display:flex}.sw{flex:1;padding:36px;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;font-size:22px}.sw b{font:700 28px Manrope}
</style><div class="c big"><div style="width:800px">${light.replace(/ width="\d+" height="\d+"/, '')}</div></div><div class="c dk"><div style="width:560px">${dark.replace(/ width="\d+" height="\d+"/, '')}</div></div>
<div class="c q" style="background:#C7E9D4"><div style="width:190px">${svg(100, 100, mark(C.green)).replace(/ width="100" height="100"/, '')}</div></div>
<div class="c q" style="background:#fff"><div style="display:flex;align-items:end;gap:28px">${[150, 72, 40, 24].map((s) => `<div style="width:${s}px">${tile(s > 50 ? 0.56 : 0.72, { round: 0.22 }).replace(/ width="[\d.]+" height="[\d.]+" role/, ' role')}</div>`).join('')}</div></div>
<div class="c q" style="background:#FFE2BF"><div><p class="h">Manrope</p><small>Headings, 700 and 800</small></div></div>
<div class="c q" style="background:#fff"><div><p class="h" style="font:500 92px/1 Inter;color:#202D2A">Inter</p><small>Everything you read</small></div></div>
<div class="row">${swatch('#164E45', 'Green', '#fff')}${swatch('#103A35', 'Deep green', '#fff')}${swatch('#F2A65A', 'Sunrise', '#202D2A')}${swatch('#C7E9D4', 'Mint', '#202D2A')}${swatch('#F8F7F2', 'Ivory', '#202D2A')}${swatch('#202D2A', 'Ink', '#fff')}</div>`;
  const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1280 } });
  await page.setContent(html, { waitUntil: 'networkidle' });
  const fonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')); });
  if (!fonts.includes('Manrope') || !fonts.includes('Inter')) throw new Error('The typefaces did not load, so the picture would show the wrong ones.');
  out('assets/brand/dwell-east-brand-preview.jpg', await page.screenshot({ type: 'jpeg', quality: 92 }));
  await browser.close();
}
