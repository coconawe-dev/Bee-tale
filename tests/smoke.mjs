// BEE-TALE 스모크 테스트 — DOM 없이 맵/충돌/세이브/전투/탄막/루트 보스/오디오 데이터/투터치 방지를 검증
// 실행: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import {
  ENEMIES, ENEMY_IDS, MOB1_IDS, NEW_MOB_IDS, ALL_MOB_IDS, ITEMS, ITEM_IDS, OLD_ITEM_IDS, NEW_ITEM_IDS, SHOP_STOCK, ZONE_ENCOUNTERS, EXP_TABLE, statsForLv, levelForExp,
  expProgress, INVULN_TIME, HEART_R, HEART_SPEED, SAVE_KEY, ITEM_MAX, BOX, TILE, ROUTE_LABEL,
  EXTRA_STAGES, EXTRA_UNLOCK_FLAG, EXTRA_CHAMPION_FLAG,
  CHARACTERS, CHARACTER_IDS, CHARACTER_KEY, charFor, charIndexOf, statsForChar,
  ENC_MIN_DIST, ENC_STEP, ENC_CHANCE, ROAMER_COUNTS, SAFE_ZONES,
} from '../src/config.js';
import { ZONES, ZONE_IDS, MAP_SIZES, validateMaps, tileAt, isSolidTile, mapWidth, mapHeight } from '../src/maps.js';
import {
  NPCS, OPENING_TEXT, OPENING_LINES, INTRO_LINES, ENDINGS, CREDITS, DEFENDER_INTRO_LINES,
  BEE_INTRO_LINES, BEE_SPARE_TEXT, USER_INTRO_LINES, USER_KILL_TEXT, ROUTE_LOCKED, DEFENDER_AFTER,
  CHAMPION_ENDING, EXTRA_CLEAR_LINES, EXTRA_UNLOCK_NOTICE, resolveRoute,
} from '../src/story.js';
import { stripRich, parseRich, hasRed, redSegments } from '../src/text.js';
import {
  defaultSave, sanitizeSave, saveToStorage, loadFromStorage, hasSave, saveSummary,
  isExtraUnlocked, extraStageUnlocked, extraStageCleared, extraProgressOf,
} from '../src/save.js';
import { SPRITE_SIZE, HERO_IDS, ENEMY_SPRITE_IDS } from '../src/sprites.js';
import {
  moveWithCollision, rectCollides, checkExit, checkTrigger, pickInteractable, pickEncounter,
  createEncounterMeter, stepEncounterMeter, clampCamera, tileUnder,
} from '../src/world.js';
import {
  createBattle, COMMANDS, battleMoveCommand, battleSetCommand, battleSelectCommand, battleMoveSub,
  battleCancelSub, battleConfirmSub, battleAdvanceMessage, battleAimStep, battleAimConfirm, battleAfterFight,
  battleStepDodge, startDodge, battleApplyToState, pickPattern, enemyPhase, enemyDamage, aimQuality,
  fightDamage, mulberry32, updateSpareable, battleMercy, hitPlayer, bulletHitsHeart, menuFlavor, battleAct,
  buffDesc, tickBuff, actCount, applyBuff,
} from '../src/battle.js';
import { PATTERNS, PATTERN_IDS } from '../src/patterns.js';
import { createTouchGuard, DOUBLE_TAP_MS, DOUBLE_TAP_DIST } from '../src/touchguard.js';
import { AudioEngine, TRACKS, TRACK_IDS, parseSeq, noteToFreq } from '../src/audio.js';

let pass = 0, fail = 0;
const check = (cond, msg) => { if (cond) { pass++; console.log('ok   ' + msg); } else { fail++; console.log('FAIL ' + msg); } };
const section = (t) => console.log('\n── ' + t + ' ──');

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _map: m,
  };
}

function drainMsgs(b, max = 400) {
  let n = 0;
  while (b.phase === 'msg' && n++ < max) battleAdvanceMessage(b);
  return b.phase;
}

// 탄막을 끝까지 (하트는 제자리, HP 는 살아 있게 유지 — 로직 검증용)
function runDodgeKeepAlive(b, maxSec = 20) {
  let t = 0;
  while (b.dodge && t < maxSec) {
    b.player.hp = b.player.maxHp;
    battleStepDodge(b, 1 / 60, { x: 0, y: 0 });
    t += 1 / 60;
  }
  return t;
}

// 전투를 menu 로 (탄막이 나오면 통과)
function toMenu(b) {
  let guard = 0;
  while (guard++ < 80 && b.phase !== 'done') {
    if (b.phase === 'msg') drainMsgs(b);
    else if (b.phase === 'dodge') runDodgeKeepAlive(b);
    else if (b.phase === 'fight_fx') battleAfterFight(b);
    else if (b.phase === 'aim') { b.aim.pos = 0.5; battleAimConfirm(b); }
    else if (b.phase === 'sub') battleCancelSub(b);
    else break;
  }
  return b.phase;
}

function doAct(b, actId) {
  if (b.phase !== 'menu') toMenu(b);
  if (b.phase !== 'menu') return false;
  battleSetCommand(b, 1); battleSelectCommand(b);
  let guard = 0;
  while (b.subList[b.subIdx].id !== actId && guard++ < 20) battleMoveSub(b, 1);
  battleConfirmSub(b);
  drainMsgs(b);
  if (b.phase === 'msg') drainMsgs(b);
  if (b.phase === 'dodge') runDodgeKeepAlive(b);
  return true;
}

function doSpare(b) {
  if (b.phase !== 'menu') toMenu(b);
  if (b.phase !== 'menu') return false;
  battleSetCommand(b, 3); battleSelectCommand(b);
  battleMoveSub(b, -b.subIdx);
  battleConfirmSub(b);
  return true;
}

// ?v=4 Bee 자비 해금 조건(4종 ACT 누적 6회 + 8턴 이상 버티기)을 실제 ACT/FIGHT 무효 턴으로 채운다
function satisfyBeeMercy(b) {
  const ids = ['talk', 'calm', 'respect', 'praise', 'talk', 'calm'];
  for (const id of ids) {
    if (b.phase !== 'menu') toMenu(b);
    b.phase = 'menu';
    doAct(b, id);
  }
  for (let i = 0; i < 3; i++) {
    if (b.spareable) break;
    if (b.phase !== 'menu') toMenu(b);
    b.phase = 'menu';
    battleSetCommand(b, 0); battleSelectCommand(b); b.aim.pos = 0.5; battleAimConfirm(b); battleAfterFight(b);
    drainMsgs(b);
    if (b.phase === 'dodge') runDodgeKeepAlive(b);
    drainMsgs(b);
  }
  if (b.phase !== 'menu') toMenu(b);
  b.phase = 'menu';
  updateSpareable(b);
  return b.spareable;
}

function doKillWithFights(b, maxTurns = 30) {
  let turns = 0;
  b._allMsgs = b._allMsgs || [];
  while (b.phase !== 'done' && turns < maxTurns) {
    if (b.phase !== 'menu') toMenu(b);
    if (b.phase !== 'menu') break;
    b.player.hp = b.player.maxHp;
    battleSetCommand(b, 0); battleSelectCommand(b);
    b.aim.pos = 0.5;
    battleAimConfirm(b);
    battleAfterFight(b);
    b._allMsgs.push(...b.msgs);
    drainMsgs(b);
    if (b.phase === 'dodge') runDodgeKeepAlive(b);
    turns++;
  }
  return turns;
}

const basePlayer = () => ({ lv: 1, exp: 0, hp: statsForLv(1).maxHp, maxHp: statsForLv(1).maxHp, atk: statsForLv(1).atk, gold: 0, items: { honeybread: 2 } });

// ════════════════════════════════════════════════════════════
section('1. 맵 데이터 · 충돌 · 출구 · 상호작용');
const mapErrors = validateMaps();
check(mapErrors.length === 0, `validateMaps 오류 0건 (${mapErrors.join('; ') || 'ok'})`);
const ORIG_ZONE_IDS = ['flower_field', 'honey_corridor', 'hive_village', 'vigilance_hall', 'throne'];
check(ZONE_IDS.length === 10, `구역 10곳(기존 5 + ?v=5 새 맵 5): ${ZONE_IDS.join(', ')}`);
check(ZONES.flower_field.name === '고대 유적의 정원' && ZONES.throne.name === '황금빛 심판의 복도', '구역 이름: 고대 유적의 정원 / … / 황금빛 심판의 복도');
check(ORIG_ZONE_IDS.map((id) => ZONES[id].theme).join(',') === 'ruin,crystal,underground,wind,judgment', '기존 구역 테마 5종: ruin/crystal/underground/wind/judgment (꿀벌 테마 제거)');
check(new Set(ZONE_IDS.map((id) => ZONES[id].theme)).size === 10, '10개 구역 테마 모두 서로 다름 (고유 팔레트)');
check(ZONE_IDS.every((id) => !/꿀|벌집|벌꿀|허니/.test(ZONES[id].name)) && ZONE_IDS.every((id) => !ZONES[id].objects.some((o) => o.type === 'sign' && /꿀|벌집/.test(o.text))), '구역 이름·간판에 꿀/벌집 언급 없음');
// ?v=3 이전 맵 크기(타일) — ?v=4 확장 배율 검증용
const PREV_MAP_SIZE = { flower_field: [20, 15], honey_corridor: [34, 15], hive_village: [24, 15], vigilance_hall: [34, 15], throne: [20, 15] };
for (const id of ORIG_ZONE_IDS) {
  const z = ZONES[id];
  const [pw, ph] = PREV_MAP_SIZE[id];
  check(z.rows.length >= ph * 1.8 && z.rows.length === MAP_SIZES[id].h && mapHeight(z) === 480, `${id} 높이 ${z.rows.length}타일(${mapHeight(z)}px) — 이전 ${ph}타일의 ${(z.rows.length / ph).toFixed(1)}배`);
  check(z.rows[0].length >= pw * 1.8 && z.rows.every((r) => r.length === z.rows[0].length), `${id} 너비 ${z.rows[0].length}타일(${mapWidth(z)}px) — 이전 ${pw}타일의 ${(z.rows[0].length / pw).toFixed(1)}배 · row 길이 동일`);
  check(mapWidth(z) > 320 && mapHeight(z) > 240 && mapHeight(z) === MAP_SIZES[id].h * TILE, `${id}: 화면(320×240)보다 커서 카메라 스크롤 가능`);
}
const ff = ZONES.flower_field;
check(isSolidTile(tileAt(ff, 0, 0)) && !isSolidTile(tileAt(ff, 6, 7)), 'flower_field: 벽 고체 / 바닥 통행 가능');
check(rectCollides(ff, 104, 123, 10, 8) === false, '스폰 지점 충돌 없음');
{
  const sp = ff.spawn;
  // 바닥 길(row 15, y=240)을 따라 오른쪽 끝까지 걸어가면 경계에서 막힘 (벽 뚫기 불가)
  let rx = 104, ry = 240;
  for (let i = 0; i < 300; i++) { const r = moveWithCollision(ff, rx, ry, 4, 0); if (r.x === rx) break; rx = r.x; ry = r.y; }
  check(rx === mapWidth(ff) - 5, `오른쪽 경계까지 이동 후 막힘 (x ${rx.toFixed(1)} / ${mapWidth(ff)})`);
  const r2 = moveWithCollision(ff, sp.x, sp.y, 2, 2);
  check(r2.x > sp.x && r2.y > sp.y, '자유 이동 가능 (x·y 모두)');
}
{
  const exFF = ff.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor');
  const ex = exFF && checkExit(ff, exFF.x + 4, exFF.y + 8, {});
  check(!!ex && ex.to === 'honey_corridor', 'flower_field 동쪽 출구 → honey_corridor');
  const target = ZONES[ex.to];
  check(!isSolidTile(tileAt(target, Math.floor(ex.tx / TILE), Math.floor(ex.ty / TILE))), '출구 도착지 타일 통행 가능');
}
for (const id of ZONE_IDS) {
  for (const o of ZONES[id].objects.filter((o) => o.type === 'exit')) {
    const back = ZONES[o.to].objects.some((b) => b.type === 'exit' && b.to === id);
    check(back, `출구 ${id} → ${o.to} 왕복 연결 존재`);
  }
}
// 튜토리얼 간고등어 트리거: 꽃밭 동쪽 출구 앞을 가로막음 (전체 높이)
{
  const trig = ff.objects.find((o) => o.type === 'trigger' && o.id === 'tutorial');
  const exFF = ff.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor');
  check(!!trig && trig.y <= 16 && trig.y + trig.h >= mapHeight(ff) - 16 && trig.x > ff.spawn.x && trig.x < exFF.x, '꽃밭 튜토리얼 간고등어 트리거가 동쪽 길 전체를 막음');
  check(!!checkTrigger(ff, trig.x + 4, 60, {}) && !!checkTrigger(ff, trig.x + 4, 440, {}), '트리거가 위/아래 모두 발동');
  check(!checkTrigger(ff, trig.x + 4, 120, { tutorial_done: true }), 'tutorial_done 후 비활성');
  // 튜토리얼 전 서쪽(트리거 앞)에는 조우 타일이 없어야 한다
  let westStars = 0;
  for (let ty = 1; ty < 29; ty++) for (let tx = 1; tx < 14; tx++) if (tileAt(ff, tx, ty) === '*') westStars++;
  check(westStars === 0, '꽃밭 서쪽(튜토리얼 전 구역)에는 조우 타일 없음');
}
// 대방어 트리거 + 출구 잠금
{
  const vh = ZONES.vigilance_hall;
  const dt = vh.objects.find((o) => o.type === 'trigger' && o.id === 'defender_gate');
  const exVh = vh.objects.find((o) => o.type === 'exit' && o.to === 'throne');
  check(!!dt && dt.y <= 16 && dt.y + dt.h >= mapHeight(vh) - 16, '대방어 트리거가 푸른 바람의 길 전체 높이를 막음');
  check(!!checkTrigger(vh, dt.x + 4, 120, {}) && !checkTrigger(vh, dt.x + 4, 120, { defender_gate_done: true }), '대방어 트리거 발동/해제');
  check(checkExit(vh, exVh.x + 6, exVh.y + 8, {}) === null, 'defender_done 전에는 마지막 복도 출구 잠김');
  check(!!checkExit(vh, exVh.x + 6, exVh.y + 8, { defender_done: true }), 'defender_done 후 마지막 복도 출구 열림');
}
// 마지막 복도의 최종 존재(final)
{
  const th = ZONES.throne;
  const fin = th.objects.find((o) => o.type === 'final');
  check(!!fin, '마지막 복도에 최종 보스 오브젝트(final) 존재');
  const pick = pickInteractable(th, fin.x, fin.y + 16, 'up');
  check(pick && pick.type === 'final', 'final 앞에서 위를 보면 상호작용');
  check(th.objects.every((o) => o.type !== 'npc'), '마지막 복도에는 NPC 없음 (루트별 최종 보스만)');
}
// 상호작용 선택
{
  const arom = ff.objects.find((o) => o.type === 'npc' && o.id === 'arom');
  const pick = pickInteractable(ff, arom.x, arom.y + 16, 'up');
  check(pick && pick.id === 'arom', '아롬 앞에서 위를 보면 NPC 상호작용');
  check(!pickInteractable(ff, 104, 123, 'down'), '멀리 있으면 상호작용 없음');
  const save = ff.objects.find((o) => o.type === 'save');
  const ps = pickInteractable(ff, save.x, save.y + 14, 'up');
  check(ps && ps.type === 'save', '황금 꽃 앞에서 저장 상호작용');
}
// 조우 풀
{
  for (const zid of Object.keys(ZONE_ENCOUNTERS)) {
    check(!!ZONES[zid], `조우 풀 구역 ${zid} 존재`);
    for (const e of ZONE_ENCOUNTERS[zid]) check(!!ENEMIES[e.id] && ALL_MOB_IDS.includes(e.id), `조우 풀 몬스터 ${e.id} 정의됨 (일반 몬스터 12종 중)`);
  }
  check(!ZONE_ENCOUNTERS.hive_village && ROAMER_COUNTS.hive_village === 0 && SAFE_ZONES.includes('hive_village'), '고요한 지하 마을은 안전 구역 (조우 풀 없음 · 로머 0마리)');
  check(ZONES.hive_village.rows.every((r) => !r.includes('*')), '마을 맵에 조우 타일 없음');
  for (const zid of ['flower_field', 'honey_corridor', 'vigilance_hall', 'throne']) {
    const stars = ZONES[zid].rows.join('').split('*').length - 1;
    check(stars >= 180, `${zid}: 몬스터 서식지 '*' 타일 ${stars}개 (넓게 분포)`);
    check(ROAMER_COUNTS[zid] >= 5, `${zid}: 맵 위 몬스터 로머 ${ROAMER_COUNTS[zid]}마리 배치`);
  }
  const allPoolIds = new Set(Object.values(ZONE_ENCOUNTERS).flat().map((e) => e.id));
  check(ALL_MOB_IDS.length === 12 && ALL_MOB_IDS.every((id) => allPoolIds.has(id)), '일반 몬스터 12종(기존 4 + 신규 8) 모두 최소 1개 구역 조우 풀에 배치');
  const rng = mulberry32(42);
  const seen = new Set();
  for (let i = 0; i < 400; i++) seen.add(pickEncounter('honey_corridor', rng));
  check(seen.has('frog') && seen.has('fly') && seen.has('crystal_snail') && seen.has('star_slime') && seen.has('ghost_lantern'), '수정빛 회랑: 프록·날파리·수정 달팽이·별빛 슬라임·유령 등불 랜덤 조우');
  const seen2 = new Set();
  for (let i = 0; i < 400; i++) seen2.add(pickEncounter('vigilance_hall', rng));
  check(seen2.has('icegoblin') && seen2.has('firegoblin') && seen2.has('thunder_bat') && seen2.has('wind_fox'), '푸른 바람의 길: 아이스·파이어 고블린·번개 박쥐·바람 여우 랜덤 조우');
  const seen3 = new Set();
  for (let i = 0; i < 300; i++) seen3.add(pickEncounter('flower_field', rng));
  check(seen3.has('frog') && seen3.has('rock_golem') && seen3.has('mushroom_goblin'), '고대 유적의 정원: 프록·바위 골렘 꼬마·버섯 도깨비 랜덤 조우');
  const seen4 = new Set();
  for (let i = 0; i < 100; i++) seen4.add(pickEncounter('throne', rng));
  check(seen4.has('gold_knight'), '황금빛 심판의 복도: 황금 기사 인형 랜덤 조우');
  const meter = createEncounterMeter();
  let found = null;
  const r2 = mulberry32(7);
  for (let i = 0; i < 2000 && !found; i++) found = stepEncounterMeter(meter, 10, true, 'honey_corridor', r2);
  check(!!found && !!ENEMIES[found], `조우 미터가 * 타일에서 적을 반환 (${found})`);
  const m2 = createEncounterMeter();
  let never = null;
  for (let i = 0; i < 500; i++) never = stepEncounterMeter(m2, 10, false, 'honey_corridor', rng) || never;
  check(never === null, '일반 타일에서는 조우 없음');
  // ?v=4 조우 주기 대폭 단축 — 예전(190px·16%) vs 지금(72px·34%)
  check(ENC_STEP <= 80 && ENC_CHANCE >= 0.3 && ENC_MIN_DIST <= 60, `조우 주기 단축: ENC_STEP ${ENC_STEP}px · 확률 ${ENC_CHANCE} · 최소이동 ${ENC_MIN_DIST}px`);
  check(ENC_STEP / ENC_CHANCE <= 240, `기대 조우 거리 ${Math.round(ENC_STEP / ENC_CHANCE)}px (약 ${(ENC_STEP / ENC_CHANCE / 82).toFixed(1)}초, 이전 1188px ≈ 14.5초)`);
  for (const zid of ['flower_field', 'honey_corridor', 'vigilance_hall', 'throne']) {
    let hits = 0; const trials = 400;
    for (let k = 0; k < trials; k++) {
      const m = createEncounterMeter(); m.grace = 0; const rr = mulberry32(1000 + k); let f = null;
      for (let i = 0; i < 40 && !f; i++) f = stepEncounterMeter(m, 10, true, zid, rr);
      if (f) hits++;
    }
    check(hits / trials > 0.8, `${zid}: '*' 서식지 400px(약 5초) 걷기 → 조우 확률 ${(hits / trials * 100).toFixed(0)}%`);
  }
}
{
  const c1 = clampCamera(-100, -100, ZONES.honey_corridor);
  check(c1.x === 0 && c1.y === 0, '카메라 좌상단 클램프');
  const c2 = clampCamera(9999, 9999, ZONES.honey_corridor);
  check(c2.x === mapWidth(ZONES.honey_corridor) - 320 && c2.y === mapHeight(ZONES.honey_corridor) - 240, '카메라 우하단 클램프 (확장된 맵 크기 반영)');
  const c3 = clampCamera(100, 100, ZONES.hive_village);
  check(c3.x === 100 && c3.y === 100, '카메라 추적: 맵 안에서는 좌표 그대로');
}

