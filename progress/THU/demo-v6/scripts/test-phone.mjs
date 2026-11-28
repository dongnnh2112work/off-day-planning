// Chrome device emulation (iPhone 15 Pro viewport, touch, DPR 3): full-screen phone mode, touch drawing, NFC tap, map pinch
import puppeteer from 'puppeteer-core';
import path from 'path'; import fs from 'fs'; import { pathToFileURL } from 'url';
const root = '/workspace/offday-demo-v6', out = path.join(root, 'screenshots'); fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.join(root, 'index.html')).href;
const devices = [
  { name: 'iPhone 15 Pro (393x852)', w: 393, h: 852, dpr: 3, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' },
  { name: 'Pixel 7 (412x915)', w: 412, h: 915, dpr: 2.6, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36' },
  { name: 'iPhone SE (375x667)', w: 375, h: 667, dpr: 2, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1' },
];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let allOk = true; const ok = (n, v) => { console.log((v ? 'PASS ' : 'FAIL ') + n); if (!v) allOk = false; };
for (const [di, dev] of devices.entries()) {
  console.log('--- ' + dev.name);
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setUserAgent(dev.ua);
  await page.emulate({ viewport: { width: dev.w, height: dev.h, deviceScaleFactor: dev.dpr, isMobile: true, hasTouch: true }, userAgent: dev.ua });
  await page.goto(url + '?reset'); await sleep(900);
  const st = await page.evaluate(() => { const p = document.getElementById('phone').getBoundingClientRect(), d = document.getElementById('device').getBoundingClientRect(); return { cls: document.documentElement.className, p: [p.left, p.top, p.width, p.height].map(Math.round), vw: innerWidth, vh: innerHeight, sc: document.scrollingElement.scrollHeight, mock: getComputedStyle(document.querySelector('.island')).display, radius: getComputedStyle(document.getElementById('phone')).borderRadius }; });
  console.log(JSON.stringify(st));
  ok('phone-mode class (no mockup)', /phone-mode/.test(st.cls) && st.mock === 'none' && st.radius === '0px');
  ok('fits viewport', st.p[2] <= st.vw + 1 && st.p[3] <= st.vh + 1 && (Math.abs(st.p[2] - st.vw) <= 2 || Math.abs(st.p[3] - st.vh) <= 2));
  ok('no page scroll area', st.sc <= st.vh + 1);
  if (di === 0) {
    await page.screenshot({ path: path.join(out, 'phone-01-quet-ma-lan-1.png') });
    // tap through coach with touch
    await page.tap('#coachSkip'); await sleep(1500);
    ok('timer running after tap', await page.evaluate(() => /0:5\d/.test(document.getElementById('tbNum').textContent)));
    // touch drawing via CDP
    const cdp = await page.createCDPSession();
    const box = await (await page.$('#drawCanvas')).boundingBox();
    const tp = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x: box.x + x * box.width / 350, y: box.y + y * box.height / 470, id: i })) });
    await tp('touchStart', [[100, 150]]); for (let i = 1; i <= 14; i++) await tp('touchMove', [[100 + i * 12, 150 + Math.sin(i / 2) * 50]]); await tp('touchEnd', []);
    await tp('touchStart', [[120, 300]]); for (let i = 1; i <= 10; i++) await tp('touchMove', [[120 + i * 15, 300 + i * 4]]); await tp('touchEnd', []);
    const n = await page.evaluate(() => window.__OFFDAY__ && document.getElementById('drawCanvas').getContext('2d').getImageData(0, 0, 700, 940).data.reduce((a, v, i) => a + (i % 4 === 3 && v > 0 ? 1 : 0), 0));
    ok('touch drawing produced ink (' + n + ' px)', n > 500);
    await page.screenshot({ path: path.join(out, 'phone-02-ve-bang-cam-ung.png') });
    await page.tap('#btnCheck'); await sleep(3600);
    await page.tap('#resNext'); await sleep(300); await page.tap('#btnGoogle'); await sleep(900);
    ok('map visible', await page.evaluate(() => document.getElementById('scr-map').classList.contains('active')));
    // pinch zoom on map
    const s0 = await page.evaluate(() => getComputedStyle(document.getElementById('mapWorld')).transform);
    const cx = dev.w / 2, cy = dev.h * 0.4;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 30, y: cy, id: 0 }, { x: cx + 30, y: cy, id: 1 }] });
    for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 30 - i * 6, y: cy, id: 0 }, { x: cx + 30 + i * 6, y: cy, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200);
    const s1 = await page.evaluate(() => getComputedStyle(document.getElementById('mapWorld')).transform);
    ok('map pinch-zoom changes scale (' + s0.slice(0, 22) + ' -> ' + s1.slice(0, 22) + ')', s0 !== s1 && parseFloat(s1.slice(7)) > parseFloat(s0.slice(7)));
    const vv = await page.evaluate(() => window.visualViewport ? window.visualViewport.scale : 1);
    ok('page itself not zoomed (visualViewport.scale=' + vv + ')', Math.abs(vv - 1) < 0.01);
    // pan by touch
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 0 }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - i * 10, y: cy + i * 6, id: 0 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok('map pan by touch', (await page.evaluate(() => getComputedStyle(document.getElementById('mapWorld')).transform)) !== s1);
    await page.screenshot({ path: path.join(out, 'phone-03-map-pinch-zoom.png') });
    // library scroll + route + arrive + NFC tap
    await page.tap('#btnLib'); await sleep(300);
    const sc0 = await page.evaluate(() => document.getElementById('libGrid').scrollHeight > document.getElementById('libGrid').clientHeight);
    await page.tap('.lib-item:nth-child(2)'); await sleep(900); await page.tap('#dirGo'); await sleep(800);
    await page.evaluate(() => window.__OFFDAY__.arrive()); await sleep(500);
    await page.screenshot({ path: path.join(out, 'phone-04-da-den-noi-cham-quet-nfc.png') });
    const pill = await page.evaluate(() => { const e = document.getElementById('nearPill'); return { nfc: e.classList.contains('nfc'), t: e.innerText.replace(/\n/g, ' | ') }; });
    ok('NFC pill obvious: ' + pill.t, pill.nfc && /Chạm để quét NFC/.test(pill.t));
    await page.tap('#nearPill'); await sleep(1600);
    ok('tap on NFC pill opens drawing board', await page.evaluate(() => document.getElementById('scr-draw').classList.contains('active') && /0:5/.test(document.getElementById('tbNum').textContent)));
    // page scroll attempt
    await page.evaluate(() => window.scrollTo(0, 500)); ok('window.scrollTo no effect', (await page.evaluate(() => window.scrollY)) === 0);
  }
  ok('no JS errors', errs.length === 0); if (errs.length) console.log(errs);
  await page.close();
}
// desktop mockup shot
const pg = await browser.newPage(); await pg.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
await pg.goto(url + '?reset'); await sleep(900);
const dm = await pg.evaluate(() => ({ cls: document.documentElement.className, island: getComputedStyle(document.querySelector('.island')).display }));
ok('desktop uses mockup', /mock-mode/.test(dm.cls) && dm.island === 'block');
await browser.close(); console.log(allOk ? 'ALL PASS' : 'SOME FAILED'); process.exit(allOk ? 0 : 1);
