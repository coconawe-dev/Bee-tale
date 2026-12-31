// Bee-tale 세이브/로드 (순수 모듈 — storage 는 localStorage 또는 테스트용 mock)
import { SAVE_KEY, SAVE_VERSION, statsForLv, statsForChar, charFor, CHARACTER_IDS, ITEMS, levelForExp, EXP_TABLE, EXTRA_STAGES, EXTRA_UNLOCK_FLAG, EXTRA_CHAMPION_FLAG } from './config.js?v=3';
import { ZONES, tileAt, isSolidTile, mapWidth, mapHeight } from './maps.js?v=3';
import { TILE } from './config.js?v=3';

export const DIRS = ['down', 'left', 'right', 'up'];

export function defaultSave() {
  const lv = 1;
  const st = statsForLv(lv);
  return {
    version: SAVE_VERSION,
    zone: 'flower_field',
    x: 104, y: 123, dir: 'down',
    lv, exp: 0, hp: st.maxHp, maxHp: st.maxHp, atk: st.atk,
    gold: 0,
    items: {},
    flags: {},
    route: null, // 'pacifist' (불살모드) | 'genocide' (몰살모드) | null (미정)
    char: 'knit', // 플레이어 캐릭터 id (기본: 노란 니트 아이)
    cleared: false,        // 본편 엔딩(불살/몰살 중 하나)을 클리어했는지
    extraUnlocked: false,  // 도전 단계 (EXTRA) 해금 여부 — 엔딩 클리어 시 true
    extraProgress: 0,      // 도전 단계 최고 클리어 단계 (0~3)
    playT: 0,
  };
}

// ── 도전 단계 (EXTRA) 해금/진행 판정 헬퍼 ──────────────────────────
export function isExtraUnlocked(save) {
  if (!save) return false;
  const f = save.flags || {};
  return !!(save.extraUnlocked || save.cleared || f.final_done || f[EXTRA_UNLOCK_FLAG] || f.bee_spared || f.user_killed);
}

export function extraStageCleared(save, stage) {
  if (!save || !isExtraUnlocked(save)) return false;
  const f = save.flags || {};
  const st = EXTRA_STAGES[stage - 1];
  if (!st) return false;
  return !!(f[st.flag] || (save.extraProgress || 0) >= stage);
}

export function extraStageUnlocked(save, stage) {
  if (!isExtraUnlocked(save)) return false;
  if (stage <= 1) return true;
  return extraStageCleared(save, stage - 1);
}

export function extraProgressOf(save) {
  if (!isExtraUnlocked(save)) return 0;
  let n = 0;
  for (const st of EXTRA_STAGES) if (extraStageCleared(save, st.stage)) n = st.stage;
  return n;
}

function isWalkableTile(zone, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  const ch = tileAt(zone, tx, ty);
  return !isSolidTile(ch);
}