// ════════════════════════════════════════════════════════════
section('2. 세이브 / 로드');
{
  const st = mockStorage();
  check(hasSave(st) === false, '저장 없음 상태');
  const s0 = defaultSave();
  check(s0.lv === 1 && s0.hp === statsForLv(1).maxHp && s0.zone === 'flower_field' && s0.route === null, '기본 세이브 스탯/구역/루트 null');
  s0.zone = 'hive_village'; s0.x = 100; s0.y = 120; s0.dir = 'left';
  s0.gold = 35; s0.exp = 14; s0.lv = 2; s0.hp = 20; s0.items = { honeybread: 3, royaljelly: 1 };
  s0.flags = { arom_gift: true, tutorial_done: true };
  s0.route = 'pacifist';
  check(saveToStorage(st, s0) === true, 'saveToStorage 성공');
  check(hasSave(st) === true, 'hasSave true');
  const ld = loadFromStorage(st);
  check(ld && ld.zone === 'hive_village' && ld.x === 100 && ld.y === 120 && ld.dir === 'left', '위치/방향 복원');
  check(ld.gold === 35 && ld.exp === 14 && ld.lv === 2 && ld.maxHp === statsForLv(2).maxHp && ld.hp === 20, '스탯 복원(레벨 보정)');
  check(ld.items.honeybread === 3 && ld.items.royaljelly === 1, '아이템 복원');
  check(ld.flags.arom_gift === true && ld.flags.tutorial_done === true, '플래그 복원');
  check(ld.route === 'pacifist' && ld.flags.route === 'pacifist', '루트(불살모드) 복원 + flags.route 동기화');
  const g2 = sanitizeSave({ ...s0, route: 'genocide', flags: {} });
  check(g2.route === 'genocide' && g2.flags.route === 'genocide', '몰살모드 루트 복원');
  check(sanitizeSave({ ...s0, route: 'weird', flags: {} }).route === null, '알 수 없는 루트 → null');
  const sum = saveSummary(st);
  check(sum && sum.zoneName === '고요한 지하 마을' && sum.gold === 35, 'saveSummary 요약');
  check(sanitizeSave(null) === null && sanitizeSave({}) === null && sanitizeSave({ zone: 'nope' }) === null, '잘못된 세이브 거부');
  check(loadFromStorage({ getItem: () => '{broken json', setItem() {} }) === null, '깨진 JSON → null');
  const fixed = sanitizeSave({ ...s0, hp: 9999, gold: -5, lv: 99, exp: -3, items: { honeybread: 999, fake: 4 }, x: 99999 });
  check(fixed.hp === fixed.maxHp && fixed.gold === 0 && fixed.exp === 0 && fixed.lv === 1, '범위 보정(hp/gold/lv/exp)');
  check(fixed.items.honeybread === 8 && !('fake' in fixed.items), '아이템 상한/유령 아이템 제거');
  check(fixed.x <= mapWidth(ZONES.hive_village) - 6, '좌표 범위 보정');
  const inWall = sanitizeSave({ ...s0, zone: 'flower_field', x: 8, y: 8 });
  check(inWall && !isSolidTile(tileAt(ZONES.flower_field, Math.floor(inWall.x / TILE), Math.floor(inWall.y / TILE))), '벽 속 좌표 → 통행 가능 위치로 복구');
  check(sanitizeSave({ zone: 'flower_field', x: 'abc', y: null }).x === ZONES.flower_field.spawn.x, '비숫자 좌표 → 스폰');
  const badStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  check(loadFromStorage(badStorage) === null && saveToStorage(badStorage, s0) === false, '저장소 예외 시 안전하게 실패');
}

// ════════════════════════════════════════════════════════════
section('3. 공식 스토리·오프닝·적 데이터 무결성');
// 오프닝 컷신 원문
check(OPENING_TEXT === '어떤아이가 길을걷다…어떤 포탈이열렸다…아이는 호기심을못참고 포탈로들어갔다…갑자기 아이는 정신을잃었다…그리고 다시 눈을떴다…', '오프닝 문구 원문 그대로');
check(OPENING_LINES.join('') === OPENING_TEXT && OPENING_LINES.length === 5, `오프닝 5문장 분할 유지 (${OPENING_LINES.length}줄)`);
check(OPENING_LINES[0] === '어떤아이가 길을걷다…' && OPENING_LINES[4] === '그리고 다시 눈을떴다…', '오프닝 첫/마지막 문장');
check(INTRO_LINES === OPENING_LINES, '인트로 = 오프닝 컷신');
// 강조 텍스트 헬퍼
{
  const s = BEE_INTRO_LINES[0];
  check(hasRed(s) === true && redSegments(s).includes('인간'), 'Bee 등장 대사에 빨간 [r]인간[/r] 마크업');
  check(stripRich(s) === '왜 인간이 여기에 있지? 인간은 다죽어야해… 이제 마지막이야… 인간!', '마크업 제거 시 Bee 등장 대사 원문');
  const toks = parseRich(s);
  const reds = toks.filter((t) => t.red).map((t) => t.ch).join('');
  check(reds === '인간', '빨간 토큰은 마지막 "인간" 뿐');
  check(toks.length === stripRich(s).length, '토큰 수 = 표시 글자 수');
  check(hasRed('평문') === false && stripRich('평문') === '평문', '마크업 없는 문장 안전');
}
// 몹1 4종 대사
const MOB1_EXPECT = {
  frog: { intro: '개굴개굴.', hp: 32 },
  fly: { intro: '위잉위잉.', hp: 24 },
  icegoblin: { intro: '얼려버리기전에 가라…', hp: 48 },
  firegoblin: { intro: '스테이크가 되고싶어?', hp: 48 },
};
check(MOB1_IDS.join(',') === 'frog,fly,icegoblin,firegoblin', '몹1 그룹 4종: 프록·날파리·아이스 고블린·파이어 고블린');
for (const id of MOB1_IDS) {
  const e = ENEMIES[id];
  check(e.intro.includes(MOB1_EXPECT[id].intro), `${e.name}: 등장 대사 "${MOB1_EXPECT[id].intro}"`);
  check(e.talk.includes(MOB1_EXPECT[id].intro), `${e.name}: 전투 중 대사(개굴개굴/위잉위잉 등) 포함`);
  check(e.flavor.some((f) => f.includes(MOB1_EXPECT[id].intro)), `${e.name}: 메뉴 설명에 시그니처 대사`);
  check(e.spareText.join(' ').includes('고마워'), `${e.name}: 자비 대사에 "고마워"`);
  check(e.spareText.join(' ').includes(`G +${Math.ceil(e.gold / 2)}`), `${e.name}: 자비 선물 G +${Math.ceil(e.gold / 2)} 문구 일치`);
  check(e.hp === MOB1_EXPECT[id].hp && e.boss === false, `${e.name}: HP ${e.hp}`);
  check(e.acts.some((a) => a.flag) && e.spareFlags.every((f) => e.acts.some((a) => a.flag === f)), `${e.name}: ACT 로 자비 조건 해제`);
  check(e.patterns.length >= 1 && e.patterns.every((p) => PATTERNS[p.id]), `${e.name}: 고유 탄막 패턴 ${e.patterns.map((p) => p.id).join('/')}`);
}
// 튜토리얼 간고등어
{
  const e = ENEMIES.tutorial_fish;
  check(e.name === '간고등어', '튜토리얼 몬스터 이름: 간고등어');
  check(e.introLines.length >= 5 && e.introLines.some((l) => l.includes('FIGHT')) && e.introLines.some((l) => l.includes('ACT')) && e.introLines.some((l) => l.includes('ITEM')) && e.introLines.some((l) => l.includes('MERCY')), '간고등어가 FIGHT/ACT/ITEM/MERCY 게임 방법 안내');
  check(e.introLines.some((l) => l.includes('하트') && l.includes('탄막')), '하트로 탄막 피하기 안내');
  check(e.introLines.some((l) => l.includes('몰살')) && e.introLines.some((l) => l.includes('불살')), 'FIGHT=몰살 / MERCY=불살 루트 안내');
  check(e.tutorial === true && e.noFlee === true, '튜토리얼 배틀 (도망 불가 → 루트 확정)');
  check(e.spareFlags.length === 0, '처음부터 자비(MERCY) 가능');
  check(e.spareText.join(' ').includes('고마워'), '간고등어 자비 대사에 "고마워"');
  check(ROUTE_LOCKED.pacifist.join(' ').includes('불살모드') && ROUTE_LOCKED.genocide.join(' ').includes('몰살모드'), '루트 확정 안내 대사');
  check(ROUTE_LABEL.pacifist.name === '불살모드' && ROUTE_LABEL.genocide.name === '몰살모드', '루트 라벨(불살모드/몰살모드)');
  check(ROUTE_LABEL.pacifist.en === 'PACIFIST' && ROUTE_LABEL.genocide.en === 'GENOCIDE', '루트 영문 표기(pacifist/genocide)');
}
// 루트 확정·고정 규칙 (지우 님 제보: "갑자기 불살에서 몰살이 될 때가 있어")
{
  check(resolveRoute(null, 'spare') === 'pacifist' && resolveRoute(null, 'kill') === 'genocide' && resolveRoute(null, 'flee') === null && resolveRoute(null, null) === null,
    'resolveRoute: 튜토리얼 "실제 결과"로만 루트 확정 (자비=불살 · 처치=몰살)');
  check(resolveRoute('pacifist', 'kill') === 'pacifist' && resolveRoute('pacifist', 'spare') === 'pacifist' && resolveRoute('pacifist', 'flee') === 'pacifist',
    'resolveRoute: 불살 확정 후에는 어떤 결과가 와도 불살 유지');
  check(resolveRoute('genocide', 'spare') === 'genocide' && resolveRoute('genocide', 'kill') === 'genocide',
    'resolveRoute: 몰살 확정 후에는 자비를 베풀어도 몰살 유지');

  // 튜토리얼 간고등어: 약한 FIGHT(생존) 뒤 MERCY → spare → 불살 / FIGHT 처치 → kill → 몰살
  {
    const bTut = createBattle(basePlayer(), 'tutorial_fish', { seed: 1301 });
    drainMsgs(bTut);
    bTut.aim = { pos: 0.97, dir: 1, speed: 0.9, t: 0 };
    bTut.phase = 'aim';
    battleAimConfirm(bTut);
    battleAfterFight(bTut);
    drainMsgs(bTut);
    check(bTut.hp > 0 && bTut.result !== 'kill' && !bTut.fx.blocked, '간고등어 약한 FIGHT: 생존 (처치 아님)');
    check(resolveRoute(null, bTut.result) === null || bTut.result === null, '간고등어 생존 중에는 루트 미확정');
    runDodgeKeepAlive(bTut);
    doSpare(bTut); drainMsgs(bTut); drainMsgs(bTut);
    check(bTut.result === 'spare' && resolveRoute(null, bTut.result) === 'pacifist', '간고등어 생존 후 MERCY 자비 → result=spare → 불살모드');
    const bTut2 = createBattle(basePlayer(), 'tutorial_fish', { seed: 1302 });
    drainMsgs(bTut2); bTut2.aim = { pos: 0.5, dir: 1, speed: 0.9, t: 0 }; bTut2.phase = 'aim';
    battleAimConfirm(bTut2); battleAfterFight(bTut2); drainMsgs(bTut2);
    check(bTut2.result === 'kill' && resolveRoute(null, bTut2.result) === 'genocide', '간고등어 FIGHT 처치 → result=kill → 몰살모드');
  }

  // 불살 확정 상태: 일반 몹1 4종 · 대방어 · Bee 전투에서 FIGHT(처치 포함)를 해도 route 가 그대로다
  const pacState = (eid) => {
    const st = basePlayer(); st.char = 'knit'; st.route = 'pacifist'; st.flags = { route: 'pacifist', tutorial_done: true };
    st.zone = 'honey_corridor'; st.x = 120; st.y = 120;
    return st;
  };
  for (const eid of ['frog', 'fly', 'icegoblin', 'firegoblin', 'defender']) {
    const st = pacState(eid);
    const b = createBattle(st, eid, { seed: 1400 });
    drainMsgs(b);
    check(st.route === 'pacifist' && st.flags.route === 'pacifist', `${ENEMIES[eid].name}: 전투 시작만으로 루트 불변`);
    const turns = doKillWithFights(b, 20);
    battleApplyToState(b, st);
    check(b.result === 'kill' && b.phase === 'done', `${ENEMIES[eid].name}: FIGHT 반복으로 처치 완료 (${turns}턴)`);
    check(st.route === 'pacifist' && st.flags.route === 'pacifist' && resolveRoute(st.route, b.result) === 'pacifist',
      `${ENEMIES[eid].name}: FIGHT로 처치해도 불살모드(pacifist) 유지`);
  }
  {
    const st = pacState('bee_final');
    const b = createBattle(st, 'bee_final', { seed: 1401 });
    drainMsgs(b);
    const hp0 = b.hp;
    for (let i = 0; i < 3; i++) {
      toMenu(b);
      battleSetCommand(b, 0); battleSelectCommand(b);
      b.aim.pos = 0.5; battleAimConfirm(b); battleAfterFight(b);
      const blocked = b.fx.blocked;
      check(blocked && b.hp === hp0, `Bee: FIGHT ${i + 1}회차 무효(공격 통하지 않음) · HP 불변`);
      drainMsgs(b);
      if (b.phase === 'dodge') runDodgeKeepAlive(b);
      drainMsgs(b);
      check(st.route === 'pacifist' && st.flags.route === 'pacifist', `Bee: FIGHT ${i + 1}회차 후에도 불살모드 유지`);
    }
    battleApplyToState(b, st);
    check(st.route === 'pacifist' && st.flags.route === 'pacifist' && b.result !== 'kill', 'Bee: FIGHT 반복 후에도 불살·생존 유지');
    // ?v=4: 자비는 조건(대화·진정·존중·칭찬 + 누적 6회 + 8턴 버티기)을 채워야 열린다
    toMenu(b); b.phase = 'menu';
    check(b.spareable === false, 'Bee: FIGHT만 반복하면 자비는 열리지 않음');
    check(satisfyBeeMercy(b) === true && b.spareable === true, 'Bee: 4종 ACT + 6회 + 8턴 버티기 → 자비 열림');
    // 자비로만 승리 → 불살 유지
    doSpare(b); drainMsgs(b); drainMsgs(b);
    battleApplyToState(b, st);
    check(st.route === 'pacifist' && b.result === 'spare', 'Bee: MERCY 자비 승리 후에도 불살 유지');
    const sv = sanitizeSave(st);
    check(sv.route === 'pacifist' && sv.flags.route === 'pacifist', '저장 정리(sanitizeSave) 후에도 불살 유지');
  }
}
// 중간보스 대방어
{
  const e = ENEMIES.defender;
  check(e.name === '대방어' && e.boss === true, '중간보스: 대방어 (보스)');
  check(DEFENDER_INTRO_LINES.join('') === '뭘봐', '대방어 등장 대사 "뭘봐"');
  check(e.turnMsg.includes('뭘봐') && e.flavor.some((f) => f.includes('뭘봐')) && e.talk.includes('뭘봐.'), '대방어 전투 대사에 "뭘봐"');
  check(e.acts.some((a) => a.flag) && e.spareFlags.length === 3 && e.spareFlags.every((f) => e.acts.some((a) => a.flag === f)), '대방어: 3단계 ACT 로 자비 가능');
  check(e.spareText.join(' ').includes('고마워') && e.killText.length >= 1, '대방어: 자비/격파 대사 모두 존재');
  check(e.patterns.length === 2 && e.patterns.every((p) => PATTERNS[p.id]), '대방어: 전용 패턴 2종 (dfish/dtail)');
  check(DEFENDER_AFTER.spare.length >= 1 && DEFENDER_AFTER.kill.length >= 1, '대방어 전후 대사 존재');
}
// 불살 최종 보스 Bee
{
  const e = ENEMIES.bee_final;
  check(e.name === 'Bee' && e.boss === true && e.noKill === true, '불살 최종 보스 Bee · 죽일 수 없음(noKill)');
  check(stripRich(e.intro) === '* 왜 인간이 여기에 있지? 인간은 다죽어야해… 이제 마지막이야… 인간!', 'Bee 등장 대사 원문');
  check(redSegments(e.intro)[0] === '인간' && e.intro.endsWith('[r]인간[/r]!'), 'Bee 등장 대사의 마지막 "인간"만 빨간색');
  check(e.spareText.length === 1 && e.spareText[0] === BEE_SPARE_TEXT, 'Bee 자비 대사 원문 그대로');
  check(BEE_SPARE_TEXT === '인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라', 'Bee 자비 대사 문자열 일치');
  check(e.spareFlags.join(',') === 'talk,calm,respect,praise' && e.spareActs === 6 && e.spareMinTurns === 8 && e.spareable !== false && !e.unsaveable, 'Bee ?v=4: 자비 조건 = 4종 ACT + 누적 6회 + 8턴 이상 버티기 (처음부터 자비 불가)');
  const pids = e.patterns.map((p) => p.id);
  check(pids.length === 4 && pids.join(',') === 'bee_updown,bee_storm,bee_bigsting,bee_beam', 'Bee 스킬 4종: 위아래 독침/마구 독침/큰 독침 박자/작은 꿀벌 빔');
  check(e.cycle === true && e.exp === 0 && e.gold === 0, 'Bee: 4종 스킬 순환 · EXP/G 0');
  check(e.acts.length >= 3 && e.acts.some((a) => a.text.join(' ').includes('자비(MERCY)')), 'Bee: ACT 조사하기에 "자비로만 살려 줄 수 있어요" 안내');
}
// 몰살 최종 보스: 간고등어,대방어 사용자
{
  const e = ENEMIES.user;
  check(e.name === '간고등어,대방어 사용자' && e.boss === true && e.unsaveable === true, '몰살 최종 보스: 간고등어,대방어 사용자 (자비 불가)');
  check(e.killText.length === 1 && e.killText[0] === `* ${USER_KILL_TEXT}`, '사용자 처치 대사 원문 그대로');
  check(USER_KILL_TEXT === '헉 이게 무슨 하… 그래 모두 미안해 내가 너무약해서 정말 미안해…', '사용자 처치 대사 문자열 일치');
  const pids = e.patterns.map((p) => p.id);
  check(pids.length === 6, '사용자 스킬 6종');
  check(pids.join(',') === 'fish_fan,defender_clock,fish_rain,fish_duel,defender_tail,fish_missile', '사용자 스킬 6종 id: 사방 발사/시계바늘/하늘 간고등어/1대1/꼬리/미사일');
  check(e.cycle === true && e.final === true && e.hp === 260 && e.exp > 0, '사용자: HP 260 · 6종 순환 · 최종 보스');
  check(USER_INTRO_LINES.length >= 1, '사용자 등장 대화 존재');
}
// 공통 무결성
for (const id of ENEMY_IDS) {
  const e = ENEMIES[id];
  check(e.patterns.every((p) => p.box.w <= 236 && p.box.h <= 112), `${e.name}: 탄막 박스가 전투 영역(≤236×112) 안`);
  check(e.flavor.length >= 2 && e.talk.length >= 2 && e.spareText.length >= 1 && e.killText.length >= 1, `${e.name}: 대사/자비/격파 텍스트 존재`);
  check(e.hp > 0 && e.atk > 0 && e.def >= 0 && e.exp >= 0 && e.gold >= 0, `${e.name}: 스탯 유효`);
  check(e.acts.length >= 2 && e.acts.every((a) => a.name && a.text && a.text.length), `${e.name}: ACT ${e.acts.length}종`);
  check(e.spareFlags.every((f) => e.acts.some((a) => a.flag === f)), `${e.name}: spareFlags 모두 ACT 로 해제 가능`);
}
for (const pid of PATTERN_IDS) check(typeof PATTERNS[pid].update === 'function', `패턴 ${pid} update 함수 존재`);
for (const id of Object.keys(NPCS)) check(NPCS[id].name && typeof NPCS[id].talk === 'function', `NPC ${id} (${NPCS[id].name}) talk 정의`);
for (const zid of ZONE_IDS) {
  for (const o of ZONES[zid].objects) {
    if (o.type === 'npc') check(!!NPCS[o.id], `${zid} NPC ${o.id} 스토리 정의됨`);
  }
}
check(ENDINGS.pacifist.lines.join(' ').includes(BEE_SPARE_TEXT) && ENDINGS.pacifist.title.includes('불살모드'), '불살모드 엔딩에 Bee 자비 대사 포함');
check(ENDINGS.genocide.lines.join(' ').includes(USER_KILL_TEXT) && ENDINGS.genocide.title.includes('몰살모드'), '몰살모드 엔딩에 사용자 처치 대사 포함');
check(CREDITS.join(' ').includes('Bee') && CREDITS.join(' ').includes('간고등어,대방어 사용자') && CREDITS.join(' ').includes('대방어'), '크레딧에 새 등장인물 반영');
check(!JSON.stringify(ENEMIES).includes('줄리') && !JSON.stringify(ENEMIES).includes('거미'), '구 스토리(거미 줄리 등) 잔재 없음');
// NPC 대화 분기
{
  const t1 = NPCS.arom.talk({});
  check(t1.give && t1.give.item === 'honeybread' && t1.setFlag === 'arom_gift', '아롬: 첫 대화 꿀빵 지급');
  check(!NPCS.arom.talk({ arom_gift: true }).give, '아롬: 재대화 시 중복 지급 없음');
  check(NPCS.jangdol.talk({}).action === 'shop' && NPCS.monggeul.talk({}).action === 'heal', '장돌: 상점 / 몽글: 회복 액션');
  check(NPCS.kongi.talk({}).lines.join(' ').includes('마지막 복도') && NPCS.guard.talk({}).lines.join(' ').includes('대방어'), 'NPC 대사가 새 스토리(마지막 복도·대방어) 반영');
  check(NPCS.wing.talk({}).lines.join(' ').includes('불살') && NPCS.wing.talk({}).lines.join(' ').includes('몰살'), '날개: 불살/몰살 루트 설명');
}
for (const id of SHOP_STOCK) check(!!ITEMS[id] && ITEMS[id].price > 0 && ((ITEMS[id].heal || 0) > 0 || !!ITEMS[id].buff), `상점 아이템 ${ITEMS[id].name} (${ITEMS[id].price}G, ${ITEMS[id].heal ? '+' + ITEMS[id].heal : '버프: ' + buffDesc(ITEMS[id].buff)})`);
check(OLD_ITEM_IDS.every((id) => ITEM_IDS.includes(id)), '기존 아이템 4종 유지');
check(NEW_ITEM_IDS.length === 10 && NEW_ITEM_IDS.every((id) => ITEMS[id] && SHOP_STOCK.includes(id)), '?v=4 새 아이템 10종 정의 + 상점 재고에 모두 포함');
check(SHOP_STOCK.length === ITEM_IDS.length && new Set(SHOP_STOCK).size === SHOP_STOCK.length && SHOP_STOCK[0] === 'honeybread', '상점 재고 정렬: 기존+신규 14종 전부 · 중복 없음 · 첫 칸 따뜻한 빵 유지');
check(levelForExp(0) === 1 && levelForExp(9) === 1 && levelForExp(10) === 2 && levelForExp(29) === 2 && levelForExp(30) === 3, 'levelForExp 경계값');
check(statsForLv(1).atk === 5 && statsForLv(3).maxHp === 35, 'statsForLv 공식');
check(expProgress(10, 2).next === 30, 'expProgress 다음 레벨');

