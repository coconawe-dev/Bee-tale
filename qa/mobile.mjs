// Bee-tale 모바일/아이패드 QA — 레이아웃 · 가상 아날로그 조이스틱 · Z/X 멀티터치 · 360° 탄막 회피 · 투터치 줌 방지
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=5`;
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
    for (const id of ['btn-z', 'btn-x', 'btn-menu', 'btn-sound']) btns[id] = R('#' + id);
    return {
      vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      canvas: R('#game'), joy: R('#joystick'), base: R('#joy-base'), knob: R('#joy-knob'), actions: R('#actions'), btns,
      touchClass: document.body.classList.contains('touch'), portrait: document.body.classList.contains('portrait'),
      touchDisplay: getComputedStyle(document.getElementById('touch')).display,
      soundText: document.getElementById('btn-sound') ? document.getElementById('btn-sound').textContent : '',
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
  const touch = (type, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] });
  const touchMulti = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const tapAt = async (x, y) => { await touch('touchStart', x, y); await sleep(55); await touch('touchEnd', x, y); await sleep(90); };
  const center = async (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  const jc = await center('#joy-base');
  // 조이스틱 드래그: 베이스 중심에서 (dx,dy) 만큼 떨어진 곳까지 밀고 holdMs 유지 후 놓기
  const joyDrag = async (dx, dy, holdMs = 300, steps = 4) => {
    await touch('touchStart', jc.x, jc.y, 1);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', jc.x + (dx * i) / steps, jc.y + (dy * i) / steps, 1); await sleep(18); }
    await sleep(holdMs);
    await touch('touchEnd', jc.x + dx, jc.y + dy, 1);
    await sleep(70);
  };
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
  check(r.touchClass && r.touchDisplay !== 'none', `${name}: 터치 기기 감지 → 가상 조이스틱·버튼 표시`);
  check(r.portrait === (viewport.height >= viewport.width), `${name}: 세로/가로 클래스 (${r.portrait ? 'portrait' : 'landscape'})`);
  check(!!r.canvas && Math.abs(r.canvas.w / r.canvas.h - 4 / 3) < 0.02, `${name}: 캔버스 4:3 비율 (${r.canvas.w.toFixed(0)}×${r.canvas.h.toFixed(0)})`);
  check(!!r.base && r.base.w >= 120 && Math.abs(r.base.w - r.base.h) < 1, `${name}: 조이스틱 원형 베이스 ${r.base.w.toFixed(0)}px`);
  check(!!r.knob && r.knob.w >= 48 && r.knob.w < r.base.w, `${name}: 썸스틱 노브 ${r.knob.w.toFixed(0)}px (베이스 안)`);
  check(inside(r.canvas, r.vw, r.vh) && inside(r.joy, r.vw, r.vh) && inside(r.actions, r.vw, r.vh) && inside(r.btns['btn-sound'], r.vw, r.vh), `${name}: 캔버스·조이스틱·버튼·소리버튼 모두 화면 안 (잘림 없음)`);
  check(!overlap(r.canvas, r.joy) && !overlap(r.canvas, r.actions) && !overlap(r.joy, r.actions) && !overlap(r.actions, r.btns['btn-sound']), `${name}: 캔버스·조이스틱·액션·소리 버튼 서로 겹침 없음`);
  check(r.sw <= r.vw + 1 && r.sh <= r.vh + 1, `${name}: 가로/세로 스크롤 없음`);
  check(r.btns['btn-z'] && r.btns['btn-z'].w >= 56 && r.btns['btn-z'].h >= 56, `${name}: Z 버튼 크기 ${r.btns['btn-z'].w.toFixed(0)}px`);
  check(await p.evaluate(() => getComputedStyle(document.documentElement).touchAction === 'none' && getComputedStyle(document.getElementById('game')).touchAction === 'none' && getComputedStyle(document.getElementById('joy-base')).touchAction === 'none' && getComputedStyle(document.documentElement).overscrollBehavior === 'none'), `${name}: touch-action none · overscroll-behavior none`);
  await p.screenshot({ path: `${OUT}/${name}-01-title.png` });

  const zc = await center('#btn-z');
  const xc = await center('#btn-x');
  const mc = await center('#btn-menu');
  const sc = await center('#btn-sound');

  // 2) 타이틀 → Z → 오프닝 → 오버월드
  for (let i = 0; i < 3; i++) { await tapAt(zc.x, zc.y); await sleep(120); if (await p.evaluate(() => __beetale.mode !== 'title')) break; }
  check(await p.evaluate(() => __beetale.mode === 'intro'), `${name}: Z 버튼 탭 → 오프닝 컷신`);
  await sleep(250);
  await p.screenshot({ path: `${OUT}/${name}-02-opening.png` });
  for (let i = 0; i < 20; i++) {
    if (await p.evaluate(() => __beetale.mode === 'overworld')) break;
    await p.evaluate(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.mode === 'overworld' && __beetale.state.zone === 'flower_field'), `${name}: 오프닝 → 고대 유적의 정원`);
  await sleep(1100);
  await p.screenshot({ path: `${OUT}/${name}-03-overworld.png` });

  // 3) 조이스틱: 오른쪽으로 밀어 이동 + 노브 추적 + 놓으면 중앙 복귀
  let x0 = await p.evaluate(() => __beetale.player.x);
  await touch('touchStart', jc.x, jc.y, 1);
  await touch('touchMove', jc.x + 42, jc.y, 1);
  await sleep(120);
  const joyMid = await p.evaluate(() => ({ active: __beetale.joy.active, dx: __beetale.joy.dx, tr: document.getElementById('joy-knob').style.transform }));
  await sleep(420);
  await touch('touchEnd', jc.x + 42, jc.y, 1);
  await sleep(120);
  const joyEnd = await p.evaluate(() => ({ active: __beetale.joy.active, dx: __beetale.joy.dx, tr: document.getElementById('joy-knob').style.transform }));
  const x1 = await p.evaluate(() => __beetale.player.x);
  check(joyMid.active && joyMid.dx > 0.6 && /translate\((?!0px)/.test(joyMid.tr), `${name}: 조이스틱 ▶ 드래그 → dx ${joyMid.dx.toFixed(2)}, 노브 ${joyMid.tr}`);
  check(!joyEnd.active && joyEnd.dx === 0 && joyEnd.tr === 'translate(0px, 0px)', `${name}: 손 떼면 노브 중앙 복귀`);
  check(x1 > x0 + 20, `${name}: 조이스틱 ▶ 유지 → 오른쪽 이동 (${x0.toFixed(1)} → ${x1.toFixed(1)})`);
  await p.evaluate(() => { __beetale.player.x = 104; __beetale.player.y = 123; });
  // 위로 밀기 (앞으로 이동) — 조이스틱 위 드래그가 스크롤/바운스에 먹히지 않는지
  await joyDrag(0, -42, 360);
  const y1 = await p.evaluate(() => __beetale.player.y);
  check(y1 < 123 - 12, `${name}: 조이스틱 ▲ 유지 → 위로 이동 (y 123 → ${y1.toFixed(1)})`);
  await p.evaluate(() => { __beetale.player.x = 104; __beetale.player.y = 123; __beetale.player.dir = 'down'; });

  // 4) NPC 대화 (Z 버튼)
  await p.evaluate(() => { const o = __beetale.zone.objects.find((o) => o.id === 'arom'); __beetale.player.x = o.x; __beetale.player.y = o.y + 16; __beetale.player.dir = 'up'; });
  await sleep(80);
  await tapAt(zc.x, zc.y); await sleep(180);
  check(await p.evaluate(() => !!__beetale.dialogue), `${name}: Z 버튼 → NPC 대화 시작`);
  await p.screenshot({ path: `${OUT}/${name}-04-dialogue.png` });
  await skipDlg();
  check(await p.evaluate(() => (__beetale.state.items.honeybread || 0) === 2), `${name}: 대화 완료 → 따뜻한 빵 2개 획득`);

  // 5) 메뉴 버튼 → 일시정지 → 조이스틱 아래로 밀어 커서 이동(반복) → X 닫기
  await tapAt(mc.x, mc.y); await sleep(160);
  check(await p.evaluate(() => __beetale.mode === 'menu'), `${name}: 메뉴 버튼 → 일시정지 메뉴`);
  const mIdx0 = await p.evaluate(() => __beetale.ui.menu.idx);
  await joyDrag(0, 42, 900);
  const mIdx1 = await p.evaluate(() => __beetale.ui.menu.idx);
  check(mIdx1 > mIdx0, `${name}: 조이스틱 ▼ 유지 → 메뉴 커서 이동+반복 (${mIdx0} → ${mIdx1})`);
  await p.screenshot({ path: `${OUT}/${name}-05-menu.png` });
  await tapAt(xc.x, xc.y); await sleep(160);
  check(await p.evaluate(() => __beetale.mode === 'overworld'), `${name}: X 버튼 → 메뉴 닫기`);

  // 6) 간고등어 튜토리얼: 조이스틱으로 걸어 들어가 발동
  await p.evaluate(() => { __beetale.player.x = 202; __beetale.player.y = 120; __beetale.player.dir = 'right'; });
  await touch('touchStart', jc.x, jc.y, 1);
  await touch('touchMove', jc.x + 42, jc.y, 1);
  await sleep(380);
  await touch('touchEnd', jc.x + 42, jc.y, 1);
  await sleep(250);
  check(await p.evaluate(() => __beetale.mode === 'battle' && __beetale.battle.enemyId === 'tutorial_fish'), `${name}: 조이스틱으로 꽃밭 트리거 → 간고등어 튜토리얼 전투`);
  await sleep(300);
  await p.screenshot({ path: `${OUT}/${name}-06-tutorial-intro.png` });
  for (let i = 0; i < 24; i++) {
    if (await p.evaluate(() => __beetale.battle && __beetale.battle.phase === 'menu')) break;
    await p.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.battle.phase === 'menu'), `${name}: Z 버튼으로 안내 넘기기 → 전투 메뉴`);
  // 조이스틱 ▶ 플릭 → 커맨드 이동 (ACT)
  await joyDrag(42, 0, 60, 2);
  await sleep(80);
  check(await p.evaluate(() => __beetale.battle.cmdIdx === 1), `${name}: 조이스틱 ▶ 플릭 → 커맨드 ACT 이동`);
  await tapAt(zc.x, zc.y); await sleep(140);
  check(await p.evaluate(() => __beetale.battle.phase === 'sub' && __beetale.battle.subKind === 'act'), `${name}: Z 로 ACT 서브메뉴`);
  await tapAt(zc.x, zc.y); await sleep(140);
  check(await p.evaluate(() => __beetale.battle.acted.talk === 1), `${name}: ACT 대화하기 실행`);
  await skipBattle(['dodge', 'menu', 'done']);
  for (let i = 0; i < 20; i++) {
    const ph = await p.evaluate(() => __beetale.battle ? __beetale.battle.phase : null);
    if (ph === 'dodge' || !ph) break;
    await p.evaluate(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; });
    await tapAt(zc.x, zc.y);
  }
  check(await p.evaluate(() => __beetale.battle && __beetale.battle.phase === 'dodge'), `${name}: 터치로 적 턴 → 탄막 돌입`);
  await sleep(200);
  await p.screenshot({ path: `${OUT}/${name}-07-dodge.png` });
  // 360° 아날로그: 왼쪽 위 대각선으로 밀어 하트가 두 축 모두 정밀 이동
  const h0 = await p.evaluate(() => ({ x: __beetale.battle.dodge.x, y: __beetale.battle.dodge.y, box: __beetale.battle.dodge.box }));
  await touch('touchStart', jc.x, jc.y, 1);
  await touch('touchMove', jc.x - 32, jc.y - 32, 1);
  await sleep(260);
  const hv = await p.evaluate(() => __beetale.battle && __beetale.battle.dodge ? { x: __beetale.battle.dodge.x, y: __beetale.battle.dodge.y, dx: __beetale.joy.dx, dy: __beetale.joy.dy } : null);
  await touch('touchEnd', jc.x - 32, jc.y - 32, 1);
  await sleep(60);
  check(!!hv && hv.x < h0.x - 8 && hv.y < h0.y - 6, `${name}: 탄막 중 조이스틱 ↖ 대각선 → 하트 360° 정밀 이동 (${h0.x.toFixed(1)},${h0.y.toFixed(1)} → ${hv ? hv.x.toFixed(1) + ',' + hv.y.toFixed(1) : '-'})`);
  check(!!hv && Math.abs(Math.abs(hv.dx) - Math.abs(hv.dy)) < 0.25, `${name}: 대각선 아날로그 벡터 (dx ${hv ? hv.dx.toFixed(2) : '-'}, dy ${hv ? hv.dy.toFixed(2) : '-'})`);
  await p.waitForFunction(() => __beetale.battle && (__beetale.battle.phase === 'menu' || __beetale.battle.phase === 'done'), null, { timeout: 15000 });
  check(await p.evaluate(() => __beetale.battle.phase === 'menu'), `${name}: 탄막 종료 → 메뉴`);
  // MERCY → 자비 주기
  await p.evaluate(() => { __beetale.battle.cmdIdx = 2; if (__beetale.battle.player.hp < 4) __beetale.battle.player.hp = 4; });
  await joyDrag(42, 0, 60, 2); await sleep(80);
  check(await p.evaluate(() => __beetale.battle.cmdIdx === 3), `${name}: 조이스틱 플릭으로 커맨드 MERCY 이동`);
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
  await skipDlg();
  await sleep(150);
  await p.screenshot({ path: `${OUT}/${name}-10-hud-badge.png` });

  // 7) 멀티터치: 조이스틱을 누른 채로 다른 손가락으로 Z 탭 → 메뉴(음악) 토글 실행 + 조이스틱은 계속 살아 있음
  await tapAt(mc.x, mc.y); await sleep(160);
  await touch('touchStart', jc.x, jc.y, 1);
  await touch('touchMove', jc.x, jc.y + 40, 1);   // ▼ 엣지 → idx 1 ('음악 끄기')
  await sleep(130);
  const mutedBefore = await p.evaluate(() => __beetale.audio.muted);
  await touchMulti('touchStart', [{ x: jc.x, y: jc.y + 40, id: 1 }, { x: zc.x, y: zc.y, id: 2 }]);
  await sleep(90);
  await touchMulti('touchEnd', [{ x: zc.x, y: zc.y, id: 2 }]); // Z 손가락만 떼기
  await sleep(160);
  const multi = await p.evaluate(() => ({ mode: __beetale.mode, joyActive: __beetale.joy.active, joyDy: __beetale.joy.dy, idx: __beetale.ui.menu ? __beetale.ui.menu.idx : -1, muted: __beetale.audio.muted }));
  check(multi.joyActive === true && multi.joyDy > 0.5, `${name}: Z 를 누르는 동안에도 조이스틱은 계속 잡혀 있음 (멀티터치 pointerId 분리)`);
  check(multi.mode === 'menu' && multi.muted !== mutedBefore, `${name}: 조이스틱을 잡은 채 Z 멀티터치 → 메뉴 '음악' 토글 실행`);
  // 조이스틱 손가락을 떼고 메뉴를 X 로 닫는다
  await touch('touchEnd', []); await sleep(140);
  await tapAt(xc.x, xc.y); await sleep(180);
  check(await p.evaluate(() => __beetale.mode === 'overworld'), `${name}: 멀티터치 후 X → 메뉴 닫기 (오버월드)`);
  // 7b) 조이스틱 ▼ 플릭 2번 → '캐릭터 선택'(idx 2) 이동 → Z → 캐릭터 선택 화면 → X 복귀
  await tapAt(mc.x, mc.y); await sleep(160);
  await joyDrag(0, 42, 60, 2); await sleep(110);
  await joyDrag(0, 42, 60, 2); await sleep(110);
  const idxNow = await p.evaluate(() => __beetale.ui.menu ? __beetale.ui.menu.idx : -1);
  check(idxNow === 2, `${name}: 조이스틱 ▼ 플릭×2 → 메뉴 커서 '캐릭터 선택' (idx ${idxNow})`);
  await tapAt(zc.x, zc.y); await sleep(200);
  const modeAfter = await p.evaluate(() => __beetale.mode);
  check(modeAfter === 'charsel', `${name}: Z → 캐릭터 선택 화면 (${modeAfter})`);
  await p.screenshot({ path: `${OUT}/${name}-11-charsel.png` });
  await tapAt(xc.x, xc.y); await sleep(180);
  check(await p.evaluate(() => __beetale.mode === 'overworld'), `${name}: 캐릭터 선택에서 X → 오버월드 복귀`);

  // 8) 소리 버튼 상태 표시 (탭할 때마다 상태가 뒤집히고 아이콘이 정확히 일치: 🔊 재생 가능 / 🔇 꺼짐)
  const s0 = await p.evaluate(() => ({ t: document.getElementById('btn-sound').textContent, muted: __beetale.audio.muted }));
  await tapAt(sc.x, sc.y); await sleep(170);
  const s1 = await p.evaluate(() => ({ t: document.getElementById('btn-sound').textContent, muted: __beetale.audio.muted }));
  await tapAt(sc.x, sc.y); await sleep(170);
  const s2 = await p.evaluate(() => ({ t: document.getElementById('btn-sound').textContent, muted: __beetale.audio.muted }));
  check(s1.muted === !s0.muted && s1.t === (s1.muted ? '🔇' : '🔊') && s2.muted === s0.muted && s2.t === (s2.muted ? '🔇' : '🔊'), `${name}: 소리 버튼 탭 → 상태 아이콘 정확히 반영 (${s0.t} → ${s1.t} → ${s2.t})`);
  if (s2.muted) { await tapAt(sc.x, sc.y); await sleep(150); }

  // 9) 투터치 줌 방지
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
  await touchMulti('touchStart', [{ x: cp.x - 30, y: cp.y, id: 1 }, { x: cp.x + 30, y: cp.y, id: 2 }]);
  await sleep(60);
  await touchMulti('touchMove', [{ x: cp.x - 70, y: cp.y, id: 1 }, { x: cp.x + 70, y: cp.y, id: 2 }]);
  await sleep(80);
  await touchMulti('touchEnd', []);
  await sleep(160);
  const scaleAfter = await p.evaluate(() => (window.visualViewport ? visualViewport.scale : 1));
  check(Math.abs(scaleAfter - 1) < 0.02, `${name}: 두 손가락 핀치 후에도 배율 1 유지 (${scaleAfter})`);

  // 10) 최종 레이아웃 + 오류 0
  r = await rects(p);
  check(!overlap(r.canvas, r.joy) && !overlap(r.canvas, r.actions) && !overlap(r.joy, r.actions), `${name}: 최종 레이아웃 겹침 없음`);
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
