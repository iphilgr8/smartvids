// Renders the channel logo (profile 800x800) and banner (2560x1440) to PNG.
// Usage: node logo.mjs "<Channel name>" "<tagline>" <fontdir> <outdir>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const [name = 'Daily Spark', tag = 'One aha a day, in 60 seconds.', fontDir, outDir = '.'] = process.argv.slice(2);
const font = w => fs.readFileSync(`${fontDir}/space-grotesk-latin-${w}-normal.woff2`).toString('base64');
const css = `@font-face{font-family:SG;font-weight:500;src:url(data:font/woff2;base64,${font(500)})}
@font-face{font-family:SG;font-weight:700;src:url(data:font/woff2;base64,${font(700)})}
html,body{margin:0;background:#0d1326}`;

// The mark: a four-point spark in the brand gradient (pink -> amber -> teal),
// with two small sparks. Name-independent, so it works for any topic.
const star = (cx, cy, R, k = .2) => { // concave four-point star
  const r = R * k, pt = (rad, ang) => `${(cx + rad * Math.sin(ang)).toFixed(1)} ${(cy - rad * Math.cos(ang)).toFixed(1)}`;
  let d = `M ${pt(R, 0)}`;
  for (let i = 0; i < 4; i++) d += ` Q ${pt(r, i * Math.PI / 2 + Math.PI / 4)} ${pt(R, (i + 1) * Math.PI / 2)}`;
  return d + ' Z'; };
const mark = (id) => `
<defs>
  <linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ff3d8b"/><stop offset=".5" stop-color="#ffb02e"/><stop offset="1" stop-color="#20d6c7"/>
  </linearGradient>
  <radialGradient id="h${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb02e" stop-opacity=".35"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="400" cy="400" r="330" fill="url(#h${id})"/>
<path d="${star(400, 410, 270, .16)}" fill="url(#g${id})"/>
<path d="${star(610, 190, 70, .2)}" fill="#ffb02e"/>
<path d="${star(205, 640, 46, .2)}" fill="#20d6c7"/>
<circle cx="400" cy="410" r="34" fill="#fff"/>`;

const profile = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
<rect width="800" height="800" fill="#0d1326"/><g transform="translate(400 400) scale(.9) translate(-400 -400)">${mark('p')}</g></svg>`;

// Banner: YouTube's safe area for all devices is the centre 1546x423.
const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440" viewBox="0 0 2560 1440">
<defs><radialGradient id="glow" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#1c2a55"/><stop offset="1" stop-color="#0d1326"/></radialGradient></defs>
<rect width="2560" height="1440" fill="url(#glow)"/>
${Array.from({length: 40}, (_, i) => { const x = (i * 397) % 2560, y = (i * 233) % 1440, r = 4 + (i * 7) % 14;
  const c = ['#ff3d8b', '#ffb02e', '#20d6c7'][i % 3]; return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".18"/>`; }).join('')}
<g transform="translate(720 720) scale(.42) translate(-400 -400)">${mark('b')}</g>
<text x="920" y="712" font-family="SG" font-weight="700" font-size="128" fill="#fff" letter-spacing="-2">${name}</text>
<text x="924" y="800" font-family="SG" font-weight="500" font-size="52" fill="#fff" fill-opacity=".72">${tag}</text>
</svg>`;

const browser = await chromium.launch();
for (const [file, svg, w, h] of [['profile', profile, 800, 800], ['banner', banner, 2560, 1440]]) {
  fs.writeFileSync(`${outDir}/${file}.svg`, svg);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>${css}</style>${svg}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}/${file}.png` });
}
await browser.close();