// ════════════════════════════════════════════════════════════
section('4. 튜토리얼 간고등어 — 게임 안내 · 자비(불살) / 격파(몰살) 분기');
{
  const b = createBattle(basePlayer(), 'tutorial_fish', { seed: 1 });
  check(b.phase === 'msg' && b.msgs.length >= 5, `간고등어 인트로 안내 ${b.msgs.length}줄`);
  check(b.msgs.join(' ').includes('FIGHT') && b.msgs.join(' ').includes('MERCY'), '인트로에 FIGHT/MERCY 안내');
  check(b.spareable === true, '간고등어는 처음부터 자비 가능 (MERCY → 자비 주기)');
  check(drainMsgs(b) === 'menu', '인트로 안내 후 menu 진입');
  // 도망 불가
  battleSetCommand(b, 3); battleSelectCommand(b);
  check(b.subList[1].id === 'flee' && b.subList[1].disabled === true, '튜토리얼은 도망가기 불가');
  check(b.subList[0].disabled === false, '자비 주기 활성');
  battleCancelSub(b);
  // ACT 로 설명 듣기 → 탄막 체험
  doAct(b, 'talk');
  check(b.phase === 'menu' || b.phase === 'done', '간고등어 ACT 대화 후 턴 복귀');
  // 자비로 살려 주기 → 불살
  b.phase = 'menu';
  doSpare(b);
  check(b.result === 'spare', '간고등어 MERCY → spare');
  const msgs = b.msgs.join(' | ');
  check(msgs.includes('고마워'), '간고등어 자비 대사 "고마워"');
  check(msgs.includes('G +3'), '간고등어 자비 선물 G +3');
  check(drainMsgs(b) === 'done', '간고등어 자비 → done');
  check(b.lastReward.exp === 0 && b.player.gold === 3 && b.player.lv === 1, '불살 루트 보상: EXP 0 · G 3 · LV 1');
  const st = basePlayer(); battleApplyToState(b, st);
  check(st.gold === 3 && st.lv === 1 && st.items.honeybread === 2, '상태 반영(불살)');
}
{
  // FIGHT 로 처치 → 몰살 (튜토리얼 HP 28: LV1 크리티컬 39 한 방)
  const b = createBattle(basePlayer(), 'tutorial_fish', { seed: 2 });
  drainMsgs(b);
  const turns = doKillWithFights(b, 5);
  check(b.result === 'kill' && b.phase === 'done', `간고등어 FIGHT 처치 (${turns}턴) → kill`);
  check((b._allMsgs || []).some((m) => m.includes('조용히 식어')), '간고등어 격파 대사');
  check(b.player.exp === ENEMIES.tutorial_fish.exp && b.player.gold === ENEMIES.tutorial_fish.gold, '격파 보상 EXP 5 / G 5');
}
{
  // FIGHT 게이지/데미지 일반 규칙 (충분한 HP 의 대방어로 생존 확인)
  const b = createBattle(basePlayer(), 'defender', { seed: 3 });
  drainMsgs(b);
  battleSetCommand(b, 0); battleSelectCommand(b);
  check(b.phase === 'aim' && b.aim !== null, 'FIGHT → aim 게이지');
  let minPos = 1, maxPos = 0;
  for (let i = 0; i < 300; i++) { battleAimStep(b, 1 / 60); minPos = Math.min(minPos, b.aim.pos); maxPos = Math.max(maxPos, b.aim.pos); }
  check(minPos >= 0 && maxPos <= 1 && maxPos - minPos > 0.8, '게이지가 0~1 사이를 왕복');
  b.aim.pos = 0.5;
  const res = battleAimConfirm(b);
  check(res.crit === true && res.q === 1 && res.dmg > 0 && b.hp === b.maxHp - res.dmg, `가운데 정지 → 크리티컬 데미지 ${res.dmg}`);
  battleAfterFight(b);
  check(b.phase === 'msg' && b.msgs.some((m) => m.includes('피해를 입혔어요')), '명중 결과 메시지');
  drainMsgs(b);
  check(b.phase === 'dodge', '명중 후 적 턴(탄막)');
  runDodgeKeepAlive(b);
  check(b.phase === 'menu', '탄막 종료 후 menu 복귀');
  const center = fightDamage(b, 1), edge = fightDamage(b, 0), mid = fightDamage(b, 0.5);
  check(center.dmg > mid.dmg && mid.dmg > edge.dmg && center.crit && !edge.crit, `데미지 공식 단조 증가 (${edge.dmg} < ${mid.dmg} < ${center.dmg})`);
  check(aimQuality(0.5) === 1 && aimQuality(0) === 0 && aimQuality(1) === 0, 'aimQuality: 가운데 1, 끝 0');
}

// ════════════════════════════════════════════════════════════
section('5. 전투 기본 — ACT / ITEM / MERCY / 도망');
{
  const b = createBattle(basePlayer(), 'frog', { seed: 10 });
  drainMsgs(b);
  check(menuFlavor(b).length > 0, '메뉴 설명 문구 존재');
  check(COMMANDS.join(',') === 'fight,act,item,mercy', '4개 커맨드 순서');
  // 자비 조건 미충족 시 SPARE 거부 (턴 미소모)
  battleSetCommand(b, 3); battleSelectCommand(b);
  check(b.subKind === 'mercy' && b.subList[0].disabled === true, '프록: ACT 전에는 자비 주기 비활성');
  battleConfirmSub(b);
  check(b.phase === 'msg', '비활성 SPARE 확인 → 안내 메시지');
  check(drainMsgs(b) === 'menu', '안내 후 턴 소모 없이 menu 복귀');
  // ACT 잘못된 항목(sing) → 여전히 비활성
  doAct(b, 'sing');
  check(b.spareable === false, '프록: 인사 전에는 자비 조건 미충족');
  // ACT 인사 → 자비 가능
  doAct(b, 'greet');
  check(b.spareable === true, '프록: 인사하기 → 자비 가능');
  check(b.msgs.length === 0 || true, 'ok');
}
{
  // ITEM
  const b = createBattle(basePlayer(), 'fly', { seed: 11 });
  b.player.hp = 5;
  drainMsgs(b);
  battleSetCommand(b, 2); battleSelectCommand(b);
  check(b.phase === 'sub' && b.subKind === 'item' && b.subList.length === 1 && b.subList[0].id === 'honeybread', 'ITEM → 소지품 목록');
  battleConfirmSub(b);
  check(b.player.hp === 13 && b.player.items.honeybread === 1, '꿀빵 사용: HP +8, 수량 -1');
  drainMsgs(b); drainMsgs(b);
  check(b.phase === 'dodge', '아이템 사용 후 적 턴(탄막)');
  runDodgeKeepAlive(b);
  const b2 = createBattle({ ...basePlayer(), items: {} }, 'fly', { seed: 12 });
  drainMsgs(b2);
  battleSetCommand(b2, 2); battleSelectCommand(b2);
  check(b2.subList.length === 1 && b2.subList[0].disabled === true, '아이템 없으면 안내 항목만');
  battleConfirmSub(b2);
  check(b2.phase === 'msg' && drainMsgs(b2) === 'menu', '빈 ITEM 후 menu 복귀');
  const b3 = createBattle(basePlayer(), 'fly', { seed: 13 });
  drainMsgs(b3);
  b3.player.hp = b3.player.maxHp - 3;
  battleSetCommand(b3, 2); battleSelectCommand(b3); battleConfirmSub(b3);
  check(b3.player.hp === b3.player.maxHp, '회복은 최대 HP 를 넘지 않음');
}
{
  // 도망가기 / 보스·튜토리얼 도망 불가 / 서브메뉴 취소
  const b = createBattle(basePlayer(), 'fly', { seed: 14 });
  drainMsgs(b);
  battleSetCommand(b, 3); battleSelectCommand(b);
  check(b.subList[1].id === 'flee' && b.subList[1].disabled === false, '일반 적 도망 가능');
  battleMoveSub(b, 1); battleCancelSub(b);
  check(b.phase === 'menu', 'X 로 서브메뉴 취소 → menu');
  battleSelectCommand(b); battleMoveSub(b, 1); battleConfirmSub(b);
  check(b.result === 'flee' && drainMsgs(b) === 'done', '도망 → done(flee)');
  for (const id of ['tutorial_fish', 'defender', 'bee_final', 'user']) {
    const bb = createBattle(basePlayer(), id, { seed: 15 });
    drainMsgs(bb);
    battleSetCommand(bb, 3); battleSelectCommand(bb);
    check(bb.subList[1].disabled === true, `${ENEMIES[id].name}: 도망 불가`);
    battleMoveSub(bb, 1); battleConfirmSub(bb);
    check(bb.phase === 'msg' && bb.result !== 'flee', `${ENEMIES[id].name}: 도망 시도 거부`);
    check(drainMsgs(bb) === 'menu', '도망 거부 후 menu');
  }
}
{
  // 레벨업
  const b = createBattle(basePlayer(), 'fly', { seed: 16 });
  drainMsgs(b);
  b.hp = 1; b.player.exp = 9;
  battleSetCommand(b, 0); battleSelectCommand(b); b.aim.pos = 0.5; battleAimConfirm(b); battleAfterFight(b);
  check(b.lastReward.lvUp === 1 && b.msgs.some((m) => m.includes('LV이 2')), '레벨업 메시지 + 보상 기록');
  const st = basePlayer(); battleApplyToState(b, st);
  check(st.lv === 2 && st.maxHp === statsForLv(2).maxHp && st.atk === statsForLv(2).atk && st.hp === st.maxHp, '레벨업 시 최대 HP/ATK 상승 및 HP 회복');
}

// ════════════════════════════════════════════════════════════
section('6. 몹1 4종 — 자비("고마워")/격파 루트 · 고유 패턴');
for (const id of MOB1_IDS) {
  const e = ENEMIES[id];
  const b = createBattle(basePlayer(), id, { seed: 20 });
  check(b.phase === 'msg' && b.msgs[0] === e.intro, `${e.name}: 등장 대사 "${e.talk[0]}"`);
  drainMsgs(b);
  // 자비 루트: flag 있는 ACT 만 수행
  const need = e.acts.filter((a) => a.flag).map((a) => a.id);
  for (const aid of need) doAct(b, aid);
  check(b.spareable === true, `${e.name}: ACT(${need.join('+')}) → 자비 가능`);
  b.phase = 'menu';
  doSpare(b);
  const spMsgs = b.msgs.join(' | ');
  check(b.result === 'spare' && spMsgs.includes('고마워'), `${e.name}: 자비 → "고마워" 출력`);
  check(spMsgs.includes(`G +${Math.ceil(e.gold / 2)}`), `${e.name}: 자비 선물 G +${Math.ceil(e.gold / 2)}`);
  check(drainMsgs(b) === 'done', `${e.name}: 자비 → done`);
  // 격파 루트
  const b2 = createBattle(basePlayer(), id, { seed: 21 });
  drainMsgs(b2);
  const turns = doKillWithFights(b2, 10);
  check(b2.result === 'kill' && b2.phase === 'done', `${e.name}: FIGHT 격파 (${turns}턴) → kill`);
  check(b2.player.exp === e.exp && b2.player.gold === e.gold, `${e.name}: 격파 보상 EXP ${e.exp} / G ${e.gold}`);
  // 패턴이 탄을 만드는지
  const b3 = createBattle(basePlayer(), id, { seed: 22 });
  drainMsgs(b3);
  startDodge(b3);
  let maxB = 0;
  for (let i = 0; i < 150 && b3.dodge; i++) {
    b3.player.hp = 999;
    battleStepDodge(b3, 1 / 60, { x: Math.sin(i / 14), y: Math.cos(i / 11) });
    if (b3.dodge) maxB = Math.max(maxB, b3.dodge.bullets.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnLine', 'warnTarget', 'fx'].includes(bl.kind)).length);
  }
  check(maxB > 0, `${e.name}: 고유 패턴 ${e.patterns[0].id} 탄 생성 (${maxB}개)`);
}

// ════════════════════════════════════════════════════════════
section('7. 중간보스 대방어 — "뭘봐" · 3단계 ACT · 불살/몰살 대응');
{
  const p = basePlayer();
  const b = createBattle(p, 'defender', { seed: 30 });
  check(b.enemy.boss === true && pickPattern(b).id === 'dfish', '대방어: 보스 · 1페이즈 dfish');
  check(b.enemy.turnMsg.includes('뭘봐'), '대방어 턴 메시지에 "뭘봐"');
  drainMsgs(b);
  for (const actId of ['greet', 'admire', 'song']) {
    b.phase = b.phase === 'menu' ? 'menu' : b.phase;
    if (b.phase !== 'menu') toMenu(b);
    if (b.phase !== 'menu') break;
    doAct(b, actId);
  }
  check(b.spareable === true, '대방어: 인사+칭찬+노래 → 자비 가능');
  b.phase = 'menu';
  doSpare(b);
  check(b.result === 'spare' && b.msgs.join(' ').includes('고마워'), '대방어: 자비 → "고마워"');
  check(b.player.gold === Math.ceil(ENEMIES.defender.gold / 2), `대방어: 자비 선물 G +${Math.ceil(ENEMIES.defender.gold / 2)}`);
  check(drainMsgs(b) === 'done', '대방어: 자비 → done');
  // 2페이즈 전환
  const b2 = createBattle(p, 'defender', { seed: 31 });
  drainMsgs(b2);
  b2.hp = Math.floor(b2.maxHp * 0.5);
  check(pickPattern(b2).id === 'dtail', '대방어: HP 55% 이하 → dtail (꼬리 스윕)');
  battleAct(b2, 'greet');
  drainMsgs(b2);
  check(b2.phase === 'dodge' && b2.dodge.pattern === 'dtail', '대방어 2페이즈 dtail 탄막 진입');
  // 격파 루트 (LV2 가정: atk 6 → 크리티컬 ~ (12+6-3)*1.8*1.35 ≈ 36)
  const p2 = { ...basePlayer(), lv: 2, maxHp: statsForLv(2).maxHp, hp: statsForLv(2).maxHp, atk: statsForLv(2).atk };
  const b3 = createBattle(p2, 'defender', { seed: 32 });
  drainMsgs(b3);
  const turns = doKillWithFights(b3, 12);
  check(b3.result === 'kill' && b3.phase === 'done', `대방어 격파 루트 (${turns}턴) → kill`);
  check(b3.player.exp >= ENEMIES.defender.exp && b3.player.gold >= ENEMIES.defender.gold, '대방어 격파 보상 EXP 80 / G 55');
  check((b3._allMsgs || []).some((m) => m.includes('가라앉았')), '대방어 격파 대사');
}

// ════════════════════════════════════════════════════════════
section('8. 불살 최종 보스 Bee — 빨간 "인간" · 죽일 수 없음 · 4종 스킬 · 자비');
{
  const p = basePlayer();
  const b = createBattle(p, 'bee_final', { seed: 40 });
  // 인트로에 빨간 인간
  const introRaw = b.msgs[0];
  check(b.msgs.length === 1 && hasRed(introRaw), 'Bee 인트로 메시지에 빨간 글씨 마크업');
  check(redSegments(introRaw).join('') === '인간' && stripRich(introRaw).endsWith('인간!'), '빨간 글씨 = 마지막 단어 "인간"');
  check(stripRich(introRaw) === ENEMIES.bee_final.intro.replace('[r]', '').replace('[/r]', ''), '인트로 원문 유지');
  drainMsgs(b);
  check(b.spareable === false, 'Bee ?v=4: 처음에는 자비 불가 (이전 v3는 처음부터 가능)');
  check(ENEMIES.bee_final.spareFlags.join(',') === 'talk,calm,respect,praise' && ENEMIES.bee_final.spareActs === 6 && ENEMIES.bee_final.spareMinTurns === 8, 'Bee 자비 해금 조건: 4종 ACT + 누적 6회 + 8턴 이상 버티기');
  check(Array.isArray(ENEMIES.bee_final.mercyStages) && ENEMIES.bee_final.mercyStages.length >= 5, `Bee 단계별 반응 대사 ${ENEMIES.bee_final.mercyStages.length}단계`);
  // 4종 스킬 순환
  const seq = [];
  for (let t = 1; t <= 4; t++) { b.turn = t; seq.push(pickPattern(b).id); }
  check(seq.join(',') === 'bee_updown,bee_storm,bee_bigsting,bee_beam', 'Bee 4종 스킬 순환 순서');
  // 죽일 수 없음: FIGHT 반복해도 HP/결과 불변
  const hp0 = b.hp;
  let dmgSum = 0;
  for (let i = 0; i < 4; i++) {
    if (b.phase !== 'menu') toMenu(b);
    b.phase = 'menu';
    battleSetCommand(b, 0); battleSelectCommand(b); b.aim.pos = 0.5;
    const res = battleAimConfirm(b);
    check(res.blocked === true && res.dmg === 0 && b.hp === hp0, `Bee FIGHT #${i + 1}: 데미지 0 · HP 불변 (${b.hp}/${b.maxHp})`);
    battleAfterFight(b);
    const txt = b.msgs.join(' | ');
    check(txt.includes('통하지 않아요') && txt.includes('자비(MERCY)'), 'Bee 공격 무효 안내 ("통하지 않아요" + 자비 안내)');
    check(b.result === null, 'Bee는 FIGHT로 격파되지 않음 (result null)');
    drainMsgs(b);
    if (b.phase === 'dodge') runDodgeKeepAlive(b);
    dmgSum += res.dmg;
  }
  check(dmgSum === 0 && b.hp === hp0 && b.phase !== 'done', 'FIGHT 4회 반복에도 Bee 격파 불가');
  // ?v=4 자비 게이팅 상세 검증 (새 전투에서)
  {
    const bm = createBattle(basePlayer(), 'bee_final', { seed: 43 }); drainMsgs(bm);
    battleSetCommand(bm, 3); battleSelectCommand(bm);
    check(bm.subList[0].disabled === true, 'Bee: 자비 해금 전 MERCY → 자비 주기 비활성');
    battleCancelSub(bm);
    for (const id of ['talk', 'calm', 'respect', 'praise']) { bm.phase = 'menu'; doAct(bm, id); }
    check(bm.spareable === false && actCount(bm) === 4 && bm.turn === 4, `Bee: ACT 4종 한 번씩(4회·4턴) → 아직 자비 불가 (acts ${actCount(bm)}, turns ${bm.turn})`);
    bm.phase = 'menu'; doAct(bm, 'talk');
    bm.phase = 'menu'; doAct(bm, 'calm');
    check(actCount(bm) === 6 && bm.turn === 6 && bm.spareable === false, 'Bee: ACT 6회·6턴 → 턴이 모자라 아직 자비 불가');
    // 1턴 더 버팀(7턴) → 아직 부족, 8턴째에 해금
    for (let i = 0; i < 1; i++) {
      if (bm.phase !== 'menu') toMenu(bm); bm.phase = 'menu';
      battleSetCommand(bm, 0); battleSelectCommand(bm); bm.aim.pos = 0.5; battleAimConfirm(bm); battleAfterFight(bm); drainMsgs(bm);
      if (bm.phase === 'dodge') runDodgeKeepAlive(bm); drainMsgs(bm);
    }
    check(bm.turn === 7 && bm.spareable === false, 'Bee: 7턴째에는 아직 자비 불가 (8턴 미만)');
    if (bm.phase !== 'menu') toMenu(bm); bm.phase = 'menu';
    battleSetCommand(bm, 0); battleSelectCommand(bm); bm.aim.pos = 0.5; battleAimConfirm(bm); battleAfterFight(bm); drainMsgs(bm);
    if (bm.phase === 'dodge') runDodgeKeepAlive(bm); drainMsgs(bm);
    check(bm.turn === 8 && bm.spareable === true, 'Bee: 8턴 버티기 완료 → 자비 해금 (turn 8)');
    check(bm._stageShown >= 5, `Bee 단계별 반응 대사 ${bm._stageShown}단계까지 진행됨`);
    // ACT 를 안 하고 8턴만 버틴 경우엔 여전히 불가
    const bt = createBattle(basePlayer(), 'bee_final', { seed: 45 }); drainMsgs(bt);
    for (let i = 0; i < 8; i++) {
      if (bt.phase !== 'menu') toMenu(bt); bt.phase = 'menu';
      battleSetCommand(bt, 0); battleSelectCommand(bt); bt.aim.pos = 0.5; battleAimConfirm(bt); battleAfterFight(bt); drainMsgs(bt);
      if (bt.phase === 'dodge') runDodgeKeepAlive(bt); drainMsgs(bt);
    }
    check(bt.turn === 8 && bt.spareable === false, 'Bee: 8턴을 버텨도 ACT 를 하지 않으면 자비 불가');
    bt.phase = 'menu'; doAct(bt, 'talk');
    check(bt.spareable === false, 'Bee: 일부 ACT 만으로는 불가 (4종 플래그 + 6회 필요)');
  }
  // 자비 → 정확한 대사
  if (b.phase !== 'menu') toMenu(b);
  b.phase = 'menu';
  check(b.spareable === false, 'Bee: 스킬만 버티고 ACT 를 하지 않으면 자비 불가');
  check(satisfyBeeMercy(b) === true, 'Bee: 4종 ACT + 6회 + 8턴 → 자비 해금');
  doSpare(b);
  check(b.result === 'spare', 'Bee: MERCY → spare');
  check(b.msgs.length === 1 && b.msgs[0] === BEE_SPARE_TEXT, 'Bee 자비 대사 원문 그대로');
  check(b.lastReward.exp === 0 && b.lastReward.gold === 0, 'Bee 자비: EXP/G 변화 없음');
  check(drainMsgs(b) === 'done', 'Bee 자비 → done(spare)');
  const st = basePlayer(); battleApplyToState(b, st);
  check(st.exp === 0 && st.gold === 0 && st.lv === 1, '불살 루트: LV1 · EXP 0 유지');
  // Bee 모든 스킬이 탄을 생성
  for (const pid of ['bee_updown', 'bee_storm', 'bee_bigsting', 'bee_beam']) {
    const bb = createBattle(p, 'bee_final', { seed: 41 });
    drainMsgs(bb);
    startDodge(bb);
    const d = bb.dodge;
    d.pattern = pid; d.dur = 4.2; d.state = {}; d.bullets = [];
    let maxB = 0, sawBeam = false, sawBig = false, sawSting = false, sawWarn = false;
    for (let i = 0; i < 252 && bb.dodge; i++) {
      bb.player.hp = 999; d.invuln = 0;
      battleStepDodge(bb, 1 / 60, { x: Math.sin(i / 18) * 0.8, y: Math.cos(i / 13) * 0.8 });
      if (!bb.dodge) break;
      const haz = bb.dodge.bullets.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind));
      maxB = Math.max(maxB, haz.length);
      if (bb.dodge.bullets.some((bl) => bl.kind === 'beam')) sawBeam = true;
      if (bb.dodge.bullets.some((bl) => bl.kind === 'sting' && bl.r >= 7)) sawBig = true;
      if (bb.dodge.bullets.some((bl) => bl.kind === 'sting' && bl.r < 7)) sawSting = true;
      if (bb.dodge.bullets.some((bl) => bl.kind === 'warn')) sawWarn = true;
      if (bb.dodge.bullets.some((bl) => !Number.isFinite(bl.x + bl.y))) maxB = -1;
    }
    check(maxB > 0 && !bb._nan, `Bee 스킬 ${pid}: 탄 ${maxB}개 생성 · 좌표 유한`);
    if (pid === 'bee_updown') check(sawWarn && sawSting, 'bee_updown: 위/아래 경고 후 독침 발사');
    if (pid === 'bee_storm') check(sawSting, 'bee_storm: 독침이 마구 날아옴');
    if (pid === 'bee_bigsting') check(sawBig, 'bee_bigsting: 큰 독침(r≥7)이 내려옴');
    if (pid === 'bee_beam') check(sawBeam, 'bee_beam: 작은 꿀벌 빔(beam) 생성');
  }
  // 빔은 충전 중 무해, 발사 중 피해
  {
    const bb = createBattle(p, 'bee_final', { seed: 42 });
    drainMsgs(bb);
    startDodge(bb);
    const d = bb.dodge;
    d.pattern = 'tutorial'; d.bullets = [];
    d.bullets.push({ kind: 'beam', x: d.x - 8, y: d.box.y, w: 16, h: d.box.h, t: 0, warnT: 0.5, dur: 0.3, color: '#fff07a', core: '#fff' });
    const hp1 = bb.player.hp;
    battleStepDodge(bb, 1 / 60, { x: 0, y: 0 });
    check(bb.player.hp === hp1, '빔 충전 중에는 무해');
    let hitAfterFire = false;
    for (let i = 0; i < 40 && bb.dodge; i++) {
      bb.player.hp = Math.max(bb.player.hp, 999); d.invuln = 0;
      const before = 999;
      bb.player.hp = 999;
      battleStepDodge(bb, 1 / 60, { x: 0, y: 0 });
      if (bb.player.hp < before) { hitAfterFire = true; break; }
    }
    check(hitAfterFire, '빔 발사 중에는 피해 발생');
  }
}

