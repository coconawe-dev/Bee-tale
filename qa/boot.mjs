// Bee-tale 부트 QA — 오프닝 컷신 → 고대 유적의 정원 → NPC 대화 → 간고등어 튜토리얼 → 불살/몰살 분기 → 랜덤 조우/FIGHT/도망
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=4`;
const OUT = '/workspace/render-local/beetale-qa';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERR', m.text().slice(0, 200)); } });
const press = async (k, ms = 100) => { await page.keyboard.press(k); await sleep(ms); };
const st = () => page.evaluate(() => ({
  mode: __beetale.mode, zone: __beetale.state && __beetale.state.zone, route: __beetale.state && __beetale.state.route,
  b: __beetale.battle ? { phase: __beetale.battle.phase, enemyId: __beetale.battle.enemyId, spareable: __beetale.battle.spareable, result: __beetale.battle.result, hp: __beetale.battle.hp } : null,
  dlg: __beetale.dialogue ? { speaker: __beetale.dialogue.speaker, line: __beetale.dialogue.lines[__beetale.dialogue.idx], idx: __beetale.dialogue.idx, n: __beetale.dialogue.lines.length } : null,
}));

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(400);
check((await st()).mode === 'title', '타이틀 화면 진입');
await page.screenshot({ path: `${OUT}/01-title.png` });

// 타이틀 → 새로 시작
if (await page.evaluate(() => __beetale.ui.titleIdx !== 0)) { await press('ArrowUp', 120); }
await press('z', 250);
check((await st()).mode === 'intro', '타이틀 → Z → 오프닝 컷신');
const introInfo = await page.evaluate(() => ({ lines: __beetale.intro.lines.slice(), joined: __beetale.intro.lines.join('') }));
check(introInfo.joined === '어떤아이가 길을걷다…어떤 포탈이열렸다…아이는 호기심을못참고 포탈로들어갔다…갑자기 아이는 정신을잃었다…그리고 다시 눈을떴다…', '오프닝 문구 원문 그대로 (5문장)');
check(introInfo.lines.length === 5 && introInfo.lines[0] === '어떤아이가 길을걷다…', '오프닝 첫 문장 표시');
await sleep(500);
await page.screenshot({ path: `${OUT}/02-intro.png` });
// 인트로를 한 문장씩 확인하며 넘기기 (타자기 + 효과음)
let seenIdx = new Set();
for (let i = 0; i < 30; i++) {
  const info = await page.evaluate(() => __beetale.intro ? { idx: __beetale.intro.idx, done: __beetale.intro.done, shown: __beetale.intro.shown } : null);
  if (!info) break;
  seenIdx.add(info.idx);
  // 타자기 진행 확인 (첫 줄은 일부만 보였다가 완성)
  if (!info.done) await sleep(60);
  await page.evaluate(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
  await press('z', 90);
}
check(seenIdx.size === 5, `오프닝 5문장 순차 진행 (${[...seenIdx].join(',')})`);
await sleep(200);
check((await st()).mode === 'overworld' && (await st()).zone === 'flower_field', '오프닝 종료 → 아이가 눈을 뜨며 고대 유적의 정원 시작');
const wake = await page.evaluate(() => __beetale.wakeT);
check(wake > 0, `눈을 뜨는 연출(wakeT=${wake.toFixed(2)}) 동작`);
await sleep(120);
await page.screenshot({ path: `${OUT}/03-wake.png` });
await sleep(900);
await page.screenshot({ path: `${OUT}/04-flower-field.png` });

// 이동
const x0 = await page.evaluate(() => __beetale.player.x);
await page.keyboard.down('ArrowRight'); await sleep(400); await page.keyboard.up('ArrowRight');
const x1 = await page.evaluate(() => __beetale.player.x);
check(x1 > x0 + 15, `오버월드 이동: x ${x0.toFixed(1)} → ${x1.toFixed(1)}`);

// 아롬 NPC 대화
await page.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.id === 'arom'); __beetale.player.x = o.x; __beetale.player.y = o.y + 16; __beetale.player.dir = 'up'; });
await sleep(100);
await press('z', 200);
check((await st()).dlg && (await st()).dlg.speaker === '꽃지기 아롬', 'NPC 대화 시작 (꽃지기 아롬)');
await page.screenshot({ path: `${OUT}/05-dialogue.png` });
for (let i = 0; i < 20; i++) {
  if (!(await st()).dlg) break;
  await page.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } });
  await press('z', 70);
}
await sleep(200);
check(await page.evaluate(() => (__beetale.state.items.honeybread || 0) === 2), '아롬에게서 따뜻한 빵 2개 획득');
check(await page.evaluate(() => __beetale.state.flags.arom_gift === true), 'arom_gift 플래그');

// 저장 꽃
await page.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.type === 'save'); __beetale.player.x = o.x; __beetale.player.y = o.y + 14; __beetale.player.dir = 'up'; });
await sleep(100);
await press('z', 250);
check(await page.evaluate(() => __beetale.saveCount === 1 && !!localStorage.getItem('beetale_save_v1')), '황금 꽃에서 저장 (localStorage)');
for (let i = 0; i < 8; i++) { if (!(await st()).dlg) break; await page.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
await sleep(100);

// 간고등어 튜토리얼: 꽃밭을 동쪽으로 걸어가면 트리거 발동
await page.evaluate(() => { __beetale.player.x = 204; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
await page.keyboard.down('ArrowRight'); await sleep(320); await page.keyboard.up('ArrowRight');
await sleep(250);
let s = await st();
check(s.mode === 'battle' && s.b && s.b.enemyId === 'tutorial_fish', '꽃밭 트리거 → 튜토리얼 몬스터 간고등어 등장');
const introMsgs = await page.evaluate(() => __beetale.battle.msgs.slice());
check(introMsgs.length >= 5 && introMsgs.some((m) => m.includes('FIGHT')) && introMsgs.some((m) => m.includes('MERCY')) && introMsgs.some((m) => m.includes('하트')), `간고등어가 게임 방법 안내 (${introMsgs.length}줄)`);
await sleep(400);
await page.screenshot({ path: `${OUT}/06-tutorial-intro.png` });
// 인트로 안내 넘기기
for (let i = 0; i < 30; i++) {
  if ((await st()).b.phase === 'menu') break;
  await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
  await press('z', 80);
}
check((await st()).b.phase === 'menu', '간고등어 안내 → 전투 메뉴');
check((await st()).b.spareable === true, '간고등어: 처음부터 자비 가능');
await page.screenshot({ path: `${OUT}/07-tutorial-menu.png` });

// 루트 분기 A: 자비(MERCY) → 불살모드
await page.evaluate(() => { __beetale.battle.cmdIdx = 3; });
await press('z', 150);
s = await st();
check(await page.evaluate(() => __beetale.battle.subKind === 'mercy' && __beetale.battle.subList[0].disabled === false && __beetale.battle.subList[1].disabled === true), 'MERCY 서브메뉴: 자비 주기 활성 / 도망 불가');
await page.screenshot({ path: `${OUT}/08-tutorial-mercy.png` });
await press('z', 200);
check((await st()).b && (await st()).b.result === 'spare', '간고등어 자비 주기 → spare');
const spareMsg = await page.evaluate(() => __beetale.battle.msgs.join(' '));
check(spareMsg.includes('고마워'), '간고등어 자비 대사 "고마워"');
await page.screenshot({ path: `${OUT}/09-tutorial-spare-msg.png` });
for (let i = 0; i < 12; i++) {
  if ((await st()).mode === 'overworld') break;
  await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
  await press('z', 90);
}
await sleep(200);
s = await st();
const routeDlg = await page.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(s.mode === 'overworld' && !!s.dlg && routeDlg.includes('불살모드'), '자비 승리 → "불살모드" 확정 안내 대화');
check(s.route === 'pacifist' && await page.evaluate(() => __beetale.state.flags.route === 'pacifist'), 'state.route = pacifist (불살모드 확정)');
await page.screenshot({ path: `${OUT}/10-route-pacifist.png` });
for (let i = 0; i < 8; i++) { if (!(await st()).dlg) break; await page.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
await sleep(150);
await page.screenshot({ path: `${OUT}/11-hud-badge-pacifist.png` });

// 동쪽 출구 → 수정빛 회랑 (랜덤 조우)
await page.evaluate(() => { const z = __beetale.zone; const ex = z.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor'); __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; __beetale.encMeter.grace = 99999; __beetale.roamers = []; });
await page.keyboard.down('ArrowRight'); await sleep(420); await page.keyboard.up('ArrowRight');
await sleep(200);
check((await st()).zone === 'honey_corridor', '동쪽 출구 → 수정빛 회랑 전환');
await page.screenshot({ path: `${OUT}/12-corridor.png` });
// * 타일을 걸어 랜덤 조우 (프록/날파리)
await page.evaluate(() => { __beetale.encFx = null; __beetale.input.edges.length = 0; });
let encountered = false;
for (let i = 0; i < 80 && !encountered; i++) {
  await page.evaluate(() => {
    const z = __beetale.zone, R = z.rows; let spot = null;
    for (let y = 1; y < R.length - 2 && !spot; y++) for (let x = 1; x < R[0].length - 2; x++) if (R[y][x] === '*' && R[y + 1][x] === '*') { spot = { x, y }; break; }
    __beetale.roamers = [];
    __beetale.player.x = spot.x * 16 + 8; __beetale.player.y = spot.y * 16 + 12;
    __beetale.encMeter.grace = 0; __beetale.encMeter.dist = 70 - 4;
  });
  await page.keyboard.down('ArrowDown'); await sleep(130); await page.keyboard.up('ArrowDown');
  await sleep(40);
  encountered = await page.evaluate(() => __beetale.mode === 'battle' || !!__beetale.encFx);
}
check(encountered, '인카운터 타일 걷기 → 랜덤 조우 "!" 연출 → 전투');
await page.waitForFunction(() => __beetale.mode === 'battle' && __beetale.battle && __beetale.battle.phase === 'msg', null, { timeout: 8000 }).catch(() => {});
await sleep(250);
const eid = (await st()).b && (await st()).b.enemyId;
check(['frog', 'fly', 'crystal_snail', 'star_slime', 'ghost_lantern'].includes(eid), `수정빛 회랑 조우 적 = 회랑 몬스터 (${eid})`);
await page.screenshot({ path: `${OUT}/13-mob1-battle.png` });
const introMob = await page.evaluate(() => __beetale.battle.msgs[0]);
check(/개굴개굴|위잉위잉|반짝, 반짝|통통|불 좀 꺼/.test(introMob), `몬스터 등장 대사 확인: "${introMob}"`);
// 메뉴 → FIGHT
for (let i = 0; i < 8; i++) { if ((await st()).b.phase === 'menu') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 90); }
await page.evaluate(() => { __beetale.battle.cmdIdx = 0; });
await press('z', 150);
check((await st()).b.phase === 'aim', 'FIGHT → 타이밍 게이지');
await sleep(220);
await page.screenshot({ path: `${OUT}/14-aim.png` });
await page.keyboard.press('z'); await sleep(200);
check(['fight_fx', 'msg'].includes((await st()).b.phase), '게이지 확정 → 베기 연출');
await page.screenshot({ path: `${OUT}/15-fight-fx.png` });
await sleep(1050);
for (let i = 0; i < 12; i++) {
  const cur = await st();
  if (cur.mode !== 'battle') break;
  if (['dodge', 'menu', 'done'].includes(cur.b.phase)) break;
  await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
  await press('z', 90);
}
const afterFight = await st();
check(afterFight.mode !== 'battle' || ['dodge', 'menu', 'done'].includes(afterFight.b.phase), 'FIGHT 후 적 턴(탄막) 또는 격파 진행');
if (afterFight.mode === 'battle' && afterFight.b.phase === 'dodge') {
  await sleep(300);
  await page.keyboard.down('ArrowLeft'); await sleep(300); await page.keyboard.up('ArrowLeft');
  await page.screenshot({ path: `${OUT}/16-dodge.png` });
  await page.waitForFunction(() => __beetale.mode !== 'battle' || (__beetale.battle && __beetale.battle.phase !== 'dodge'), null, { timeout: 15000 });
}
// 도망 (MERCY → 도망가기)
for (let i = 0; i < 8; i++) { const cur = await st(); if (!cur.b || cur.b.phase === 'menu' || cur.mode !== 'battle') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 90); }
if ((await st()).mode === 'battle' && (await st()).b.phase === 'menu') {
  await page.evaluate(() => { __beetale.battle.cmdIdx = 3; });
  await press('z', 140); await press('ArrowDown', 90); await press('z', 140);
  for (let i = 0; i < 8; i++) { if ((await st()).mode !== 'battle') break; await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 90); }
  check((await st()).mode === 'overworld', 'MERCY → 도망가기 → 오버월드 복귀');
}
check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nQA FAIL ${fail}` : '\nQA ALL PASS');
process.exit(fail ? 1 : 0);
