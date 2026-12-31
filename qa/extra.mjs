// Bee-tale ?v=3 QA — 도전 3단계(해금·순차 진행·보스 3종·완전정복) + 플레이어 캐릭터 5종 + 맵 리디자인 + Bee 얼굴 확대 캡처
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=5`;
const OUT = '/workspace/render-local/beetale-extra';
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
const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };
const ev = (fn, arg) => page.evaluate(fn, arg);

// 캔버스 가상좌표(vx,vy) 주변을 클립 캡처 (스프라이트 확대 확인용)
async function clipShot(name, vx, vy, halfW = 48, halfH = 48) {
  const r = await ev(() => { const c = document.getElementById('game').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
  const k = r.w / 320;
  const x = Math.max(r.l, r.l + (vx - halfW) * k), y = Math.max(r.t, r.t + (vy - halfH) * k);
  const w = Math.min(r.w, halfW * 2 * k), h = Math.min(r.h, halfH * 2 * k);
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x, y, width: w, height: h } });
}

// ── 전투 헬퍼 ──
const phase = () => ev(() => __beetale.battle ? __beetale.battle.phase : null);
async function toMenu(max = 60) {
  for (let i = 0; i < max; i++) {
    const p = await phase();
    if (p === null || p === 'menu' || p === 'done') return p;
    if (p === 'msg') { await ev(() => { const bt = __beetale.battle; if (bt) { bt.msgDone = true; __beetale.battleShown = 999; } }); await press('z', 55); }
    else if (p === 'fight_fx') await sleep(1000);
    else if (p === 'sub') await press('x', 55);
    else if (p === 'dodge') { await ev(() => { const d = __beetale.battle && __beetale.battle.dodge; if (d) d.t = d.dur - 0.01; }); await sleep(80); }
    else if (p === 'aim') { await ev(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; }); await press('z', 55); }
    else await sleep(60);
  }
  return phase();
}
async function actToDodge(idx = 0) {
  await ev(() => { __beetale.battle.cmdIdx = 1; });
  await press('z', 70);
  for (let i = 0; i < idx; i++) await press('ArrowDown', 50);
  await press('z', 70);
  for (let i = 0; i < 40; i++) {
    const p = await phase();
    if (p === 'dodge') return true;
    if (p === 'menu' || p === null) return false;
    if (p === 'msg') { await ev(() => { const bt = __beetale.battle; if (bt) { bt.msgDone = true; __beetale.battleShown = 999; } }); await press('z', 55); }
    else await sleep(60);
  }
  return false;
}
async function endDodgeQuick() {
  await ev(() => { const d = __beetale.battle && __beetale.battle.dodge; if (d) d.t = d.dur - 0.01; });
  await sleep(140);
}
async function fightOnce() {
  await toMenu();
  await ev(() => { __beetale.battle.cmdIdx = 0; });
  await press('z', 70);
  await ev(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; });
  await press('z', 70);
  await sleep(1100);
  await toMenu();
}
// 탄막 중 HP 고정 (시각 확인용)
const startKeep = () => ev(() => { window.__keep = setInterval(() => { const bt = __beetale.battle; if (bt && bt.dodge) bt.player.hp = bt.player.maxHp; }, 40); });

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(350);

// ════════════ 1) 타이틀: 해금 전 잠금 + 캐릭터 선택 + 미리보기 ════════════
let t = await ev(() => ({ items: __beetale.ui.titleItems, preview: __beetale.ui.previewChar, idx: __beetale.ui.titleIdx }));
const extraItem = t.items.find((it) => it.action === 'extra');
const charItem = t.items.find((it) => it.action === 'char');
check(!!extraItem && extraItem.disabled === true, '타이틀: 엔딩 클리어 전 「도전 단계 (EXTRA)」 잠금 표시');
check(!!charItem && !charItem.disabled, '타이틀: 「🎭 캐릭터 선택」 메뉴 표시');
check(t.preview === 'knit', '타이틀 미리보기 기본 = 노란 니트 아이 (Bee 아님)');
check(t.items.length === 4, `타이틀 메뉴 4개: ${t.items.map((i) => i.label).join(' / ')}`);
await page.screenshot({ path: `${OUT}/01-title-locked.png` });

// 타이틀에서 캐릭터 선택 → 5종 카드 캡처 → 별빛 탐험가로 변경
await press('ArrowDown', 70); await press('ArrowDown', 70); await press('ArrowDown', 70);
check(await ev(() => __beetale.ui.titleIdx === 3), '타이틀 커서 ▼×3 → 캐릭터 선택');
await press('z', 220);
check(await ev(() => __beetale.mode === 'charsel'), '캐릭터 선택 화면 진입');
const names = await ev(() => [0, 1, 2, 3, 4].map((i) => { __beetale.ui.charIdx = i; return i; }));
for (let i = 0; i < 5; i++) {
  await ev((k) => { __beetale.ui.charIdx = k; }, i);
  await sleep(160);
  await page.screenshot({ path: `${OUT}/02-charsel-${i}.png` });
}
await ev(() => { __beetale.ui.charIdx = 5 - 1; });
await sleep(100);
await press('z', 250);
check(await ev(() => localStorage.getItem('beetale_char_v1') === 'star'), '캐릭터 선택 저장(localStorage) = star');
check(await ev(() => __beetale.mode === 'title' && __beetale.ui.previewChar === 'star'), '타이틀 미리보기 = 별빛 탐험가 (즉시 반영)');
await sleep(200);
await page.screenshot({ path: `${OUT}/03-title-star-mascot.png` });
// 새로고침 후에도 선택 유지
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(300);
check(await ev(() => __beetale.ui.previewChar === 'star'), '새로고침 후에도 캐릭터 선택 유지 (star)');
await page.screenshot({ path: `${OUT}/03b-title-after-reload.png` });
// 다시 기본 니트 아이로 되돌리기
await press('ArrowDown', 60); await press('ArrowDown', 60); await press('ArrowDown', 60); await press('z', 200);
await ev(() => { __beetale.ui.charIdx = 0; });
await press('z', 220);
check(await ev(() => localStorage.getItem('beetale_char_v1') === 'knit' && __beetale.ui.previewChar === 'knit'), '노란 니트 아이로 되돌리기');

// ════════════ 2) 새 게임 → 오버월드 캐릭터 5종 4방향 걷기 캡처 ════════════
await ev(() => { __beetale.ui.titleIdx = 0; });
await press('z', 250);
for (let i = 0; i < 30; i++) {
  if (await ev(() => __beetale.mode === 'overworld')) break;
  await ev(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
  await press('z', 70);
}
check(await ev(() => __beetale.mode === 'overworld' && __beetale.state.char === 'knit'), '새 게임 시작 → 기본 캐릭터 knit');
await startKeep();

fs.mkdirSync(`${OUT}/chars`, { recursive: true });
const dirKeys = { right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown' };
for (const cid of ['knit', 'knight', 'mage', 'archer', 'star']) {
  await ev((c) => { __beetale.state.char = c; __beetale.applyCharStats(__beetale.state, __beetale.state.lv); __beetale.state.hp = __beetale.state.maxHp; }, cid);
  for (const [dir, key] of Object.entries(dirKeys)) {
    await ev((d) => { __beetale.player.x = 150; __beetale.player.y = 120; __beetale.player.dir = d; __beetale.player.frame = 0; __beetale.player.moving = false; }, dir);
    await sleep(90);
    // 대기 프레임
    await page.screenshot({ path: `${OUT}/chars/${cid}-${dir}-idle.png`, clip: await clipBox(150, 120, 22, 24) });
    // 걷는 중 (두 번째 프레임까지 캡처)
    await page.keyboard.down(key);
    await sleep(110);
    await page.screenshot({ path: `${OUT}/chars/${cid}-${dir}-walk1.png`, clip: await clipBox(await px(), await py(), 22, 24) });
    await sleep(130);
    await page.screenshot({ path: `${OUT}/chars/${cid}-${dir}-walk2.png`, clip: await clipBox(await px(), await py(), 22, 24) });
    await page.keyboard.up(key);
    await sleep(60);
  }
}
async function px() { return ev(() => __beetale.player.x); }
async function py() { return ev(() => __beetale.player.y); }
async function clipBox(vx, vy, hw, hh) {
  const r = await ev(() => { const c = document.getElementById('game').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; });
  const k = r.w / 320;
  return { x: Math.max(r.l, r.l + (vx - hw) * k), y: Math.max(r.t, r.t + (vy - hh) * k), width: hw * 2 * k, height: hh * 2 * k };
}
await ev(() => { __beetale.state.char = 'knit'; __beetale.applyCharStats(__beetale.state, __beetale.state.lv); __beetale.state.hp = __beetale.state.maxHp; });

// ════════════ 3) 맵 5개 구역 스크린샷 (꿀벌 테마 제거 확인) ════════════
const zoneInfo = await ev(() => Object.keys(__beetale.zone ? { a: 1 } : null));
const ZONES5 = ['flower_field', 'honey_corridor', 'hive_village', 'vigilance_hall', 'throne', 'misty_marsh', 'frost_cavern', 'ember_rift', 'star_observatory', 'knight_sanctum'];
for (const z of ZONES5) {
  await ev((zid) => { __beetale.debugTeleport(zid, 24, 240, 'down'); const sp = __beetale.zone.spawn; __beetale.player.x = sp.x; __beetale.player.y = sp.y; __beetale.roamers = []; __beetale.zoneBannerT = 0; __beetale.updateCamera(); }, z);
  await sleep(260);
  await ev(() => { __beetale.zoneBannerT = 0; });
  await sleep(120);
  // 맵 전경 + 간판/이름 확인
  const info = await ev(() => ({ zone: __beetale.state.zone, name: __beetale.zone.name, theme: __beetale.zone.theme }));
  check(info.zone === z && !/꿀|벌집|벌꿀/.test(info.name), `구역 ${z}: 「${info.name}」 (theme ${info.theme})`);
  await page.screenshot({ path: `${OUT}/04-map-${z}.png` });
  // 스폰 지점에서 이동 가능 확인 (실제 이동)
  const s0 = await ev(() => ({ x: __beetale.player.x, y: __beetale.player.y }));
  const moveKey = z === 'flower_field' ? 'ArrowDown' : (s0.y > 300 ? 'ArrowUp' : 'ArrowDown');
  await page.keyboard.down(moveKey); await sleep(180); await page.keyboard.up(moveKey); await sleep(60);
  const s1 = await ev(() => ({ x: __beetale.player.x, y: __beetale.player.y }));
  check(Math.hypot(s1.x - s0.x, s1.y - s0.y) > 3, `구역 ${z}: 조작으로 실제 이동 확인 (${s0.x.toFixed(0)},${s0.y.toFixed(0)} → ${s1.x.toFixed(0)},${s1.y.toFixed(0)})`);
}

// ════════════ 4) 불살 엔딩 클리어 → 도전 단계 즉시 해금 ════════════
await ev(() => { __beetale.debugTeleport('throne', 24, 240, 'down'); __beetale.state.route = 'pacifist'; __beetale.state.flags.route = 'pacifist'; __beetale.roamers = []; });
await sleep(150);
await ev(() => { __beetale.startBattle('bee_final', { seed: 7 }); });
await sleep(200);
await toMenu();
// 불살 엔딩 전 잠금 상태 확인
check(await ev(() => __beetale.state.extraUnlocked === false && __beetale.state.cleared === false), '엔딩 클리어 전에는 도전 단계 잠금 상태');
// ?v=5 Bee 자비 해금 조건(4종 ACT · 누적 6회 · 8턴 버티기)을 테스트 하네스에서 충족시킨다 (실제 진행 검증은 qa/story.mjs 담당)
await ev(() => { const bt = __beetale.battle; bt.actFlags = { talk: true, calm: true, respect: true, praise: true }; bt.acted = { talk: 2, calm: 2, respect: 1, praise: 1 }; bt.turn = Math.max(bt.turn, 8); bt.spareable = true; });
await ev(() => { __beetale.battle.cmdIdx = 3; });
await press('z', 90);
await press('z', 90); // 자비 주기
for (let i = 0; i < 20; i++) { if (await ev(() => __beetale.mode !== 'battle')) break; await ev(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') { bt.msgDone = true; } }); await press('z', 60); }
const afterEnd = await ev(() => ({ mode: __beetale.mode, type: __beetale.ending && __beetale.ending.type, cleared: __beetale.state.cleared, unlocked: __beetale.state.extraUnlocked, saved: JSON.parse(localStorage.getItem('beetale_save_v1') || '{}') }));
check(afterEnd.mode === 'ending' && afterEnd.type === 'pacifist', 'Bee 자비 → 불살모드 엔딩');
check(afterEnd.cleared === true && afterEnd.unlocked === true && afterEnd.saved.extraUnlocked === true && afterEnd.saved.cleared === true, '엔딩 즉시 세이브에 cleared/extraUnlocked 저장');
await ev(() => { const e = __beetale.ending; if (e) { e.shown = 999; e.done = true; } });
await sleep(120);
await page.screenshot({ path: `${OUT}/05-ending-pacifist.png` });
// 엔딩 → 크레딧 → 타이틀
for (let i = 0; i < 40; i++) {
  const e = await ev(() => __beetale.ending ? { ph: __beetale.ending.phase, cs: __beetale.ending.creditShown, cl: __beetale.ending.credits.length, mode: __beetale.mode } : null);
  if (!e || e.mode === 'title') break;
  if (e.ph === 'lines') await ev(() => { const en = __beetale.ending; if (en) { en.shown = 999; en.done = true; } });
  else if (e.ph === 'credits') { await ev(() => { const en = __beetale.ending; if (en) en.creditShown = en.credits.length; }); await sleep(100); await page.screenshot({ path: `${OUT}/05b-ending-credits.png` }); }
  await press('z', 70);
}
await sleep(200);
t = await ev(() => ({ mode: __beetale.mode, items: __beetale.ui.titleItems, idx: __beetale.ui.titleIdx }));
const ex2 = t.items.find((it) => it.action === 'extra');
check(t.mode === 'title' && ex2 && !ex2.disabled, '엔딩 후 타이틀: 「도전 단계 (EXTRA)」 활성화');
check(t.idx === t.items.findIndex((it) => it.action === 'extra'), '엔딩 후 타이틀 커서가 도전 단계에 자동 위치');
await page.screenshot({ path: `${OUT}/06-title-unlocked.png` });

// ════════════ 5) 도전 단계 선택 화면 ════════════
await press('z', 220);
check(await ev(() => __beetale.mode === 'extra'), '타이틀 → 도전 단계 선택 화면');
let lst = await ev(() => __beetale.ui.extraList.map((it) => ({ stage: it.stage, name: it.name, unlocked: it.unlocked, cleared: it.cleared })));
check(lst.length === 3 && lst[0].unlocked && !lst[1].unlocked && !lst[2].unlocked, '해금 직후: 1단계만 도전 가능 · 2·3단계 잠김');
await page.screenshot({ path: `${OUT}/07-extra-select-initial.png` });
// 잠긴 2단계 선택 시도 → 진입 불가
await press('ArrowDown', 90);
await press('z', 120);
check(await ev(() => __beetale.mode === 'extra' && __beetale.ui.extraIdx === 1), '잠긴 2단계에서 Z → 진입 거부 (잠금 유지)');
await sleep(120);
await page.screenshot({ path: `${OUT}/07b-extra-locked-toast.png` });
await press('ArrowUp', 90);

// ════════════ 6) 도전 1단계 — 여왕 Bee ════════════
await ev(() => { __beetale.state.hp = 1; __beetale.state.items = {}; });
await press('z', 250);
check(await ev(() => __beetale.mode === 'battle' && __beetale.battle.enemyId === 'queen_bee'), '1단계 진입 → 여왕 Bee 전투');
const bossHp1 = await ev(() => { const b = __beetale.battle; return { name: b.enemy.name, hp: b.hp, maxHp: b.maxHp }; });
check(bossHp1.maxHp === 340 && bossHp1.hp === 340, `?v=5 여왕 Bee 최대 체력 상향 확인: HP ${bossHp1.hp}/${bossHp1.maxHp} (이전 130 → 340)`);
const pre1 = await ev(() => { const b = __beetale.battle; return { hp: b.player.hp, maxHp: b.player.maxHp, items: b.player.items, maxItems: b.items ? null : null }; });
const st1 = await ev(() => __beetale.state.items);
check(pre1.hp === pre1.maxHp, `도전 진입 전 HP 전체 회복 (${pre1.hp}/${pre1.maxHp})`);
check(st1.honeybread === 2 && st1.royaljelly === 1, `회복 아이템 없음 → 기본 지급 (빵 x${st1.honeybread}, 약초 x${st1.royaljelly})`);
await sleep(400);
await page.screenshot({ path: `${OUT}/10-queen-intro.png` });
await toMenu();
await sleep(150);
await page.screenshot({ path: `${OUT}/10-queen-menu.png` });
await clipShot('sprite-queen-bee', 160, 54, 52, 52);
const qSeq = [];
for (let turn = 0; turn < 5; turn++) {
  const ok = await actToDodge(0);
  if (!ok) break;
  const pat = await ev(() => __beetale.battle.dodge.pattern);
  qSeq.push(pat);
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/10-queen-skill${turn + 1}-${pat}.png` });
  await sleep(1000);
  await page.screenshot({ path: `${OUT}/10-queen-skill${turn + 1}-${pat}-b.png` });
  await endDodgeQuick();
  await toMenu();
}
check(qSeq.join(',') === 'queen_cross,queen_ring,queen_slam,queen_beam,queen_fan', `여왕 Bee 스킬 5종 순환: ${qSeq.join(' → ')}`);
// 격파 (LV1 기본 능력치로 4턴 내외)
let guard = 0;
const hpTrack1 = [];
while (await ev(() => __beetale.mode === 'battle') && guard++ < 30) { await fightOnce(); hpTrack1.push(await ev(() => __beetale.battle ? { hp: __beetale.battle.hp, maxHp: __beetale.battle.maxHp } : null)); }
check(await ev(() => __beetale.mode === 'extra'), `여왕 Bee 격파 → 도전 단계 선택 화면 복귀 (격파까지 FIGHT ${guard - 1}턴, HP 340→0)`);
const lastHit1 = hpTrack1.filter(Boolean);
check(lastHit1.length >= 8 && lastHit1.every((h) => h.hp >= 0 && h.hp <= h.maxHp && Number.isInteger(Math.round(h.hp))), `여왕 Bee 전투 중 HP 표기 유효 (${lastHit1.map((h) => h.hp).slice(0, 4).join('→')}…→ ${lastHit1.length ? lastHit1[lastHit1.length - 1].hp : '-'}) · 총 ${lastHit1.length}회 피해`);
let after1 = await ev(() => ({ flags: __beetale.state.flags, prog: __beetale.state.extraProgress, list: __beetale.ui.extraList.map((it) => ({ s: it.stage, u: it.unlocked, c: it.cleared })), idx: __beetale.ui.extraIdx, saved: JSON.parse(localStorage.getItem('beetale_save_v1') || '{}') }));
check(after1.flags.extra1_cleared === true && after1.prog === 1, '1단계 클리어 플래그 + extraProgress 1');
check(after1.list[1].u === true && after1.list[2].u === false && after1.idx === 1, '1단계 클리어 → 2단계 해금 (3단계는 잠김), 커서 2단계로 이동');
check(after1.saved.flags.extra1_cleared === true && after1.saved.extraProgress === 1, '1단계 클리어 저장(localStorage) 확인');
await sleep(200);
await page.screenshot({ path: `${OUT}/11-extra-select-stage2-unlocked.png` });