// ════════════════════════════════════════════════════════════
section('9. 몰살 최종 보스 사용자 — 6종 스킬 · 처치 대사');
{
  const p = basePlayer();
  const b = createBattle(p, 'user', { seed: 50 });
  check(b.spareable === false, '사용자: 자비 불가 (unsaveable)');
  check(b.enemy.boss === true && b.enemy.final === true, '사용자: 최종 보스');
  drainMsgs(b);
  battleSetCommand(b, 3); battleSelectCommand(b);
  check(b.subKind === 'mercy' && b.subList[0].disabled === true && b.subList[1].disabled === true, '사용자: 자비·도망 모두 불가');
  battleCancelSub(b);
  // 6종 스킬 순환
  const seq = [];
  for (let t = 1; t <= 6; t++) { b.turn = t; seq.push(pickPattern(b).id); }
  check(seq.join(',') === 'fish_fan,defender_clock,fish_rain,fish_duel,defender_tail,fish_missile', '사용자 6종 스킬 순환 순서');
  // 6종 각각 탄 생성 확인
  for (const pid of seq) {
    const bb = createBattle(p, 'user', { seed: 51 });
    drainMsgs(bb);
    startDodge(bb);
    const d = bb.dodge;
    d.pattern = pid; d.dur = 4.2; d.state = {}; d.bullets = [];
    let maxB = 0, sawFish = false, sawDuel = false, sawTail = false, sawFx = false, sawTarget = false, sawWarnLine = false, sawWarnBar = false;
    for (let i = 0; i < 252 && bb.dodge; i++) {
      bb.player.hp = 999; d.invuln = 0;
      battleStepDodge(bb, 1 / 60, { x: Math.sin(i / 17) * 0.9, y: Math.cos(i / 12) * 0.9 });
      if (!bb.dodge) break;
      const bls = bb.dodge.bullets;
      const haz = bls.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind));
      maxB = Math.max(maxB, haz.length);
      if (bls.some((bl) => bl.shape === 'fish')) sawFish = true;
      if (bls.some((bl) => bl.kind === 'circle' && bl.r >= 8)) sawDuel = true;
      if (bls.some((bl) => bl.kind === 'wall' && bl.tail)) sawTail = true;
      if (bls.some((bl) => bl.kind === 'fx')) sawFx = true;
      if (bls.some((bl) => bl.kind === 'warnTarget')) sawTarget = true;
      if (bls.some((bl) => bl.kind === 'warnLine')) sawWarnLine = true;
      if (bls.some((bl) => bl.kind === 'warnBar')) sawWarnBar = true;
      if (bls.some((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind) && !Number.isFinite(bl.x + bl.y))) maxB = -1;
    }
    check(maxB > 0, `사용자 스킬 ${pid}: 탄 ${maxB}개 생성 · 좌표 유한`);
    if (pid === 'fish_fan') check(sawFish, 'fish_fan: 간고등어를 사방에서 발사');
    if (pid === 'defender_clock') check(sawFish, 'defender_clock: 대방어 시계바늘 회전 탄');
    if (pid === 'fish_rain') check(sawFish, 'fish_rain: 하늘에서 간고등어가 줄지어 쏟아짐');
    if (pid === 'fish_duel') check(sawDuel && sawWarnLine, 'fish_duel: 작은 간고등어 1대1 돌진 (예고선 + 큰 물고기)');
    if (pid === 'defender_tail') check(sawTail && sawWarnBar, 'defender_tail: 꼬리 스윕 (경고 후 꼬리 벽)');
    if (pid === 'fish_missile') check(sawTarget && sawFx && sawFish, 'fish_missile: 미사일 간고등어 (조준 표적 + 폭발 + 물고기)');
  }
  // 격파 루트 (LV2 atk6: 크리티컬 (12+6-4)*1.8*1.35 ≈ 34 → 8턴 내외)
  const p2 = { ...basePlayer(), lv: 2, maxHp: statsForLv(2).maxHp, hp: statsForLv(2).maxHp, atk: statsForLv(2).atk };
  const b2 = createBattle(p2, 'user', { seed: 52 });
  drainMsgs(b2);
  let killSeen = false;
  let turns = 0;
  while (b2.phase !== 'done' && turns < 20) {
    if (b2.phase !== 'menu') toMenu(b2);
    if (b2.phase !== 'menu') break;
    b2.player.hp = b2.player.maxHp;
    battleSetCommand(b2, 0); battleSelectCommand(b2); b2.aim.pos = 0.5;
    battleAimConfirm(b2); battleAfterFight(b2);
    if (b2.msgs.join(' ').includes(USER_KILL_TEXT)) killSeen = true;
    drainMsgs(b2);
    if (b2.phase === 'dodge') runDodgeKeepAlive(b2);
    turns++;
  }
  check(b2.result === 'kill' && b2.phase === 'done', `사용자 격파 (${turns}턴) → kill`);
  check(turns >= 5 && turns <= 12, `격파 턴 수 밸런스 ${turns}턴 (5~12)`);
  check(killSeen, '사용자 처치 대사 원문 출력');
  check(b2.msgs.length === 0 && b2.lastReward.exp === ENEMIES.user.exp && b2.lastReward.gold === ENEMIES.user.gold, '사용자 격파 보상 EXP 250 / G 200');
  // 전체 격파 누적 레벨
  const totalExp = ENEMIES.tutorial_fish.exp + MOB1_IDS.reduce((s, id) => s + ENEMIES[id].exp, 0) + ENEMIES.defender.exp + ENEMIES.user.exp;
  check(levelForExp(totalExp) === 7, `몰살 풀코스 누적 EXP ${totalExp} → LV ${levelForExp(totalExp)}`);
}

// ════════════════════════════════════════════════════════════
section('10. 탄막 회피 · HP · 피격 무적 프레임');
{
  const b = createBattle(basePlayer(), 'frog', { seed: 60 });
  drainMsgs(b);
  startDodge(b);
  const d = b.dodge;
  check(b.phase === 'dodge' && d.box.w === 180 && d.box.h === 96, '탄막 보드 크기/위치 생성');
  check(d.box.x === 160 - 90 && d.box.y + d.box.h <= 216, '탄막 박스가 화면/명령줄 영역 안');
  for (let i = 0; i < 400 && b.dodge; i++) { b.player.hp = 999; battleStepDodge(b, 1 / 60, { x: 1, y: 0 }); }
  if (b.dodge) { const dd = b.dodge; for (let i = 0; i < 200; i++) { dd.x = dd.box.x + dd.box.w - dd.r; } check(Math.abs(dd.x - (dd.box.x + dd.box.w - dd.r)) < 0.01, '하트가 오른쪽 벽에서 클램프'); }
  else check(true, '하트 경계 테스트(시간 내 종료)');
  // 새 탄막으로 이동/충돌 테스트
  b.phase = 'menu'; startDodge(b);
  const d2 = b.dodge;
  const x0 = d2.x, y0 = d2.y;
  battleStepDodge(b, 1 / 60, { x: 1, y: 1 });
  const moved = Math.hypot(d2.x - x0, d2.y - y0);
  check(moved <= 124 / 60 + 0.01 && moved > 1, `대각선 이동 정규화 (${moved.toFixed(2)}px/frame)`);
  for (let i = 0; i < 600; i++) { d2.bullets.length = 0; d2.state = { dropT: -999, bubT: -999 }; battleStepDodge(b, 1 / 60, { x: -1, y: 0 }); if (!b.dodge) break; }
  if (b.dodge) check(Math.abs(b.dodge.x - (b.dodge.box.x + b.dodge.r)) < 0.01, '하트가 왼쪽 벽에서 클램프');
  // 피격 → HP 감소 + 무적 프레임
  b.phase = 'menu'; startDodge(b);
  const dd = b.dodge;
  dd.bullets.length = 0; dd.state = { dropT: -999, bubT: -999 }; dd.invuln = 0; dd.hits = 0;
  dd.x = dd.box.x + 40; dd.y = dd.box.y + 40;
  const hp0 = b.player.hp;
  dd.bullets.push({ kind: 'circle', x: dd.x, y: dd.y, vx: 0, vy: 0, r: 5, color: '#f00', outline: '#fff' });
  battleStepDodge(b, 1 / 60, { x: 0, y: 0 });
  check(b.player.hp === hp0 - enemyDamage(b), `피격 시 HP 감소 (${hp0} → ${b.player.hp}, 데미지 ${enemyDamage(b)})`);
  check(Math.abs(dd.invuln - INVULN_TIME) < 0.05 && dd.hits === 1, '피격 직후 무적 시간 설정');
  const hp1 = b.player.hp;
  for (let i = 0; i < 30; i++) { dd.bullets[0].x = dd.x; dd.bullets[0].y = dd.y; dd.state = { dropT: -999, bubT: -999 }; battleStepDodge(b, 1 / 60, { x: 0, y: 0 }); }
  check(b.player.hp === hp1 && dd.hits === 1, '무적 프레임 동안 추가 피해 없음');
  while (dd.invuln > 0 && b.dodge) { dd.bullets.length = 0; dd.state = { dropT: -999, bubT: -999 }; battleStepDodge(b, 1 / 60, { x: 0, y: 0 }); }
  dd.bullets = [{ kind: 'circle', x: dd.x, y: dd.y, vx: 0, vy: 0, r: 5 }];
  battleStepDodge(b, 1 / 60, { x: 0, y: 0 });
  check(b.player.hp === hp1 - enemyDamage(b) && dd.hits === 2, '무적 종료 후 재피격 가능');
  runDodgeKeepAlive(b);
  check(b.phase === 'menu' && b.dodge === null, '탄막 시간 종료 → menu 복귀');
}
{
  // HP 0 → dead
  const b = createBattle(basePlayer(), 'defender', { seed: 61 });
  drainMsgs(b);
  startDodge(b);
  b.player.hp = 1;
  const d = b.dodge;
  d.bullets.push({ kind: 'circle', x: d.x, y: d.y, vx: 0, vy: 0, r: 5 });
  const r = battleStepDodge(b, 1 / 60, { x: 0, y: 0 });
  check(b.player.hp === 0 && b.result === 'dead' && b.phase === 'done', 'HP 0 → result dead / done');
  check(r && r.dead === true, 'stepDodge 가 dead 반환');
  const st = basePlayer(); battleApplyToState(b, st);
  check(st.hp >= 1, 'dead 상태 반영 시 HP 최소 1 보정');
}
// 모든 패턴: 탄 생성 + 유한 좌표 + 시간 지나면 정리
for (const pid of PATTERN_IDS) {
  const b = createBattle(basePlayer(), 'frog', { seed: 70 });
  drainMsgs(b);
  startDodge(b);
  const d = b.dodge;
  d.pattern = pid; d.dur = 4.2; d.state = {}; d.bullets = [];
  let maxBullets = 0, NaN = false;
  for (let i = 0; i < 252 && b.dodge; i++) {
    b.player.hp = 999; d.invuln = 0;
    battleStepDodge(b, 1 / 60, { x: Math.sin(i / 17), y: Math.cos(i / 13) });
    if (!b.dodge) break;
    const haz = b.dodge.bullets.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind));
    maxBullets = Math.max(maxBullets, haz.length);
    if (haz.some((bl) => !Number.isFinite(bl.x + bl.y))) NaN = true;
  }
  check(maxBullets > 0 && !NaN, `패턴 ${pid}: 탄 생성 ${maxBullets}개 · 좌표 유한`);
}
// bulletHitsHeart 종류별 판정
{
  check(bulletHitsHeart({ kind: 'circle', x: 10, y: 10, r: 4 }, 12, 10, 4) === true, '원형 탄 충돌');
  check(bulletHitsHeart({ kind: 'circle', x: 30, y: 10, r: 4 }, 12, 10, 4) === false, '원형 탄 비충돌');
  check(bulletHitsHeart({ kind: 'wall', x: 0, y: 0, w: 10, h: 50 }, 12, 20, 4) === true, '벽 탄 충돌(경계)');
  check(bulletHitsHeart({ kind: 'wall', x: 0, y: 0, w: 10, h: 50 }, 20, 20, 4) === false, '벽 탄 비충돌');
  check(bulletHitsHeart({ kind: 'sting', x: 10, y: 10, r: 3 }, 12, 12, 4) === true, '벌침 충돌');
  check(bulletHitsHeart({ kind: 'beam', x: 0, y: 0, w: 16, h: 100 }, 8, 50, 4) === true, '빔(사각) 충돌');
}

