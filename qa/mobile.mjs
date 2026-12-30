// Bee-tale 모바일/아이패드 QA — 레이아웃(겹침·잘림 없음) · 오프닝 · 가상 D-Pad/Z/X/메뉴 터치 조작 · 간고등어 튜토리얼 · 루트 · 투터치 줌 방지
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=1`;
const OUT = '/workspace/render-local/beetale-mobile';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const UA_IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

function rects(p) {
  return p.evaluate(() => {
    const R = (sel) => {
      const el = document.querySelector(sel); if (!el) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0) return null;
      return { l: r.left, t: r.top, r: r.right, bo: r.bottom, w: r.width, h: r.height };
    };
    const btns = {};
    for (const id of ['dpad-up', 'dpad-down', 'dpad-left', 'dpad-right', 'btn-z', 'btn-x', 'btn-menu']) btns[id] = R('#' + id);
    return {
      vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      canvas: R('#game'), dpad: R('#dpad'), actions: R('#actions'), btns,
      touchClass: document.body.classList.contains('touch'), portrait: document.body.classList.contains('portrait'),
      touchDisplay: getComputedStyle(document.getElementById('touch')).display,
    };
  });
}
const overlap = (a, b2) => a && b2 && a.l < b2.r && a.r > b2.l && a.t < b2.bo && a.bo > b2.t;
const inside = (a, vw, vh) => a && a.l >= -0.5 && a.t >= -0.5 && a.r <= vw + 0.5 && a.bo <= vh + 0.5;

async function runDevice(name, viewport, ua, scale) {
  console.log(`\n════ ${name} (${viewport.width}×${viewport.height}) ════`);
  const ctx = await b.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: scale, userAgent: ua });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { errs.push(e.message); console.log(name, 'PAGEERROR', e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log(name, 'CONSOLE', m.text().slice(0, 160)); } });
  await p.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
  await sleep(350);
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] });
  const tapAt = async (x, y) => { await touch('touchStart', x, y); await sleep(55); await touch('touchEnd', x, y); await sleep(90); };
  const center = async (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  const skipDlg = async () => {
    for (let i = 0; i < 30; i++) {
      if (await p.evaluate(() => !__beetale.dialogue)) break;
      await p.evaluate(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } });
      await p.evaluate(() => { __beetale.input.edges.push('confirm'); });
      await sleep(60);
    }
  };
  const skipBattle = async (stop = ['menu', 'dodge', 'done']) => {
    for (let i = 0; i < 40; i++) {
      const cur = await p.evaluate(() => __beetale.battle ? { phase: __beetale.battle.phase, mode: __beetale.mode } : null);
      if (!cur || cur.mode !== 'battle') return;
      if (stop.includes(cur.phase)) return;
      if (cur.phase === 'msg') await p.evaluate(() => { __beetale.battle.msgDone = true; __beetale.input.edges.push('confirm'); });
      else if (cur.phase === 'fight_fx') await sleep(1000);
      else if (cur.phase === 'sub') await p.evaluate(() => { __beetale.input.edges.push('cancel'); });
      await sleep(80);
    }
  };

  // 1) 레이아웃
  let r = await rects(p);
  check(r.touchClass && r.touchDisplay !== 'none', `${name}: 터치 기기 감지 → 가상 버튼 표시`);
  check(r.portrait === (viewport.height >= viewport.width), `${name}: 세로/가로 클래스 (${r.portrait ? 'portrait' : 'landscape'})`);
  check(!!r.canvas && Math.abs(r.canvas.w / r.canvas.h - 4 / 3) < 0.02, `${name}: 캔버스 4:3 비율 (${r.canvas.w.toFixed(0)}×${r.canvas.h.toFixed(0)})`);
  check(inside(r.canvas, r.vw, r.vh) && inside(r.dpad, r.vw, r.vh) && inside(r.actions, r.vw, r.vh), `${name}: 캔버스·버튼 모두 화면 안 (잘림 없음)`);
  check(!overlap(r.canvas, r.dpad) && !overlap(r.canvas, r.actions) && !overlap(r.dpad, r.actions), `${name}: 캔버스·D-Pad·액션 버튼 서로 겹침 없음`);
  check(r.sw <= r.vw + 1 && r.sh <= r.vh + 1, `${name}: 가로/세로 스크롤 없음`);
  check(r.btns['btn-z'] && r.btns['btn-z'].w >= 56 && r.btns['btn-z'].h >= 56, `${name}: Z 버튼 크기 ${r.btns['btn-z'].w.toFixed(0)}px`);
  check(['dpad-up', 'dpad-down', 'dpad-left', 'dpad-right'].every((k) => r.btns[k] && r.btns[k].w >= 40 && r.btns[k].h >= 40), `${name}: D-Pad 버튼 40px 이상`);
  check(await p.evaluate(() => getComputedStyle(document.documentElement).touchAction === 'none' && getComputedStyle(document.getElementById('game')).touchAction === 'none'), `${name}: touch-action none`);
  await p.screenshot({ path: `${OUT}/${name}-01-title.png` });

  const zc = await center('#btn-z');
  const xc = await center('#btn-x');
  const mc = await center('#btn-menu');
  const rc = await center('#dpad-right');
  const uc = await center('#dpad-up');
  const lc = await center('#dpad-left');
  const dc = await center('#dpad-down');

  // 2) 타이틀 → Z → 오프닝 → 오버월드
  for (let i = 0; i < 3; i++) { await tapAt(zc.x, zc.y); await sleep(120); if (await p.evaluate(() => __beetale.mode !== 'title')) break; }
  check(await p.evaluate(() => __beetale.mode === 'intro'), `${name}: Z 버튼 탭 → 오프닝 컷신`);
  await sleep(300);
  await p.screenshot({ path: `${OUT}/${name}-02-opening.png` });
  for (let i = 0; i < 20; i++) {
    if (await p.evaluate(() => __beetale.mode === 'overworld')) break;
    await p.evaluate(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.mode === 'overworld' && __beetale.state.zone === 'flower_field'), `${name}: 오프닝 → 시작의 꽃밭`);
  await sleep(1100);
  await p.screenshot({ path: `${OUT}/${name}-03-overworld.png` });

  // 3) D-Pad 이동
  const x0 = await p.evaluate(() => __beetale.player.x);
  await touch('touchStart', rc.x, rc.y); await sleep(500); await touch('touchEnd', rc.x, rc.y);
  await sleep(100);
  const x1 = await p.evaluate(() => __beetale.player.x);
  check(x1 > x0 + 20, `${name}: D-Pad ▶ 유지 → 오른쪽 이동 (${x0.toFixed(1)} → ${x1.toFixed(1)})`);
  await p.evaluate(() => { __beetale.player.x = 104; __beetale.player.y = 123; });
  await touch('touchStart', uc.x, uc.y); await sleep(350); await touch('touchEnd', uc.x, uc.y);
  await sleep(80);
  const y1 = await p.evaluate(() => __beetale.player.y);
  check(y1 < 123 - 10, `${name}: D-Pad ▲ 유지 → 위로 이동 (y 123 → ${y1.toFixed(1)})`);

  // 4) NPC 대화 (Z 버튼)
  await p.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.id === 'arom'); __beetale.player.x = o.x; __beetale.player.y = o.y + 16; __beetale.player.dir = 'up'; });
  await sleep(80);
  await tapAt(zc.x, zc.y); await sleep(180);
  check(await p.evaluate(() => !!__beetale.dialogue), `${name}: Z 버튼 → NPC 대화 시작`);
  await p.screenshot({ path: `${OUT}/${name}-04-dialogue.png` });
  await skipDlg();
  check(await p.evaluate(() => (__beetale.state.items.honeybread || 0) === 2), `${name}: 대화 완료 → 꿀빵 2개 획득`);

  // 5) 메뉴 버튼 → 일시정지 → X 닫기
  await tapAt(mc.x, mc.y); await sleep(160);
  check(await p.evaluate(() => __beetale.mode === 'menu'), `${name}: 메뉴 버튼 → 일시정지 메뉴`);
  await p.screenshot({ path: `${OUT}/${name}-05-menu.png` });
  await tapAt(xc.x, xc.y); await sleep(160);
  check(await p.evaluate(() => __beetale.mode === 'overworld'), `${name}: X 버튼 → 메뉴 닫기`);

  // 6) 간고등어 튜토리얼: D-Pad 로 걸어 들어가 발동
  await p.evaluate(() => { __beetale.player.x = 202; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
  await touch('touchStart', rc.x, rc.y); await sleep(340); await touch('touchEnd', rc.x, rc.y);
  await sleep(250);
  check(await p.evaluate(() => __beetale.mode === 'battle' && __beetale.battle.enemyId === 'tutorial_fish'), `${name}: 꽃밭 트리거 → 간고등어 튜토리얼 전투`);
  await sleep(300);
  await p.screenshot({ path: `${OUT}/${name}-06-tutorial-intro.png` });
  // Z 버튼으로 안내 넘기기
  for (let i = 0; i < 24; i++) {
    if (await p.evaluate(() => __beetale.battle && __beetale.battle.phase === 'menu')) break;
    await p.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.battle.phase === 'menu'), `${name}: Z 버튼으로 안내 넘기기 → 전투 메뉴`);
  // D-Pad ▶ → ACT → Z → 대화하기(0) → Z
  await tapAt(rc.x, rc.y); await sleep(100);
  check(await p.evaluate(() => __beetale.battle.cmdIdx === 1), `${name}: D-Pad ▶ 로 커맨드 이동 (ACT)`);
  await tapAt(zc.x, zc.y); await sleep(140);
  check(await p.evaluate(() => __beetale.battle.phase === 'sub' && __beetale.battle.subKind === 'act'), `${name}: Z 로 ACT 서브메뉴`);
  await tapAt(zc.x, zc.y); await sleep(140);
  check(await p.evaluate(() => __beetale.battle.acted.talk === 1), `${name}: ACT 대화하기 실행`);
  await skipBattle(['dodge', 'menu', 'done']);
  // 대화 메시지 → 적 턴 → 탄막
  for (let i = 0; i < 20; i++) {
    const ph = await p.evaluate(() => __beetale.battle ? __beetale.battle.phase : null);
    if (ph === 'dodge' || !ph) break;
    await p.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.battle && __beetale.battle.phase === 'dodge'), `${name}: 터치로 적 턴 → 탄막 돌입`);
  await sleep(250);
  await p.screenshot({ path: `${OUT}/${name}-07-dodge.png` });
  const hx0 = await p.evaluate(() => __beetale.battle.dodge.x);
  await touch('touchStart', lc.x, lc.y); await sleep(380); await touch('touchEnd', lc.x, lc.y);
  const hx1 = await p.evaluate(() => __beetale.battle && __beetale.battle.dodge ? __beetale.battle.dodge.x : -1);
  check(hx1 < hx0 - 10 || hx1 === -1, `${name}: 탄막 중 D-Pad◀ 로 하트 이동 (${hx0.toFixed(1)} → ${hx1.toFixed(1)})`);
  await p.waitForFunction(() => __beetale.battle && (__beetale.battle.phase === 'menu' || __beetale.battle.phase === 'done'), null, { timeout: 15000 });
  check(await p.evaluate(() => __beetale.battle.phase === 'menu'), `${name}: 탄막 종료 → 메뉴`);
  // ITEM→MERCY 이동 후 자비 주기
  await p.evaluate(() => { __beetale.battle.cmdIdx = 2; if (__beetale.battle.player.hp < 4) __beetale.battle.player.hp = 4; });
  await tapAt(rc.x, rc.y); await sleep(110);
  check(await p.evaluate(() => __beetale.battle.cmdIdx === 3), `${name}: 커맨드 MERCY 이동`);
  await tapAt(zc.x, zc.y); await sleep(150);
  await p.screenshot({ path: `${OUT}/${name}-08-mercy.png` });
  await tapAt(zc.x, zc.y); await sleep(180);
  check(await p.evaluate(() => __beetale.battle && __beetale.battle.result === 'spare'), `${name}: MERCY → 자비 주기 → spare`);
  await skipBattle(['done']);
  for (let i = 0; i < 12; i++) {
    if (await p.evaluate(() => __beetale.mode === 'overworld')) break;
    await p.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.mode === 'overworld' && __beetale.state.route === 'pacifist'), `${name}: 자비 승리 → 불살모드 확정`);
  await p.screenshot({ path: `${OUT}/${name}-09-route-dialogue.png` });
  await skipDlg();
  await sleep(150);
  await p.screenshot({ path: `${OUT}/${name}-10-hud-badge.png` });

  // 7) 투터치 줌 방지
  const zoom = await p.evaluate(() => {
    const g1 = new Event('gesturestart', { cancelable: true, bubbles: true });
    document.documentElement.dispatchEvent(g1);
    const dc2 = new MouseEvent('dblclick', { cancelable: true, bubbles: true });
    document.documentElement.dispatchEvent(dc2);
    const meta = document.querySelector('meta[name=viewport]').content;
    return { guard: !!__beetale.touchGuard, gesturePrevented: g1.defaultPrevented, dblPrevented: dc2.defaultPrevented, meta, scale: window.visualViewport ? visualViewport.scale : 1 };
  });
  check(zoom.guard && zoom.gesturePrevented && zoom.dblPrevented && /user-scalable=no/.test(zoom.meta), `${name}: 제스처/더블탭 preventDefault + viewport user-scalable=no`);
  const cp = await p.evaluate(() => { const r = document.getElementById('game').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await touch('touchStart', cp.x - 30, cp.y, 1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cp.x - 30, y: cp.y, id: 1 }, { x: cp.x + 30, y: cp.y, id: 2 }] });
  await sleep(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cp.x - 70, y: cp.y, id: 1 }, { x: cp.x + 70, y: cp.y, id: 2 }] });
  await sleep(80);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(160);
  const scaleAfter = await p.evaluate(() => (window.visualViewport ? visualViewport.scale : 1));
  check(Math.abs(scaleAfter - 1) < 0.02, `${name}: 두 손가락 핀치 후에도 배율 1 유지 (${scaleAfter})`);
  await tapAt(cp.x, cp.y); await tapAt(cp.x + 2, cp.y + 2); await sleep(120);
  const scaleAfter2 = await p.evaluate(() => (window.visualViewport ? visualViewport.scale : 1));
  check(Math.abs(scaleAfter2 - 1) < 0.02, `${name}: 빠른 더블탭 후에도 배율 1 유지 (${scaleAfter2})`);

  // 8) 최종 레이아웃 + 오류 0
  r = await rects(p);
  check(!overlap(r.canvas, r.dpad) && !overlap(r.canvas, r.actions), `${name}: 최종 레이아웃 겹침 없음`);
  check(errs.length === 0, `${name}: 콘솔/페이지 오류 0건 (${errs.length})`);
  await ctx.close();
}

await runDevice('iphone-390x844', { width: 390, height: 844 }, UA_IPHONE, 2);
await runDevice('ipad-768x1024', { width: 768, height: 1024 }, UA_IPAD, 1);
await runDevice('ipad-1024x768', { width: 1024, height: 768 }, UA_IPAD, 1);
await runDevice('phone-land-667x375', { width: 667, height: 375 }, UA_IPHONE, 1);
await runDevice('phone-360x640', { width: 360, height: 640 }, UA_IPHONE, 1);

await b.close();
console.log(fail ? `\nMOBILE QA FAIL ${fail}` : '\nMOBILE QA ALL PASS');
process.exit(fail ? 1 : 0);
