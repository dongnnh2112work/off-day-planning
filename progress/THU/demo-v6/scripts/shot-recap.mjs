import puppeteer from 'puppeteer-core';
import path from 'path'; import fs from 'fs'; import { pathToFileURL } from 'url';
const root = '/workspace/offday-demo-v6', out = path.join(root, 'screenshots'); 
const url = pathToFileURL(path.join(root, 'index.html')).href;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 2 });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('PAGEERROR', e.message); }); page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
page.on('dialog', d => { console.log('DIALOG', d.message()); d.accept(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 19; const S = async (name) => { n++; const f = String(n).padStart(2, '0') + '-' + name + '.png'; await page.screenshot({ path: path.join(out, f) }); console.log('SHOT', f); };
await page.goto(url + '?reset&seed=12'); await sleep(900);
await S('map-12-chuong-da-ve');
await page.click('#btnFinish'); await sleep(300); await S('xac-nhan-hoan-thanh-hanh-trinh');
await page.click('#cfOk'); await sleep(3000); await S('recap-map-dang-chay');
await sleep(5500); await S('recap-map-xong');
await page.click('#rmDl'); await sleep(300); await S('recap-map-tai-xuong');
await page.mouse.click(10, 10); await sleep(200);
await page.click('#rmNext'); await sleep(1700); await S('recap-bo-suu-tap-1');
await sleep(3600); await S('recap-bo-suu-tap-2');
// manual swipe (drag right = next) + arrow keys
await page.mouse.move(100, 420); await page.mouse.down(); await page.mouse.move(180, 420, { steps: 6 }); await page.mouse.move(260, 420, { steps: 6 }); await sleep(100); await S('recap-bo-suu-tap-keo-tay'); await page.mouse.up(); await sleep(1200);
const nm1 = await page.$eval('#carName', e => e.textContent); await page.keyboard.press('ArrowRight'); await sleep(1200); const nm2 = await page.$eval('#carName', e => e.textContent); await page.keyboard.press('ArrowLeft'); await sleep(1200); const nm3 = await page.$eval('#carName', e => e.textContent);
console.log('CAROUSEL', nm1, '->', nm2, '->', nm3);
await page.click('#rsDl'); await sleep(300); await S('recap-bo-suu-tap-tai-xuong');
await page.mouse.click(10, 10); await sleep(200);
await page.click('#rsNext'); await sleep(1500); await S('huy-hieu');
await page.click('#bgDl'); await sleep(300); await S('huy-hieu-tai-xuong');
await page.mouse.click(10, 10); await sleep(200);
// exports
for (const kind of ['map', 'show', 'badge']) {
  const r = await page.evaluate(async (k) => { const b = await window.__OFFDAY__.exportImage(k); return b.size; }, kind);
  console.log('IMG', kind, r);
}
// save sample images
for (const kind of ['map', 'show', 'badge']) {
  const b64 = await page.evaluate(async (k) => { const b = await window.__OFFDAY__.exportImage(k); const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s); }, kind);
  fs.writeFileSync(path.join(out, 'export-' + kind + '.jpg'), Buffer.from(b64, 'base64'));
}
for (const kind of ['badge', 'show']) {
  const t0 = Date.now();
  const r = await page.evaluate(async (k) => { const v = await window.__OFFDAY__.exportVideo(k); return { size: v.blob.size, ext: v.ext, type: v.blob.type }; }, kind);
  console.log('VIDEO', kind, JSON.stringify(r), (Date.now() - t0) + 'ms');
}
console.log('ERRORS', JSON.stringify(errs));
await browser.close();