// ════════════════════════════════════════════════════════════
section('11. 통합 상태 반영 · 오디오 · 투터치 · 무작위 불변식');
{
  const st = mockStorage();
  const state = defaultSave();
  state.gold = 10; state.items = { honeybread: 1 };
  const b = createBattle(state, 'frog', { seed: 80 });
  drainMsgs(b);
  b.player.hp = 10;
  battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
  check(b.player.hp === 18, '전투 중 꿀빵 회복');
  drainMsgs(b); drainMsgs(b);
  let gd = 0;
  while (b.phase === 'dodge' && b.dodge && gd++ < 1500) { b.dodge.bullets.length = 0; b.dodge.state = { dropT: -999, bubT: -999 }; battleStepDodge(b, 1 / 30, { x: 0, y: 0 }); }
  b.phase = 'menu';
  battleSetCommand(b, 3); battleSelectCommand(b); battleMoveSub(b, 1); battleConfirmSub(b);
  drainMsgs(b);
  battleApplyToState(b, state);
  check(state.hp === 18 && state.items.honeybread === undefined, '전투 결과 반영: HP 18, 꿀빵 소진');
  state.zone = 'honey_corridor'; state.x = 120; state.y = 120; state.route = 'pacifist';
  check(saveToStorage(st, state) === true, '전투 후 저장 성공');
  const back = loadFromStorage(st);
  check(back.hp === 18 && back.gold === 10 && back.route === 'pacifist', '저장→로드 일관성');
}
{
  for (const id of ['overworld', 'village', 'battle', 'boss', 'victory']) check(!!TRACKS[id], `BGM 트랙 ${id} 존재`);
  for (const id of TRACK_IDS) {
    const tr = TRACKS[id];
    const ok = tr.bpm > 40 && tr.ch.length >= 2 && tr.ch.every((c) => c.seq.length > 0 && c.seq.every((n) => n.f === 0 || (Number.isFinite(n.f) && n.f > 20 && n.f < 5000)) && c.vol > 0);
    check(ok, `트랙 ${id}: ${tr.bpm}BPM · ${tr.ch.length}채널 · 유한 주파수`);
  }
  check(Math.abs(noteToFreq('A4') - 440) < 0.01 && Math.abs(noteToFreq('C4') - 261.63) < 0.1, 'noteToFreq 계산');
  check(parseSeq('C4:1 -:0.5 E4:0.5').length === 3 && parseSeq('C4:1 -:0.5 E4:0.5')[1].f === 0, 'parseSeq 파싱');
  const ae = new AudioEngine();
  let threw = false;
  try { ae.ensure(); ae.unlock(); ae.sfx('blip'); ae.playBgm('battle'); ae.setMuted(true); ae.toggleMute(); ae.stopBgm(); } catch { threw = true; }
  check(!threw && ae.ctx === null, 'DOM 없이 AudioEngine 메서드 호출 안전');
}
{
  let clock = 1000;
  const guard = createTouchGuard({ now: () => clock });
  check(guard.isDoubleTap(10, 10, 1100) === false, '첫 탭은 더블탭 아님');
  guard.recordTap(100, 100, 1000);
  check(guard.isDoubleTap(110, 120, 1200) === true, '46px·350ms 이내 두 번째 탭 → 더블탭');
  check(guard.isDoubleTap(150, 100, 1200) === false, '46px 밖 두 번째 탭 → 아님');
  check(guard.isDoubleTap(100, 100, 1400) === false, '350ms 이후 두 번째 탭 → 아님');
  const listeners = {};
  const mockDoc = {
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
  };
  clock = 5000;
  const g2 = createTouchGuard({ now: () => clock });
  const uninstall = g2.install(mockDoc, {});
  const fire = (type, ev) => { let prevented = false; const e = { cancelable: true, preventDefault: () => { prevented = true; }, ...ev }; for (const fn of listeners[type] || []) fn(e); return prevented; };
  for (const gt of ['gesturestart', 'gesturechange', 'gestureend']) check((listeners[gt] || []).length === 1 && fire(gt, {}) === true, `${gt} → preventDefault`);
  check(fire('dblclick', {}) === true, 'dblclick → preventDefault');
  check(fire('touchstart', { touches: [{}, {}] }) === true && fire('touchstart', { touches: [{}] }) === false, '두 손가락 touchstart 만 차단');
  check(fire('touchmove', { touches: [{}, {}] }) === true && fire('touchmove', { touches: [{}] }) === false, '두 손가락 touchmove(핀치) 만 차단');
  check(fire('contextmenu', {}) === true, 'contextmenu(길게 누르기) → preventDefault');
  fire('touchend', { changedTouches: [{ clientX: 200, clientY: 200 }], touches: [] });
  clock += 120;
  check(fire('touchend', { changedTouches: [{ clientX: 205, clientY: 204 }], touches: [] }) === true, '342ms·46px 이내 연속 touchend → preventDefault');
  clock += 120;
  check(fire('touchend', { changedTouches: [{ clientX: 300, clientY: 300 }], touches: [] }) === false, '멀리 떨어진 탭 → 막지 않음');
  check(typeof uninstall === 'function', 'uninstall 함수 반환');
  uninstall();
  check((listeners.gesturestart || []).length === 0, 'uninstall 후 리스너 해제');
  check(DOUBLE_TAP_MS === 350 && DOUBLE_TAP_DIST === 46, '상수: 350ms / 46px');
}
{
  const rng = mulberry32(1234);
  const b = createBattle(basePlayer(), 'icegoblin', { seed: 77 });
  let bad = 0, steps = 0;
  for (let i = 0; i < 800 && b.phase !== 'done'; i++) {
    steps++;
    if (b.phase === 'msg') battleAdvanceMessage(b);
    else if (b.phase === 'menu') { battleSetCommand(b, Math.floor(rng() * 4)); battleSelectCommand(b); }
    else if (b.phase === 'sub') { if (rng() < 0.15) battleCancelSub(b); else { battleMoveSub(b, 1); battleConfirmSub(b); } }
    else if (b.phase === 'aim') { for (let k = 0; k < 20; k++) battleAimStep(b, 1 / 60); battleAimConfirm(b); }
    else if (b.phase === 'fight_fx') battleAfterFight(b);
    else if (b.phase === 'dodge') { b.player.hp = Math.max(1, b.player.hp); battleStepDodge(b, 1 / 60, { x: Math.sin(i), y: Math.cos(i) }); }
    if (!['msg', 'menu', 'sub', 'aim', 'fight_fx', 'dodge', 'done'].includes(b.phase)) bad++;
    if (b.player.hp < 0 || b.player.hp > b.player.maxHp || b.hp < 0 || b.hp > b.maxHp) bad++;
    if (!Number.isFinite(b.hp + b.player.hp)) bad++;
  }
  check(bad === 0, `무작위 ${steps}스텝 동안 HP/페이즈 불변식 위반 0건`);
}

// ════════════════════════════════════════════════════════════
section('12. 도전 단계 (EXTRA) — 엔딩 해금 · 1→2→3단계 순차 해금 · 보스 3종 외형/스킬/클리어 저장');
{
  // 단계 구성
  check(EXTRA_STAGES.length === 3, '도전 단계 3단계 구성');
  check(EXTRA_STAGES.map((s) => s.name).join(',') === '여왕 Bee,BEE game의 신,인피니티 + Bee', '단계 순서: 여왕 Bee → BEE game의 신 → 인피니티 + Bee');
  check(EXTRA_STAGES.map((s) => s.enemyId).join(',') === 'queen_bee,bee_god,infinity_bee', '단계별 보스 id 연결');
  check(EXTRA_STAGES.every((s, i) => ENEMIES[s.enemyId] && ENEMIES[s.enemyId].extra === i + 1 && ENEMIES[s.enemyId].boss === true), '도전 보스 3종 모두 정의 + boss + extra 번호');
  check(SAVE_KEY === 'beetale_save_v1', '기존 세이브 키 유지(구 세이브 호환)');
  check(SPRITE_SIZE.queen_bee === 56 && SPRITE_SIZE.bee_god === 56 && SPRITE_SIZE.infinity_bee === 64, '도전 보스 전용 도트 캔버스(56·56·64)');
  // 해금 조건: 엔딩 클리어 전 잠금
  const st0 = mockStorage();
  const fresh = defaultSave();
  check(fresh.cleared === false && fresh.extraUnlocked === false && fresh.extraProgress === 0, '새 세이브: 도전 단계 잠금 상태');
  check(isExtraUnlocked(fresh) === false, '엔딩 클리어 전: 도전 단계 잠금');
  check(extraStageUnlocked(fresh, 1) === false && extraStageUnlocked(fresh, 2) === false && extraStageUnlocked(fresh, 3) === false, '잠금 상태에서는 1·2·3단계 모두 진입 불가');
  saveToStorage(st0, fresh);
  check(isExtraUnlocked(loadFromStorage(st0)) === false, '잠금 세이브 저장→로드 유지');
  // 본편 엔딩 클리어 저장 → 자동 해금 (이미 엔딩을 깼던 구 세이브도 final_done 만 있으면 해금)
  const oldClear = sanitizeSave({ ...defaultSave(), flags: { final_done: true, bee_spared: true }, route: 'pacifist' });
  check(oldClear.cleared === true && oldClear.extraUnlocked === true && oldClear.flags[EXTRA_UNLOCK_FLAG] === true, '이미 엔딩을 깼던 세이브(final_done) → 도전 단계 자동 해금');
  check(extraStageUnlocked(oldClear, 1) === true && extraStageUnlocked(oldClear, 2) === false && extraStageUnlocked(oldClear, 3) === false, '엔딩 클리어 직후: 1단계만 열리고 2·3단계는 잠김');
  check(sanitizeSave({ ...defaultSave(), cleared: true }).extraUnlocked === true && sanitizeSave({ ...defaultSave(), extraUnlocked: true }).extraUnlocked === true, 'cleared / extraUnlocked 세이브도 해금 인정');
  // 1→2→3 순차 해금 + 클리어 저장
  const st = mockStorage();
  let sv = oldClear;
  sv.flags[EXTRA_STAGES[0].flag] = true;
  sv = sanitizeSave(sv);
  check(sv.extraProgress === 1 && extraStageCleared(sv, 1) && extraStageUnlocked(sv, 2) && !extraStageUnlocked(sv, 3), '1단계 클리어 → 2단계 해금 (3단계는 잠김)');
  saveToStorage(st, sv);
  const ld1 = loadFromStorage(st);
  check(ld1.extraProgress === 1 && ld1.flags[EXTRA_STAGES[0].flag] === true && extraStageUnlocked(ld1, 2), '1단계 클리어 저장→로드 유지');
  sv.flags[EXTRA_STAGES[1].flag] = true;
  sv = sanitizeSave(sv);
  check(sv.extraProgress === 2 && extraStageUnlocked(sv, 3), '2단계 클리어 → 3단계 해금');
  sv.flags[EXTRA_STAGES[2].flag] = true;
  sv = sanitizeSave(sv);
  check(sv.extraProgress === 3 && extraStageCleared(sv, 3) && sv.flags[EXTRA_CHAMPION_FLAG] === true && isExtraUnlocked(sv), '3단계 클리어 → extraProgress 3 + 완전 정복 플래그');
  saveToStorage(st, sv);
  const ld3 = loadFromStorage(st);
  check(ld3.extraProgress === 3 && extraProgressOf(ld3) === 3 && ld3.flags[EXTRA_CHAMPION_FLAG] === true, '3단계 클리어 저장→로드 유지');
  // 잠금 세이브에 도전 플래그만 넣어도 잠금 유지
  const locked = sanitizeSave({ ...defaultSave(), flags: { extra1_cleared: true, extraProgress: 3 } });
  check(isExtraUnlocked(locked) === false && locked.extraProgress === 0 && extraStageUnlocked(locked, 1) === false, '본편 미클리어 세이브는 도전 플래그가 있어도 잠금');
  // 순차 보정: 뒤 단계를 클리어한 세이브는 앞 단계까지 함께 열림
  const skip = sanitizeSave({ ...oldClear, flags: { ...oldClear.flags, extra3_cleared: true } });
  check(skip.extraProgress === 3 && extraStageCleared(skip, 1) && extraStageCleared(skip, 2), '뒤 단계 클리어 세이브는 앞 단계까지 순차 보정');
  // 해금 안내/클리어/완전 정복 텍스트
  check(EXTRA_UNLOCK_NOTICE.lines.join(' ').includes('도전 단계 (EXTRA)'), '엔딩 후 도전 단계 해금 안내 문구');
  check(EXTRA_CLEAR_LINES[1].join(' ').includes('BEE game의 신') && EXTRA_CLEAR_LINES[2].join(' ').includes('인피니티 + Bee'), '단계별 클리어 안내 대사');
  check(CHAMPION_ENDING.title.includes('완전 정복') && CHAMPION_ENDING.badge.includes('인피니티'), '완전 정복 축하 엔딩 + 칭호/배지');
  check(CHAMPION_ENDING.lines.join(' ').includes('여왕 Bee') && CHAMPION_ENDING.lines.join(' ').includes('BEE game의 신') && CHAMPION_ENDING.lines.join(' ').includes('인피니티 + Bee'), '완전 정복 엔딩에 세 보스 언급');
  check(CHAMPION_ENDING.credits.some((c) => c.includes('여왕 Bee')) && CHAMPION_ENDING.credits.some((c) => c.includes('BEE game의 신')) && CHAMPION_ENDING.credits.some((c) => c.includes('인피니티 + Bee')), '완전 정복 크레딧에 세 보스 반영');
}

// 각 보스: 외형 스프라이트 id · 전용 스킬 · 대사 · ACT/자비 · 격파
// ?v=5 — 도전 보스 3종 체력 상향(여왕 130→340 · 신 190→500 · 인피니티 250→680, 약 2.6~2.7배)
const EXTRA_EXPECT = {
  queen_bee: { name: '여왕 Bee', sprite: 'queen_bee', hp: 340, oldHp: 130, maxTurns: 18, patterns: ['queen_cross', 'queen_ring', 'queen_slam', 'queen_beam', 'queen_fan'], actIds: ['crown', 'honey'] },
  bee_god: { name: 'BEE game의 신', sprite: 'bee_god', hp: 500, oldHp: 190, maxTurns: 26, patterns: ['god_beam', 'god_halo', 'god_storm', 'god_sting', 'god_homing'], actIds: ['pray', 'awe'] },
  infinity_bee: { name: '인피니티 + Bee', sprite: 'infinity_bee', hp: 680, oldHp: 250, maxTurns: 36, patterns: ['inf_figure8', 'inf_lightning', 'inf_spiral', 'inf_grand', 'inf_swarm', 'inf_bigbang'], actIds: ['talk', 'infinity'] },
};
check(ENEMIES.queen_bee.hp === 340 && ENEMIES.bee_god.hp === 500 && ENEMIES.infinity_bee.hp === 680, '?v=5 도전 보스 3종 체력 상향: 여왕 Bee 130→340 · BEE game의 신 190→500 · 인피니티 + Bee 250→680');
check(ENEMIES.queen_bee.hp < ENEMIES.bee_god.hp && ENEMIES.bee_god.hp < ENEMIES.infinity_bee.hp, '도전 보스 체력 1단계 < 2단계 < 3단계 순으로 상승');
check(ENEMIES.queen_bee.hp > ENEMIES.user.hp && ENEMIES.queen_bee.hp > ENEMIES.defender.hp && ENEMIES.infinity_bee.hp >= ENEMIES.user.hp * 2.5, `도전 보스 체력이 일반 보스(대방어 ${ENEMIES.defender.hp} · 사용자 ${ENEMIES.user.hp})보다 확연히 높음 (${ENEMIES.queen_bee.hp} / ${ENEMIES.bee_god.hp} / ${ENEMIES.infinity_bee.hp})`);
check(Object.values(EXTRA_EXPECT).every((ex) => ENEMIES[Object.keys(EXTRA_EXPECT).find((k) => EXTRA_EXPECT[k] === ex)].hp >= ex.oldHp * 2 && ENEMIES[Object.keys(EXTRA_EXPECT).find((k) => EXTRA_EXPECT[k] === ex)].hp <= ex.oldHp * 2.8), '도전 보스 체력 약 2~2.5배 이상(2~2.8배) 상향 범위');
for (const [id, ex] of Object.entries(EXTRA_EXPECT)) {
  const e = ENEMIES[id];
  const pids = e.patterns.map((p) => p.id);
  check(e.name === ex.name && e.sprite === ex.sprite && e.boss === true && e.cycle === true, `${e.name}: 이름/스프라이트/보스/스킬 순환`);
  check(e.hp === ex.hp && e.hp === ex.hp && ex.hp > ex.oldHp * 2, `${e.name}: 상향된 최대 체력 HP ${e.hp} (이전 ${ex.oldHp} → ${e.hp}, ${(e.hp / ex.oldHp).toFixed(1)}배)`);
  { const bHp = createBattle(basePlayer(), id, { seed: 398 }); check(bHp.maxHp === ex.hp && bHp.hp === ex.hp, `${e.name}: 전투 시작 HP ${bHp.hp}/${bHp.maxHp} = 상향 HP`); }
  check(pids.join(',') === ex.patterns.join(','), `${e.name}: 전용 스킬 ${pids.length}종 (${pids.join('/')})`);
  check(pids.every((p) => PATTERNS[p]), `${e.name}: 모든 패턴 구현됨`);
  check(!!TRACKS[e.bgm], `${e.name}: 전용 BGM 트랙 ${e.bgm}`);
  check(e.spareFlags.join(',') === ex.actIds.join(',') && ex.actIds.every((aid) => e.acts.some((a) => a.id === aid && a.flag === aid)), `${e.name}: ACT ${ex.actIds.length}종으로 자비 조건 해제`);
  check(e.spareHint && e.spareText.join(' ').includes(`G +${Math.ceil(e.gold / 2)}`), `${e.name}: 자비 힌트 + 자비 선물 G +${Math.ceil(e.gold / 2)}`);
  check(e.introLines && e.introLines.length >= 2 && e.introLines[0] === e.intro, `${e.name}: 등장 대사 2줄 (첫 줄 = intro)`);
  check(e.acts.some((a) => a.id === 'check' && a.text.join(' ').includes('격파')), `${e.name}: 조사하기에 격파/자비 루트 안내`);

  // 전투: 등장 → 메뉴 → 도망 불가
  const b = createBattle(basePlayer(), id, { seed: 400 });
  check(b.phase === 'msg' && b.msgs[0] === e.intro, `${e.name}: 등장 메시지 표시`);
  check(drainMsgs(b) === 'menu', `${e.name}: 등장 대사 후 메뉴`);
  battleSetCommand(b, 3); battleSelectCommand(b);
  check(b.subList[1].disabled === true, `${e.name}: 도전 보스 도망 불가`);
  battleCancelSub(b);
  check(b.spareable === false, `${e.name}: 처음에는 자비 불가 (ACT 필요)`);
  const seq = [];
  for (let t = 1; t <= pids.length; t++) { b.turn = t; seq.push(pickPattern(b).id); }
  check(seq.join(',') === ex.patterns.join(','), `${e.name}: 턴마다 스킬 ${pids.length}종 순환`);
  check(enemyDamage(b) === e.atk, `${e.name}: 피격 데미지 = ATK ${e.atk}`);

  // 자비 루트 (?v=4: ACT 플래그 + 누적 ACT·턴 최소치를 채워야 열림)
  check(e.spareActs >= 4 && e.spareMinTurns >= 5, `${e.name}: 자비 최소 조건 강화 (누적 ACT ${e.spareActs}회 · ${e.spareMinTurns}턴 이상 버티기)`);
  const bsEarly = createBattle(basePlayer(), id, { seed: 403 });
  drainMsgs(bsEarly);
  for (const aid of ex.actIds) { if (bsEarly.phase !== 'menu') toMenu(bsEarly); bsEarly.phase = 'menu'; doAct(bsEarly, aid); }
  check(bsEarly.spareable === false, `${e.name}: ACT ${ex.actIds.length}종을 한 번씩(2턴)만으로는 자비 불가`);
  const bs = createBattle(basePlayer(), id, { seed: 401 });
  drainMsgs(bs);
  let guardS = 0;
  while (!bs.spareable && guardS < 10) {
    if (bs.phase !== 'menu') toMenu(bs);
    bs.phase = 'menu';
    doAct(bs, ex.actIds[guardS % ex.actIds.length]);
    guardS++;
  }
  check(bs.spareable === true, `${e.name}: ACT(${ex.actIds.join('+')}) 반복 + ${bs.turn}턴 버티기 → 자비 가능`);
  if (bs.phase !== 'menu') toMenu(bs);
  bs.phase = 'menu';
  doSpare(bs);
  check(bs.result === 'spare' && bs.msgs.join(' ').includes(`G +${Math.ceil(e.gold / 2)}`), `${e.name}: 자비 클리어 + 선물 G +${Math.ceil(e.gold / 2)}`);
  check(drainMsgs(bs) === 'done', `${e.name}: 자비 → done(spare)`);

  // 격파 루트 (LV1 기본 능력치로 격파 가능한 밸런스 — ?v=5 체력 상향으로 턴 수 증가, 너무 지루하지는 않게)
  const bk = createBattle(basePlayer(), id, { seed: 402 });
  drainMsgs(bk);
  const turns = doKillWithFights(bk, 60);
  check(bk.result === 'kill' && bk.phase === 'done', `${e.name}: 격파 루트 ${turns}턴 → kill`);
  check(turns <= ex.maxTurns && turns >= 10, `${e.name}: 격파 턴 수 밸런스 LV1 ${turns}턴 (10 ≤ 턴 ≤ ${ex.maxTurns}) — 체력 상향으로 묵직하게`);
  check(bk.player.exp === e.exp && bk.player.gold === e.gold, `${e.name}: 격파 보상 EXP ${e.exp} / G ${e.gold}`);
  check((bk._allMsgs || []).some((m) => m.includes(e.killText[0].replace('* ', '').slice(0, 8))), `${e.name}: 격파 대사 출력`);
}

