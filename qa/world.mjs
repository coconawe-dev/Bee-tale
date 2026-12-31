// Bee-tale ?v=5 QA — 확장 맵 5구역 · 몬스터 로머 심볼 · 인카운터 주기 · 출구 왕복 · 보물 상자 · 신규 몬스터 배치
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=5`;
const OUT = '/workspace/render-local/beetale-world';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERR', m.text().slice(0, 200)); } });
const ev = (fn, arg) => page.evaluate(fn, arg);
const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(350);
await page.mouse.click(4, 4); await sleep(200);

// 새 게임 → 오프닝 스킵
await ev(() => __beetale.startNewGame());
for (let i = 0; i < 30; i++) {
  if (await ev(() => __beetale.mode === 'overworld')) break;
  await ev(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } });
  await press('z', 55);
}
await sleep(150);
check(await ev(() => __beetale.mode === 'overworld' && __beetale.state.zone === 'flower_field'), '새 게임 → 고대 유적의 정원');
check(await ev(() => (__beetale.roamers || []).length === 0), '튜토리얼 완료 전 꽃밭에는 몬스터 로머가 나오지 않음 (튜토리얼 흐름 보호)');

// 모듈 검증: 맵 크기 · 조우 풀 분포
const mapInfo = await ev(async () => {
  const m = await import('/src/maps.js?v=5');
  const c = await import('/src/config.js?v=5');
  const out = {};
  for (const id of m.ZONE_IDS) {
    const z = m.ZONES[id];
    const stars = z.rows.join('').split('*').length - 1;
    out[id] = { w: z.rows[0].length, h: z.rows.length, pxW: m.mapWidth(z), pxH: m.mapHeight(z), stars, errors: m.validateMaps().filter((e) => e.startsWith(id)) };
  }
  return { out, ids: m.ZONE_IDS, encounters: c.ZONE_ENCOUNTERS, roamers: c.ROAMER_COUNTS, mobs: c.ALL_MOB_IDS, newMobs: c.NEW_MOB_IDS, safe: c.SAFE_ZONES };
});
const PREV = { flower_field: [20, 15], honey_corridor: [34, 15], hive_village: [24, 15], vigilance_hall: [34, 15], throne: [20, 15] };
const NEW_ZONE_IDS = ['misty_marsh', 'frost_cavern', 'ember_rift', 'star_observatory', 'knight_sanctum'];
const NEW_ZONE_META = {
  misty_marsh: { name: '안개 낀 늪지대', theme: 'marsh', music: 'marsh' },
  frost_cavern: { name: '얼어붙은 얼음 동굴', theme: 'frost', music: 'frost' },
  ember_rift: { name: '타오르는 용암 단층', theme: 'ember', music: 'ember' },
  star_observatory: { name: '별빛 천문대', theme: 'observatory', music: 'observatory' },
  knight_sanctum: { name: '잊혀진 기사 묘지', theme: 'sanctum', music: 'sanctum' },
};
check(mapInfo.ids.length === 10, `맵 10개 구역 로드 (기존 5 + ?v=5 새 맵 5): ${mapInfo.ids.join(', ')}`);
const zoneMeta = await ev(async () => {
  const m = await import('/src/maps.js?v=5');
  const out = {};
  for (const id of m.ZONE_IDS) {
    const z = m.ZONES[id];
    out[id] = { name: z.name, theme: z.theme, music: z.music, exits: z.objects.filter((o) => o.type === 'exit').map((o) => o.to), chests: z.objects.filter((o) => o.type === 'chest').map((o) => ({ id: o.id, item: o.item, gold: o.gold })), saves: z.objects.filter((o) => o.type === 'save').length, signs: z.objects.filter((o) => o.type === 'sign').length, decos: z.objects.filter((o) => o.type === 'deco').length };
  }
  return out;
});
for (const id of mapInfo.ids) {
  const z = mapInfo.out[id];
  check(z.errors.length === 0, `${id}: validateMaps 오류 0건`);
  if (PREV[id]) check(z.w >= PREV[id][0] * 1.8 && z.h >= PREV[id][1] * 1.8, `${id}: 기존 확장 크기 ${z.w}×${z.h}타일 (${z.pxW}×${z.pxH}px) — 이전 ${PREV[id][0]}×${PREV[id][1]}의 ${(z.w / PREV[id][0]).toFixed(1)}×${(z.h / PREV[id][1]).toFixed(1)}배`);
  else check(z.w >= 40 && z.h >= 30 && z.w * z.h >= 48 * 30, `${id}: ?v=5 새 테마 맵 ${z.w}×${z.h}타일 (${z.pxW}×${z.pxH}px) — 최소 40×30~56×30 이상`);
}
for (const id of NEW_ZONE_IDS) {
  const meta = NEW_ZONE_META[id];
  check(zoneMeta[id] && zoneMeta[id].name === meta.name && zoneMeta[id].theme === meta.theme && zoneMeta[id].music === meta.music, `새 맵 ${id}: 「${meta.name}」 · 테마 ${meta.theme} · BGM ${meta.music}`);
  check(mapInfo.out[id].stars >= 250 && mapInfo.roamers[id] >= 6 && !mapInfo.safe.includes(id), `새 맵 ${id}: 서식지 ${mapInfo.out[id].stars}타일 · 로머 ${mapInfo.roamers[id]}마리 (안전 구역 아님)`);
  check(zoneMeta[id].chests.length === 2 && zoneMeta[id].chests.every((c) => c.id && c.item && c.gold > 0), `새 맵 ${id}: 보물 상자 2개 (${zoneMeta[id].chests.map((c) => c.id + ' ' + c.gold + 'G ' + c.item).join(' / ')})`);
  check(zoneMeta[id].saves >= 2 && zoneMeta[id].signs >= 4 && zoneMeta[id].decos >= 10, `새 맵 ${id}: 회복 샘 ${zoneMeta[id].saves}곳 · 표지판 ${zoneMeta[id].signs}개 · 테마 장식 ${zoneMeta[id].decos}개`);
  check(meta.theme !== 'ruin' && meta.theme !== 'crystal' && meta.theme !== 'underground' && meta.theme !== 'wind' && meta.theme !== 'judgment', `새 맵 ${id}: 기존과 완전히 다른 고유 테마 '${meta.theme}'`);
}
check(mapInfo.out.hive_village.stars === 0 && mapInfo.roamers.hive_village === 0 && !mapInfo.encounters.hive_village && mapInfo.safe.includes('hive_village'), '고요한 지하 마을: 안전 구역 (조우 타일 0 · 로머 0)');
for (const id of ['flower_field', 'honey_corridor', 'vigilance_hall', 'throne']) {
  check(mapInfo.out[id].stars >= 180 && mapInfo.roamers[id] >= 5, `${id}: 몬스터 서식지 ${mapInfo.out[id].stars}타일 · 로머 ${mapInfo.roamers[id]}마리`);
}
// 조우 풀 분포: 12종 모두 등장 + 구역별 고른 분포
const dist = await ev(async () => {
  const w = await import('/src/world.js?v=5');
  const c = await import('/src/config.js?v=5');
  let seed = 12345;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const per = {}; const all = new Set();
  for (const zid of Object.keys(c.ZONE_ENCOUNTERS)) {
    const cnt = {};
    for (let i = 0; i < 600; i++) { const id = w.pickEncounter(zid, rng); cnt[id] = (cnt[id] || 0) + 1; all.add(id); }
    per[zid] = cnt;
  }
  return { per, all: [...all], mobs: c.ALL_MOB_IDS, newMobs: c.NEW_MOB_IDS };
});
for (const zid of Object.keys(dist.per)) {
  const cnt = dist.per[zid];
  const pool = mapInfo.encounters[zid].map((e) => e.id);
  check(pool.every((id) => cnt[id] > 0), `${zid}: 조우 풀 ${pool.length}종 모두 실제 등장 (${pool.map((id) => id + ' ' + cnt[id]).join(', ')})`);
}
check(dist.newMobs.every((id) => dist.all.includes(id)) && dist.mobs.every((id) => dist.all.includes(id)), `일반 몬스터 12종 모두 실제 조우 가능 (${dist.all.length}종 확인)`);
check(dist.per.honey_corridor.ghost_lantern > 0 && dist.per.honey_corridor.crystal_snail > 0 && dist.per.honey_corridor.star_slime > 0, '신규 몬스터(수정 달팽이·별빛 슬라임·유령 등불)가 수정빛 회랑에 배치');
check(dist.per.vigilance_hall.thunder_bat > 0 && dist.per.vigilance_hall.wind_fox > 0, '신규 몬스터(번개 박쥐·바람 여우)가 푸른 바람의 길에 배치');
check(dist.per.flower_field.rock_golem > 0 && dist.per.flower_field.mushroom_goblin > 0, '신규 몬스터(바위 골렘 꼬마·버섯 도깨비)가 고대 유적의 정원(동쪽)에 배치');
check(dist.per.throne.gold_knight > 0, '신규 몬스터(황금 기사 인형)가 황금빛 심판의 복도에 배치');

// 튜토리얼 완료 처리 (플래그만) → 꽃밭 로머 등장 확인
await ev(() => { __beetale.state.flags.tutorial_done = true; __beetale.enterZone('flower_field', { x: 300, y: 240, dir: 'right', banner: false }); });
await sleep(200);
check(await ev(() => (__beetale.roamers || []).length >= 5), `꽃밭 튜토리얼 이후 몬스터 로머 ${await ev(() => __beetale.roamers.length)}마리 등장`);

// 5개 구역 스크린샷 + 카메라 스크롤 + 로머 확인
const ZONES5 = ['flower_field', 'honey_corridor', 'hive_village', 'vigilance_hall', 'throne'];
for (const zid of ZONES5) {
  const info = await ev((z) => {
    __beetale.state.flags.tutorial_done = true;
    __beetale.debugTeleport(z, 24, 240, 'down');
    const zn = __beetale.zone; const sp = zn.spawn;
    __beetale.player.x = sp.x; __beetale.player.y = sp.y; __beetale.zoneBannerT = 0; __beetale.updateCamera();
    return { name: zn.name, w: zn.rows[0].length * 16, h: zn.rows.length * 16, roamers: (__beetale.roamers || []).length, cam: { ...__beetale.cam }, py: __beetale.player.y };
  }, zid);
  await sleep(220);
  check(info.name && info.w > 320 && info.h > 240, `구역 ${zid}: 「${info.name}」 ${info.w}×${info.h}px`);
  await page.screenshot({ path: `${OUT}/map-${zid}-entry.png` });
  // 아래로 이동 → 세로 카메라 스크롤 확인
  await page.keyboard.down('ArrowDown'); await sleep(500); await page.keyboard.up('ArrowDown'); await sleep(80);
  const after = await ev(() => ({ cam: { ...__beetale.cam }, py: __beetale.player.y }));
  check(after.py > info.py + 15, `구역 ${zid}: 아래로 이동 (y ${info.py.toFixed(0)} → ${after.py.toFixed(0)})`);
  if (info.h > 240) check(after.cam.y > info.cam.y, `구역 ${zid}: 세로 카메라 스크롤 (cam.y ${info.cam.y.toFixed(0)} → ${after.cam.y.toFixed(0)})`);
  // 서식지 한가운데로 이동해 스크린샷 (로머가 보이는 화면)
  const hab = await ev((z) => {
    const zn = __beetale.zone, R = zn.rows;
    let sx = 0, sy = 0, n = 0;
    for (let y = 1; y < R.length - 1; y++) for (let x = 1; x < R[0].length - 1; x++) if (R[y][x] === '*') { sx += x; sy += y; n++; }
    __beetale.zoneBannerT = 0;
    if (n) { __beetale.player.x = Math.round(sx / n * 16 + 8); __beetale.player.y = Math.round(sy / n * 16 + 8); __beetale.updateCamera(); }
    __beetale.roamers = [];
    __beetale.spawnRoamers();
    return { n, roamers: (__beetale.roamers || []).map((r) => ({ x: r.x, y: r.y, enemyId: r.enemyId, sprite: r.sprite })) };
  }, zid);
  await sleep(250);
  await page.screenshot({ path: `${OUT}/map-${zid}-habitat.png` });
  if (zid === 'hive_village') {
    check(hab.n === 0 && hab.roamers.length === 0, '고요한 지하 마을: 안전 구역 (서식지·로머 없음)');
  } else {
    check(hab.roamers.length >= 5 && hab.roamers.every((r) => r.sprite && r.enemyId), `구역 ${zid}: 로머 ${hab.roamers.length}마리 (${[...new Set(hab.roamers.map((r) => r.enemyId))].join(', ')})`);
    // 로머가 실제로 움직이는지 (좌표 변화)
    const p0 = await ev(() => __beetale.roamers.map((r) => ({ x: r.x, y: r.y })));
    await sleep(900);
    const p1 = await ev(() => __beetale.roamers.map((r) => ({ x: r.x, y: r.y })));
    const movedCount = p0.filter((p, i) => p1[i] && (Math.abs(p1[i].x - p.x) > 0.5 || Math.abs(p1[i].y - p.y) > 0.5)).length;
    check(movedCount >= 1, `구역 ${zid}: 몬스터 로머가 맵 위를 실제로 걸어 다님 (${movedCount}/${p0.length}마리 이동)`);
    // 로머 근처로 이동해 '!' 표시·모습 캡처
    await ev(() => { const r = __beetale.roamers[0]; __beetale.player.x = r.x; __beetale.player.y = r.y + 34; __beetale.player.dir = 'up'; __beetale.updateCamera(); });
    await sleep(180);
    await page.screenshot({ path: `${OUT}/map-${zid}-roamer-near.png` });
  }
}

// ?v=5 새 테마 맵 5곳: 진입 스크린샷 · 이동/카메라 스크롤 · 로머 이동/근접 '!' · 로머 접촉 전투
for (const zid of NEW_ZONE_IDS) {
  const info = await ev((z) => {
    __beetale.state.flags.tutorial_done = true;
    __beetale.debugTeleport(z, 24, 240, 'down');
    const zn = __beetale.zone; const sp = zn.spawn;
    __beetale.player.x = sp.x; __beetale.player.y = sp.y; __beetale.zoneBannerT = 0; __beetale.updateCamera();
    return { name: zn.name, theme: zn.theme, w: zn.rows[0].length * 16, h: zn.rows.length * 16, roamers: (__beetale.roamers || []).length, cam: { ...__beetale.cam }, py: __beetale.player.y, bgm: __beetale.audio.trackId, px: __beetale.player.x };
  }, zid);
  await sleep(280);
  check(info.name && info.theme && info.w >= 640 && info.h >= 480, `새 맵 ${zid}: 「${info.name}」(theme ${info.theme}) ${info.w}×${info.h}px`);
  check(info.bgm === NEW_ZONE_META[zid].music, `새 맵 ${zid}: 전용 BGM '${info.bgm}' 재생`);
  await page.screenshot({ path: `${OUT}/map-${zid}-entry.png` });
  // 스폰에서 맵 안쪽(위/아래)으로 실제 이동 + 세로 카메라 스크롤
  const up = info.py > 300;
  const key = up ? 'ArrowUp' : 'ArrowDown';
  await page.keyboard.down(key); await sleep(1100); await page.keyboard.up(key); await sleep(100);
  const after = await ev(() => ({ cam: { ...__beetale.cam }, py: __beetale.player.y, zone: __beetale.state.zone }));
  check(after.zone === zid && Math.abs(after.py - info.py) > 40, `새 맵 ${zid}: ${up ? '위' : '아래'}로 이동 (y ${info.py.toFixed(0)} → ${after.py.toFixed(0)})`);
  check(after.cam.y !== info.cam.y, `새 맵 ${zid}: 세로 카메라 스크롤 (cam.y ${info.cam.y.toFixed(0)} → ${after.cam.y.toFixed(0)})`);
  // 서식지 한가운데로 이동해 로머가 보이는 화면 캡처
  const hab = await ev((z) => {
    const zn = __beetale.zone, R = zn.rows;
    let sx = 0, sy = 0, n = 0;
    for (let y = 1; y < R.length - 1; y++) for (let x = 1; x < R[0].length - 1; x++) if (R[y][x] === '*') { sx += x; sy += y; n++; }
    __beetale.zoneBannerT = 0;
    if (n) { __beetale.player.x = Math.round(sx / n * 16 + 8); __beetale.player.y = Math.round(sy / n * 16 + 8); __beetale.updateCamera(); }
    __beetale.roamers = [];
    __beetale.spawnRoamers();
    return { n, roamers: (__beetale.roamers || []).map((r) => ({ x: r.x, y: r.y, enemyId: r.enemyId, sprite: r.sprite })) };
  }, zid);
  await sleep(260);
  await page.screenshot({ path: `${OUT}/map-${zid}-habitat.png` });
  check(hab.n >= 250 && hab.roamers.length >= 6 && hab.roamers.every((r) => r.sprite && r.enemyId), `새 맵 ${zid}: 서식지 ${hab.n}타일 · 로머 ${hab.roamers.length}마리 (${[...new Set(hab.roamers.map((r) => r.enemyId))].join(', ')})`);
  const p0 = await ev(() => __beetale.roamers.map((r) => ({ x: r.x, y: r.y })));
  await sleep(900);
  const p1 = await ev(() => __beetale.roamers.map((r) => ({ x: r.x, y: r.y })));
  const movedCount = p0.filter((p, i) => p1[i] && (Math.abs(p1[i].x - p.x) > 0.5 || Math.abs(p1[i].y - p.y) > 0.5)).length;
  check(movedCount >= 1, `새 맵 ${zid}: 몬스터 로머가 맵 위를 실제로 걸어 다님 (${movedCount}/${p0.length}마리 이동)`);
  // 로머 근처로 이동해 '!' 표시·모습 캡처
  await ev(() => { const r = __beetale.roamers[0]; if (r) { __beetale.player.x = r.x; __beetale.player.y = r.y + 34; __beetale.player.dir = 'up'; __beetale.updateCamera(); } });
  await sleep(200);
  await page.screenshot({ path: `${OUT}/map-${zid}-roamer-near.png` });
  // 로머 접촉 → 그 몬스터와 전투 시작
  const target = await ev(() => { const r = __beetale.roamers[0]; if (!r) return null; __beetale.player.x = r.x; __beetale.player.y = r.y; __beetale.updateCamera(); return { enemyId: r.enemyId }; });
  await sleep(260);
  const touching = target && ((await ev(() => !!__beetale.encFx)) || (await ev(() => __beetale.mode === 'battle')));
  check(!!touching, `새 맵 ${zid}: 로머와 접촉 → "${'!'}" 인카운트 연출`);
  if (touching) {
    await page.waitForFunction(() => __beetale.mode === 'battle' && __beetale.battle, null, { timeout: 5000 }).catch(() => {});
    const bt = await ev(() => ({ mode: __beetale.mode, enemyId: __beetale.battle && __beetale.battle.enemyId, bgm: __beetale.audio.trackId }));
    check(bt.mode === 'battle' && bt.enemyId === target.enemyId, `새 맵 ${zid}: 로머 접촉 → 그 몬스터와 전투 시작 (${bt.enemyId}) · BGM ${bt.bgm}`);
    await page.screenshot({ path: `${OUT}/roamer-touch-${zid}.png` });
    await ev(() => { const b2 = __beetale.battle; if (b2) { b2.result = 'flee'; __beetale.finishBattle(); } });
    await sleep(150);
  }
  await ev(() => { if (__beetale.battle) { const b2 = __beetale.battle; b2.result = 'flee'; __beetale.finishBattle(); } __beetale.encFx = null; });
  await sleep(80);
}

// 로머 접촉 → 그 몬스터와 전투 시작
{
  await ev(() => { __beetale.debugTeleport('honey_corridor', 24, 240, 'down'); const sp = __beetale.zone.spawn; __beetale.player.x = sp.x; __beetale.player.y = sp.y; __beetale.roamers = []; __beetale.spawnRoamers(); });
  await sleep(150);
  const target = await ev(() => { const r = __beetale.roamers[0]; __beetale.player.x = r.x; __beetale.player.y = r.y; __beetale.updateCamera(); return { enemyId: r.enemyId }; });
  await sleep(250);
  check(await ev(() => !!__beetale.encFx) || await ev(() => __beetale.mode === 'battle'), '로머와 접촉 → "!" 인카운트 연출');
  await page.waitForFunction(() => __beetale.mode === 'battle' && __beetale.battle, null, { timeout: 5000 }).catch(() => {});
  const inBattle = await ev(() => ({ mode: __beetale.mode, enemyId: __beetale.battle && __beetale.battle.enemyId, bgm: __beetale.audio.trackId }));
  check(inBattle.mode === 'battle' && inBattle.enemyId === target.enemyId, `로머 접촉 → 그 몬스터와 전투 시작 (${inBattle.enemyId})`);
  await page.screenshot({ path: `${OUT}/roamer-touch-battle.png` });
  await ev(() => { const bt = __beetale.battle; if (bt) { bt.result = 'flee'; __beetale.finishBattle(); } });
  await sleep(150);
}

// 랜덤 인카운터 체감 주기: '*' 서식지 위를 걸으면 몇 초 안에 조우?
for (const zid of ['flower_field', 'honey_corridor', 'vigilance_hall', 'throne', ...NEW_ZONE_IDS]) {
  let hit = false, totalMs = 0;
  for (let attempt = 0; attempt < 4 && !hit; attempt++) {
    const spot = await ev((z) => {
      __beetale.debugTeleport(z, 24, 240, 'down');
      const zn = __beetale.zone, R = zn.rows;
      __beetale.roamers = [];
      let best = null, bestLen = 0;
      for (let x = 1; x < R[0].length - 1; x++) {
        let run = 0;
        for (let y = 1; y < R.length - 1; y++) {
          if (R[y][x] === '*') { run++; if (run > bestLen) { bestLen = run; best = { x, y0: y - run + 1 }; } } else run = 0;
        }
      }
      const sx = best.x * 16 + 8, sy = (best.y0 + 1) * 16 + 8;
      __beetale.encMeter.grace = 0; __beetale.encMeter.dist = 0;
      window.__ride = setInterval(() => { if (__beetale.mode === 'overworld' && !__beetale.encFx) { __beetale.player.x = sx; __beetale.player.y = sy; } }, 420);
      __beetale.player.x = sx; __beetale.player.y = sy; __beetale.updateCamera();
      return { len: bestLen, sx, sy, x: best.x, y0: best.y0 };
    }, zid);
    await page.keyboard.down('ArrowDown');
    const t0 = Date.now();
    let ok = false;
    while (Date.now() - t0 < 7000) {
      await sleep(60);
      ok = await ev(() => __beetale.mode === 'battle' || !!__beetale.encFx);
      if (ok) break;
    }
    await page.keyboard.up('ArrowDown');
    await ev(() => { clearInterval(window.__ride); window.__ride = null; });
    if (ok) { hit = true; totalMs = Date.now() - t0; }
  }
  check(hit, `${zid}: 서식지 걷기 → 인카운터 발동 (${hit ? (totalMs / 1000).toFixed(1) + '초' : '7초 내 미발생'})`);
  if (hit) {
    check(totalMs <= 8000, `${zid}: 체감 조우 주기 5~10초 이내 (${(totalMs / 1000).toFixed(1)}초)`);
    await page.waitForFunction(() => __beetale.mode === 'battle' && __beetale.battle, null, { timeout: 5000 }).catch(() => {});
    const eid = await ev(() => __beetale.battle && __beetale.battle.enemyId);
    check(!!eid, `${zid}: 랜덤 인카운터 몬스터 등장 (${eid})`);
    await page.screenshot({ path: `${OUT}/encounter-${zid}.png` });
    await ev(() => { const bt = __beetale.battle; if (bt) { bt.result = 'flee'; __beetale.finishBattle(); } });
    await sleep(150);
  }
}

// 보물 상자: 실제로 열어 골드·아이템 획득 + 한 번만
{
  const chestRes = await ev(() => { __beetale.debugTeleport('flower_field', 24, 240, 'down'); __beetale.roamers = []; const c = __beetale.zone.objects.find((o) => o.type === 'chest'); __beetale.player.x = c.x; __beetale.player.y = c.y + 15; __beetale.player.dir = 'up'; __beetale.zoneBannerT = 0; return { id: c.id, gold: __beetale.state.gold, item: c.item }; });
  await sleep(100);
  await press('z', 180);
  const got = await ev(() => ({ dlg: __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '', gold: __beetale.state.gold, flag: __beetale.state.flags['chest_' + __beetale.zone.objects.find((o) => o.type === 'chest').id], items: __beetale.state.items }));
  check(got.dlg.includes('보물 상자') && got.gold > chestRes.gold, `보물 상자 열기 → 대화 + 골드 획득 (G ${chestRes.gold} → ${got.gold})`);
  check(got.flag === true && (got.items[chestRes.item] || 0) >= 1, `보물 상자 아이템 획득 (${chestRes.item} x${got.items[chestRes.item] || 0})`);
  await page.screenshot({ path: `${OUT}/chest-open.png` });
  for (let i = 0; i < 8; i++) { if (!(await ev(() => !!__beetale.dialogue))) break; await ev(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
  await press('z', 160);
  const again = await ev(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
  check(again.includes('이미 비어'), '열었던 보물 상자는 다시 비어 있음 (중복 획득 불가)');
  for (let i = 0; i < 8; i++) { if (!(await ev(() => !!__beetale.dialogue))) break; await ev(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
}

// ?v=5 새 맵 보물 상자 열기 · 간판 읽기 · 회복 샘 저장 (실제 UI 상호작용)
{
  const c0 = await ev(() => { __beetale.debugTeleport('misty_marsh', 208, 440, 'down'); __beetale.roamers = []; __beetale.state.flags.tutorial_done = true; const c = __beetale.zone.objects.find((o) => o.type === 'chest'); __beetale.player.x = c.x; __beetale.player.y = c.y + 15; __beetale.player.dir = 'up'; __beetale.zoneBannerT = 0; __beetale.updateCamera(); return { id: c.id, gold: __beetale.state.gold, item: c.item, zoneName: __beetale.zone.name }; });
  await sleep(120);
  await press('z', 180);
  const got = await ev(() => ({ dlg: __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '', gold: __beetale.state.gold, flag: __beetale.state.flags['chest_' + __beetale.zone.objects.find((o) => o.type === 'chest').id], items: __beetale.state.items, zone: __beetale.state.zone }));
  check(got.zone === 'misty_marsh' && got.dlg.includes('보물 상자') && got.gold > c0.gold, `새 맵 ${c0.zoneName} 보물 상자 열기 → 대화 + 골드 획득 (G ${c0.gold} → ${got.gold})`);
  check(got.flag === true && (got.items[c0.item] || 0) >= 1, `새 맵 보물 상자 아이템 획득 (${c0.item} x${got.items[c0.item] || 0})`);
  await page.screenshot({ path: `${OUT}/newzone-chest-open.png` });
  for (let i = 0; i < 8; i++) { if (!(await ev(() => !!__beetale.dialogue))) break; await ev(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
  // 간판 읽기 (안개 낀 늪지대 안내판)
  const sg = await ev(() => { const s2 = __beetale.zone.objects.find((o) => o.type === 'sign'); __beetale.player.x = s2.x; __beetale.player.y = s2.y + 15; __beetale.player.dir = 'up'; __beetale.updateCamera(); return { text: s2.text }; });
  await sleep(100);
  await press('z', 160);
  const sgDlg = await ev(() => __beetale.dialogue ? __beetale.dialogue.lines.join(' ') : '');
  check(sgDlg.includes('안개 낀 늪지대'), `새 맵 표지판 읽기 → 안내 대화 표시 ("${sgDlg.slice(0, 34)}…")`);
  for (let i = 0; i < 8; i++) { if (!(await ev(() => !!__beetale.dialogue))) break; await ev(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
  // 회복 샘(빛나는 꽃) 저장 → HP 가득 + 새 구역 세이브 저장
  const sv0 = await ev(() => { const s3 = __beetale.zone.objects.find((o) => o.type === 'save'); __beetale.player.x = s3.x; __beetale.player.y = s3.y + 15; __beetale.player.dir = 'up'; __beetale.state.hp = 3; __beetale.updateCamera(); return { zone: __beetale.state.zone }; });
  await sleep(100);
  await press('z', 160);
  const saved = await ev(() => ({ hp: __beetale.state.hp, maxHp: __beetale.state.maxHp, save: JSON.parse(localStorage.getItem('beetale_save_v1') || 'null') }));
  check(saved.hp === saved.maxHp && saved.save && saved.save.zone === 'misty_marsh', `새 맵 회복 샘 상호작용 → HP 가득 + '${saved.save && saved.save.zone}' 세이브 저장 (HP ${saved.hp}/${saved.maxHp})`);
  for (let i = 0; i < 8; i++) { if (!(await ev(() => !!__beetale.dialogue))) break; await ev(() => { const d = __beetale.dialogue; if (d) { d.shown = 999; d.done = true; } }); await press('z', 70); }
}

// 출구 왕복 전수 점검: 10구역의 모든 출구를 실제로 걸어 통과 (좌·우·상·하 4방향)
{
  const allZones = ['flower_field', 'honey_corridor', 'hive_village', 'vigilance_hall', 'throne', ...NEW_ZONE_IDS];
  let exitCount = 0;
  for (const zid of allZones) {
    const list = await ev(async (z) => {
      const m = await import('/src/maps.js?v=5');
      return m.ZONES[z].objects.filter((o) => o.type === 'exit').map((o) => ({ x: o.x, w: o.w, y: o.y, h: o.h, to: o.to, tx: o.tx, ty: o.ty, need: o.need || null, zoneW: m.mapWidth(m.ZONES[z]), zoneH: m.mapHeight(m.ZONES[z]) }));
    }, zid);
    for (const ex of list) {
      exitCount++;
      const dir = ex.x <= 4 ? 'left' : (ex.x + ex.w >= ex.zoneW - 4) ? 'right' : ex.y <= 4 ? 'up' : 'down';
      const key = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[dir];
      await ev(({ z, ex, dir }) => {
        __beetale.state.flags.tutorial_done = true;
        if (ex.need) __beetale.state.flags[ex.need] = true;
        if (ex.to === 'vigilance_hall' || z === 'vigilance_hall') __beetale.state.flags.defender_gate_done = true;
        __beetale.debugTeleport(z, 24, 240, dir);
        __beetale.roamers = [];
        __beetale.encMeter.grace = 99999;
        const cx = ex.x + ex.w / 2, cy = ex.y + ex.h / 2;
        if (dir === 'left') { __beetale.player.x = ex.x + ex.w + 24; __beetale.player.y = cy; }
        else if (dir === 'right') { __beetale.player.x = ex.x - 24; __beetale.player.y = cy; }
        else if (dir === 'up') { __beetale.player.x = cx; __beetale.player.y = ex.y + ex.h + 24; }
        else { __beetale.player.x = cx; __beetale.player.y = ex.y - 24; }
        __beetale.player.dir = dir;
        __beetale.updateCamera();
      }, { z: zid, ex, dir });
      await sleep(80);
      await page.keyboard.down(key);
      const tExit = Date.now();
      let movedZone = false;
      while (Date.now() - tExit < 1500) {
        await sleep(40);
        movedZone = await ev((to) => __beetale.state.zone === to, ex.to);
        if (movedZone) break;
      }
      await page.keyboard.up(key); await sleep(120);
      const st = await ev(async () => {
        const m = await import('/src/maps.js?v=5');
        const z = __beetale.state.zone; const tx = Math.floor(__beetale.player.x / 16), ty = Math.floor(__beetale.player.y / 16);
        return { zone: z, x: __beetale.player.x, y: __beetale.player.y, tile: m.tileAt(m.ZONES[z], tx, ty), solid: m.isSolidTile(m.tileAt(m.ZONES[z], tx, ty)) };
      });
      check(st.zone === ex.to && !st.solid && Math.abs(st.x - ex.tx) <= 28 && Math.abs(st.y - ex.ty) <= 28, `출구 ${zid} → ${ex.to} (${dir}): 걸어서 이동 (도착 ${st.x.toFixed(0)},${st.y.toFixed(0)} / 목표 ${ex.tx},${ex.ty}) · 타일 '${st.tile}' 충돌 없음`);
    }
  }
  check(exitCount === 26, `10개 구역 전체 출구 ${exitCount}개 전수 통과 (기존 8 + 새 맵 18, 상·하·좌·우 4방향)`);
}

// ?v=5 상점 14종 스크롤 + 구매 · 전투 ITEM 목록 10종 스크롤 + 버프 아이템 사용
{
  await ev(() => { __beetale.debugTeleport('hive_village', 24, 240, 'down'); __beetale.roamers = []; __beetale.state.gold = 500; __beetale.state.items = {}; __beetale.openShop(); });
  await sleep(180);
  const shop0 = await ev(() => ({ n: __beetale.ui.shop.stock.length, idx: __beetale.ui.shop.idx }));
  check(shop0.n === 14 && shop0.idx === 0, `잡화상 재고 ${shop0.n}종 (기존 4 + 신규 10) · 첫 칸 선택`);
  await page.screenshot({ path: `${OUT}/shop-top.png` });
  for (let i = 0; i < 4; i++) await press('ArrowDown', 55);
  await sleep(120);
  check(await ev(() => __beetale.ui.shop.idx === 4), '상점 스크롤: 커서 5번째 (용기의 사탕) → 목록 창 이동');
  await page.screenshot({ path: `${OUT}/shop-scrolled-5.png` });
  await press('z', 120);
  const buy1 = await ev(() => ({ gold: __beetale.state.gold, candy: __beetale.state.items.courage_candy, msg: __beetale.ui.shop.msg }));
  check(buy1.candy === 1 && buy1.gold === 500 - 28 && buy1.msg.includes('샀어요'), `상점 구매: 용기의 사탕 (G 500 → ${buy1.gold}) · ${buy1.msg}`);
  for (let i = 0; i < 9; i++) await press('ArrowDown', 45);
  await sleep(100);
  check(await ev(() => __beetale.ui.shop.idx === 13), '상점 스크롤: 마지막 14번째 (황금 만병초)까지 도달');
  await page.screenshot({ path: `${OUT}/shop-bottom.png` });
  await press('z', 120);
  const buy2 = await ev(() => ({ gold: __beetale.state.gold, root: __beetale.state.items.golden_root }));
  check(buy2.root === 1 && buy2.gold === 500 - 28 - 150, `상점 구매: 황금 만병초 (G → ${buy2.gold})`);
  await press('ArrowDown', 60);
  check(await ev(() => __beetale.ui.shop.idx === 0), '상점 목록 끝 → 처음으로 순환 (14 → 0)');
  await press('x', 120);
  check(await ev(() => __beetale.mode === 'overworld' && !__beetale.ui.shop), '상점 X → 오버월드 복귀');

  // 전투 ITEM 서브메뉴: 새 아이템 10종 전부 소지 → 6줄 창 스크롤
  await ev(() => { __beetale.state.items = { forest_pie: 1, dew_tea: 1, mushroom_stew: 1, starlight_cake: 1, golden_root: 1, courage_candy: 1, moss_shield: 1, wind_feather: 1, light_charm: 1, crystal_bell: 1 }; __beetale.startBattle('frog', { seed: 5 }); });
  await sleep(200);
  for (let i = 0; i < 20; i++) { if (await ev(() => __beetale.battle.phase === 'menu')) break; await ev(() => { const bt = __beetale.battle; if (bt && bt.phase === 'msg') bt.msgDone = true; }); await press('z', 60); }
  await ev(() => { __beetale.battle.cmdIdx = 2; });
  await press('z', 120);
  const sub0 = await ev(() => ({ kind: __beetale.battle.subKind, n: __beetale.battle.subList.length, idx: __beetale.battle.subIdx }));
  check(sub0.kind === 'item' && sub0.n === 10 && sub0.idx === 0, `전투 ITEM 목록: 소지 아이템 ${sub0.n}종`);
  await page.screenshot({ path: `${OUT}/battle-item-top.png` });
  for (let i = 0; i < 9; i++) await press('ArrowDown', 45);
  await sleep(80);
  const sub1 = await ev(() => ({ idx: __beetale.battle.subIdx, id: __beetale.battle.subList[__beetale.battle.subIdx].id }));
  check(sub1.idx === 9, `전투 ITEM 목록 스크롤: 10번째 (${sub1.id})까지 도달`);
  await page.screenshot({ path: `${OUT}/battle-item-bottom.png` });
  // 이끼 방패약(인덱스 6)으로 올라가 사용
  for (let i = 0; i < 3; i++) await press('ArrowUp', 45);
  const pickId = await ev(() => __beetale.battle.subList[__beetale.battle.subIdx].id);
  await page.evaluate((id) => { window.__pick = id; }, pickId);
  await press('z', 120);
  const used = await ev(() => ({ buff: { ...__beetale.battle.buff }, left: __beetale.battle.player.items[window.__pick] === undefined ? 0 : __beetale.battle.player.items[window.__pick], msg: __beetale.battle.msgs.join(' ') }));
  check(used.buff.turns === 3 && used.buff.def === 2 && used.left === 0 && used.msg.includes('턴 동안'), `전투 중 버프 아이템 사용 (${pickId}): DEF +2 · 3턴 · 메시지 "${used.msg.slice(0, 40)}"`);
  await page.screenshot({ path: `${OUT}/battle-buff-msg.png` });
  // 정리: 전투 종료
  await ev(() => { const bt = __beetale.battle; if (bt) { bt.result = 'flee'; __beetale.finishBattle(); } });
  await sleep(120);
}

check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nWORLD QA FAIL ${fail}` : '\nWORLD QA ALL PASS');
process.exit(fail ? 1 : 0);
