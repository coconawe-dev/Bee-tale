// Bee-tale 오버월드 순수 로직 — 타일 충돌, 이동, 출구/트리거, 상호작용, 조우 선택
import { TILE, PLAYER_SPEED, ENC_STEP, ENC_MIN_DIST, ENC_CHANCE, ZONE_ENCOUNTERS } from './config.js?v=4';
import { ZONES, tileAt, isSolidTile, mapWidth, mapHeight } from './maps.js?v=4';

export const FEET_HW = 5;   // 플레이어 발판 반폭
export const FEET_HH = 4;   // 플레이어 발판 반높이

const solidsCache = new Map();

export function getSolids(zone) {
  let arr = solidsCache.get(zone.id);
  if (arr) return arr;
  arr = [];
  for (const o of zone.objects) {
    if (o.type === 'npc') arr.push({ x: o.x - 6, y: o.y - 5, w: 12, h: 7, src: o });
    else if (o.type === 'final') arr.push({ x: o.x - 10, y: o.y - 6, w: 20, h: 9, src: o });
    else if (o.type === 'save') arr.push({ x: o.x - 5, y: o.y - 4, w: 10, h: 6, src: o });
    else if (o.type === 'sign') arr.push({ x: o.x - 5, y: o.y - 4, w: 10, h: 6, src: o });
    else if (o.type === 'statue') arr.push({ x: o.x - 8, y: o.y - 8, w: 16, h: 10, src: o });
    else if (o.type === 'chest') arr.push({ x: o.x - 6, y: o.y - 4, w: 12, h: 7, src: o });
  }
  solidsCache.set(zone.id, arr);
  return arr;
}

export function rectCollides(zone, rx, ry, rw, rh) {
  const x0 = Math.floor(rx / TILE), x1 = Math.floor((rx + rw - 0.001) / TILE);
  const y0 = Math.floor(ry / TILE), y1 = Math.floor((ry + rh - 0.001) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolidTile(tileAt(zone, tx, ty))) return true;
    }
  }
  for (const s of getSolids(zone)) {
    if (rx < s.x + s.w && rx + rw > s.x && ry < s.y + s.h && ry + rh > s.y) return true;
  }
  return false;
}

// 축 분리 이동 + 충돌. 반환: { x, y, hitX, hitY }
export function moveWithCollision(zone, x, y, dx, dy) {
  let nx = x + dx, ny = y + dy;
  let hitX = false, hitY = false;
  const W = mapWidth(zone), H = mapHeight(zone);
  if (dx !== 0) {
    nx = Math.max(FEET_HW, Math.min(W - FEET_HW, nx));
    if (rectCollides(zone, nx - FEET_HW, ny - FEET_HH, FEET_HW * 2, FEET_HH * 2)) { nx = x; hitX = true; }
  }
  if (dy !== 0) {
    ny = Math.max(FEET_HH, Math.min(H - FEET_HH, ny));
    if (rectCollides(zone, nx - FEET_HW, ny - FEET_HH, FEET_HW * 2, FEET_HH * 2)) { ny = y; hitY = true; }
  }
  return { x: nx, y: ny, hitX, hitY };
}

export function tileUnder(zone, x, y) {
  return tileAt(zone, Math.floor(x / TILE), Math.floor(y / TILE));
}

// 출구 판정 — 발 위치가 출구 사각형 안이면 해당 exit 반환
export function checkExit(zone, x, y, flags = {}) {
  for (const o of zone.objects) {
    if (o.type !== 'exit') continue;
    if (x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) {
      if (o.need && !flags[o.need]) continue;
      return o;
    }
  }
  return null;
}

// 이벤트 트리거 — id + '_done' 플래그가 없을 때만 발동
export function checkTrigger(zone, x, y, flags = {}) {
  for (const o of zone.objects) {
    if (o.type !== 'trigger') continue;
    if (flags[o.id + '_done']) continue;
    if (x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) return o;
  }
  return null;
}

const FACE_DX = { left: -1, right: 1, up: 0, down: 0 };
const FACE_DY = { left: 0, right: 0, up: -1, down: 1 };

const INTERACT_TYPES = new Set(['npc', 'sign', 'save', 'statue', 'final', 'chest']);

// 바라보는 방향에서 가장 가까운 상호작용 대상 찾기
export function pickInteractable(zone, x, y, dir) {
  const fx = FACE_DX[dir] ?? 0, fy = FACE_DY[dir] ?? 1;
  let best = null, bestD = 1e9;
  for (const o of zone.objects) {
    if (!INTERACT_TYPES.has(o.type)) continue;
    if (o.type === 'npc' && o.hidden) continue;
    const dx = o.x - x, dy = (o.y - 2) - y;
    const dist = Math.hypot(dx, dy);
    if (dist > 26) continue;
    // 바라보는 방향 반평면에 있어야 함
    const dot = dx * fx + dy * fy;
    if (dot < -4 && dist > 14) continue;
    if (dist < bestD) { bestD = dist; best = o; }
  }
  return best;
}

// 가중치 랜덤 조우 선택
export function pickEncounter(zoneId, rng = Math.random) {
  const pool = ZONE_ENCOUNTERS[zoneId];
  if (!pool || !pool.length) return null;
  const total = pool.reduce((s, e) => s + e.w, 0);
  let r = rng() * total;
  for (const e of pool) { r -= e.w; if (r <= 0) return e.id; }
  return pool[pool.length - 1].id;
}

// 조우 스텝 누적기 (순수) — moved(px) 만큼 '*' 타일 위를 걸었을 때 확률 판정
export function createEncounterMeter() {
  return { dist: 0, grace: ENC_MIN_DIST };
}

export function stepEncounterMeter(meter, movedPx, onEncounterTile, zoneId, rng = Math.random) {
  if (!onEncounterTile) { meter.grace = Math.max(0, meter.grace - movedPx); return null; }
  if (meter.grace > 0) { meter.grace = Math.max(0, meter.grace - movedPx); return null; }
  meter.dist += movedPx;
  if (meter.dist >= ENC_STEP) {
    meter.dist = 0;
    if (rng() < ENC_CHANCE) {
      meter.grace = ENC_MIN_DIST + ENC_STEP;
      return pickEncounter(zoneId, rng);
    }
  }
  return null;
}

export function clampCamera(camX, camY, zone, vw = 320, vh = 240) {
  const W = mapWidth(zone), H = mapHeight(zone);
  return {
    x: W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, camX)),
    y: H <= vh ? (H - vh) / 2 : Math.max(0, Math.min(H - vh, camY)),
  };
}

// 타일별 장식용 결정적 해시 (0..1)
export function hash2(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 100000) / 100000;
}