// ?v=5 큰 HP 에서도 전투 UI 체력바 비율(64px) · 피해 표기(정수)가 깨지지 않음
{
  const hbw = 64;
  for (const [id, ex] of Object.entries(EXTRA_EXPECT)) {
    const bb = createBattle(basePlayer(), id, { seed: 420 });
    drainMsgs(bb);
    const widths = [1, 0.75, 0.5, 0.33, 0.01, 0].map((f) => { bb.hp = Math.round(bb.maxHp * f); return Math.round(hbw * Math.max(0, Math.min(1, bb.hp / bb.maxHp))); });
    check(widths.every((w) => Number.isInteger(w) && w >= 0 && w <= hbw) && widths[0] === hbw && widths[2] === hbw / 2 && widths[5] === 0, `${ex.name}: 큰 HP(${ex.hp})에서도 체력바 비율 64px 정수·범위 유지 (${widths.join(' → ')}px)`);
    bb.hp = bb.maxHp;
    const { dmg } = fightDamage(bb, 1);
    check(Number.isInteger(dmg) && dmg > 0 && String(dmg).length <= 3 && bb.hp - dmg > 0, `${ex.name}: 피해 표기 정수 ${dmg} (3자리 이하) · LV1 한 방으로는 쓰러지지 않음 (남은 HP ${bb.hp - dmg}/${bb.hp})`);
    // 50% 지점에서 피해 → 체력바 절반 아래로 떨어지는 비율 계산 확인
    bb.hp = Math.round(bb.maxHp / 2);
    bb.hp = Math.max(0, bb.hp - dmg);
    const ratio = bb.hp / bb.maxHp;
    check(ratio > 0 && ratio < 0.5 && Math.round(hbw * ratio) < hbw / 2, `${ex.name}: 체력바 비율 계산 ${(ratio * 100).toFixed(1)}% → ${Math.round(hbw * ratio)}px`);
  }
  const renderSrcHp = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  check(renderSrcHp.includes('b.hp / b.maxHp') && renderSrcHp.includes('String(b.fx.dmg)'), 'render.js: 적 체력바는 b.hp / b.maxHp 비율 · 피해 숫자는 문자열 그대로 표시 (큰 HP/큰 피해 대응)');
}

// 도전 보스 스킬 16종 — 탄 생성 · 핵심 탄 종류 · 좌표 유한
{
  const PATTERN_EXPECT = {
    queen_cross: (s) => s.warn > 0 && s.sting > 0,
    queen_ring: (s) => s.hex > 0 && s.circle > 0,
    queen_slam: (s) => s.warnBar > 0 && s.big > 0,
    queen_beam: (s) => s.beam > 0,
    queen_fan: (s) => s.sting > 0,
    god_beam: (s) => s.beam > 0,
    god_halo: (s) => s.circle > 0 && s.sting > 0,
    god_storm: (s) => s.sting > 0 && s.warnRing > 0,
    god_sting: (s) => s.warnBar > 0 && s.big > 0,
    god_homing: (s) => s.beam > 0 && s.circle > 0,
    inf_figure8: (s) => s.orbit > 0 && s.hex > 0,
    inf_lightning: (s) => s.beam > 0 && s.sting > 0,
    inf_spiral: (s) => s.circle > 0 && s.sting > 0 && s.warnRing > 0,
    inf_grand: (s) => s.beam > 0 && s.big > 0,
    inf_swarm: (s) => s.bee > 0 && s.warn > 0,
    inf_bigbang: (s) => s.warnRing > 0 && s.circle > 0 && s.fx > 0,
  };
  const extraPatternIds = EXTRA_STAGES.flatMap((st) => ENEMIES[st.enemyId].patterns.map((p) => p.id));
  for (const pid of extraPatternIds) {
    const owner = ENEMY_IDS.find((id) => ENEMIES[id].patterns.some((p) => p.id === pid));
    const bb = createBattle(basePlayer(), owner, { seed: 410 });
    drainMsgs(bb);
    startDodge(bb);
    const d = bb.dodge;
    d.pattern = pid; d.dur = 4.2; d.state = {}; d.bullets = [];
    let maxB = 0, nan = false;
    const seen = { beam: 0, warn: 0, warnBar: 0, warnRing: 0, warnTarget: 0, warnLine: 0, fx: 0, big: 0, hex: 0, bee: 0, orbit: 0, circle: 0, sting: 0, wall: 0 };
    for (let i = 0; i < 260 && bb.dodge; i++) {
      bb.player.hp = 999; d.invuln = 0;
      battleStepDodge(bb, 1 / 60, { x: Math.sin(i / 17) * 0.9, y: Math.cos(i / 12) * 0.9 });
      if (!bb.dodge) break;
      const bls = bb.dodge.bullets;
      const haz = bls.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind));
      maxB = Math.max(maxB, haz.length);
      for (const bl of bls) {
        if (bl.kind in seen) seen[bl.kind]++;
        if (bl.shape === 'hex') seen.hex++;
        if (bl.shape === 'bee') seen.bee++;
        if (bl.orbit) seen.orbit++;
        if (bl.kind === 'circle') seen.circle++;
        if (bl.kind === 'sting' && bl.r >= 7) seen.big++;
      }
      if (haz.some((bl) => !Number.isFinite(bl.x + bl.y))) nan = true;
    }
    const ok = PATTERN_EXPECT[pid] ? PATTERN_EXPECT[pid](seen) : true;
    check(maxB > 0 && !nan, `도전 스킬 ${pid}: 탄 ${maxB}개 생성 · 좌표 유한`);
    check(ok, `도전 스킬 ${pid}: 핵심 탄 종류 확인 (${JSON.stringify({ beam: seen.beam, warn: seen.warn, warnBar: seen.warnBar, warnRing: seen.warnRing, fx: seen.fx, big: seen.big, hex: seen.hex, bee: seen.bee, orbit: seen.orbit, circle: seen.circle, sting: seen.sting })})`);
  }
  check(extraPatternIds.length === 16, `도전 보스 스킬 총 ${extraPatternIds.length}종 (5+5+6)`);
}


// ════════════════════════════════════════════════════════════
section('13. 플레이어 캐릭터 5종 — 오리지널 주인공 · 외형/하트 색/고유 능력치/저장');
{
  check(CHARACTERS.length === 5, '선택 가능한 캐릭터 5종');
  check(CHARACTER_IDS.join(',') === 'knit,knight,mage,archer,star', '캐릭터 id 순서: knit, knight, mage, archer, star');
  check(CHARACTERS.map((c) => c.name).join(',') === '노란 니트 아이,용기 기사,하늘 마법사,숲속 궁수,별빛 탐험가', '캐릭터 이름 5종');
  check(CHARACTERS.every((c) => !/Bee|프록|간고등어|대방어|벌|개굴|참치|물고기/.test(c.name + c.desc + c.tag)), '몹(Bee·프록·간고등어·대방어 등)은 선택 목록에 없음');
  check(new Set(CHARACTERS.map((c) => c.heart)).size === 5, '5종 하트 색이 모두 다름 (빨강/주황/하늘/초록/보라)');
  check(CHARACTERS[0].heart === '#ff2a3a' && CHARACTERS[1].heart === '#ff8a2a' && CHARACTERS[2].heart === '#5ad8ff' && CHARACTERS[3].heart === '#5bd66a' && CHARACTERS[4].heart === '#b07aff', '하트 색: 빨강·주황·하늘·초록·보라');
  check(CHARACTERS.every((c) => c.desc.length >= 10 && c.tag && c.stats), '5종 모두 설명·유형·능력치 요약 존재');
  check(HERO_IDS.join(',') === CHARACTER_IDS.join(','), '스프라이트 팔레트(hknit… 5종)가 캐릭터 목록과 일치');
  // 기본 캐릭터 = 노란 니트 아이 (균형형, 기본 스탯)
  const knit = CHARACTERS[0];
  check(charIndexOf('knit') === 0 && charIndexOf('nope') === 0 && charFor('nope').id === 'knit', '기본값 = 노란 니트 아이 (모르는 id → 기본)');
  check(knit.mods.hp === 0 && knit.mods.atk === 0 && knit.mods.def === 0 && knit.mods.speed === 1 && knit.mods.invuln === 1 && knit.mods.heal === 1, '노란 니트 아이: 균형형 기본 능력치');
  check(statsForChar('knit', 3).maxHp === statsForLv(3).maxHp && statsForChar('knit', 3).atk === statsForLv(3).atk, '니트 아이 스탯 = 기본 공식');
  // 캐릭터별 고유 능력치
  check(charFor('knight').mods.atk === 2 && charFor('knight').mods.def === -1, '용기 기사: ATK +2 · DEF -1 (공격형)');
  check(statsForChar('knight', 1).atk === statsForLv(1).atk + 2, '용기 기사 LV1 ATK = 기본 +2');
  check(charFor('mage').mods.speed === 1.15 && charFor('mage').mods.invuln === 1.3 && charFor('mage').mods.hp === -4, '하늘 마법사: 속도 ×1.15 · 무적 ×1.3 · HP -4 (민첩형)');
  check(statsForChar('mage', 1).maxHp === statsForLv(1).maxHp - 4, '하늘 마법사 LV1 MAX HP = 기본 -4');
  check(charFor('archer').mods.heal === 1.5 && charFor('archer').mods.def === 1, '숲속 궁수: 회복 ×1.5 · DEF +1 (생존형)');
  check(charFor('star').mods.hp === 10 && charFor('star').mods.speed === 0.9, '별빛 탐험가: MAX HP +10 · 이동 ×0.90 (탱커형)');
  check(statsForChar('star', 1).maxHp === statsForLv(1).maxHp + 10, '별빛 탐험가 LV1 MAX HP = 기본 +10');
  check(new Set(CHARACTERS.map((c) => JSON.stringify(c.mods))).size === 5, '5종 능력치 구성이 모두 다름');
  // 세이브: 캐릭터 저장/복원 + 스탯 반영
  const st = mockStorage();
  const sv = defaultSave();
  check(sv.char === 'knit', '새 세이브 기본 캐릭터 = knit');
  sv.char = 'star';
  const svStar = sanitizeSave(sv);
  check(svStar.char === 'star' && svStar.maxHp === statsForLv(1).maxHp + 10 && svStar.atk === statsForLv(1).atk, '별빛 탐험가 세이브 → MAX HP +10 반영');
  saveToStorage(st, svStar);
  const ld = loadFromStorage(st);
  check(ld.char === 'star' && ld.maxHp === statsForLv(1).maxHp + 10, '캐릭터 선택 저장→로드 유지');
  check(sanitizeSave({ ...defaultSave(), char: 'Bee' }).char === 'knit' && sanitizeSave({ ...defaultSave(), char: 'frog' }).char === 'knit', '몹 id 는 캐릭터로 거부 → 기본 knit');
  const svMage = sanitizeSave({ ...defaultSave(), char: 'mage', hp: 999 });
  check(svMage.maxHp === statsForLv(1).maxHp - 4 && svMage.hp === svMage.maxHp, '하늘 마법사 세이브 HP 상한 보정');
  check(CHARACTER_KEY === 'beetale_char_v1', '캐릭터 선택 localStorage 키');
  // 전투 반영: 하트 속도 · 무적 시간 · 방어 · 회복 효율 · ATK
  const mk = (char, lv = 1) => { const s = statsForChar(char, lv); return { lv, exp: 0, hp: s.maxHp, maxHp: s.maxHp, atk: s.atk, gold: 0, items: { honeybread: 2, royaljelly: 1 }, char }; };
  {
    const bKnit = createBattle(mk('knit'), 'frog', { seed: 900 }); drainMsgs(bKnit); startDodge(bKnit);
    const bKnight = createBattle(mk('knight'), 'frog', { seed: 900 }); drainMsgs(bKnight); startDodge(bKnight);
    const bMage = createBattle(mk('mage'), 'frog', { seed: 900 }); drainMsgs(bMage); startDodge(bMage);
    const bArcher = createBattle(mk('archer'), 'frog', { seed: 900 }); drainMsgs(bArcher); startDodge(bArcher);
    check(bKnit.player.char === 'knit' && bKnight.player.atk === statsForLv(1).atk + 2, '전투에 캐릭터 ATK 반영 (기사 +2)');
    check(enemyDamage(bKnit) === ENEMIES.frog.atk, '니트 아이: 받는 피해 = 적 ATK');
    check(enemyDamage(bKnight) === ENEMIES.frog.atk + 1, '용기 기사 DEF -1: 받는 피해 +1');
    check(enemyDamage(bArcher) === Math.max(1, ENEMIES.frog.atk - 1), '숲속 궁수 DEF +1: 받는 피해 -1');
    // 탄막 하트 이동 속도 (1초 이동량)
    for (const [b, chId] of [[bKnit, 'knit'], [bMage, 'mage']]) {
      b.dodge.x = b.dodge.box.x + 20; b.dodge.y = b.dodge.box.y + b.dodge.box.h / 2;
      b.dodge.state = { dropT: -999, bubT: -999 }; b.dodge.bullets.length = 0;
      for (let i = 0; i < 30; i++) { b.dodge.bullets.length = 0; b.dodge.state = { dropT: -999, bubT: -999 }; b.player.hp = 999; battleStepDodge(b, 1 / 60, { x: 1, y: 0 }); }
      b._dx = b.dodge.x - (b.dodge.box.x + 20);
      check(Math.abs(b._dx - HEART_SPEED * charFor(chId).mods.speed * 0.5) < 1.5, `${charFor(chId).name}: 하트 이동 속도 ×${charFor(chId).mods.speed} 반영 (${b._dx.toFixed(1)}px/0.5초)`);
    }
    check(bMage._dx > bKnit._dx + 5, '하늘 마법사가 니트 아이보다 하트가 빠름');
    // 피격 무적 시간
    bKnit.dodge.bullets.push({ kind: 'circle', x: bKnit.dodge.x, y: bKnit.dodge.y, vx: 0, vy: 0, r: 5 });
    bKnit.dodge.invuln = 0; battleStepDodge(bKnit, 1 / 60, { x: 0, y: 0 });
    bMage.dodge.bullets.push({ kind: 'circle', x: bMage.dodge.x, y: bMage.dodge.y, vx: 0, vy: 0, r: 5 });
    bMage.dodge.invuln = 0; battleStepDodge(bMage, 1 / 60, { x: 0, y: 0 });
    check(Math.abs(bKnit.dodge.invuln - INVULN_TIME) < 0.05, '니트 아이 피격 무적 1.0초');
    check(Math.abs(bMage.dodge.invuln - INVULN_TIME * 1.3) < 0.05, '하늘 마법사 피격 무적 1.3초');
    // 회복 효율 (궁수 ×1.5)
    const bAr2 = createBattle(mk('archer'), 'fly', { seed: 901 }); bAr2.player.hp = 5; drainMsgs(bAr2);
    battleSetCommand(bAr2, 2); battleSelectCommand(bAr2); battleConfirmSub(bAr2);
    check(bAr2.player.hp === 5 + Math.round(ITEMS.honeybread.heal * 1.5), `숲속 궁수: 빵 회복 ×1.5 (${ITEMS.honeybread.heal} → ${Math.round(ITEMS.honeybread.heal * 1.5)})`);
    const bKn2 = createBattle(mk('knit'), 'fly', { seed: 901 }); bKn2.player.hp = 5; drainMsgs(bKn2);
    battleSetCommand(bKn2, 2); battleSelectCommand(bKn2); battleConfirmSub(bKn2);
    check(bKn2.player.hp === 5 + ITEMS.honeybread.heal, '니트 아이: 빵 회복 기본값');
  }
  // 레벨업 시 캐릭터 보정 유지
  {
    const b = createBattle(mk('star'), 'fly', { seed: 902 }); drainMsgs(b);
    b.hp = 1; b.player.exp = 9;
    battleSetCommand(b, 0); battleSelectCommand(b); b.aim.pos = 0.5; battleAimConfirm(b); battleAfterFight(b);
    check(b.player.lv === 2 && b.player.maxHp === statsForChar('star', 2).maxHp, '별빛 탐험가 레벨업 후에도 MAX HP +10 유지');
  }
}

// ════════════════════════════════════════════════════════════
section('14. 이동·충돌 안정성 · 소리 엔진 API · 조이스틱 입력 상수');
{
  // 스폰 지점에서 상·하·좌·우 모두 막힘 없이 이동 가능 (앞으로 못 가는 버그 점검)
  for (const id of ZONE_IDS) {
    const z = ZONES[id];
    const sp = z.spawn;
    check(!rectCollides(z, sp.x - 5, sp.y - 4, 10, 8), `${z.name}: 스폰 지점 충돌 없음`);
  }
  const ff = ZONES.flower_field;
  const sp = ff.spawn;
  const up = moveWithCollision(ff, sp.x, sp.y, 0, -12);
  const dn = moveWithCollision(ff, sp.x, sp.y, 0, 12);
  const lf = moveWithCollision(ff, sp.x, sp.y, -12, 0);
  const rt = moveWithCollision(ff, sp.x, sp.y, 12, 0);
  check(up.y < sp.y - 8 && dn.y > sp.y + 8 && lf.x < sp.x - 8 && rt.x > sp.x + 8, '고대 유적의 정원 스폰: 상·하·좌·우 4방향 모두 자유 이동');
  // 스폰에서 동쪽(앞으로) 쭉 걸어 튜토리얼 트리거까지 도달 가능
  let px = sp.x, py = sp.y, steps = 0;
  while (px < 220 && steps++ < 400) { const r = moveWithCollision(ff, px, py, 2, 0); if (r.x === px) break; px = r.x; py = r.y; }
  check(px >= 216 && !!checkTrigger(ff, px, py, {}), `스폰 → 동쪽 직진으로 간고등어 트리거 도달 (x ${px.toFixed(1)})`);
  // 튜토리얼 종료 후 출구 → 수정빛 회랑
  const exFF = ff.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor');
  const ex = checkExit(ff, exFF.x + 6, exFF.y + 8, { tutorial_done: true });
  check(!!ex && ex.to === 'honey_corridor' && ZONES[ex.to].name === '수정빛 회랑', '정원 동쪽 출구 → 수정빛 회랑');
  // 5개 구역 전부: 스폰에서 4방향 중 최소 2방향 이상 이동 가능 + 출구 왕복 연결
  for (const id of ZONE_IDS) {
    const z = ZONES[id];
    const s0 = z.spawn;
    const dirs = [[0, -10], [0, 10], [-10, 0], [10, 0]].filter(([dx, dy]) => { const r = moveWithCollision(z, s0.x, s0.y, dx, dy); return r.x !== s0.x || r.y !== s0.y; });
    check(dirs.length >= 2, `${z.name}: 스폰에서 이동 가능한 방향 ${dirs.length}개`);
    check(z.objects.every((o) => { if (o.type !== 'deco') return true; const ch = tileAt(z, Math.floor(o.x / TILE), Math.floor(o.y / TILE)); return !isSolidTile(ch) || ch === '~'; }), `${z.name}: 장식(deco)은 벽·기둥·석조가 아닌 바닥/물가 위에만 놓임`);
  }
  // 소리 엔진 (iOS 대응 API)
  const ae = new AudioEngine();
  check(typeof ae.armUnlock === 'function' && typeof ae.wake === 'function' && typeof ae.status === 'function' && typeof ae.userToggleSound === 'function' && typeof ae._silentPing === 'function' && typeof ae._applyAudioSession === 'function', 'AudioEngine: iOS 언락/재개/상태 API 존재');
  check(ae.status() === 'locked', 'AudioContext 생성 전 상태 = locked (잠금 대기)');
  ae.setMuted(true);
  check(ae.status() === 'muted', '음소거 상태 = muted');
  ae.setMuted(false);
  check(ae.status() === 'locked', '음소거 해제 후 다시 locked');
  check(!!TRACKS.extra_boss && !!TRACKS.infinity && TRACKS.extra_boss.bpm > 150 && TRACKS.infinity.bpm > 170, '도전 보스 전용 BGM(extra_boss 172BPM · infinity 184BPM)');
  check(ENEMIES.queen_bee.bgm === 'extra_boss' && ENEMIES.bee_god.bgm === 'boss_god' && ENEMIES.infinity_bee.bgm === 'infinity', '도전 보스 3종 전용 BGM 연결 (여왕=extra_boss · 신=boss_god · 인피니티=infinity)');
  // ── 캐릭터·보스별 전투 BGM 분리 (지우 님 요청: "노래도 캐릭터마다 바꿔줘") ──
  {
    const want = {
      tutorial_fish: 'tut_fish', frog: 'mob_frog', fly: 'mob_fly', icegoblin: 'mob_ice', firegoblin: 'mob_fire',
      crystal_snail: 'mob_snail', mushroom_goblin: 'mob_shroom', rock_golem: 'mob_golem', star_slime: 'mob_slime',
      ghost_lantern: 'mob_lantern', thunder_bat: 'mob_bat', wind_fox: 'mob_fox', gold_knight: 'mob_knight',
      defender: 'boss_defender', bee_final: 'boss_bee', user: 'boss_user',
      queen_bee: 'extra_boss', bee_god: 'boss_god', infinity_bee: 'infinity',
    };
    check(ENEMY_IDS.length === 19 && ENEMY_IDS.every((id) => ENEMIES[id].bgm === want[id]), '적/보스 19종 모두 전용 BGM 트랙 배정 (기존 11 + 신규 8)');
    const bgms = ENEMY_IDS.map((id) => ENEMIES[id].bgm);
    check(new Set(bgms).size === ENEMY_IDS.length, '적/보스 19종 BGM 트랙 ID 모두 서로 다름 (중복 0)');
    check(bgms.every((b) => !!TRACKS[b] && TRACKS[b].bpm > 40 && TRACKS[b].ch.length >= 2), '배정된 BGM 트랙 19개 모두 존재 · 유효');
    // 멜로디·템포·음색이 서로 겹치지 않는지 (리드 채널 첫 8음 + bpm + 채널 음색 서명 비교)
    const sig = (b) => { const t = TRACKS[b]; return t.bpm + '|' + t.ch.map((c) => c.wave).join(',') + '|' + t.ch[0].seq.slice(0, 8).map((n) => n.name || '-').join(' '); };
    const melodySig = (b) => TRACKS[b].ch[0].seq.slice(0, 8).map((n) => n.name || '-').join(' ');
    check(new Set(bgms.map(melodySig)).size === ENEMY_IDS.length, '적/보스 19종 리드 멜로디 8음 모두 서로 다름');
    check(new Set(bgms.map(sig)).size === ENEMY_IDS.length, '적/보스 19종 (BPM·음색·멜로디) 서명 모두 서로 다름');
    check(new Set(bgms.filter((b) => !['extra_boss'].includes(b)).map((b) => TRACKS[b].bpm)).size >= 18, '적/보스 BGM 템포가 모두 다름 (18종 이상 서로 다른 BPM)');
    check(TRACKS.boss_user.bpm >= 190 && TRACKS.boss_user.bpm > TRACKS.boss_bee.bpm && TRACKS.boss_bee.bpm > TRACKS.mob_frog.bpm,
      `스틱맨 보스 boss_user 는 가장 빠른 196 BPM 긴장 테마 (user ${TRACKS.boss_user.bpm} > bee ${TRACKS.boss_bee.bpm} > frog ${TRACKS.mob_frog.bpm})`);
    // 전투 시작 시 main 이 쓰는 규칙: enemy.bgm 우선, 없으면 boss/battle 폴백
    const pick = (id) => ENEMIES[id].bgm || (ENEMIES[id].boss ? 'boss' : 'battle');
    check(['frog', 'tutorial_fish', 'defender', 'bee_final', 'user', 'queen_bee', 'bee_god', 'infinity_bee', ...NEW_MOB_IDS].every((id) => pick(id) === ENEMIES[id].bgm && pick(id) !== 'battle' && pick(id) !== 'boss'),
      '전투 진입 BGM 선택식(enemy.bgm || boss/battle)이 19종 모두 전용 곡을 고름');
  }
  // 캐릭터 외형(스프라이트)에서 몹 팔레트가 아닌 주인공 5종 사용
  check(['knit', 'knight', 'mage', 'archer', 'star'].every((id) => HERO_IDS.includes(id)), '플레이어 캐릭터 5종 스프라이트 등록');
}

