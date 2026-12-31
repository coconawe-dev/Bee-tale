// Bee-tale 스토리 양 루트 QA — 불살(자비) 루트: 간고등어→대방어→Bee(빨간 인간/무적/4스킬)→불살 엔딩 → 이어하기 → 게임오버
//                          몰살(격파) 루트: 간고등어 격파→대방어 격파→사용자(6스킬)→몰살 엔딩
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=4`;
const OUT = '/workspace/render-local/beetale-story';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

async function makePage(tag) {
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.log(tag, 'PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log(tag, 'CONSOLE-ERR', m.text().slice(0, 200)); } });
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
  await sleep(300);
  const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };
  const st = () => page.evaluate(() => ({
    mode: __beetale.mode, zone: __beetale.state && __beetale.state.zone, route: __beetale.state && __beetale.state.route,
    b: __beetale.battle ? {
      phase: __beetale.battle.phase, enemyId: __beetale.battle.enemyId, spareable: __beetale.battle.spareable,
      result: __beetale.battle.result, hp: __beetale.battle.hp, maxHp: __beetale.battle.maxHp, subKind: __beetale.battle.subKind,
      cmdIdx: __beetale.battle.cmdIdx, subIdx: __beetale.battle.subIdx, lv: __beetale.battle.player.lv, exp: __beetale.battle.player.exp,
    } : null,
    dlg: __beetale.dialogue ? { speaker: __beetale.dialogue.speaker, line: __beetale.dialogue.lines[__beetale.dialogue.idx], lines: __beetale.dialogue.lines, idx: __beetale.dialogue.idx } : null,
    ending: __beetale.ending ? { type: __beetale.ending.type, phase: __beetale.ending.phase, title: __beetale.ending.title } : null,
  }));
  const skipDialogue = async (max = 40) => {
    for (let i = 0; i < max; i++) {
      if (!(await st()).dlg) return;
      await page.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } });
      await press('z', 70);
    }
  };
  const skipMsgs = async (stop = ['menu', 'dodge', 'done'], max = 50) => {
    for (let i = 0; i < max; i++) {
      const cur = await st();
      if (cur.mode !== 'battle' || !cur.b) return;
      if (stop.includes(cur.b.phase)) return;
      if (cur.b.phase === 'msg') { await page.evaluate(() => { const bt = __beetale.battle; if (bt) bt.msgDone = true; }); await press('z', 70); }
      else if (cur.b.phase === 'fight_fx') await sleep(1000);
      else if (cur.b.phase === 'aim') { await page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; }); await press('z', 70); }
      else if (cur.b.phase === 'sub') await press('x', 70);
      else { await sleep(80); return; }
    }
  };
  const passDodge = async () => {
    await page.evaluate(() => { window.__keep = setInterval(() => { const bt = __beetale.battle; if (bt && bt.dodge) bt.player.hp = bt.player.maxHp; }, 40); });
    await page.waitForFunction(() => __beetale.mode !== 'battle' || !__beetale.battle || __beetale.battle.phase !== 'dodge', null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => clearInterval(window.__keep));
    if (await page.evaluate(() => __beetale.battle)) await page.evaluate(() => { __beetale.battle.player.hp = __beetale.battle.player.maxHp; });
  };
  const doAct = async (index) => {
    for (let i = 0; i < 12; i++) { const cur = await st(); if (!cur.b || cur.mode !== 'battle') return false; if (cur.b.phase === 'menu') break; if (cur.b.phase === 'dodge') await passDodge(); else await skipMsgs(['menu', 'dodge']); }
    await page.evaluate(() => { __beetale.battle.cmdIdx = 1; });
    await press('z', 100);
    for (let i = 0; i < index; i++) await press('ArrowDown', 60);
    await press('z', 100);
    await skipMsgs(['dodge', 'done', 'menu']);
    if ((await st()).b && (await st()).b.phase === 'dodge') await passDodge();
    await skipMsgs(['menu', 'done']);
    return true;
  };
  const newGame = async () => {
    if (await page.evaluate(() => __beetale.ui.titleIdx !== 0)) await press('ArrowUp', 100);
    await press('z', 150);
    for (let i = 0; i < 24; i++) {
      if (await page.evaluate(() => __beetale.mode === 'overworld')) break;
      await page.evaluate(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
      await press('z', 60);
    }
    await sleep(150);
  };
  return { ctx, page, errs, press, st, skipDialogue, skipMsgs, passDodge, doAct, newGame };
}

// 탄막 중 없이 FIGHT 반복으로 격파 (HP 고정)
async function killWithFights(t, maxLoops = 60) {
  let sawKill = false;
  for (let i = 0; i < maxLoops; i++) {
    const cur = await t.st();
    if (cur.mode !== 'battle') break;
    if (cur.b.phase === 'msg') {
      const txt = await t.page.evaluate(() => __beetale.battle ? __beetale.battle.msgs.join(' ') : '');
      if (/미안해/.test(txt)) sawKill = true;
      await t.skipMsgs(['menu', 'dodge', 'done']);
    } else if (cur.b.phase === 'menu') {
      await t.page.evaluate(() => { __beetale.battle.cmdIdx = 0; });
      await t.press('z', 90);
    } else if (cur.b.phase === 'aim') {
      await t.page.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; });
      await t.press('z', 90);
    } else if (cur.b.phase === 'fight_fx') await sleep(1000);
    else if (cur.b.phase === 'dodge') await t.passDodge();
    else await sleep(100);
  }
  return sawKill;
}

// ════════════════════════════════════════════════════════════
console.log('\n════════ PASS A — 불살모드(자비) 루트 ════════');
const A = await makePage('A');
const pa = A.page;
await pa.mouse.click(4, 4); await sleep(300);
const audio1 = await pa.evaluate(() => { const a = __beetale.audio; return { state: a.ctx && a.ctx.state, playing: a.playingTrack, ch: a.channels.length }; });
check(audio1.state === 'running' && audio1.playing === 'title' && audio1.ch >= 2, `AudioContext 재개 + 타이틀 BGM (${audio1.state}, ${audio1.playing})`);
const muted = await pa.evaluate(async () => {
  __beetale.toggleMute(); const m1 = __beetale.audio.muted;
  await new Promise((r) => setTimeout(r, 200)); const g = __beetale.audio.master.gain.value;
  __beetale.toggleMute(); const m2 = __beetale.audio.muted;
  await new Promise((r) => setTimeout(r, 200)); return { m1, g, m2, after: __beetale.audio.master.gain.value };
});
check(muted.m1 === true && muted.g < 0.01 && muted.m2 === false && muted.after > 0.5, `음소거 토글 → 게인 0 / 복귀 (${muted.g.toFixed(3)} → ${muted.after.toFixed(2)})`);
await A.newGame();
check((await A.st()).mode === 'overworld' && (await A.st()).zone === 'flower_field', '새 게임 → 시작의 꽃밭');
check(await pa.evaluate(() => __beetale.audio.playingTrack === 'overworld'), '오버월드 BGM 재생');
check((await A.st()).route === null, '루트 아직 미정');

// 간고등어 튜토리얼 → MERCY 자비 → 불살모드
await pa.evaluate(() => { __beetale.player.x = 204; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(320); await pa.keyboard.up('ArrowRight'); await sleep(220);
check((await A.st()).mode === 'battle' && (await A.st()).b.enemyId === 'tutorial_fish', '꽃밭 트리거 → 간고등어 튜토리얼');
check((await A.st()).route === null, '튜토리얼 시작 시점에는 루트 미정');
await A.skipMsgs(['menu']);
check((await A.st()).b.phase === 'menu', '간고등어 안내 → 메뉴');
await pa.evaluate(() => { __beetale.battle.cmdIdx = 3; });
await A.press('z', 120);
check(await pa.evaluate(() => __beetale.battle.subKind === 'mercy' && __beetale.battle.subList[0].disabled === false && __beetale.battle.subList[1].disabled === true), '간고등어 MERCY: 자비 활성 · 도망 불가');
await A.press('z', 140);
check((await A.st()).b.result === 'spare', '간고등어 자비 → spare');
check(await pa.evaluate(() => __beetale.battle.msgs.join(' ').includes('고마워')), '자비 대사 "고마워"');
await A.skipMsgs(['done']);
for (let i = 0; i < 12; i++) { if ((await A.st()).mode === 'overworld') break; await pa.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await A.press('z', 80); }
await sleep(150);
check((await A.st()).mode === 'overworld' && (await A.st()).route === 'pacifist' && await pa.evaluate(() => __beetale.state.flags.route === 'pacifist'), '자비로 살려 주기 → 불살모드 확정');
const routeDlg = await pa.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(routeDlg.includes('불살모드') && routeDlg.includes('Bee'), '루트 확정 안내 대화 (불살모드 → 마지막 복도에 Bee)');
await A.skipDialogue();

// 출입구를 걸어서 통과: 꽃밭 → 회랑 → 마을
await pa.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(420); await pa.keyboard.up('ArrowRight'); await sleep(150);
check((await A.st()).zone === 'honey_corridor', '걸어서 출구: 꽃밭 → 수정빛 회랑');
await pa.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'hive_village'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(520); await pa.keyboard.up('ArrowRight'); await sleep(150);
check((await A.st()).zone === 'hive_village' && await pa.evaluate(() => __beetale.audio.playingTrack === 'village'), '걸어서 출구: 수정빛 회랑 → 고요한 지하 마을 (village BGM)');
await pa.evaluate(() => { __beetale.zoneBannerT = 0; });
await pa.screenshot({ path: `${OUT}/A01-village.png` });

// 마을: 상점/회복/NPC/저장
async function talkTo(t, npcId) {
  await t.page.evaluate((id) => { const o = __beetale.zone.objects.find((o) => (o.type === 'npc' && o.id === id) || (o.type === 'final' && id === 'final')); __beetale.player.x = o.x; __beetale.player.y = o.y + 15; __beetale.player.dir = 'up'; __beetale.zoneBannerT = 0; }, npcId);
  await sleep(70);
  await t.press('z', 150);
}
await talkTo(A, 'kongi'); check((await A.st()).dlg && (await A.st()).dlg.speaker === '꼬마 주민 콩이', 'NPC 콩이 대화'); await A.skipDialogue();
await talkTo(A, 'wing');
const wingTxt = await pa.evaluate(() => __beetale.dialogue.lines.join(' '));
check(wingTxt.includes('불살') && wingTxt.includes('몰살'), 'NPC 날개: 불살/몰살 기록 설명'); await A.skipDialogue();
await talkTo(A, 'guard');
const guardTxt = await pa.evaluate(() => __beetale.dialogue.lines.join(' '));
check(guardTxt.includes('대방어') && guardTxt.includes('뭘봐'), 'NPC 딱순: 대방어 "뭘봐" 안내'); await A.skipDialogue();
await talkTo(A, 'monggeul');
await pa.evaluate(() => { __beetale.state.hp = 4; });
await A.skipDialogue(); await sleep(120);
check(await pa.evaluate(() => __beetale.state.hp === __beetale.state.maxHp), '몽글 회복 샘 → HP 전체 회복');
await pa.evaluate(() => { __beetale.state.gold = 60; });
await talkTo(A, 'jangdol'); await A.skipDialogue(); await sleep(150);
check((await A.st()).mode === 'shop', '장돌 → 잡화점 상점');
await pa.screenshot({ path: `${OUT}/A02-shop.png` });
await A.press('z', 140);
const shopState = await pa.evaluate(() => ({ gold: __beetale.state.gold, items: __beetale.state.items }));
check(shopState.gold === 48 && shopState.items.honeybread === 1, `따뜻한 빵 구매 G 60 → ${shopState.gold}`);
await A.press('x', 140);
check((await A.st()).mode === 'overworld', '상점 X → 오버월드');
// 저장 꽃 (루트도 함께 저장)
await pa.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.type === 'save'); __beetale.player.x = o.x; __beetale.player.y = o.y + 14; __beetale.player.dir = 'up'; });
await A.press('z', 150);
const saved = await pa.evaluate(() => JSON.parse(localStorage.getItem('beetale_save_v1')));
check(saved && saved.zone === 'hive_village' && saved.route === 'pacifist' && saved.flags.tutorial_done === true, '마을 황금 꽃 저장 (구역·루트·플래그 포함)');
await A.skipDialogue();

// 마을 → 바깥 회랑
await pa.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'vigilance_hall'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(420); await pa.keyboard.up('ArrowRight'); await sleep(150);
check((await A.st()).zone === 'vigilance_hall', '걸어서 출구: 고요한 지하 마을 → 바깥 회랑');
await pa.evaluate(() => { __beetale.zoneBannerT = 0; __beetale.encMeter.grace = 99999; });
await pa.screenshot({ path: `${OUT}/A03-vigilance.png` });
await pa.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.type === 'statue'); __beetale.player.x = o.x; __beetale.player.y = o.y + 16; __beetale.player.dir = 'up'; });
await A.press('z', 150);
check(!!(await A.st()).dlg, '조각상 조사'); await A.skipDialogue();
// 잠긴 출구 확인: defender_done 전에는 통과 불가
await pa.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'throne'); __beetale.roamers = []; __beetale.player.x = ex.x + 6; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await sleep(160);
check((await A.st()).zone === 'vigilance_hall', '대방어 격파/자비 전에는 마지막 복도 출구로 못 감');

// 대방어 트리거
await pa.evaluate(() => { const t = __beetale.zone.objects.find((o) => o.id === 'defender_gate'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = t.x - 16; __beetale.player.y = t.y + t.h / 2; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(260); await pa.keyboard.up('ArrowRight'); await sleep(140);
let cur = await A.st();
check(cur.dlg && cur.dlg.speaker === '대방어' && cur.dlg.lines.join('') === '뭘봐', '대방어 등장 대사 "뭘봐"');
await pa.screenshot({ path: `${OUT}/A04-defender-bubwo.png` });
await A.skipDialogue(); await sleep(250);
cur = await A.st();
check(cur.mode === 'battle' && cur.b.enemyId === 'defender', '대방어 대화 후 전투 시작');
check(await pa.evaluate(() => __beetale.audio.playingTrack === 'boss_defender'), '대방어 전용 BGM(boss_defender) 재생');
await sleep(200);
await pa.screenshot({ path: `${OUT}/A05-defender-battle.png` });
await A.skipMsgs(['menu']);
await A.doAct(0); // 인사
await pa.screenshot({ path: `${OUT}/A06-defender-dodge.png` });
await A.doAct(1); // 비늘 칭찬
await A.doAct(2); // 노래
check((await A.st()).b && (await A.st()).b.spareable === true, '대방어: 인사+칭찬+노래 → 자비 가능');
await pa.screenshot({ path: `${OUT}/A07-defender-spareable.png` });
await pa.evaluate(() => { __beetale.battle.cmdIdx = 3; });
await A.press('z', 120); await A.press('z', 140);
check(await pa.evaluate(() => __beetale.battle && __beetale.battle.result === 'spare'), '대방어: SPARE 선택');
await A.skipMsgs(['done']);
await sleep(250);
check((await A.st()).mode === 'overworld' && await pa.evaluate(() => __beetale.state.flags.defender_done === true && __beetale.state.flags.defender_spared === true), '대방어 자비 → defender_done/spared');
const defDlg = await pa.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(defDlg.includes('고마워'), '대방어 자비 후 대사에 "고마워"');
await A.skipDialogue(); await sleep(100);
await pa.evaluate(() => { const t = __beetale.zone.objects.find((o) => o.id === 'defender_gate'); __beetale.player.x = t.x + t.w + 10; __beetale.player.y = t.y + t.h / 2; }); await sleep(200);
check((await A.st()).mode === 'overworld' && !(await A.st()).dlg, '대방어 트리거는 한 번만 발동');

// 마지막 복도로
await pa.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'throne'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await pa.keyboard.down('ArrowRight'); await sleep(520); await pa.keyboard.up('ArrowRight'); await sleep(160);
check((await A.st()).zone === 'throne', '대방어 자비 후 → 마지막 복도 진입');
await pa.evaluate(() => { __beetale.zoneBannerT = 0; });
await pa.screenshot({ path: `${OUT}/A08-last-corridor.png` });

// Bee: 등장 대화(빨간 인간) → 전투
await talkTo(A, 'final');
await sleep(100);
cur = await A.st();
check(cur.dlg && cur.dlg.speaker === 'Bee' && cur.dlg.lines[0].includes('[r]인간[/r]'), 'Bee 등장 대화: 마지막 "인간" 빨간 강조 마크업');
await pa.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } });
await sleep(120);
const redDlg = await pa.evaluate(() => {
  const cv = document.getElementById('game'); const g = cv.getContext('2d'); const k = cv.width / 320;
  const img = g.getImageData(Math.floor(26 * k), Math.floor(168 * k), Math.floor(268 * k), Math.floor(44 * k)).data;
  let red = 0; for (let i = 0; i < img.length; i += 4) if (img[i] > 170 && img[i + 1] < 110 && img[i + 2] < 110) red++;
  return red;
});
check(redDlg > 20, `Bee 등장 대화에 빨간 "인간" 렌더 (red 픽셀 ${redDlg})`);
await pa.screenshot({ path: `${OUT}/A09-bee-dialogue-red.png` });
await A.skipDialogue(); await sleep(250);
cur = await A.st();
check(cur.mode === 'battle' && cur.b.enemyId === 'bee_final', 'Bee 대화 → 불살 최종 보스전 시작');
await sleep(200);
await pa.screenshot({ path: `${OUT}/A10-bee-intro.png` });
const beeIntro = await pa.evaluate(() => __beetale.battle.msgs[0]);
check(beeIntro.includes('[r]인간[/r]'), 'Bee 전투 등장 메시지에 빨간 인간 마크업');
await A.skipMsgs(['menu']);
// Bee 는 죽일 수 없음
const hpBefore = (await A.st()).b.hp;
await pa.evaluate(() => { __beetale.battle.cmdIdx = 0; });
await A.press('z', 100);
await pa.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; });
await A.press('z', 100);
// FIGHT 연출(0.95s) 후 결과 메시지가 뜨는 동안 문구 확인
let afterFightMsg = '';
for (let i = 0; i < 40; i++) {
  await sleep(80);
  const info = await pa.evaluate(() => __beetale.battle ? { phase: __beetale.battle.phase, msg: __beetale.battle.msgs.join(' ') } : null);
  if (info && info.phase === 'msg') { afterFightMsg = info.msg; break; }
}
check(afterFightMsg.includes('통하지 않아요') && afterFightMsg.includes('자비(MERCY)'), 'Bee FIGHT → "공격이 통하지 않아요" + 자비 안내');
await pa.screenshot({ path: `${OUT}/A10b-bee-blocked.png` });
let curAfter = await A.st();
if (curAfter.mode === 'battle' && curAfter.b.phase === 'msg') await A.skipMsgs(['dodge', 'menu', 'done']);
curAfter = await A.st();
if (curAfter.mode === 'battle' && curAfter.b.phase === 'dodge') { await A.passDodge(); await A.skipMsgs(['menu', 'done']); }
check((await A.st()).mode === 'battle' && (await A.st()).b.enemyId === 'bee_final' && (await A.st()).b.hp === hpBefore, 'Bee FIGHT 후에도 HP 불변 · 격파 불가');
check((await A.st()).route === 'pacifist' && await pa.evaluate(() => __beetale.state.flags.route === 'pacifist'), 'Bee FIGHT 후에도 불살모드(pacifist) 유지');
// ?v=4: Bee 자비 해금 — 4종 ACT(대화·진정·존중·칭찬) 누적 6회 이상 + 8턴 이상 버티기
{
  const before = await pa.evaluate(() => { const bt = __beetale.battle; return { spareable: bt.spareable, turn: bt.turn, phase: bt.phase }; });
  check(before.spareable === false && before.turn < 8, `Bee ?v=4: 아직 자비 불가 (turn ${before.turn} / 8턴 필요)`);
  if (before.phase !== 'menu') await A.skipMsgs(['menu', 'dodge']);
  await pa.evaluate(() => { __beetale.battle.phase = 'menu'; __beetale.battle.cmdIdx = 3; });
  await A.press('z', 120);
  check(await pa.evaluate(() => __beetale.battle.subKind === 'mercy' && __beetale.battle.subList[0].disabled === true), 'Bee: 자비 해금 전 MERCY → 자비 주기 비활성');
  await A.press('x', 100);
}
const beeActOrder = ['talk', 'calm', 'respect', 'praise', 'talk', 'calm', 'respect', 'praise'];
let beeGuard = 0;
const beeActedLog = [];
while (beeGuard++ < 16) {
  let sc = await A.st();
  if (!sc.b || sc.mode !== 'battle') break;
  if (sc.b.phase === 'dodge') { await A.passDodge(); continue; }
  if (sc.b.phase !== 'menu') { await A.skipMsgs(['menu', 'dodge', 'done']); continue; }
  if (await pa.evaluate(() => __beetale.battle.spareable)) break;
  const actId = beeActOrder[Math.min(beeActedLog.length, beeActOrder.length - 1)];
  const idx = await pa.evaluate((id) => __beetale.battle.enemy.acts.findIndex((a) => a.id === id), actId);
  await pa.evaluate(() => { __beetale.battle.cmdIdx = 1; });
  await A.press('z', 100);
  for (let i = 0; i < idx; i++) await A.press('ArrowDown', 55);
  await A.press('z', 100);
  beeActedLog.push(actId);
  await A.skipMsgs(['menu', 'dodge', 'done']);
  sc = await A.st();
  if (sc.b && sc.b.phase === 'dodge') {
    if (beeActedLog.length === 4) {
      const mid = await pa.evaluate(() => { const bt = __beetale.battle; return { spareable: bt.spareable, turn: bt.turn, acts: Object.values(bt.acted).reduce((s, n) => s + n, 0) }; });
      check(mid.spareable === false && mid.acts === 4, `Bee: ACT 4종 한 바퀴(누적 ${mid.acts}회·${mid.turn}턴) → 아직 자비 불가`);
    }
    await A.passDodge();
  }
  await A.skipMsgs(['menu', 'done']);
}
const beeMercyState = await pa.evaluate(() => { const bt = __beetale.battle; return bt ? { spareable: bt.spareable, turn: bt.turn, acts: Object.values(bt.acted).reduce((s, n) => s + n, 0) } : null; });
check(!!beeMercyState && beeMercyState.spareable === true && beeMercyState.turn >= 8 && beeMercyState.acts >= 6, `Bee: 4종 ACT + 누적 ${beeMercyState && beeMercyState.acts}회 + ${beeMercyState && beeMercyState.turn}턴 버티기 → 자비 해금`);
await sleep(150);
await pa.screenshot({ path: `${OUT}/A10c-bee-spareable.png` });
if ((await A.st()).b && (await A.st()).b.phase !== 'menu') await A.skipMsgs(['menu', 'dodge']);
// 자비 → 승리
await pa.evaluate(() => { __beetale.battle.phase = 'menu'; __beetale.battle.cmdIdx = 3; });
await A.press('z', 120); await A.press('z', 140);
check(await pa.evaluate(() => __beetale.battle && __beetale.battle.result === 'spare'), 'Bee: MERCY → 자비 주기 → spare');
const beeSpareMsg = await pa.evaluate(() => __beetale.battle.msgs.join(''));
check(beeSpareMsg === '인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라', 'Bee 자비 대사 원문 그대로');
await pa.evaluate(() => { const bt = __beetale.battle; bt.msgDone = true; __beetale.battleShown = 99; });
await sleep(120);
await pa.screenshot({ path: `${OUT}/A11-bee-spare-text.png` });
await A.skipMsgs(['done']);
await sleep(350);
cur = await A.st();
check(cur.mode === 'ending' && cur.ending.type === 'pacifist' && cur.ending.title.includes('불살모드'), 'Bee 자비 → 불살모드 엔딩');
check(await pa.evaluate(() => __beetale.audio.playingTrack === 'victory' && __beetale.state.flags.bee_spared === true && __beetale.state.flags.final_done === true), '불살 엔딩 BGM(victory) + bee_spared/final_done 플래그');
const savedEnd = await pa.evaluate(() => JSON.parse(localStorage.getItem('beetale_save_v1')));
check(savedEnd.zone === 'throne' && savedEnd.route === 'pacifist' && savedEnd.flags.bee_spared === true, '불살 엔딩 자동 저장 (알현실/불살/bee_spared)');
await sleep(600);
await pa.screenshot({ path: `${OUT}/A12-ending-pacifist.png` });
for (let i = 0; i < 40; i++) { const e = await pa.evaluate(() => __beetale.ending ? { ph: __beetale.ending.phase, cs: __beetale.ending.creditShown, cl: __beetale.ending.credits.length, mode: __beetale.mode } : null); if (!e || e.mode === 'title') break; if (e.ph === 'lines') await pa.evaluate(() => { const en = __beetale.ending; if (en) { en.shown = 999; en.done = true; } }); else if (e.ph === 'credits') await pa.evaluate(() => { const en = __beetale.ending; if (en) en.creditShown = en.credits.length; }); await A.press('z', 70); }
await sleep(150);
check((await A.st()).mode === 'title', '불살 엔딩 → 크레딧 → 타이틀 복귀');
check(await pa.evaluate(() => __beetale.ui.titleItems.some((it) => it.label === '이어하기' && !it.disabled)), '타이틀: 이어하기 활성');

// 이어하기 → 불살 엔딩 후 세계
await pa.evaluate(() => { __beetale.continueGame(); });
await sleep(200);
cur = await A.st();
check(cur.mode === 'overworld' && cur.zone === 'throne' && cur.route === 'pacifist' && await pa.evaluate(() => __beetale.state.flags.final_done === true), '이어하기 → 마지막 복도(불살 엔딩 후 상태)');
await pa.screenshot({ path: `${OUT}/A13-postgame-corridor.png` });
// 마을 콩이/날개/딱순 대사가 불살 결말 반영
await pa.evaluate(() => __beetale.debugTeleport('hive_village', 24, 240, 'down'));
await sleep(120);
await talkTo(A, 'kongi');
const kongiPost = await pa.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(kongiPost.includes('Bee'), '불살 결말 후 콩이 대사가 Bee 언급'); await A.skipDialogue();

// 게임오버 → 다시 도전
await pa.evaluate(() => { __beetale.startBattle('frog', { seed: 901 }); });
await sleep(180);
await A.skipMsgs(['dodge', 'menu']);
let ph = await pa.evaluate(() => __beetale.battle ? __beetale.battle.phase : null);
if (ph !== 'dodge') {
  await pa.evaluate(() => { __beetale.battle.cmdIdx = 1; });
  await A.press('z', 100); await A.press('z', 100);
  await A.skipMsgs(['dodge', 'done']);
}
await pa.evaluate(() => { const bt = __beetale.battle; bt.player.hp = 1; bt.dodge.invuln = 0; bt.dodge.bullets.push({ kind: 'circle', x: bt.dodge.x, y: bt.dodge.y, vx: 0, vy: 0, r: 6 }); });
await pa.evaluate(() => { const bt = __beetale.battle; if (bt && !bt.dodge) bt.dodge = null; });
// localStorage 의 마지막 저장(불살 엔딩 자동 저장: 마지막 복도) 확인
const lastSave = await pa.evaluate(() => JSON.parse(localStorage.getItem('beetale_save_v1')));
check(lastSave.zone === 'throne' && lastSave.flags.bee_spared === true && lastSave.flags.final_done === true, '마지막 저장 = 불살 엔딩 자동 저장(마지막 복도)');
await sleep(500);
check((await A.st()).mode === 'gameover', 'HP 0 → 게임오버');
await sleep(900);
await pa.screenshot({ path: `${OUT}/A14-gameover.png` });
await A.press('z', 250); await sleep(200);
cur = await A.st();
check(cur.mode === 'overworld' && cur.zone === 'throne' && await pa.evaluate(() => __beetale.state.hp === __beetale.state.maxHp && __beetale.state.flags.bee_spared === true), '게임오버 → 다시 도전 → 마지막 저장(불살 엔딩 후 마지막 복도) 부활 HP 가득');
check(A.errs.length === 0, `[A] 콘솔/페이지 오류 0건 (${A.errs.length})`);
await A.ctx.close();

// ════════════════════════════════════════════════════════════
console.log('\n════════ PASS B — 몰살모드(격파) 루트 ════════');
const B = await makePage('B');
const pb = B.page;
await pb.mouse.click(4, 4); await sleep(250);
await B.newGame();
// 간고등어 FIGHT → 몰살모드
await pb.evaluate(() => { __beetale.player.x = 204; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
await pb.keyboard.down('ArrowRight'); await sleep(320); await pb.keyboard.up('ArrowRight'); await sleep(220);
check((await B.st()).mode === 'battle' && (await B.st()).b.enemyId === 'tutorial_fish', '몰살 루트: 간고등어 튜토리얼 시작');
await B.skipMsgs(['menu']);
await pb.evaluate(() => { __beetale.battle.cmdIdx = 0; });
await B.press('z', 100);
await pb.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; });
await B.press('z', 100);
await sleep(100);
check((await B.st()).route === null, '튜토리얼 FIGHT 연출 중에는 아직 루트 미정 (결과로만 확정)');
await sleep(900);
await pb.screenshot({ path: `${OUT}/B01-tutorial-fight.png` });
await B.skipMsgs(['done', 'menu']);
cur = await B.st();
check(cur.mode === 'overworld' || cur.b, '간고등어 FIGHT 처리');
for (let i = 0; i < 14; i++) { if ((await B.st()).mode === 'overworld') break; await pb.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await B.press('z', 80); }
await sleep(150);
cur = await B.st();
const routeDlgB = await pb.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(cur.mode === 'overworld' && cur.route === 'genocide' && await pb.evaluate(() => __beetale.state.flags.route === 'genocide'), '튜토리얼에서 간고등어 FIGHT 처치 → 몰살모드 확정');
check(cur.mode === 'overworld' && cur.route === 'genocide' && routeDlgB.includes('몰살모드'), '간고등어 격파 → 몰살모드 확정 안내');
check(await pb.evaluate(() => __beetale.state.exp === 5 && __beetale.state.gold === 5), '간고등어 격파 보상 EXP 5 / G 5');
await B.skipDialogue();
await sleep(150);
await pb.screenshot({ path: `${OUT}/B02-hud-molssal.png` });

// 바깥 회랑 → 대방어 격파
await pb.evaluate(() => { __beetale.debugTeleport('vigilance_hall', 24, 240, 'right'); const t = __beetale.zone.objects.find((o) => o.id === 'defender_gate'); __beetale.roamers = []; __beetale.player.x = t.x - 16; __beetale.player.y = t.y + t.h / 2; __beetale.player.dir = 'right'; });
await sleep(100);
await pb.keyboard.down('ArrowRight'); await sleep(260); await pb.keyboard.up('ArrowRight'); await sleep(140);
cur = await B.st();
check(cur.dlg && cur.dlg.lines.join('') === '뭘봐', '몰살 루트: 대방어 "뭘봐"');
await B.skipDialogue(); await sleep(220);
check((await B.st()).mode === 'battle' && (await B.st()).b.enemyId === 'defender', '대방어 전투 시작 (몰살)');
let sawDefKill = false;
for (let i = 0; i < 40; i++) {
  const c2 = await B.st();
  if (c2.mode !== 'battle') break;
  if (c2.b.phase === 'msg') {
    if (await pb.evaluate(() => __beetale.battle.msgs.join(' ').includes('가라앉았'))) sawDefKill = true;
    await B.skipMsgs(['menu', 'dodge', 'done']);
  } else if (c2.b.phase === 'menu') { await pb.evaluate(() => { __beetale.battle.cmdIdx = 0; }); await B.press('z', 80); }
  else if (c2.b.phase === 'aim') { await pb.evaluate(() => { const bt = __beetale.battle; if (bt && bt.aim) bt.aim.pos = 0.5; }); await B.press('z', 80); }
  else if (c2.b.phase === 'fight_fx') await sleep(1000);
  else if (c2.b.phase === 'dodge') { await B.passDodge(); await sleep(120); }
  else await sleep(100);
}
check(sawDefKill, '대방어 격파 대사 출력');
await sleep(120);
check((await B.st()).mode === 'overworld' && await pb.evaluate(() => __beetale.state.flags.defender_done === true && __beetale.state.flags.defender_killed === true), '대방어 격파 → defender_done/killed');
const defKillDlg = await pb.evaluate(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
check(defKillDlg.includes('마지막 복도'), '대방어 격파 후 마지막 복도 안내');
await B.skipDialogue();
const lvAfterDef = await pb.evaluate(() => ({ lv: __beetale.state.lv, exp: __beetale.state.exp }));
check(lvAfterDef.lv === 4 && lvAfterDef.exp === 85, `간고등어+대방어 격파 후 LV ${lvAfterDef.lv} · EXP ${lvAfterDef.exp} (누적 85 → LV4)`);

// 마지막 복도 → 사용자
await pb.evaluate(() => { const ex = __beetale.zone.objects.find((o) => o.type === 'exit' && o.to === 'throne'); __beetale.encMeter.grace = 99999; __beetale.roamers = []; __beetale.player.x = ex.x - 26; __beetale.player.y = ex.y + 8; __beetale.player.dir = 'right'; });
await pb.keyboard.down('ArrowRight'); await sleep(520); await pb.keyboard.up('ArrowRight'); await sleep(160);
check((await B.st()).zone === 'throne', '몰살 루트: 마지막 복도 진입');
await pb.evaluate(() => { __beetale.zoneBannerT = 0; });
await pb.screenshot({ path: `${OUT}/B03-last-corridor-user.png` });
await talkTo(B, 'final'); await sleep(100);
cur = await B.st();
check(cur.dlg && cur.dlg.speaker === '간고등어,대방어 사용자', '몰살 최종 보스 등장 대화: 간고등어,대방어 사용자');
await pb.screenshot({ path: `${OUT}/B04-user-dialogue.png` });
await B.skipDialogue(); await sleep(250);
cur = await B.st();
check(cur.mode === 'battle' && cur.b.enemyId === 'user', '사용자 대화 → 몰살 최종 보스전 시작');
await sleep(200);
await pb.screenshot({ path: `${OUT}/B05-user-battle.png` });
await B.skipMsgs(['menu']);
check((await B.st()).b.spareable === false, '사용자: 자비 불가');
const sawUserKill = await killWithFights(B, 60);
await sleep(300);
cur = await B.st();
check(sawUserKill, '사용자 처치 대사("…모두 미안해…") 출력');
check(cur.mode === 'ending' && cur.ending.type === 'genocide' && cur.ending.title.includes('몰살모드'), '사용자 격파 → 몰살모드 엔딩');
check(await pb.evaluate(() => __beetale.audio.playingTrack === 'gameover' && __beetale.state.flags.user_killed === true && __beetale.state.flags.final_done === true), '몰살 엔딩 BGM(gameover) + user_killed/final_done');
const endStateB = await pb.evaluate(() => ({ lv: __beetale.state.lv, exp: __beetale.state.exp, route: __beetale.state.route }));
check(endStateB.lv >= 6 && endStateB.exp >= 335 && endStateB.route === 'genocide', `몰살 엔딩 스탯: LV ${endStateB.lv} · EXP ${endStateB.exp} · route ${endStateB.route}`);
await sleep(600);
await pb.screenshot({ path: `${OUT}/B06-ending-genocide.png` });
for (let i = 0; i < 40; i++) { const e = await pb.evaluate(() => __beetale.ending ? { ph: __beetale.ending.phase, mode: __beetale.mode } : null); if (!e || e.mode === 'title') break; if (e.ph === 'lines') await pb.evaluate(() => { const en = __beetale.ending; if (en) { en.shown = 999; en.done = true; } }); else if (e.ph === 'credits') await pb.evaluate(() => { const en = __beetale.ending; if (en) en.creditShown = en.credits.length; }); await B.press('z', 70); }
await sleep(150);
check((await B.st()).mode === 'title', '몰살 엔딩 → 크레딧 → 타이틀');
check(B.errs.length === 0, `[B] 콘솔/페이지 오류 0건 (${B.errs.length})`);
await B.ctx.close();

await b.close();
console.log(fail ? `\nSTORY QA FAIL ${fail}` : '\nSTORY QA ALL PASS');
process.exit(fail ? 1 : 0);