// 불러온/외부 데이터를 안전하게 정리. 유효하지 않으면 null.
export function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = defaultSave();
  const out = { ...base };
  if (typeof raw.zone !== 'string' || !ZONES[raw.zone]) return null;
  out.zone = raw.zone;
  const zone = ZONES[out.zone];
  const W = mapWidth(zone), H = mapHeight(zone);
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  out.x = Math.max(6, Math.min(W - 6, num(raw.x, base.x)));
  out.y = Math.max(6, Math.min(H - 6, num(raw.y, base.y)));
  if (!isWalkableTile(zone, out.x, out.y)) {
    // 스폰 기본값으로 복구
    if (zone.spawn && isWalkableTile(zone, zone.spawn.x, zone.spawn.y)) { out.x = zone.spawn.x; out.y = zone.spawn.y; }
    else return null;
  }
  out.dir = DIRS.includes(raw.dir) ? raw.dir : 'down';
  // 플레이어 캐릭터 (모르는 값이면 기본 '노란 니트 아이')
  out.char = CHARACTER_IDS.includes(raw.char) ? raw.char : 'knit';

  out.exp = Math.max(0, Math.floor(num(raw.exp, 0)));
  const maxLvByExp = levelForExp(out.exp);
  out.lv = Math.max(1, Math.min(EXP_TABLE.length, Math.floor(num(raw.lv, maxLvByExp)), maxLvByExp));
  const st = statsForChar(out.char, out.lv);
  out.maxHp = st.maxHp;
  out.atk = st.atk;
  out.hp = Math.max(1, Math.min(out.maxHp, Math.floor(num(raw.hp, out.maxHp))));
  out.gold = Math.max(0, Math.floor(num(raw.gold, 0)));
  out.playT = Math.max(0, num(raw.playT, 0));

  out.items = {};
  if (raw.items && typeof raw.items === 'object') {
    for (const k of Object.keys(raw.items)) {
      if (ITEMS[k]) {
        const n = Math.floor(num(raw.items[k], 0));
        if (n > 0) out.items[k] = Math.min(8, n);
      }
    }
  }
  out.flags = {};
  if (raw.flags && typeof raw.flags === 'object') {
    for (const k of Object.keys(raw.flags)) {
      if (typeof k === 'string' && k.length < 40) out.flags[k] = raw.flags[k];
    }
  }
  out.route = ['pacifist', 'genocide'].includes(raw.route) ? raw.route : (['pacifist', 'genocide'].includes(out.flags.route) ? out.flags.route : null);
  if (out.route) out.flags.route = out.route;

  // 도전 단계 (EXTRA) 해금 — 본편 엔딩을 깼거나(cleared/extraUnlocked/final_done) 해금 플래그가 있으면 자동 반영
  const unlocked = !!(raw.cleared || raw.extraUnlocked || out.flags.final_done || out.flags[EXTRA_UNLOCK_FLAG] || out.flags.bee_spared || out.flags.user_killed);
  out.cleared = unlocked;
  out.extraUnlocked = unlocked;
  if (unlocked) out.flags[EXTRA_UNLOCK_FLAG] = true;
  // 단계별 클리어 플래그 (순차 진행 보정)
  let prog = 0;
  for (const st of EXTRA_STAGES) if (out.flags[st.flag] === true) prog = Math.max(prog, st.stage);
  if (Array.isArray(raw.extraCleared)) {
    for (const n of raw.extraCleared) if (Number.isInteger(n) && n >= 1 && n <= EXTRA_STAGES.length) prog = Math.max(prog, n);
  }
  if (typeof raw.extraProgress === 'number' && Number.isFinite(raw.extraProgress)) {
    prog = Math.max(prog, Math.max(0, Math.min(EXTRA_STAGES.length, Math.floor(raw.extraProgress))));
  }
  if (unlocked) {
    for (const st of EXTRA_STAGES) if (st.stage <= prog) out.flags[st.flag] = true;
    if (prog >= EXTRA_STAGES.length) out.flags[EXTRA_CHAMPION_FLAG] = true;
    out.extraProgress = prog;
  } else {
    out.extraProgress = 0;
  }
  out.version = SAVE_VERSION;
  return out;
}

export function saveToStorage(storage, state) {
  if (!storage) return false;
  const clean = sanitizeSave(state);
  if (!clean) return false;
  try { storage.setItem(SAVE_KEY, JSON.stringify(clean)); return true; } catch { return false; }
}

export function loadFromStorage(storage) {
  if (!storage) return null;
  try {
    const s = storage.getItem(SAVE_KEY);
    if (!s) return null;
    return sanitizeSave(JSON.parse(s));
  } catch { return null; }
}

export function hasSave(storage) {
  if (!storage) return false;
  try { return !!storage.getItem(SAVE_KEY) && !!sanitizeSave(JSON.parse(storage.getItem(SAVE_KEY))); } catch { return false; }
}

export function saveSummary(storage) {
  const s = loadFromStorage(storage);
  if (!s) return null;
  return { zoneName: ZONES[s.zone].name, lv: s.lv, hp: s.hp, maxHp: s.maxHp, gold: s.gold };
}