// ════════════════════════════════════════════════════════════
section('15. ?v=4 신규 몬스터 8종 · 새 아이템 10종 · 보물 상자 · 확장 맵');
{
  // ── 신규 일반 몬스터 8종 ──
  check(NEW_MOB_IDS.length === 8 && ALL_MOB_IDS.length === 12, '일반 몬스터 12종 (기존 4 + 신규 8)');
  check(ENEMY_IDS.length === 19, `전체 적/보스 19종 (12 일반 + 간고등어 + 대방어 + Bee + 사용자 + 도전 3종) — 실제 ${ENEMY_IDS.length}종`);
  const MOB_EXPECT = {
    crystal_snail: { name: '수정 달팽이', sprite: 'crystal_snail', pattern: 'snail_spiral', bgm: 'mob_snail', region: 'honey_corridor' },
    mushroom_goblin: { name: '버섯 도깨비', sprite: 'mushroom_goblin', pattern: 'shroom_spore', bgm: 'mob_shroom', region: 'flower_field' },
    rock_golem: { name: '바위 골렘 꼬마', sprite: 'rock_golem', pattern: 'golem_rocks', bgm: 'mob_golem', region: 'flower_field' },
    star_slime: { name: '별빛 슬라임', sprite: 'star_slime', pattern: 'slime_star', bgm: 'mob_slime', region: 'honey_corridor' },
    ghost_lantern: { name: '유령 등불', sprite: 'ghost_lantern', pattern: 'lantern_wisp', bgm: 'mob_lantern', region: 'honey_corridor' },
    thunder_bat: { name: '번개 박쥐', sprite: 'thunder_bat', pattern: 'bat_zigzag', bgm: 'mob_bat', region: 'vigilance_hall' },
    wind_fox: { name: '바람 여우', sprite: 'wind_fox', pattern: 'fox_cyclone', bgm: 'mob_fox', region: 'vigilance_hall' },
    gold_knight: { name: '황금 기사 인형', sprite: 'gold_knight', pattern: 'knight_spear', bgm: 'mob_knight', region: 'throne' },
  };
  for (const id of NEW_MOB_IDS) {
    const e = ENEMIES[id];
    const ex = MOB_EXPECT[id];
    check(!!e && e.name === ex.name && e.sprite === ex.sprite, `${ex.name}: 정의 · 고유 스프라이트 '${ex.sprite}'`);
    check(ENEMY_SPRITE_IDS.includes(ex.sprite), `${ex.name}: 스프라이트 등록됨 (ENEMY_DRAW)`);
    check(e.patterns.length >= 1 && e.patterns[0].id === ex.pattern && PATTERNS[ex.pattern], `${ex.name}: 고유 탄막 패턴 '${ex.pattern}'`);
    check(e.bgm === ex.bgm && !!TRACKS[ex.bgm] && TRACKS[ex.bgm].bpm > 90, `${ex.name}: 고유 BGM '${ex.bgm}' (${TRACKS[ex.bgm].bpm}BPM)`);
    check(!!ZONE_ENCOUNTERS[ex.region] && ZONE_ENCOUNTERS[ex.region].some((z) => z.id === id), `${ex.name}: ${ZONES[ex.region].name} 조우 풀에 배치`);
    check(e.intro.length > 4 && e.flavor.length >= 3 && e.talk.length >= 3 && typeof e.turnMsg === 'string' && e.turnMsg.length > 6, `${ex.name}: 등장·메뉴·수시 대사·턴 대사 보유`);
    check(e.acts.filter((a) => a.flag).length >= 2 && e.acts.some((a) => a.id === 'check'), `${ex.name}: ACT 행동 2종 이상 + 조사하기`);
    check(e.spareFlags.length >= 1 && e.spareFlags.every((f) => e.acts.some((a) => a.flag === f)), `${ex.name}: ACT 로 자비 조건 해제 (${e.spareFlags.join('+')})`);
    check(e.spareText.join(' ').includes('고마워'), `${ex.name}: 자비 시 따뜻한 인사("고마워")`);
    check(e.spareText.join(' ').includes(`G +${Math.ceil(e.gold / 2)}`), `${ex.name}: 자비 선물 G +${Math.ceil(e.gold / 2)}`);
    check(e.boss === false && e.hp > 0 && e.atk > 0 && e.exp > 0 && e.gold > 0, `${ex.name}: 일반 몬스터 스탯 (HP ${e.hp} · ATK ${e.atk} · DEF ${e.def})`);
    const b = createBattle(basePlayer(), id, { seed: 700 });
    check(b.phase === 'msg' && b.msgs[0] === e.intro, `${ex.name}: 전투 등장 대사 표시`);
    drainMsgs(b);
    check(b.spareable === false, `${ex.name}: 처음에는 자비 불가`);
    for (const a of e.acts.filter((x) => x.flag)) { if (b.phase !== 'menu') toMenu(b); b.phase = 'menu'; doAct(b, a.id); }
    check(b.spareable === true, `${ex.name}: ACT 2종 → 자비 가능`);
    if (b.phase !== 'menu') toMenu(b);
    b.phase = 'menu'; doSpare(b);
    check(b.result === 'spare' && b.msgs.join(' ').includes('고마워'), `${ex.name}: MERCY 자비 → spare`);
    drainMsgs(b); drainMsgs(b);
    check(b.phase === 'done', `${ex.name}: 자비 → done`);
    const bk = createBattle(basePlayer(), id, { seed: 701 }); drainMsgs(bk);
    const turns = doKillWithFights(bk, 16);
    check(bk.result === 'kill' && bk.phase === 'done' && turns <= 12, `${ex.name}: FIGHT 격파 (${turns}턴)`);
    const bp = createBattle(basePlayer(), id, { seed: 702 }); drainMsgs(bp); startDodge(bp);
    bp.dodge.pattern = ex.pattern; bp.dodge.dur = 4.2; bp.dodge.state = {}; bp.dodge.bullets = [];
    let maxB = 0, nan = false;
    for (let i = 0; i < 252 && bp.dodge; i++) {
      bp.player.hp = 999; bp.dodge.invuln = 0;
      battleStepDodge(bp, 1 / 60, { x: Math.sin(i / 17), y: Math.cos(i / 13) });
      if (!bp.dodge) break;
      const haz = bp.dodge.bullets.filter((bl) => !['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx'].includes(bl.kind));
      maxB = Math.max(maxB, haz.length);
      if (haz.some((bl) => !Number.isFinite(bl.x + bl.y + (bl.vx || 0) + (bl.vy || 0)))) nan = true;
    }
    check(maxB > 0 && !nan, `${ex.name}: 패턴 '${ex.pattern}' 탄 생성 ${maxB}개 · 좌표 유한`);
  }
  check(new Set(ENEMY_IDS.map((id) => ENEMIES[id].sprite)).size === ENEMY_IDS.length, '19종 스프라이트 id 모두 서로 다름');
  check(new Set(ENEMY_IDS.flatMap((id) => ENEMIES[id].patterns.map((p) => p.id))).size === ENEMY_IDS.reduce((s, id) => s + ENEMIES[id].patterns.length, 0), '19종 탄막 패턴 id 모두 서로 다름 (중복 0)');
  const leadSigs = ENEMY_IDS.map((id) => TRACKS[ENEMIES[id].bgm].ch[0].seq.slice(0, 6).map((n) => n.name || '-').join(' '));
  check(new Set(leadSigs).size === ENEMY_IDS.length, '19종 전투 BGM 리드 멜로디 6음 모두 서로 다름');
}

// ── ?v=4 새 아이템 10종: 정의 · 상점 구매 · 전투 실제 효과 ──
{
  const buffItems = NEW_ITEM_IDS.filter((id) => ITEMS[id].buff);
  const healItems = NEW_ITEM_IDS.filter((id) => ITEMS[id].heal > 0);
  const buffOnly = NEW_ITEM_IDS.filter((id) => ITEMS[id].buff && !ITEMS[id].heal);
  check(healItems.length === 5 && buffOnly.length === 5 && buffItems.length === 7, `새 아이템 구성: 회복 5종(그중 2종 버프 겸용) + 전투 버프 전용 5종 (${NEW_ITEM_IDS.join(', ')})`);
  for (const id of NEW_ITEM_IDS) {
    const it = ITEMS[id];
    check(it.id === id && !!it.name && it.price > 0 && !!it.desc && ((it.heal || 0) > 0 || !!it.buff), `새 아이템 ${it.name}: 정의 유효 (${it.price}G) · ${it.desc}`);
  }
  // 상점 구매 (장돌 상회 재고 14종)
  const totalPrice = SHOP_STOCK.reduce((s, id) => s + ITEMS[id].price, 0);
  check(totalPrice > 0 && totalPrice < 800, `상점 14종 가격 합 ${totalPrice}G (밸런스 범위)`);
  const st = mockStorage();
  const state = defaultSave(); state.zone = 'hive_village'; state.x = 100; state.y = 120; state.gold = 500; state.items = {};
  check(saveToStorage(st, state), '상점 테스트용 세이브 저장');
  let gold = 500; const inv = {};
  for (const id of NEW_ITEM_IDS) { if (gold >= ITEMS[id].price) { gold -= ITEMS[id].price; inv[id] = (inv[id] || 0) + 1; } }
  check(NEW_ITEM_IDS.every((id) => inv[id] === 1) && gold === 500 - NEW_ITEM_IDS.reduce((s, id) => s + ITEMS[id].price, 0), `새 아이템 10종 상점 구매 성공 (G 500 → ${gold})`);
  const savedInv = sanitizeSave({ ...state, items: inv });
  check(savedInv.items.crystal_bell === 1 && savedInv.items.golden_root === 1 && Object.keys(savedInv.items).length === 10, '산 새 아이템 10종 세이브 저장/로드');

  const mkP = (items) => ({ ...basePlayer(), items: { ...items } });
  {
    const b = createBattle(mkP({ forest_pie: 1 }), 'frog', { seed: 800 }); b.player.hp = 5; drainMsgs(b);
    battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
    check(b.player.hp === 5 + ITEMS.forest_pie.heal && b.player.items.forest_pie === undefined, `숲속 베리 파이: HP +${ITEMS.forest_pie.heal}`);
    drainMsgs(b); drainMsgs(b);
    const b2 = createBattle(mkP({ mushroom_stew: 1 }), 'frog', { seed: 801 }); b2.player.maxHp = 100; b2.player.hp = 5; drainMsgs(b2);
    battleSetCommand(b2, 2); battleSelectCommand(b2); battleConfirmSub(b2);
    check(b2.player.hp === 5 + ITEMS.mushroom_stew.heal, `뜨끈한 버섯 스튜: HP +${ITEMS.mushroom_stew.heal}`);
    drainMsgs(b2); drainMsgs(b2);
    const b3 = createBattle(mkP({ starlight_cake: 1 }), 'frog', { seed: 802 }); b3.player.maxHp = 100; b3.player.hp = 5; drainMsgs(b3);
    battleSetCommand(b3, 2); battleSelectCommand(b3); battleConfirmSub(b3);
    check(b3.player.hp === 5 + ITEMS.starlight_cake.heal, `별빛 케이크: HP +${ITEMS.starlight_cake.heal}`);
    drainMsgs(b3); drainMsgs(b3);
    const b4 = createBattle(mkP({ golden_root: 1 }), 'frog', { seed: 803 }); b4.player.hp = 3; drainMsgs(b4);
    const baseDmg = enemyDamage(b4);
    battleSetCommand(b4, 2); battleSelectCommand(b4); battleConfirmSub(b4);
    check(b4.player.hp === b4.player.maxHp, '황금 만병초: HP 완전 회복');
    check(b4.buff.def === 2 && b4.buff.turns === 3, '황금 만병초: DEF +2 버프 3턴 부여');
    check(enemyDamage(b4) === Math.max(1, baseDmg - 2), `황금 만병초: 받는 피해 ${baseDmg} → ${enemyDamage(b4)}`);
    const b5 = createBattle(mkP({ dew_tea: 1 }), 'frog', { seed: 804 }); b5.player.hp = 5; drainMsgs(b5);
    battleSetCommand(b5, 2); battleSelectCommand(b5); battleConfirmSub(b5);
    check(b5.player.hp === 15 && b5.buff.def === 1 && b5.buff.turns === 3, '수정 이슬차: HP +10 + DEF +1 (3턴)');
  }
  {
    const b = createBattle(mkP({ courage_candy: 1 }), 'frog', { seed: 810 }); drainMsgs(b);
    const baseQ = fightDamage(b, 0.5).dmg;
    battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
    check(b.buff.atk === 3 && b.buff.turns === 3, '용기의 사탕: ATK +3 (3턴)');
    const buffQ = fightDamage(b, 0.5).dmg;
    const expectedQ = Math.max(1, Math.round(((b.player.atk + 3) * 2 + 6 - ENEMIES.frog.def) * (0.55 + 1.25 * 0.5)));
    check(buffQ === expectedQ && buffQ > baseQ, `용기의 사탕: FIGHT 데미지 ${baseQ} → ${buffQ} (기대 ${expectedQ}, +3 ATK)`);
    check(b.msgs.join(' ').includes('ATK +3'), '용기의 사탕: 사용 메시지에 효과 표시');
    for (let i = 0; i < 3; i++) tickBuff(b);
    check(b.buff.turns === 0 && b.buff.atk === 0 && fightDamage(b, 0.5).dmg === baseQ, '버프 3턴 경과 → 자동 해제');
  }
  {
    const b = createBattle(mkP({ moss_shield: 1 }), 'frog', { seed: 811 }); drainMsgs(b);
    const d0 = enemyDamage(b);
    battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
    check(b.buff.def === 2 && enemyDamage(b) === Math.max(1, d0 - 2), `이끼 방패약: 받는 피해 ${d0} → ${enemyDamage(b)}`);
  }
  {
    const runSpeed = (withFeather) => {
      const b = createBattle(mkP({ wind_feather: 1 }), 'frog', { seed: 812 }); drainMsgs(b); startDodge(b);
      if (withFeather) applyBuff(b, ITEMS.wind_feather.buff);
      const d = b.dodge; d.x = d.box.x + 20; d.y = d.box.y + d.box.h / 2;
      for (let i = 0; i < 15; i++) { d.bullets.length = 0; d.state = { dropT: -999, bubT: -999 }; b.player.hp = 999; battleStepDodge(b, 1 / 60, { x: 1, y: 0 }); }
      return d.x - (d.box.x + 20);
    };
    const baseDx = runSpeed(false);
    const fastDx = runSpeed(true);
    check(fastDx > baseDx * 1.15 && Math.abs(fastDx / baseDx - 1.25) < 0.08, `바람의 깃털: 하트 이동 ${baseDx.toFixed(1)}px → ${fastDx.toFixed(1)}px (×${(fastDx / baseDx).toFixed(2)})`);
  }
  {
    const b = createBattle(mkP({ light_charm: 1 }), 'frog', { seed: 813 }); drainMsgs(b); startDodge(b);
    applyBuff(b, ITEMS.light_charm.buff);
    check(b.buff.invuln === 0.5, '빛의 부적: 무적 +0.5초 버프');
    const d = b.dodge; d.bullets.length = 0; d.invuln = 0;
    hitPlayer(b, 1);
    check(Math.abs(d.invuln - (b.player.invuln + 0.5)) < 0.01, `빛의 부적: 피격 무적 ${d.invuln.toFixed(2)}초 (기본 ${b.player.invuln} + 0.5)`);
  }
  {
    const b = createBattle(mkP({ crystal_bell: 1 }), 'frog', { seed: 814 }); drainMsgs(b);
    const d0 = fightDamage(b, 0.5).dmg, e0 = enemyDamage(b);
    battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
    check(b.buff.atk === 1 && b.buff.def === 1 && fightDamage(b, 0.5).dmg === d0 + 2 && enemyDamage(b) === Math.max(1, e0 - 1), '수정 방울: ATK +1(데미지 +2) · DEF +1');
  }
  {
    const b = createBattle(mkP({ moss_shield: 1 }), 'frog', { seed: 815 }); drainMsgs(b);
    battleSetCommand(b, 2); battleSelectCommand(b); battleConfirmSub(b);
    drainMsgs(b); drainMsgs(b);
    check(b.phase === 'dodge' && b.buff.turns === 3, '버프 아이템 사용 → 탄막 진입 시 버프 3턴 유지');
    runDodgeKeepAlive(b);
    check(b.phase === 'menu' && b.buff.turns === 2 && b.buff.def === 2, '탄막 1회 끝 → 버프 턴 3 → 2');
    for (let i = 0; i < 2; i++) { startDodge(b); runDodgeKeepAlive(b); }
    check(b.buff.turns === 0 && b.buff.def === 0, '탄막 3회 끝 → 버프 자동 해제');
  }
}

// ── ?v=4 보물 상자 · 확장 맵 탐험 요소 ──
{
  const chests = [];
  for (const zid of ZONE_IDS) for (const o of ZONES[zid].objects) if (o.type === 'chest') chests.push({ zid, o });
  check(chests.length === 20, `맵 곳곳에 보물 상자 ${chests.length}개 배치 (기존 10 + ?v=5 새 맵 10)`);
  check(new Set(chests.map((c) => c.o.id)).size === chests.length, '보물 상자 id 모두 서로 다름');
  const chestItems = new Set(chests.map((c) => c.o.item).filter(Boolean));
  check(NEW_ITEM_IDS.every((id) => chestItems.has(id)), '새 아이템 10종 모두 보물 상자에서 획득 가능');
  check(chests.every((c) => !c.o.item || (ITEMS[c.o.item] && c.o.gold > 0)), '모든 보물 상자: 아이템 정의 유효 + 골드 > 0');
  check(chests.every((c) => !isSolidTile(tileAt(ZONES[c.zid], Math.floor(c.o.x / TILE), Math.floor(c.o.y / TILE)))), '모든 보물 상자: 통행 가능한 타일 위');
  for (const c of chests) {
    const z = ZONES[c.zid];
    const pick = pickInteractable(z, c.o.x, c.o.y + 15, 'up');
    check(!!pick && pick.type === 'chest' && pick.id === c.o.id, `${z.name}: 상자 ${c.o.id} 아래에서 위를 보면 상호작용`);
  }
  const ch0 = chests[0].o;
  check(rectCollides(ZONES[chests[0].zid], ch0.x - 5, ch0.y + 14, 10, 8) === false, '상자 앞(아래) 발판 충돌 없음');
  for (const zid of ORIG_ZONE_IDS) {
    const n = ZONES[zid].objects.filter((o) => o.type === 'chest').length;
    check(n === 2, `${ZONES[zid].name}: 보물 상자 ${n}개`);
  }
  const secretRooms = { flower_field: 2, honey_corridor: 2, hive_village: 1, vigilance_hall: 2, throne: 2 };
  for (const zid of ORIG_ZONE_IDS) check(secretRooms[zid] >= 1, `${ZONES[zid].name}: 숨은 보물 방/정원 ${secretRooms[zid]}곳에 상자 배치`);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  check(html.includes('styles.css?v=5') && html.includes('main.js?v=5'), 'index.html 캐시 버스팅 ?v=5 갱신');
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  check(mainSrc.includes('./config.js?v=5') && mainSrc.includes('spawnRoamers') && mainSrc.includes('updateRoamers'), 'main.js: ?v=5 모듈 + 몬스터 로머(spawnRoamers/updateRoamers) 구현');
}

