// Bee-tale 보스/스킬 시각 QA — 모든 적 스프라이트와 스킬 탄막을 캡처 · Bee 빨간 "인간" 픽셀 확인 · 4종/6종 스킬 순환
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=4`;
const OUT = '/workspace/render-local/beetale-bosses';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERR', m.text().slice(0, 200)); } });
const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };
const phase = () => page.evaluate(() => __beetale.battle ? __beetale.battle.phase : null);

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(250);
// 새 게임 → 오프닝 스킵
await page.evaluate(() => { __beetale.startNewGame(); });
for (let i = 0; i < 24; i++) {
  if (await page.evaluate(() => __beetale.mode === 'overworld')) break;
  await page.evaluate(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
  await press('z', 70);
}
await page.evaluate(() => { __beetale.state.hp = __beetale.state.maxHp; });

// 탄막 중 HP 고정 (시각 확인용)
await page.evaluate(() => { window.__keep = setInterval(() => { const bt = __beetale.battle; if (bt && bt.dodge) bt.player.hp = bt.player.maxHp; }, 40); });

async function advToMenu() {
  for (let i = 0; i < 40; i++) {
    const p = await phase();
    if (p === null || p === 'menu' || p === 'dodge') return p;
    if (p === 'msg') await page.evaluate(() => { const bt = __beetale.battle; if (bt) bt.msgDone = true; });
    await press('z', 70);
  }
  return phase();
}

// ── 1) 몹1 4종 + 튜토리얼 + 대방어 스프라이트/메뉴 캡처
for (const id of ['tutorial_fish', 'frog', 'fly', 'icegoblin', 'firegoblin', 'defender']) {
  await page.evaluate((eid) => { __beetale.startBattle(eid, { seed: 101 }); }, id);
  await sleep(220);
  if (id === 'tutorial_fish') {
    // 첫 안내 메시지 (타자기 완료)
    await page.evaluate(() => { const bt = __beetale.battle; bt.msgDone = true; __beetale.battleShown = 99; });
    await sleep(120);
    await page.screenshot({ path: `${OUT}/enemy-tutorial-intro.png` });
    // 마지막 안내 메시지 (몰살/불살 분기 안내)
    for (let i = 0; i < 4; i++) { await press('z', 70); await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') { bt.msgDone = true; __beetale.battleShown = 99; } }); }
    await sleep(100);
    await page.screenshot({ path: `${OUT}/enemy-tutorial-intro2.png` });
  }
  await advToMenu();
  await sleep(150);
  await page.screenshot({ path: `${OUT}/enemy-${id}-menu.png` });
}

// ── 2) 대방어 2패턴
{
  await page.evaluate(() => { __beetale.startBattle('defender', { seed: 102 }); });
  await advToMenu();
  for (let turn = 0; turn < 2; turn++) {
    await page.evaluate(() => { __beetale.battle.cmdIdx = 1; });
    await press('z', 90);
    if (turn === 1) await press('ArrowDown', 60); // admire
    await press('z', 90);
    await advToMenu();
    // dodge 진입
    for (let i = 0; i < 14; i++) { if ((await phase()) === 'dodge') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 70); }
    const pat = await page.evaluate(() => __beetale.battle && __beetale.battle.dodge ? __beetale.battle.dodge.pattern : null);
    await sleep(2300);
    await page.screenshot({ path: `${OUT}/defender-skill${turn + 1}-${pat}.png` });
    await page.waitForFunction(() => __beetale.battle && (__beetale.battle.phase === 'menu' || __beetale.battle.phase === 'done'), null, { timeout: 15000 });
    if (turn === 0) await page.evaluate(() => { __beetale.startBattle('defender', { seed: 103 }); });
    await advToMenu();
  }
}

// ── 2b) ?v=4 신규 일반 몬스터 8종: 스프라이트/메뉴 + 고유 탄막 패턴 캡처
for (const id of ['crystal_snail', 'mushroom_goblin', 'rock_golem', 'star_slime', 'ghost_lantern', 'thunder_bat', 'wind_fox', 'gold_knight']) {
  await page.evaluate((eid) => { __beetale.startBattle(eid, { seed: 111 }); }, id);
  await sleep(200);
  await advToMenu();
  await sleep(140);
  await page.screenshot({ path: `${OUT}/enemy-${id}-menu.png` });
  await page.evaluate(() => { __beetale.battle.cmdIdx = 1; });
  await press('z', 90);
  await press('z', 90);
  for (let i = 0; i < 16; i++) { if ((await phase()) === 'dodge') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 70); }
  const pat = await page.evaluate(() => __beetale.battle && __beetale.battle.dodge ? __beetale.battle.dodge.pattern : null);
  check(!!pat, `신규 몬스터 ${id} 패턴: ${pat}`);
  await sleep(1900);
  await page.screenshot({ path: `${OUT}/mob-${id}-${pat}-a.png` });
  await sleep(1200);
  await page.screenshot({ path: `${OUT}/mob-${id}-${pat}-b.png` });
}

// ── 3) 불살 최종 보스 Bee: 등장 메시지(빨간 인간) + 4종 스킬
{
  await page.evaluate(() => { __beetale.state.route = 'pacifist'; __beetale.state.flags.route = 'pacifist'; __beetale.startBattle('bee_final', { seed: 201 }); });
  await sleep(250);
  await page.evaluate(() => { const bt = __beetale.battle; bt.msgDone = true; __beetale.battleShown = 99; });
  await sleep(200);
  // 빨간 픽셀 확인: 메시지 박스 영역에서 빨간 글씨 픽셀 수 세기
  const redInfo = await page.evaluate(() => {
    const cv = document.getElementById('game');
    const g = cv.getContext('2d');
    const k = cv.width / 320;
    const x = Math.floor(22 * k), y = Math.floor(116 * k), w = Math.floor(276 * k), h = Math.floor(56 * k);
    const img = g.getImageData(x, y, w, h).data;
    let red = 0, white = 0;
    for (let i = 0; i < img.length; i += 4) {
      const r = img[i], gg = img[i + 1], bb = img[i + 2];
      if (r > 170 && gg < 110 && bb < 110) red++;
      if (r > 220 && gg > 220 && bb > 220) white++;
    }
    return { red, white, raw: __beetale.battle.msgs[0] };
  });
  check(redInfo.raw.includes('[r]인간[/r]'), 'Bee 등장 메시지에 [r]인간[/r] 마크업');
  check(redInfo.red > 25 && redInfo.white > 100, `Bee 등장 메시지에 빨간 글씨 렌더 (red 픽셀 ${redInfo.red}, white ${redInfo.white})`);
  await page.screenshot({ path: `${OUT}/bee-intro-red.png` });
  await advToMenu();
  await sleep(120);
  await page.screenshot({ path: `${OUT}/bee-menu.png` });
  for (let turn = 0; turn < 4; turn++) {
    await page.evaluate(() => { __beetale.battle.cmdIdx = 1; });
    await press('z', 90);
    await press('z', 90); // talk (idx 0)
    for (let i = 0; i < 16; i++) { if ((await phase()) === 'dodge') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 70); }
    const pat = await page.evaluate(() => __beetale.battle && __beetale.battle.dodge ? __beetale.battle.dodge.pattern : null);
    check(!!pat, `Bee ${turn + 1}턴 스킬: ${pat}`);
    await sleep(1500);
    await page.screenshot({ path: `${OUT}/bee-skill${turn + 1}-${pat}-a.png` });
    await sleep(1300);
    await page.screenshot({ path: `${OUT}/bee-skill${turn + 1}-${pat}-b.png` });
    await page.waitForFunction(() => __beetale.battle && (__beetale.battle.phase === 'menu' || __beetale.battle.phase === 'done'), null, { timeout: 15000 });
  }
  // Bee FIGHT 무효 확인
  await page.evaluate(() => { __beetale.battle.cmdIdx = 0; });
  await press('z', 90);
  await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; });
  await press('z', 90);
  await sleep(420);
  await page.screenshot({ path: `${OUT}/bee-fight-blocked.png` });
  await sleep(700);
  await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; __beetale.battleShown = 99; });
  await sleep(150);
  await page.screenshot({ path: `${OUT}/bee-fight-blocked-msg.png` });
  await advToMenu();
  // ?v=4 Bee 자비 게이팅: 4턴(대화 4회)만으로는 자비 불가 → 조건 충족 후 자비 대사 캡처
  const beeGate = await page.evaluate(() => { const bt = __beetale.battle; return { spareable: bt.spareable, turn: bt.turn, acts: Object.values(bt.acted).reduce((s, n) => s + n, 0) }; });
  check(beeGate.spareable === false && beeGate.turn >= 4, `Bee ?v=4: ${beeGate.turn}턴·ACT ${beeGate.acts}회만으로는 자비 불가`);
  await page.evaluate(() => { const bt = __beetale.battle; bt.phase = 'menu'; bt.cmdIdx = 3; });
  await press('z', 100);
  check(await page.evaluate(() => __beetale.battle.subKind === 'mercy' && __beetale.battle.subList[0].disabled === true), 'Bee: 자비 해금 전 MERCY → 자비 주기 비활성');
  await press('x', 80);
  await page.evaluate(() => { const bt = __beetale.battle; bt.actFlags = { talk: true, calm: true, respect: true, praise: true }; bt.acted = { talk: 2, calm: 2, respect: 1, praise: 1 }; bt.turn = Math.max(bt.turn, 8); bt.spareable = true; bt.cmdIdx = 3; });
  await press('z', 100); await press('z', 120);
  await page.evaluate(() => { const bt = __beetale.battle; if (bt) { bt.msgDone = true; __beetale.battleShown = 99; } });
  await sleep(150);
  await page.screenshot({ path: `${OUT}/bee-spare-text.png` });
}

// ── 4) 몰살 최종 보스 사용자: 6종 스킬
{
  await page.evaluate(() => { __beetale.state.route = 'genocide'; __beetale.state.flags.route = 'genocide'; __beetale.startBattle('user', { seed: 301 }); });
  await advToMenu();
  await sleep(120);
  await page.screenshot({ path: `${OUT}/user-menu.png` });
  for (let turn = 0; turn < 6; turn++) {
    await page.evaluate(() => { __beetale.battle.cmdIdx = 1; });
    await press('z', 90);
    await press('z', 90); // talk (idx 0)
    for (let i = 0; i < 16; i++) { if ((await phase()) === 'dodge') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 70); }
    const pat = await page.evaluate(() => __beetale.battle && __beetale.battle.dodge ? __beetale.battle.dodge.pattern : null);
    check(!!pat, `사용자 ${turn + 1}턴 스킬: ${pat}`);
    await sleep(1600);
    await page.screenshot({ path: `${OUT}/user-skill${turn + 1}-${pat}-a.png` });
    await sleep(1300);
    await page.screenshot({ path: `${OUT}/user-skill${turn + 1}-${pat}-b.png` });
    await page.waitForFunction(() => __beetale.battle && (__beetale.battle.phase === 'menu' || __beetale.battle.phase === 'done'), null, { timeout: 15000 });
  }
}

await page.evaluate(() => clearInterval(window.__keep));
check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nBOSS QA FAIL ${fail}` : '\nBOSS QA ALL PASS');
process.exit(fail ? 1 : 0);
