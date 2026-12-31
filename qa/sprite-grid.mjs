// 스프라이트 확대 그리드 캡처 (로컬 눈확인용)
// usage: qa/run.sh qa/sprite-grid.mjs
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
const PORT = process.env.QA_PORT || 8891;
const OUT = process.env.OUT_DIR || '/workspace/render-local/beetale-hero';
fs.mkdirSync(OUT, { recursive: true });
const V = process.env.QA_V || '5';

const html = `<!DOCTYPE html><html><body style="margin:0;background:#cfc6b4">
<canvas id="c" width="2000" height="1300"></canvas>
<script type="module">
import { drawHeroSprite, drawOverworldChar, drawEnemySprite, HERO_IDS } from '/src/sprites.js?v=${V}';
const ctx = document.getElementById('c').getContext('2d');
ctx.imageSmoothingEnabled = false;
window.__heroes = HERO_IDS;
const dirs = ['down', 'up', 'left', 'right'];
const S = 4;
window.gridHeroes = function () {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#cfc6b4'; ctx.fillRect(0, 0, 2000, 1300);
  HERO_IDS.forEach((id, hi) => {
    const ox = (hi % 3) * 660, oy = Math.floor(hi / 3) * 650;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const cx = ox + 80 + c * 150, cy = oy + 145 + r * 152;
      drawHeroSprite(ctx, id, cx, cy, dirs[c], r, 0.3, S);
    }
    ctx.fillStyle = '#222'; ctx.font = '18px sans-serif'; ctx.fillText(id + '  (rows: frame0 idle, 1 walk1, 3 walk2 | cols: down, up, left, right)', ox + 8, oy + 22);
  });
};
const npcIds = ['arom', 'jangdol', 'monggeul', 'kongi', 'wing', 'guard'];
window.gridNpcs = function () {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#cfc6b4'; ctx.fillRect(0, 0, 2000, 1300);
  ctx.save(); ctx.scale(3.2, 3.2); ctx.imageSmoothingEnabled = false;
  npcIds.forEach((id, hi) => {
    const ox = (hi % 3) * 206, oy = Math.floor(hi / 3) * 200;
    for (let c = 0; c < 4; c++) {
      const cx = ox + 36 + c * 44, cy = oy + 82;
      drawOverworldChar(ctx, id, cx, cy, dirs[c], 0, 0.3);
    }
    ctx.fillStyle = '#222'; ctx.font = '10px sans-serif'; ctx.fillText(id, ox + 4, oy + 14);
  });
  ctx.restore();
};
const eIds = ['fish', 'frog', 'fly', 'icegoblin', 'firegoblin', 'crystal_snail', 'mushroom_goblin', 'rock_golem', 'star_slime', 'ghost_lantern', 'thunder_bat', 'wind_fox', 'gold_knight', 'defender', 'bee_final', 'user', 'queen_bee', 'bee_god', 'infinity_bee'];
window.__enemies = eIds;
window.gridEnemies = function (idx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07060a'; ctx.fillRect(0, 0, 760, 760);
  const id = eIds[idx];
  const states = [
    { t: 0.3, hurt: false, talk: false, blink: false, happy: false },
    { t: 0.3, hurt: false, talk: true, blink: false, happy: false },
    { t: 0.3, hurt: true, talk: false, blink: false, happy: false },
    { t: 0.3, hurt: false, talk: false, blink: true, happy: false },
  ];
  states.forEach((st, k) => {
    const cx = 40 + (k % 2) * 380 + 170, cy = 40 + Math.floor(k / 2) * 360 + 170;
    drawEnemySprite(ctx, id, cx, cy, 6.4, st);
  });
  ctx.fillStyle = '#ffe9a8'; ctx.font = '20px sans-serif'; ctx.fillText(id + '  (normal | talk / hurt | blink)', 10, 22);
};
window.__ready = true;
</script></body></html>`;

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await b.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route(`http://127.0.0.1:${PORT}/__grid.html`, (route) => route.fulfill({ contentType: 'text/html', body: html }));
await page.goto(`http://127.0.0.1:${PORT}/__grid.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });

const ids = await page.evaluate(() => window.__heroes);
for (const [i, id] of ids.entries()) {
  const data = await page.evaluate((idx) => {
    window.gridHeroes();
    const src = document.getElementById('c');
    const ox = (idx % 3) * 660, oy = Math.floor(idx / 3) * 650;
    const t = document.createElement('canvas'); t.width = 660; t.height = 650;
    t.getContext('2d').drawImage(src, ox, oy, 660, 650, 0, 0, 660, 650);
    return t.toDataURL('image/png');
  }, i);
  fs.writeFileSync(path.join(OUT, `hero-${id}.png`), Buffer.from(data.split(',')[1], 'base64'));
}
{
  const data = await page.evaluate(() => {
    window.gridNpcs();
    const src = document.getElementById('c');
    const t = document.createElement('canvas'); t.width = 1980; t.height = 1290;
    t.getContext('2d').drawImage(src, 0, 0, 1980, 1290, 0, 0, 1980, 1290);
    return t.toDataURL('image/png');
  });
  fs.writeFileSync(path.join(OUT, `npcs.png`), Buffer.from(data.split(',')[1], 'base64'));
}
// 2b) 전투 적/보스 스프라이트 (특히 user 스틱맨) 캡처
const eIds = await page.evaluate(() => window.__enemies);
for (const [i, id] of eIds.entries()) {
  const data = await page.evaluate((idx) => {
    window.gridEnemies(idx);
    const src = document.getElementById('c');
    const t = document.createElement('canvas'); t.width = 760; t.height = 760;
    t.getContext('2d').drawImage(src, 0, 0, 760, 760, 0, 0, 760, 760);
    return t.toDataURL('image/png');
  }, i);
  fs.writeFileSync(path.join(OUT, `enemy-${id}.png`), Buffer.from(data.split(',')[1], 'base64'));
}
console.log('errors:', errs.length, errs.join(' | '));
console.log('saved to', OUT);

// 3) 픽셀 연결성 분석: 모든 히어로 5종 × 4방향 × 대기/걷기 프레임에서 스프라이트가 한 덩어리(4-연결)인지 확인
//    → 팔·다리가 몸통에서 1px 라도 떨어지면 조각 수 > 1 로 잡힌다.
const analysis = await page.evaluate(async (V) => {
  const m = await import('/src/sprites.js?v=' + V);
  const dirs = ['down', 'up', 'left', 'right'];
  const res = [];
  for (const id of m.HERO_IDS) {
    for (const d of dirs) {
      for (const f of [0, 1, 2, 3]) {
        const c = document.createElement('canvas'); c.width = 72; c.height = 72;
        const g = c.getContext('2d');
        m.drawHeroSprite(g, id, 36, 60, d, f, 0.3, 1);
        const im = g.getImageData(0, 0, 72, 72).data;
        const W = 72;
        const on = (i) => im[i * 4 + 3] > 24;
        const seen = new Uint8Array(W * W);
        let comps = 0, sizes = [];
        for (let i = 0; i < W * W; i++) {
          if (!on(i) || seen[i]) continue;
          comps++; let n = 0; const q = [i]; seen[i] = 1;
          while (q.length) { const p = q.pop(); n++; const x = p % W, y = (p / W) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
              const ni = ny * W + nx; if (!on(ni) || seen[ni]) continue; seen[ni] = 1; q.push(ni);
            }
          }
          sizes.push(n);
        }
        // 그림자(반투명)는 별도 조각으로 세지 않도록 alpha<=24 제외했지만 shadow alpha 0.32*255=81 → 세어짐
        res.push({ id, d, f, comps, sizes });
      }
    }
  }
  return res;
}, V);
let bad = 0;
for (const a of analysis) {
  // 스프라이트 본체(가장 큰 조각) + 그림자(얇은 가로 띠, 높이 2px) = 조각 2개까지 정상
  if (a.comps > 2 || !(a.comps === 1 || a.sizes.some((s) => s < 30))) { bad++; console.log('GAP?', a.id, a.d, 'frame', a.f, 'comps', a.comps, a.sizes.join(',')); }
}
console.log(`component check: ${analysis.length} sprites, suspicious=${bad}`);
if (bad) process.exitCode = 1;
await b.close();