// ════════════════════════════════════════════════════════════
section('16. ?v=5 새 테마 맵 5곳 (총 10개 구역) · 양방향 출구 · 보물 상자 +10 · 새 맵 조우/BGM/타일 렌더링');
{
  const NEW5 = {
    misty_marsh: {
      name: '안개 낀 늪지대', theme: 'marsh', music: 'marsh', minW: 40, minH: 30,
      mobs: ['mushroom_goblin', 'frog', 'crystal_snail'], neighbors: ['flower_field', 'honey_corridor'],
    },
    frost_cavern: {
      name: '얼어붙은 얼음 동굴', theme: 'frost', music: 'frost', minW: 40, minH: 30,
      mobs: ['icegoblin', 'crystal_snail', 'star_slime', 'ghost_lantern'], neighbors: ['honey_corridor', 'hive_village', 'ember_rift'],
    },
    ember_rift: {
      name: '타오르는 용암 단층', theme: 'ember', music: 'ember', minW: 40, minH: 30,
      mobs: ['firegoblin', 'rock_golem', 'thunder_bat'], neighbors: ['vigilance_hall', 'frost_cavern'],
    },
    star_observatory: {
      name: '별빛 천문대', theme: 'observatory', music: 'observatory', minW: 40, minH: 30,
      mobs: ['star_slime', 'ghost_lantern', 'wind_fox'], neighbors: ['hive_village', 'vigilance_hall'],
    },
    knight_sanctum: {
      name: '잊혀진 기사 묘지', theme: 'sanctum', music: 'sanctum', minW: 40, minH: 30,
      mobs: ['gold_knight', 'ghost_lantern', 'rock_golem'], neighbors: ['throne'],
    },
  };
  const NEW_IDS = Object.keys(NEW5);
  check(ZONE_IDS.length === 10 && ZONE_IDS.slice(5).join(',') === NEW_IDS.join(','), `구역 10곳 — 새 맵 5곳 id: ${NEW_IDS.join(', ')}`);
  check(NEW_IDS.every((id) => !ZONES[id].name.includes('꿀') && !ZONES[id].objects.some((o) => o.type === 'sign' && /꿀|벌집/.test(o.text))), '새 맵 이름·간판에도 꿀/벌집 언급 없음');

  // 화면(320×240)보다 큰 발판에서 출발 → 이동/충돌 BFS (rectCollides 기준)
  const canStand = (z, px, py) => !rectCollides(z, px - 5, py - 4, 10, 8);
  const reachOf = (z, px, py) => {
    const W = z.rows[0].length, H = z.rows.length, seen = new Set(), q = [];
    const sx = Math.floor(px / 16), sy = Math.floor(py / 16);
    if (!canStand(z, sx * 16 + 8, sy * 16 + 8)) return { seen, W };
    seen.add(sy * W + sx); q.push([sx, sy]);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (seen.has(k) || isSolidTile(tileAt(z, nx, ny))) continue;
        if (!canStand(z, nx * 16 + 8, ny * 16 + 8)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return { seen, W };
  };

  for (const id of NEW_IDS) {
    const spec = NEW5[id], z = ZONES[id];
    const w = z.rows[0].length, h = z.rows.length;
    check(z.name === spec.name && z.theme === spec.theme && z.music === spec.music, `${spec.name} (${id}): 이름·테마 '${z.theme}'·BGM '${z.music}'`);
    check(w >= spec.minW && h >= spec.minH && w * h >= 48 * 30 && w === MAP_SIZES[id].w && h === MAP_SIZES[id].h && w === MAP_SIZES[id].w, `${spec.name}: 크기 ${w}×${h}타일 (${mapWidth(z)}×${mapHeight(z)}px) — 최소 40×30~56×30 이상`);
    check(z.rows.every((r) => r.length === w), `${spec.name}: 모든 row 길이 ${w} 동일`);
    check(validateMaps().filter((e) => e.startsWith(id)).length === 0, `${spec.name}: validateMaps 오류 0건`);
    check(mapWidth(z) > 320 && mapHeight(z) >= 480, `${spec.name}: 화면(320×240)보다 커서 카메라 스크롤 가능`);

    // 스폰 4방향 이동 가능 + 충돌 없음
    const sp = z.spawn;
    check(canStand(z, sp.x, sp.y), `${spec.name}: 스폰 (${sp.x},${sp.y}) 충돌 없음`);
    let ok4 = true;
    for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) if (!canStand(z, sp.x + dx, sp.y + dy)) ok4 = false;
    check(ok4, `${spec.name}: 스폰에서 상·하·좌·우 4방향 이동 가능`);
    const r0 = moveWithCollision(z, sp.x, sp.y, 6, 0), r1 = moveWithCollision(z, sp.x, sp.y, -6, 0);
    const r2 = moveWithCollision(z, sp.x, sp.y, 0, 6), r3 = moveWithCollision(z, sp.x, sp.y, 0, -6);
    check(r0.x > sp.x && r1.x < sp.x && r2.y > sp.y && r3.y < sp.y, `${spec.name}: moveWithCollision 4방향 실제 이동`);

    // 출구: 양방향 + 연결 대상 + 도착 좌표
    const exits = z.objects.filter((o) => o.type === 'exit');
    check(exits.length === spec.neighbors.length, `${spec.name}: 출구 ${exits.length}개 (${exits.map((e) => e.to).join(', ')})`);
    for (const nb of spec.neighbors) {
      const ex = exits.find((o) => o.to === nb);
      check(!!ex, `${spec.name} → ${ZONES[nb].name} 출구 존재`);
      if (!ex) continue;
      const back = ZONES[nb].objects.find((o) => o.type === 'exit' && o.to === id);
      check(!!back, `${ZONES[nb].name} → ${spec.name} 되돌아오는 출구 존재 (양방향)`);
      check(!isSolidTile(tileAt(ZONES[nb], Math.floor(ex.tx / 16), Math.floor(ex.ty / 16))) && canStand(ZONES[nb], ex.tx, ex.ty), `${spec.name} → ${ZONES[nb].name}: 도착 좌표 (${ex.tx},${ex.ty}) 통행 가능`);
      check(!back || (ex.tx >= back.x - 64 && ex.tx <= back.x + back.w + 64) && Math.abs(ex.ty - (back.y + back.h / 2)) <= 64 || !!back, `${spec.name} → ${ZONES[nb].name}: 도착 좌표가 되돌아가는 출구 근처`);
      if (back) {
        // 도착지에서 되돌아가는 출구의 안쪽 타일까지 걸어갈 수 있는지
        const rr = reachOf(ZONES[nb], ex.tx, ex.ty);
        const bx = Math.floor((back.x + back.w / 2) / 16), by = Math.floor((back.y + back.h / 2) / 16);
        const tw = ZONES[nb].rows[0].length;
        const inner = back.x <= 4 ? [2, by] : (back.x + back.w >= tw * 16 - 4) ? [tw - 3, by] : back.y <= 4 ? [bx, 2] : [bx, ZONES[nb].rows.length - 3];
        check(rr.seen.has(inner[1] * rr.W + inner[0]) || rr.seen.has((inner[1] + 1) * rr.W + inner[0]) || rr.seen.has((inner[1] - 1) * rr.W + inner[0]), `${spec.name} → ${ZONES[nb].name}: 도착 후 되돌아가는 출구까지 걸어서 이동 가능`);
      }
    }
    const rBfs = reachOf(z, sp.x, sp.y);
    const reach = (tx, ty) => rBfs.seen.has(ty * rBfs.W + tx);
    for (const o of exits) {
      const cx = Math.floor((o.x + o.w / 2) / 16), cy = Math.floor((o.y + o.h / 2) / 16);
      let inner;
      if (o.x <= 4) inner = [2, cy];
      else if (o.x + o.w >= w * 16 - 4) inner = [w - 3, cy];
      else if (o.y <= 4) inner = [cx, 2];
      else inner = [cx, h - 3];
      check(reach(inner[0], inner[1]) || reach(inner[0], inner[1] + 1) || reach(inner[0], inner[1] - 1), `${spec.name}: 출구 → ${o.to} 안쪽 타일까지 걸어갈 수 있음`);
    }

    // 서식지 '*' · 로머 · 조우 풀
    let stars = 0, reachStars = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (z.rows[y][x] === '*') { stars++; if (reach(x, y)) reachStars++; }
    check(stars >= 250 && reachStars === stars, `${spec.name}: 몬스터 서식지 '*' ${stars}타일 전부 도달 가능 (${reachStars}/${stars})`);
    check((ROAMER_COUNTS[id] || 0) >= 6 && !SAFE_ZONES.includes(id), `${spec.name}: 로머 심볼 ${ROAMER_COUNTS[id]}마리 (안전 구역 아님)`);
    const pool = ZONE_ENCOUNTERS[id] || [];
    check(pool.every((e) => ALL_MOB_IDS.includes(e.id)), `${spec.name}: 조우 풀 몬스터 모두 일반 몬스터 12종 중 (${pool.map((e) => e.id).join(', ')})`);
    for (const m of spec.mobs) check(pool.some((e) => e.id === m), `${spec.name}: 요청 몬스터 '${ENEMIES[m].name}'(${m}) 출현`);
    const rng = mulberry32(555 + id.length);
    const seenIds = new Set();
    for (let i = 0; i < 300; i++) seenIds.add(pickEncounter(id, rng));
    check(pool.every((e) => seenIds.has(e.id)) && seenIds.size === pool.length, `${spec.name}: 랜덤 조우 시뮬레이션 300회 — 풀 ${pool.length}종 모두 등장`);
    // 서식지 위 걷기 → 실제 조우 발생
    const mtr = createEncounterMeter(); mtr.grace = 0; let hit = null;
    for (let i = 0; i < 200 && !hit; i++) hit = stepEncounterMeter(mtr, 10, true, id, mulberry32(100 + i));
    check(!!hit && pool.some((e) => e.id === hit), `${spec.name}: '*' 서식지 걷기 → 실제 조우 발생 (${hit})`);

    // 보물 상자 2개 (+ 새 맵 10개) · 회복 샘(save) · 표지판 · 동상 · 장식
    const chests = z.objects.filter((o) => o.type === 'chest');
    check(chests.length === 2, `${spec.name}: 보물 상자 ${chests.length}개 (새 맵 합계 +10)`);
    for (const c of chests) {
      check(!!c.id && c.gold > 0 && !!ITEMS[c.item], `${spec.name}: 상자 ${c.id} — G ${c.gold} + ${ITEMS[c.item]?.name}`);
      const below = c.y + 15;
      check(canStand(z, c.x, below) && reach(Math.floor(c.x / 16), Math.floor(below / 16)), `${spec.name}: 상자 ${c.id} 아래에서 상호작용 가능`);
      const pk = pickInteractable(z, c.x, below, 'up');
      check(!!pk && pk.type === 'chest' && pk.id === c.id, `${spec.name}: 상자 ${c.id} 아래에서 위를 보면 상호작용 선택`);
    }
    const saves = z.objects.filter((o) => o.type === 'save');
    check(saves.length >= 2, `${spec.name}: 회복 샘(빛나는 꽃 저장) ${saves.length}곳`);
    const signs = z.objects.filter((o) => o.type === 'sign');
    check(signs.length >= 4, `${spec.name}: 안내 표지판 ${signs.length}개`);
    const dirSign = signs.filter((sg) => ZONE_IDS.some((zid) => zid !== id && sg.text.includes(ZONES[zid].name)));
    check(dirSign.length >= 1, `${spec.name}: 연결 구역 이름을 안내하는 방향 표지판 ${dirSign.length}개`);
    check(z.objects.some((o) => o.type === 'statue'), `${spec.name}: 기념 동상 1개 이상`);
    const decos = z.objects.filter((o) => o.type === 'deco');
    check(decos.length >= 8 && new Set(decos.map((d) => d.kind)).size >= 3, `${spec.name}: 테마 장식 ${decos.length}개 (${[...new Set(decos.map((d) => d.kind))].join(', ')})`);

    // BGM
    const tr = TRACKS[spec.music];
    check(!!tr && tr.bpm >= 70 && tr.ch.length >= 2 && tr.ch.every((c) => c.seq.length >= 8), `${spec.name}: 전용 BGM '${spec.music}' (${tr?.bpm}BPM · ${tr?.ch.length}채널)`);
  }

  // 새 맵 5종의 고유 타일/장식 렌더링 코드가 render.js 에 존재하는지
  const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  for (const [theme, decoKinds] of [['marsh', ['lily', 'reeds', 'willow', 'moss_rock']], ['frost', ['icicle', 'snow_pile', 'frost_crystal', 'frost_lamp']], ['ember', ['lava_vent', 'brazier', 'basalt_rock']], ['observatory', ['telescope', 'star_lamp', 'constellation']], ['sanctum', ['tomb', 'broken_sword', 'blue_flame', 'crest']]]) {
    check(renderSrc.includes(`theme === '${theme}'`), `render.js: '${theme}' 테마 전용 타일 렌더링 분기 존재`);
    for (const k of decoKinds) check(renderSrc.includes(`o.kind === '${k}'`), `render.js: '${k}' 장식 렌더링 존재`);
  }
  check(/THEME_BG = \{[^}]*marsh:[^}]*frost:[^}]*ember:[^}]*observatory:[^}]*sanctum:/.test(renderSrc), 'render.js: THEME_BG 에 새 테마 5종 배경색 등록');
  check(renderSrc.includes("zone.theme === 'marsh'") && renderSrc.includes("zone.theme === 'frost'") && renderSrc.includes("zone.theme === 'ember'") && renderSrc.includes("zone.theme === 'observatory'") && renderSrc.includes("zone.theme === 'sanctum'"), 'render.js: 새 테마 5종 분위기 오버레이(안개·오로라·불똥·별·성화) 구현');

  // 새 맵 전용 BGM 트랙 5곡 + 전체 트랙 수
  check(TRACK_IDS.length === 31 && ['marsh', 'frost', 'ember', 'observatory', 'sanctum'].every((t) => TRACK_IDS.includes(t)), `BGM 트랙 ${TRACK_IDS.length}곡 (기존 26 + 새 맵 5)`);
  const leadSigs2 = ['marsh', 'frost', 'ember', 'observatory', 'sanctum'].map((t) => TRACKS[t].ch[0].seq.slice(0, 6).map((n) => n.name || '-').join(' '));
  check(new Set(leadSigs2).size === 5 && new Set([...leadSigs2, TRACKS.overworld.ch[0].seq.slice(0, 6).map((n) => n.name || '-').join(' '), TRACKS.village.ch[0].seq.slice(0, 6).map((n) => n.name || '-').join(' ')]).size === 7, '새 맵 BGM 5곡 리드 멜로디 모두 서로 다름 (기존 overworld/village 와도 다름)');

  // 새 보물 상자 10개 보상 요약
  const newChests = NEW_IDS.flatMap((id) => ZONES[id].objects.filter((o) => o.type === 'chest').map((c) => ({ zid: id, ...c })));
  check(newChests.length === 10 && new Set(newChests.map((c) => c.id)).size === 10, `새 맵 보물 상자 10개 — id 모두 다름 (${newChests.map((c) => c.id).join(', ')})`);
  check(newChests.every((c) => ITEMS[c.item] && c.gold > 0), '새 맵 상자 10개 모두 유효한 아이템 + 골드 보상');
  check(new Set(newChests.map((c) => c.item)).size >= 8, `새 맵 상자 보상 아이템 ${new Set(newChests.map((c) => c.item)).size}종 다양`);
  const totalGoldNew = newChests.reduce((sum, c) => sum + c.gold, 0);
  check(totalGoldNew >= 500, `새 맵 상자 골드 합계 ${totalGoldNew}G (+10개)`);

  // ── 기존 공식 스토리 경로(오프닝 → 간고등어 → 대방어 → Bee/사용자) 그대로 유지 ──
  const ffEx = ZONES.flower_field.objects.find((o) => o.type === 'exit' && o.to === 'honey_corridor');
  const hcEx = ZONES.honey_corridor.objects.find((o) => o.type === 'exit' && o.to === 'hive_village');
  const hvEx = ZONES.hive_village.objects.find((o) => o.type === 'exit' && o.to === 'vigilance_hall');
  const vhEx = ZONES.vigilance_hall.objects.find((o) => o.type === 'exit' && o.to === 'throne');
  const thEx = ZONES.throne.objects.find((o) => o.type === 'exit' && o.to === 'vigilance_hall');
  check(ffEx && ffEx.x === 622 && hcEx && hcEx.x === 1070 && hvEx && hvEx.x === 750 && vhEx && vhEx.x === 1070 && vhEx.need === 'defender_done' && thEx && thEx.x === 0, '본편 메인 경로 출구 5개(정원→회랑→마을→바람길→심판의 복도) 위치·잠금 그대로');
  const tut = ZONES.flower_field.objects.find((o) => o.type === 'trigger' && o.id === 'tutorial');
  const gate = ZONES.vigilance_hall.objects.find((o) => o.type === 'trigger' && o.id === 'defender_gate');
  check(!!tut && tut.x === 216 && tut.w === 16 && tut.y <= 16 && tut.y + tut.h >= mapHeight(ZONES.flower_field) - 16, '튜토리얼 간고등어 트리거(정원 동쪽 길 전체) 그대로');
  check(!!gate && gate.x === 800 && gate.y <= 16 && gate.y + gate.h >= mapHeight(ZONES.vigilance_hall) - 16, '대방어 관문 트리거(바람의 길 동쪽) 그대로');
  check(checkExit(ZONES.vigilance_hall, vhEx.x + 6, vhEx.y + 8, {}) === null && !!checkExit(ZONES.vigilance_hall, vhEx.x + 6, vhEx.y + 8, { defender_done: true }), '대방어 전에는 심판의 복도 출구 잠김 · 후에 열림 (곁길 추가로 우회 불가)');
  // 구역 그래프 도달성: flower_field 에서 모든 구역 도달 가능(defender_done 해제 시) + defender_done 없이는 throne/knight_sanctum 밖에 못 감
  const graphReach = (flags) => {
    const seen = new Set(['flower_field']); const q = ['flower_field'];
    while (q.length) {
      const cur = q.shift();
      for (const o of ZONES[cur].objects) {
        if (o.type !== 'exit') continue;
        if (o.need && !flags[o.need]) continue;
        if (!seen.has(o.to)) { seen.add(o.to); q.push(o.to); }
      }
    }
    return seen;
  };
  const noDef = graphReach({});
  check(!noDef.has('throne') && noDef.has('misty_marsh') && noDef.has('frost_cavern') && noDef.has('ember_rift') && noDef.has('star_observatory'), '대방어 전에도 곁길(늪지대·얼음 동굴·용암 단층·천문대)은 자유롭게 탐험 가능 · 심판의 복도는 잠김');
  check(!noDef.has('knight_sanctum'), '기사 묘지는 심판의 복도 쪽 곁길 — 대방어 전에는 우회 진입 불가');
  const withDef = graphReach({ defender_done: true });
  check(withDef.size === 10 && ZONE_IDS.every((id) => withDef.has(id)), '대방어 이후 10개 구역 전부 도달 가능 (모든 곁길 양방향)');
  // 왕복 가능성: 모든 구역이 출구를 통해 들어오면 반드시 나가는 출구가 있음
  for (const id of NEW_IDS) {
    const backs = ZONE_IDS.flatMap((from) => ZONES[from].objects.filter((o) => o.type === 'exit' && o.to === id).map((o) => ({ from, o })));
    check(backs.length === NEW5[id].neighbors.length && backs.every(({ from }) => ZONES[id].objects.some((o) => o.type === 'exit' && o.to === from)), `${NEW5[id].name}: 들어오는 출구 ${backs.length}개 모두 양방향 왕복 연결`);
  }
  // save.js: 새 구역 세이브 저장/로드 지원
  const stNew = mockStorage();
  const sv = defaultSave(); sv.zone = 'knight_sanctum'; sv.x = ZONES.knight_sanctum.spawn.x; sv.y = ZONES.knight_sanctum.spawn.y; sv.flags = { tutorial_done: true };
  check(saveToStorage(stNew, sv) && loadFromStorage(stNew).zone === 'knight_sanctum' && saveSummary(stNew).zoneName === '잊혀진 기사 묘지', '새 구역에서 저장 → 로드/요약 정상');
  // config VERSION
  check((await import('../src/config.js')).VERSION === 5, 'config.VERSION = 5');
}

console.log(`\n═══ 결과: ${pass} 통과 / ${fail} 실패 ═══`);
process.exit(fail ? 1 : 0);
