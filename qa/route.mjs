// Bee-tale ?v=3 QA — 루트(불살/몰살) 확정·고정 검증
// 지우 님 제보("갑자기 불살에서 몰살이 될 때가 있어") 회귀 테스트:
//  ① 튜토리얼 간고등어를 약하게 FIGHT(생존)한 뒤 MERCY로 살려 주면 → 불살모드 (예전에는 FIGHT 누른 즉시 몰살로 덮어써짐)
//  ② 튜토리얼 간고등어를 FIGHT로 처치하면 → 그 전투가 끝날 때 몰살모드
//  ③ 불살 확정 후 일반 몹1·대방어·Bee·튜토리얼 재전투에서 FIGHT를 눌러도/처치해도 불살 유지 (Bee는 FIGHT 무효)
//  ④ 저장→로드·게임오버→이어하기·도전 단계에서도 루트 유지
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const V = process.env.QA_V || '4';
const URL = `http://127.0.0.1:${PORT}/index.html?v=${V}`;
const OUT = '/workspace/render-local/beetale-route';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await b.newPage({ viewport: { width: 1024, height: 768 } });
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERR', m.text().slice(0, 200)); } });
const ev = (fn, arg) => page.evaluate(fn, arg);
const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };
const R = () => ev(() => ({ mode: __beetale.mode, route: __beetale.state && __beetale.state.route, froute: __beetale.state && __beetale.state.flags && __beetale.state.flags.route, b: __beetale.battle && { id: __beetale.battle.enemyId, phase: __beetale.battle.phase, result: __beetale.battle.result, hp: __beetale.battle.hp } }));
const dlgText = () => ev(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
async function closeDialogue() {
  for (let i = 0; i < 40; i++) {
    if (!(await ev(() => !!__beetale.dialogue))) break;
    await ev(() => { const d = __beetale.dialogue; if (d) { d.idx = d.lines.length - 1; d.done = true; } });
    await press('z', 60);
  }
}
async function toMenu() {
  for (let i = 0; i < 80; i++) {
    const p = await ev(() => __beetale.battle && __beetale.battle.phase);
    if (!p || p === 'menu' || p === 'done') return p;
    if (p === 'msg') { await ev(() => { __beetale.battle.msgDone = true; }); await press('z', 60); }
    else if (p === 'dodge') { await ev(() => { const d = __beetale.battle.dodge; if (d) d.t = d.dur - 0.01; }); await sleep(110); }
    else if (p === 'fight_fx') await sleep(120);
    else if (p === 'sub') await press('x', 55);
    else await sleep(70);
  }
  return null;
}
async function newGameToOverworld() {
  await ev(() => __beetale.startNewGame());
  for (let i = 0; i < 30; i++) { if ((await ev(() => __beetale.mode)) === 'overworld') break; await ev(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } }); await press('z', 55); }
  await sleep(120);
}
async function enterTutorial() {
  await ev(() => { __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = 204; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
  await page.keyboard.down('ArrowRight'); await sleep(320); await page.keyboard.up('ArrowRight'); await sleep(220);
  await toMenu();
}
async function fightOnce(pos) {
  await ev(() => { __beetale.battle.cmdIdx = 0; }); await press('z', 80);
  await ev((p) => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = p; }, pos);
  await press('z', 110);
}

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(300);
await page.mouse.click(4, 4); await sleep(200);

// ═══ ① 약한 FIGHT(생존) → MERCY 자비 → 불살 ═══
await newGameToOverworld();
check((await R()).route === null, '새 게임: 루트 미정(null)');
await enterTutorial();
check((await R()).b && (await R()).b.id === 'tutorial_fish' && (await R()).b.phase === 'menu', '튜토리얼 간고등어 전투 시작');
await fightOnce(0.97);   // 약한 타이밍 → 피해 최소 (간고등어 생존)
await sleep(130);
let r = await R();
check(r.route === null && r.froute === undefined, `약한 FIGHT 직후(간고등어 생존): 루트 아직 미정 (route=${r.route})`);
await sleep(980); await toMenu();
r = await R();
check(r.b && r.b.hp > 0 && r.b.hp < 28, `간고등어 생존 확인 (HP ${r.b && r.b.hp}/28)`);
check(r.route === null, 'FIGHT 후에도 루트는 아직 확정되지 않음');
await ev(() => { __beetale.battle.cmdIdx = 3; }); await press('z', 120);   // MERCY
await press('z', 140);                                                   // 자비 주기
r = await R();
check(r.b && r.b.result === 'spare', 'MERCY → 자비 주기 성공 (result=spare)');
for (let i = 0; i < 40; i++) { if ((await ev(() => __beetale.mode)) === 'overworld') break; await ev(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 65); }
await sleep(120);
r = await R();
const d1 = await dlgText();
check(r.mode === 'overworld' && r.route === 'pacifist' && r.froute === 'pacifist', `FIGHT 한 뒤라도 자비로 살려 주면 불살모드 확정 (route=${r.route})`);
check(d1.includes('불살모드') && !d1.includes('몰살모드'), `확정 안내 대화 = 불살모드 (${d1.slice(0, 40)}…)`);
await closeDialogue();

// ═══ ③ 불살 확정 후 일반 몹·대방어·Bee·튜토리얼 FIGHT → 불살 유지 ═══
for (const eid of ['frog', 'fly', 'icegoblin', 'firegoblin', 'defender', 'bee_final']) {
  await ev((e) => { __beetale.startBattle(e, { seed: 7 }); }, eid);
  await sleep(120); await toMenu();
  await fightOnce(0.5);
  await sleep(130);
  r = await R();
  check(r.route === 'pacifist' && r.froute === 'pacifist', `${eid}: FIGHT 직후에도 불살 유지 (${r.route})`);
  await sleep(1000);
  // 처치까지 반복 (Bee 는 FIGHT 무효라 처치 불가 → 3턴 시도 후 종료)
  for (let k = 0; k < 5; k++) {
    const p = await toMenu();
    if (!p || p === 'done') break;
    await fightOnce(0.5); await sleep(1000);
  }
  await toMenu();
  r = await R();
  if (eid === 'bee_final') check(r.route === 'pacifist' && r.b && r.b.phase !== 'done', `bee_final: 죽일 수 없는 Bee — FIGHT 반복에도 불살 유지·생존 (${r.route})`);
  else check(r.route === 'pacifist' && r.froute === 'pacifist', `${eid}: 처치 후에도 불살 유지 (${r.route})`);
  // 전투 정리
  await ev(() => { if (__beetale.battle) __beetale.finishBattle(); });
  await sleep(120); await closeDialogue();
  await ev(() => { if (__beetale.mode !== 'overworld') { __beetale.ending = null; __beetale.mode = 'overworld'; } });
  await sleep(60);
  r = await R();
  check(r.route === 'pacifist', `${eid}: 전투 종료 후 최종 route=${r.route}`);
}
await page.screenshot({ path: `${OUT}/route-pacifist-kept.png` });

// ═══ ④ 저장→로드 / 게임오버→이어하기 ═══
await ev(() => { __beetale.state.route = 'pacifist'; __beetale.state.flags.route = 'pacifist'; __beetale.state.zone = 'hive_village'; __beetale.player.x = 200; __beetale.player.y = 140; });
await ev(() => { localStorage.setItem('beetale_save_v1', JSON.stringify(__beetale.state)); });
await ev(() => __beetale.goTitle());
await sleep(150);
const titleItems = await ev(() => __beetale.ui.titleItems.map((it) => it.action));
check(titleItems.includes('continue'), '타이틀: 이어하기 존재');
await ev(() => __beetale.continueGame());
await sleep(200);
r = await R();
check(r.mode === 'overworld' && r.route === 'pacifist' && r.froute === 'pacifist', '저장→이어하기: 불살모드 유지');
// 게임오버 → 다시 도전
await ev(() => { __beetale.startBattle('frog', { seed: 3 }); });
await sleep(120); await toMenu();
await ev(() => { const bt = __beetale.battle; bt.player.hp = 1; __beetale.battle.events.push({ type: 'player_die' }); bt.result = 'dead'; bt.phase = 'done'; });
await sleep(200);
check((await R()).mode === 'gameover', '게임오버 진입');
await sleep(900);
await press('z', 250); await sleep(200);
r = await R();
check(r.mode === 'overworld' && r.route === 'pacifist' && r.froute === 'pacifist', '게임오버 → 다시 도전: 불살모드 유지');
// 도전 단계 진입
await ev(() => { __beetale.state.extraUnlocked = true; __beetale.state.cleared = true; __beetale.state.flags.final_done = true; __beetale.state.flags.bee_spared = true; });
await ev(() => __beetale.openExtraSelect('menu'));
await sleep(120);
check((await ev(() => __beetale.mode)) === 'extra' && (await R()).route === 'pacifist', '도전 단계 진입: 불살모드 유지');
await ev(() => { __beetale.mode = 'overworld'; });

// ═══ ② 새 게임: 튜토리얼 FIGHT 로 처치 → 몰살 ═══
await newGameToOverworld();
await enterTutorial();
await fightOnce(0.5);   // 크리티컬 → 간고등어 격파
await sleep(130);
r = await R();
check(r.route === null, `처치 직전(fight_fx)에는 루트 미정 (${r.route})`);
await sleep(950);
for (let i = 0; i < 50; i++) { if ((await ev(() => __beetale.mode)) === 'overworld') break; await ev(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 65); }
await sleep(120);
r = await R();
const d2 = await dlgText();
check(r.mode === 'overworld' && r.route === 'genocide' && r.froute === 'genocide', `간고등어 FIGHT 처치 → 몰살모드 확정 (route=${r.route})`);
check(d2.includes('몰살모드'), '확정 안내 대화 = 몰살모드');
await closeDialogue();

// 몰살 확정 후에도 자비/다른 전투로 불살로 뒤집히지 않는다
await ev(() => { __beetale.startBattle('frog', { seed: 9 }); });
await sleep(120); await toMenu();
await ev(() => { const bt = __beetale.battle; bt.actFlags.greet = true; bt.spareable = true; });
await ev(() => { __beetale.battle.cmdIdx = 3; }); await press('z', 120); await press('z', 140);
await sleep(120);
await ev(() => { if (__beetale.battle) __beetale.finishBattle(); });
await sleep(120); await closeDialogue();
r = await R();
check(r.route === 'genocide', `몰살 확정 후 자비로 살려도 몰살 유지 (route=${r.route})`);

check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nROUTE QA FAIL ${fail}` : '\nROUTE QA ALL PASS');
process.exit(fail ? 1 : 0);
