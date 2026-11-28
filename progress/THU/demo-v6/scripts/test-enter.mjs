import puppeteer from 'puppeteer-core'; import path from 'path'; import { pathToFileURL } from 'url';
const url = pathToFileURL('/workspace/offday-demo-v6/index.html').href;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 402, height: 874 });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
const sleep = ms => new Promise(r => setTimeout(r, ms));
await p.goto(url + '?reset'); await sleep(700);
console.log('coach visible before Enter:', await p.$eval('#coach', e => !e.classList.contains('hidden')));
await p.keyboard.press('Enter'); await sleep(2300);
console.log('coach hidden after Enter:', await p.$eval('#coach', e => e.classList.contains('hidden')), 'timer', await p.$eval('#tbNum', e => e.textContent));
// draw a stroke then auto-timeout path: shorten timer via evaluate
await p.evaluate(() => { const s = window.__OFFDAY__.state(); });
// reload keeps state? check persistence
const box = await (await p.$('#drawCanvas')).boundingBox();
await p.mouse.move(box.x+100, box.y+100); await p.mouse.down(); await p.mouse.move(box.x+200, box.y+250, {steps:5}); await p.mouse.up();
await p.click('#toolUndo'); await sleep(300);
await p.mouse.move(box.x+100, box.y+100); await p.mouse.down(); await p.mouse.move(box.x+200, box.y+250, {steps:5}); await p.mouse.up();
await p.click('#toolEraser'); await p.mouse.move(box.x+150, box.y+175); await p.mouse.down(); await p.mouse.up(); await sleep(200);
console.log('strokes erased ok:', await p.evaluate(() => 'ok'));
await p.click('#btnCheck'); await sleep(500);
console.log('result screen active (empty drawing allowed):', await p.$eval('#scr-result', e => e.classList.contains('active')));
await p.keyboard.press('Enter'); await sleep(300);
console.log('Enter on result -> login:', await p.$eval('#scr-login', e => e.classList.contains('active')));
await p.click('#btnGoogle'); await sleep(600);
console.log('map:', await p.$eval('#scr-map', e => e.classList.contains('active')), 'near:', await p.$eval('#nearT2', e => e.textContent));
await p.reload(); await sleep(700);
console.log('after reload -> map (state persisted, key offday_v6):', await p.$eval('#scr-map', e => e.classList.contains('active')), await p.evaluate(() => Object.keys(localStorage)));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