// ════════════ 7) 도전 2단계 — BEE game의 신 (자비 루트) ════════════
await press('z', 250);
check(await ev(() => __beetale.mode === 'battle' && __beetale.battle.enemyId === 'bee_god'), '2단계 진입 → BEE game의 신 전투');
const bossHp2 = await ev(() => { const b = __beetale.battle; return { name: b.enemy.name, hp: b.hp, maxHp: b.maxHp }; });
check(bossHp2.maxHp === 500 && bossHp2.hp === 500, `?v=5 BEE game의 신 최대 체력 상향 확인: HP ${bossHp2.hp}/${bossHp2.maxHp} (이전 190 → 500)`);
await sleep(400);
await page.screenshot({ path: `${OUT}/20-god-intro.png` });
await toMenu();
await sleep(150);
await page.screenshot({ path: `${OUT}/20-god-menu.png` });
await clipShot('sprite-bee-god', 160, 54, 52, 52);
const gSeq = [];
for (let turn = 0; turn < 5; turn++) {
  const ok = await actToDodge(0);
  if (!ok) break;
  const pat = await ev(() => __beetale.battle.dodge.pattern);
  gSeq.push(pat);
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/20-god-skill${turn + 1}-${pat}.png` });
  await sleep(1000);
  await page.screenshot({ path: `${OUT}/20-god-skill${turn + 1}-${pat}-b.png` });
  await endDodgeQuick();
  await toMenu();
}
check(gSeq.join(',') === 'god_beam,god_halo,god_storm,god_sting,god_homing', `BEE game의 신 스킬 5종 순환: ${gSeq.join(' → ')}`);
// 자비 루트: 기도(0) + 경외(1)
await toMenu();
await actToDodge(0);
await endDodgeQuick(); await toMenu();
await actToDodge(1);
await endDodgeQuick(); await toMenu();
check(await ev(() => __beetale.battle.spareable === true), '신: 기도 + 경외 → 자비 가능');
await ev(() => { __beetale.battle.cmdIdx = 3; });
await press('z', 90); await press('z', 90);
await sleep(150);
await page.screenshot({ path: `${OUT}/21-god-spare-text.png` });
for (let i = 0; i < 20; i++) { if (await ev(() => __beetale.mode !== 'battle')) break; await ev(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 60); }
let after2 = await ev(() => ({ mode: __beetale.mode, flags: __beetale.state.flags, prog: __beetale.state.extraProgress, list: __beetale.ui.extraList.map((it) => ({ s: it.stage, u: it.unlocked, c: it.cleared })), idx: __beetale.ui.extraIdx }));
check(after2.mode === 'extra' && after2.flags.extra2_cleared === true && after2.prog === 2, '신 자비 클리어 → extra2_cleared · extraProgress 2');
check(after2.list[2].u === true && after2.idx === 2, '2단계 클리어 → 3단계 해금');
await sleep(200);
await page.screenshot({ path: `${OUT}/22-extra-select-stage3-unlocked.png` });

// ════════════ 8) 도전 3단계 — 인피니티 + Bee (최종 · 격파 루트) ════════════
await press('z', 250);
check(await ev(() => __beetale.mode === 'battle' && __beetale.battle.enemyId === 'infinity_bee'), '3단계 진입 → 인피니티 + Bee 전투');
const bossHp3 = await ev(() => { const b = __beetale.battle; return { name: b.enemy.name, hp: b.hp, maxHp: b.maxHp }; });
check(bossHp3.maxHp === 680 && bossHp3.hp === 680, `?v=5 인피니티 + Bee 최대 체력 상향 확인: HP ${bossHp3.hp}/${bossHp3.maxHp} (이전 250 → 680)`);
await sleep(400);
await page.screenshot({ path: `${OUT}/30-infinity-intro.png` });
await toMenu();
await sleep(150);
await page.screenshot({ path: `${OUT}/30-infinity-menu.png` });
await clipShot('sprite-infinity-bee', 160, 53, 54, 52);
const iSeq = [];
for (let turn = 0; turn < 6; turn++) {
  const ok = await actToDodge(0);
  if (!ok) break;
  const pat = await ev(() => __beetale.battle.dodge.pattern);
  iSeq.push(pat);
  await sleep(1600);
  await page.screenshot({ path: `${OUT}/30-infinity-skill${turn + 1}-${pat}.png` });
  await sleep(1100);
  await page.screenshot({ path: `${OUT}/30-infinity-skill${turn + 1}-${pat}-b.png` });
  await endDodgeQuick();
  await toMenu();
}
check(iSeq.join(',') === 'inf_figure8,inf_lightning,inf_spiral,inf_grand,inf_swarm,inf_bigbang', `인피니티 + Bee 스킬 6종 순환: ${iSeq.join(' → ')}`);
guard = 0;
const hpTrack3 = [];
while (await ev(() => __beetale.mode === 'battle') && guard++ < 50) { await fightOnce(); hpTrack3.push(await ev(() => __beetale.battle ? { hp: __beetale.battle.hp, maxHp: __beetale.battle.maxHp } : null)); }
check(guard - 1 >= 10, `인피니티 + Bee 격파까지 FIGHT ${guard - 1}턴 (묵직한 장기전 · HP 680→0, 턴마다 피해 ${hpTrack3.filter(Boolean).slice(0, 3).map((h) => h.hp).join('→')}…)`);
const champ = await ev(() => ({ mode: __beetale.mode, type: __beetale.ending && __beetale.ending.type, title: __beetale.ending && __beetale.ending.title, flags: __beetale.state.flags, prog: __beetale.state.extraProgress, saved: JSON.parse(localStorage.getItem('beetale_save_v1') || '{}') }));
check(champ.mode === 'ending' && champ.type === 'extra' && champ.title.includes('완전 정복'), `3단계 격파 → 완전 정복 축하 엔딩 (${champ.title})`);
check(champ.flags.extra3_cleared === true && champ.flags.extra_champion === true && champ.prog === 3 && champ.saved.extraProgress === 3 && champ.saved.flags.extra_champion === true, '3단계 클리어 → 완전 정복 플래그·진행도 3 저장');
await ev(() => { const e = __beetale.ending; if (e) { e.shown = 999; e.done = true; } });
await sleep(150);
await page.screenshot({ path: `${OUT}/31-champion-ending.png` });
for (let i = 0; i < 60; i++) {
  const e = await ev(() => __beetale.ending ? { ph: __beetale.ending.phase, opts: __beetale.ending.lines.length, idx: __beetale.ending.idx, mode: __beetale.mode } : null);
  if (!e || e.mode === 'title') break;
  if (e.ph === 'lines') { await ev(() => { const en = __beetale.ending; if (en) { en.shown = 999; en.done = true; } }); await press('z', 55); }
  else if (e.ph === 'credits') { await ev(() => { const en = __beetale.ending; if (en) en.creditShown = en.credits.length; }); await sleep(80); await page.screenshot({ path: `${OUT}/31b-champion-credits.png` }); await press('z', 70); }
  else await press('z', 55);
}
await sleep(200);
const titleEnd = await ev(() => ({ mode: __beetale.mode, badge: __beetale.ui.titleBadge, items: __beetale.ui.titleItems, idx: __beetale.ui.titleIdx }));
const ex3 = titleEnd.items.find((it) => it.action === 'extra');
check(titleEnd.mode === 'title' && !!titleEnd.badge && titleEnd.badge.includes('인피니티'), `완전 정복 후 타이틀 배지: ${titleEnd.badge}`);
check(ex3.sub.includes('완전 정복') && titleEnd.idx === titleEnd.items.findIndex((it) => it.action === 'extra'), '타이틀 도전 메뉴 sub = 완전 정복 + 커서 자동 위치');
await page.screenshot({ path: `${OUT}/32-title-champion.png` });

// 완전 정복 후: 도전 선택 화면 (3단계 모두 ✓) + 이어하기 → 메뉴(캐릭터 선택·도전 단계) + 여왕 재도전 가능
await press('z', 220);
let lst3 = await ev(() => __beetale.ui.extraList.map((it) => ({ s: it.stage, u: it.unlocked, c: it.cleared })));
check(lst3.every((it) => it.u && it.c), '완전 정복 후: 3단계 모두 해금·클리어 ✓ (재도전 가능)');
await page.screenshot({ path: `${OUT}/33-extra-select-champion.png` });
await press('x', 200);
check(await ev(() => __beetale.mode === 'title'), '도전 선택에서 X → 타이틀');
// 이어하기 → 일시정지 메뉴: 캐릭터 선택 / 도전 단계 항목 + 캐릭터 변경(메뉴에서)
await ev(() => { __beetale.ui.titleIdx = 1; });
await press('z', 250);
check(await ev(() => __beetale.mode === 'overworld' && __beetale.state.zone === 'throne'), '이어하기 → 황금빛 심판의 복도');
await press('c', 180);
const menuInfo = await ev(() => __beetale.ui.menu ? { mode: __beetale.mode, items: __beetale.ui.menu.items, actions: __beetale.ui.menu.actions, info: __beetale.ui.menu.info } : null);
check(menuInfo && menuInfo.mode === 'menu' && menuInfo.actions.includes('char') && menuInfo.actions.includes('extra'), `일시정지 메뉴 항목: ${menuInfo ? menuInfo.items.join(' / ') : '-'}`);
check(menuInfo && menuInfo.info.some((l) => l.includes('캐릭터:')), '메뉴 정보에 현재 캐릭터 표시');
await page.screenshot({ path: `${OUT}/34-pause-menu.png` });
// 메뉴 → 캐릭터 선택 → 용기 기사로 변경 → 오버월드 복귀 + 스탯 변화
const charIdxInMenu = menuInfo.actions.indexOf('char');
for (let i = 0; i < charIdxInMenu; i++) await press('ArrowDown', 60);
await press('z', 220);
check(await ev(() => __beetale.mode === 'charsel' && __beetale.ui.charFrom === 'menu'), '메뉴 → 캐릭터 선택 화면');
await ev(() => { __beetale.ui.charIdx = 1; });
await press('z', 250);
const afterChar = await ev(() => ({ mode: __beetale.mode, char: __beetale.state.char, lv: __beetale.state.lv, maxHp: __beetale.state.maxHp, atk: __beetale.state.atk, saved: JSON.parse(localStorage.getItem('beetale_save_v1') || '{}'), ls: localStorage.getItem('beetale_char_v1') }));
check(afterChar.mode === 'overworld' && afterChar.char === 'knight' && afterChar.saved.char === 'knight' && afterChar.ls === 'knight', '메뉴에서 용기 기사로 변경 → 세이브·localStorage 반영');
check(afterChar.atk === 4 + afterChar.lv + 2 && afterChar.maxHp === 20 + 5 * afterChar.lv, `용기 기사 스탯 반영 (LV ${afterChar.lv} 기준 ATK ${afterChar.atk} = +2, MAX HP ${afterChar.maxHp})`);
await sleep(150);
await page.screenshot({ path: `${OUT}/35-overworld-knight.png` });
await press('c', 180);
const extraIdxInMenu = await ev(() => __beetale.ui.menu.actions.indexOf('extra'));
for (let i = 0; i < extraIdxInMenu; i++) await press('ArrowDown', 55);
const mi2 = await ev(() => ({ idx: __beetale.ui.menu.idx, act: __beetale.ui.menu.actions[__beetale.ui.menu.idx] }));
check(mi2.act === 'extra', '메뉴 커서 → 도전 단계 (EXTRA)');
await press('z', 220);
check(await ev(() => __beetale.mode === 'extra'), '메뉴 → 도전 단계 선택 화면');
await press('x', 200);
check(await ev(() => __beetale.mode === 'overworld'), '도전 선택에서 X → 오버월드 복귀 (메뉴에서 들어온 경우)');

// ════════════ 9) Bee(기본) 얼굴 확대 캡처 ════════════
await ev(() => { __beetale.state.route = 'pacifist'; __beetale.startBattle('bee_final', { seed: 11 }); });
await sleep(500);
await page.screenshot({ path: `${OUT}/40-bee-intro.png` });
await toMenu();
await sleep(120);
await page.screenshot({ path: `${OUT}/40-bee-menu.png` });
await clipShot('face-bee-final', 186, 56, 26, 26);

await ev(() => clearInterval(window.__keep));
check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nEXTRA QA FAIL ${fail}` : '\nEXTRA QA ALL PASS');
process.exit(fail ? 1 : 0);
