// Bee-tale 탄막 패턴 모음 (순수 모듈) — 공식 사양의 모든 스킬 반영
// d = dodge 상태: { box:{x,y,w,h}, x, y(하트 중심), bullets:[], state:{}, dur, pattern }
// bullet 종류:
//   circle  { x,y,vx,vy,r,shape:'circle'|'hex'|'fish'|'bigfish'|'bubble',color,outline }
//   sting   { x,y,vx,vy,r,angle,len,color,outline }
//   wall    { x,y,w,h,vx,color,outline }
//   beam    { x,y,w,h,t,warnT,dur,color }                  (예고 후 발사되는 빔)
//   warn    { x,y,ang,len,t,dur,speed,r,color }            (직선 경고선 → 만료 시 sting 발사)
//   warnRing{ x,y,rad,t,dur,color }                        (육각 링 예고)
//   warnBar { x,y,w,h,t,dur,color }                        (장판/기둥 경고)
//   warnTarget { x,y,r,t,dur,color }                       (조준 표적)
//   warnLine{ x1,y1,x2,y2,t,dur,color }                    (돌진 예고선)
//   fx      { x,y,t,dur,r0,r1,color }                      (폭발/잔상 효과, 판정 없음)

const HONEY = ['#ffb020', '#ffe08a'];
const ROSE = ['#ff6a5a', '#ffd0c0'];
const HEXC = ['#ffd24a', '#fff2b0'];
const FISH = ['#8fb8d8', '#e8f4ff'];
const FISH_DARK = ['#2a4a7a', '#bfe0ff'];
const BIGSTING = ['#ffd24a', '#fff2b0'];
const ICE = ['#7fd6ff', '#e0f6ff'];
const FIRE = ['#ff6a2a', '#ffd08a'];
const FROG_C = ['#7fd66a', '#d6ffc0'];
const BEAM = ['#fff07a', '#ffffff'];
// ── 도전 단계 (EXTRA) 보스 팔레트 ─────────────────────────────
const QUEEN_GOLD = ['#ffcf3a', '#fff3b0'];
const QUEEN_ROSE = ['#ff7a9a', '#ffd6e0'];
const GOD_RED = ['#ff3a3a', '#ffd0c0'];
const GOD_GOLD = ['#ffd24a', '#fff6c8'];
const INF_VIOLET = ['#9a6aff', '#e6d6ff'];
const INF_CYAN = ['#5ad8ff', '#d8f6ff'];
const INF_GOLD = ['#ffd24a', '#fff2b0'];
// ── ?v=4 신규 일반 몬스터 8종 팔레트 ──
const CRYSTAL_C = ['#7fe3ff', '#e6fbff'];
const SHROOM_C = ['#b06aff', '#f0d8ff'];
const GHOST_C = ['#6fc8ff', '#e0f6ff'];
const ROCK_C = ['#a8865a', '#ffe1a8'];
const SPARK_C = ['#ffe14a', '#fff8c0'];
const WIND_C = ['#9fe8ff', '#f0fcff'];
const STAR_C = ['#ffe98a', '#fffce0'];
const GOLDK_C = ['#ffd24a', '#fff3c0'];

export const NON_HAZARD = new Set(['warn', 'warnRing', 'warnBar', 'warnTarget', 'warnLine', 'fx']);

export function every(s, key, dt, interval, start = 0) {
  if (s[key] === undefined) s[key] = start;
  s[key] += dt;
  if (s[key] >= interval) { s[key] -= interval; return true; }
  return false;
}

export function aimFromEdge(d, rng, edge) {
  const { box } = d;
  let sx, sy;
  if (edge === 'top') { sx = box.x + 12 + rng() * (box.w - 24); sy = box.y - 10; }
  else if (edge === 'bottom') { sx = box.x + 12 + rng() * (box.w - 24); sy = box.y + box.h + 10; }
  else if (edge === 'left') { sx = box.x - 10; sy = box.y + 12 + rng() * (box.h - 24); }
  else { sx = box.x + box.w + 10; sy = box.y + 12 + rng() * (box.h - 24); }
  const ang = Math.atan2(d.y - sy, d.x - sx);
  return { sx, sy, ang };
}

export function addCircle(d, x, y, vx, vy, r = 4.5, color = HONEY[0], outline = HONEY[1], shape = 'circle') {
  d.bullets.push({ kind: 'circle', x, y, vx, vy, r, shape, color, outline });
}

export function addFish(d, x, y, vx, vy, r = 5, colors = FISH) {
  d.bullets.push({ kind: 'circle', x, y, vx, vy, r, shape: 'fish', color: colors[0], outline: colors[1] });
}

export function addSting(d, x, y, ang, speed = 150, r = 3, len = 12, colors = ROSE) {
  d.bullets.push({ kind: 'sting', x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, angle: ang, len, color: colors[0], outline: colors[1] });
}

export function warnSting(d, rng, edge, speed = 170, dur = 0.48, spread = 0, r = 3) {
  const { sx, sy, ang } = aimFromEdge(d, rng, edge);
  d.bullets.push({ kind: 'warn', x: sx, y: sy, ang: ang + spread, len: 30, t: 0, dur, speed, r, color: ROSE[0] });
}

export function warnStingDir(d, x, y, ang, speed = 150, dur = 0.24, r = 3, len = 22, colors = ROSE) {
  d.bullets.push({ kind: 'warn', x, y, ang, len, t: 0, dur, speed, r, color: colors[0], outline: colors[1] });
}

export function warnBar(d, x, y, w, h, dur = 0.5, color = ROSE[0]) {
  d.bullets.push({ kind: 'warnBar', x, y, w, h, t: 0, dur, color });
}

export function warnTarget(d, x, y, r, dur = 0.7, color = ROSE[0]) {
  d.bullets.push({ kind: 'warnTarget', x, y, r, t: 0, dur, color });
}

export function warnLine(d, x1, y1, x2, y2, dur = 0.34, color = ROSE[0]) {
  d.bullets.push({ kind: 'warnLine', x1, y1, x2, y2, t: 0, dur, color });
}

export function addBeam(d, x, y, w, h, warnT = 0.8, dur = 0.32, colors = BEAM) {
  d.bullets.push({ kind: 'beam', x, y, w, h, t: 0, warnT, dur, color: colors[0], core: colors[1] });
}

export function addFx(d, x, y, r0, r1, dur, color) {
  d.bullets.push({ kind: 'fx', x, y, t: 0, dur, r0, r1, color });
}

export function addWallPair(d, side, speed, gapCenterY, gapH, width = 14, color = '#d99a24', outline = '#ffe9a8') {
  const { box } = d;
  const gy = Math.max(box.y + gapH / 2 + 10, Math.min(box.y + box.h - gapH / 2 - 10, gapCenterY));
  const top = gy - gapH / 2, bottom = gy + gapH / 2;
  const x = side === 'left' ? box.x - width - 4 : box.x + box.w + 4;
  const vx = side === 'left' ? speed : -speed;
  if (top > box.y + 1) d.bullets.push({ kind: 'wall', x, y: box.y - 4, w: width, h: top - box.y + 4, vx, color, outline });
  if (bottom < box.y + box.h - 1) d.bullets.push({ kind: 'wall', x, y: bottom, w: width, h: box.y + box.h + 4 - bottom, vx, color, outline });
}

export function tickWarns(d, dt) {
  let changed = false;
  for (const w of d.bullets) {
    if (w.kind === 'warn') {
      w.t += dt;
      if (w.t >= w.dur) {
        w.dead = true; changed = true;
        d.bullets.push({
          kind: 'sting', x: w.x + Math.cos(w.ang) * (w.len + 4), y: w.y + Math.sin(w.ang) * (w.len + 4),
          vx: Math.cos(w.ang) * w.speed, vy: Math.sin(w.ang) * w.speed,
          r: w.r || 3, angle: w.ang, len: 13, color: w.color || ROSE[0], outline: w.outline || ROSE[1],
        });
      }
    } else if (w.kind === 'warnRing') {
      w.t += dt;
      if (w.t >= w.dur) { w.dead = true; changed = true; }
    }
  }
  if (changed) d.bullets = d.bullets.filter((b) => !b.dead);
}

// warnBar/warnTarget/warnLine/fx/beam 시간 진행 (battleStepDodge 가 매 프레임 호출)
export function advanceTimed(d, dt) {
  for (const bl of d.bullets) {
    if (bl.kind === 'warnBar' || bl.kind === 'warnTarget' || bl.kind === 'warnLine' || bl.kind === 'fx' || bl.kind === 'beam') bl.t += dt;
  }
}

export function timedExpired(bl) {
  if (bl.kind === 'warnBar' || bl.kind === 'warnTarget' || bl.kind === 'warnLine' || bl.kind === 'fx') return bl.t >= bl.dur;
  if (bl.kind === 'beam') return bl.t >= bl.warnT + bl.dur;
  return false;
}

function spawnHexRing(d, cx, cy, rad, speed, r = 4.2) {
  for (let i = 0; i < 6; i++) {
    const a = d.state.rot + i * Math.PI / 3;
    addCircle(d, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.cos(a) * speed, Math.sin(a) * speed, r, HEXC[0], HEXC[1], 'hex');
  }
}

function ringTelegraph(d, delay = 0.38) {
  const { box } = d;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  d.state.pendingRing = delay;
  d.bullets.push({ kind: 'warnRing', x: cx, y: cy, rad: 14, t: 0, dur: delay, color: HEXC[0] });
}

function tickPendingRing(d, dt) {
  if (d.state.pendingRing === undefined) return;
  d.state.pendingRing -= dt;
  if (d.state.pendingRing <= 0) {
    d.state.pendingRing = undefined;
    const { box } = d;
    d.state.rot = (d.state.rot || 0) + Math.PI / 6;
    spawnHexRing(d, box.x + box.w / 2, box.y + box.h / 2, 14, 46);
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const PATTERNS = {
  // ── 튜토리얼 간고등어: 아주 느린 꿀방울 ────────────────────
  tutorial: {
    update(d, dt, t, rng) {
      const { box } = d;
      if (every(d.state, 'dropT', dt, 0.42, -0.35)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 62 + rng() * 26, 4.5, HONEY[0], HONEY[1]);
      }
    },
  },

  // ── 프록: "개굴개굴" — 위에서 물방울 + 아래에서 거품 ────────
  frog_hop: {
    update(d, dt, t, rng) {
      const { box } = d;
      if (every(d.state, 'dropT', dt, 0.5, -0.3)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 70 + rng() * 28, 4.5, FROG_C[0], FROG_C[1]);
      }
      if (every(d.state, 'bubT', dt, 0.7, -0.65)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y + box.h + 8, 0, -(52 + rng() * 20), 5, 'rgba(140,220,255,0.28)', '#bfe9ff', 'bubble');
      }
    },
  },

  // ── 날파리: "위잉위잉" — 중심 주위를 빙글빙글 도는 파리들 ──
  fly_orbit: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'flyT', dt, 0.34, -0.3)) {
        s.a = (s.a || rng() * Math.PI * 2) + 0.62;
        const rad = 24 + rng() * 10;
        const px = cx + Math.cos(s.a) * rad, py = cy + Math.sin(s.a) * rad * 0.8;
        const spd = 58 + rng() * 16;
        const tx = -Math.sin(s.a), ty = Math.cos(s.a) * 0.8;
        addCircle(d, px, py, tx * spd + Math.cos(s.a) * 9, ty * spd + Math.sin(s.a) * 7, 3.4, '#8a9ab0', '#e3ecf8');
      }
      if (every(s, 'dropT', dt, 1.5, -1.2)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 74, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // ── 아이스 고블린: "얼려버리기전에 가라…" — 고드름 비 + 얼음 벽 ──
  ice_shard: {
    update(d, dt, t, rng) {
      const { box } = d;
      if (every(d.state, 'iceT', dt, 0.30, -0.25)) {
        const x = box.x + 8 + rng() * (box.w - 16);
        addSting(d, x, box.y - 8, Math.PI / 2, 148 + rng() * 26, 3.2, 13, ICE);
      }
      if (every(d.state, 'wallT', dt, 2.4, -1.0)) {
        d.state.side = d.state.side === 'left' ? 'right' : 'left';
        addWallPair(d, d.state.side, 68, box.y + 24 + rng() * (box.h - 48), 42, 14, ICE[0], ICE[1]);
      }
      if (every(d.state, 'dropT', dt, 1.2, -0.9)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 70, 4.2, '#bfe9ff', '#ffffff', 'hex');
      }
    },
  },

  // ── 파이어 고블린: "스테이크가 되고싶어?" — 조준 불꽃 + 불티 ──
  fire_burst: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      if (every(d.state, 'burstT', dt, 1.0, -0.3)) {
        const edge = ['bottom', 'left', 'right', 'top'][Math.floor(rng() * 4)];
        const { sx, sy, ang } = aimFromEdge(d, rng, edge);
        for (let k = -1; k <= 1; k++) {
          addCircle(d, sx, sy, Math.cos(ang + k * 0.16) * 118, Math.sin(ang + k * 0.16) * 118, 5, FIRE[0], FIRE[1]);
        }
      }
      if (every(d.state, 'emberT', dt, 0.62, -0.4)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, (rng() - 0.5) * 24, 78 + rng() * 30, 3.4, '#ffb04a', '#ffe9c0');
      }
    },
  },

  // ── 대방어 1: 큰 대방어가 가로질러 지나가요 + 작은 물고기 ──
  dfish: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'laneT', dt, 1.65, -0.5)) {
        s.side = s.side === 'right' ? 'left' : 'right';
        const laneY = box.y + 16 + rng() * (box.h - 32);
        warnBar(d, box.x, laneY - 10, box.w, 20, 0.52, '#9fc8ff');
        s.lanes = s.lanes || [];
        s.lanes.push({ t: 0, dur: 0.52, y: laneY, side: s.side });
      }
      if (s.lanes && s.lanes.length) {
        for (const L of s.lanes) {
          L.t += dt;
          if (L.t >= L.dur && !L.spawned) {
            L.spawned = true;
            const x = L.side === 'left' ? box.x - 16 : box.x + box.w + 16;
            const vx = L.side === 'left' ? 98 : -98;
            addFish(d, x, L.y, vx, 0, 11, FISH_DARK);
          }
        }
        s.lanes = s.lanes.filter((L) => L.t < L.dur + 3.2);
      }
      if (every(s, 'dropT', dt, 0.62, -0.35)) {
        addFish(d, box.x + 12 + rng() * (box.w - 24), box.y - 10, 0, 88 + rng() * 26, 4.6, FISH);
      }
    },
  },

  // ── 대방어 2: 꼬리 스윕! (예고 후 가로로 넓게 후려침) ────────
  dtail: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'tailT', dt, 1.45, -0.55)) {
        s.side = s.side === 'right' ? 'left' : 'right';
        const y = clamp(d.y - 11, box.y + 2, box.y + box.h - 24);
        warnBar(d, box.x, y, box.w, 22, 0.62, '#9fc8ff');
        s.tails = s.tails || [];
        s.tails.push({ t: 0, dur: 0.62, y, side: s.side });
      }
      if (s.tails && s.tails.length) {
        for (const T of s.tails) {
          T.t += dt;
          if (T.t >= T.dur && !T.spawned) {
            T.spawned = true;
            const x = T.side === 'left' ? box.x - 28 : box.x + box.w + 6;
            const vx = T.side === 'left' ? 400 : -400;
            d.bullets.push({ kind: 'wall', x, y: T.y, w: 24, h: 22, vx, color: FISH_DARK[0], outline: FISH_DARK[1], tail: true });
          }
        }
        s.tails = s.tails.filter((T) => T.t < T.dur + 1.6);
      }
      if (every(s, 'dropT', dt, 1.0, -0.6)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 76, 4.5, HONEY[0], HONEY[1]);
      }
    },
  },

  // ── Bee 스킬1: 독침이 위아래로 계속 나오는 스킬 ─────────────
  bee_updown: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'upT', dt, 0.36, -0.3)) {
        const x = box.x + 8 + rng() * (box.w - 16);
        warnStingDir(d, x, box.y - 8, Math.PI / 2, 152, 0.24, 3, 26);
      }
      if (every(s, 'dnT', dt, 0.36, -0.48)) {
        const x = box.x + 8 + rng() * (box.w - 16);
        warnStingDir(d, x, box.y + box.h + 8, -Math.PI / 2, 152, 0.24, 3, 26);
      }
      if (every(s, 'dropT', dt, 1.4, -1.1)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 70, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // ── Bee 스킬2: 독침이 마구 날아오는 스킬 ────────────────────
  bee_storm: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'stT', dt, 0.15, -0.2)) {
        const edges = ['top', 'bottom', 'left', 'right'];
        const edge = edges[Math.floor(rng() * 4)];
        const { sx, sy, ang } = aimFromEdge(d, rng, edge);
        const a = rng() < 0.55 ? ang + (rng() - 0.5) * 0.7 : rng() * Math.PI * 2;
        addSting(d, sx, sy, a, 138 + rng() * 46, 3, 12, ROSE);
      }
      if (every(s, 'aimT', dt, 1.15, -0.7)) {
        const edges = ['left', 'right', 'top'];
        const e = edges[(s.w = ((s.w || 0) + 1) % 3)];
        warnSting(d, rng, e, 185, 0.42, -0.08, 3);
        warnSting(d, rng, e, 185, 0.42, 0.08, 3);
      }
    },
  },

  // ── Bee 스킬3: 큰 독침이 위에서 박자있게 내려오는 스킬 ──────
  bee_bigsting: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beatT', dt, 0.72, -0.45)) {
        const x = box.x + 14 + rng() * (box.w - 28);
        warnBar(d, x - 8, box.y, 16, box.h, 0.42, BIGSTING[0]);
        s.big = s.big || [];
        s.big.push({ t: 0, dur: 0.42, x });
      }
      if (s.big && s.big.length) {
        for (const B of s.big) {
          B.t += dt;
          if (B.t >= B.dur && !B.spawned) {
            B.spawned = true;
            addSting(d, B.x, box.y - 16, Math.PI / 2, 130, 7, 22, BIGSTING);
          }
        }
        s.big = s.big.filter((B) => B.t < B.dur + 2.6);
      }
    },
  },

  // ── Bee 스킬4: 작은 꿀벌이 빔을 발사하는 스킬 (예고선 → 빔) ──
  bee_beam: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beamT', dt, 1.5, -0.6)) {
        const x1 = box.x + 14 + rng() * (box.w * 0.42 - 14);
        const x2 = box.x + box.w * 0.58 + rng() * (box.w * 0.42 - 14);
        addBeam(d, x1 - 8, box.y, 16, box.h, 0.8, 0.32, BEAM);
        addBeam(d, x2 - 8, box.y, 16, box.h, 0.8, 0.32, BEAM);
        s.wav = (s.wav || 0) + 1;
        if (s.wav % 2 === 0) {
          const y = box.y + 16 + rng() * (box.h - 32);
          addBeam(d, box.x, y - 8, box.w, 16, 0.8, 0.32, BEAM);
        }
      }
      if (every(s, 'dropT', dt, 1.9, -1.5)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 74, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // ── 사용자 스킬1: 간고등어를 사방에서 발사하는 스킬 ─────────
  fish_fan: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'fanT', dt, 1.0, -0.3)) {
        const edges = ['top', 'bottom', 'left', 'right'];
        const start = Math.floor(rng() * 4);
        for (let k = 0; k < 4; k++) {
          const edge = edges[(start + k) % 4];
          const { sx, sy, ang } = aimFromEdge(d, rng, edge);
          addFish(d, sx, sy, Math.cos(ang) * 150, Math.sin(ang) * 150, 5.2, FISH);
        }
        if ((s.wave = (s.wave || 0) + 1) % 2 === 0) {
          const { sx, sy, ang } = aimFromEdge(d, rng, 'top');
          for (let k = -1; k <= 1; k++) addFish(d, sx, sy, Math.cos(ang + k * 0.24) * 132, Math.sin(ang + k * 0.24) * 132, 4.6, FISH);
        }
      }
    },
  },

  // ── 사용자 스킬2: 대방어가 시계바늘처럼 돌아가는 스킬 ───────
  defender_clock: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (s.ang === undefined) {
        s.ang = -Math.PI / 2;
        s.delay = 0.42;
        d.bullets.push({ kind: 'warnRing', x: cx, y: cy, rad: 12, t: 0, dur: 0.42, color: FISH_DARK[1] });
        d.bullets.push({ kind: 'warnLine', x1: cx, y1: cy, x2: cx, y2: box.y, t: 0, dur: 0.42, color: FISH_DARK[1] });
      }
      if (s.delay > 0) { s.delay -= dt; if (s.delay <= 0) tickRingOnly(d); return; }
      s.ang += dt * 1.32; // 시계 초침처럼 회전
      if (every(s, 'handT', dt, 0.085, 0)) {
        for (let k = 0; k < 2; k++) {
          const a = s.ang + k * Math.PI;
          addFish(d, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, Math.cos(a) * 108, Math.sin(a) * 108, 5.4, FISH_DARK);
        }
      }
    },
  },

  // ── 사용자 스킬3: 칼 대신 간고등어가 줄지어 쏟아지는 스킬 ────
  fish_rain: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'waveT', dt, 0.52, -0.3)) {
        s.wave = (s.wave || 0) + 1;
        const cx = box.x + box.w / 2;
        const gapW = 38;
        const gapX = cx + Math.sin(s.wave * 0.82) * (box.w / 2 - 26);
        const y0 = box.y - 12;
        for (let x = box.x + 8; x <= box.x + box.w - 8; x += 17) {
          if (Math.abs(x - gapX) < gapW / 2) continue;
          const vy = 168 + rng() * 20;
          addFish(d, x, y0 - rng() * 6, (x - cx) * 0.28, vy, 4.3, FISH);
        }
      }
    },
  },

  // ── 사용자 스킬4: 간고등어와 1대1 대결 (작은 간고등어가 돌진!) ──
  fish_duel: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (!s.f) {
        s.f = { kind: 'circle', shape: 'fish', r: 8, x: box.x + box.w / 2, y: box.y + 18, vx: 0, vy: 0, color: FISH[0], outline: '#ffffff' };
        d.bullets.push(s.f);
        s.mode = 'idle'; s.t = 0; s.cd = 0.75; s.bounce = 0;
      }
      const f = s.f;
      s.t += dt;
      if (every(s, 'dropT', dt, 1.6, -1.4)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 84, 4.0, HONEY[0], HONEY[1]);
      }
      if (s.mode === 'idle') {
        f.vx = 0; f.vy = 0;
        f.y = box.y + 18 + Math.sin(t * 5) * 2;
        if (s.t >= s.cd) {
          s.mode = 'aim'; s.t = 0;
          s.aimAng = Math.atan2(d.y - f.y, d.x - f.x);
          warnLine(d, f.x, f.y, f.x + Math.cos(s.aimAng) * (box.w + 40), f.y + Math.sin(s.aimAng) * (box.w + 40), 0.34, ROSE[0]);
        }
      } else if (s.mode === 'aim') {
        if (s.t >= 0.34) {
          s.mode = 'dash'; s.t = 0; s.bounce = 3;
          f.vx = Math.cos(s.aimAng) * 178; f.vy = Math.sin(s.aimAng) * 178;
        }
      } else if (s.mode === 'dash') {
        // 벽 반사는 battle 이동 후 좌표를 보고 보정
        if (f.x < box.x + f.r) { f.x = box.x + f.r; f.vx = Math.abs(f.vx); s.bounce--; }
        if (f.x > box.x + box.w - f.r) { f.x = box.x + box.w - f.r; f.vx = -Math.abs(f.vx); s.bounce--; }
        if (f.y < box.y + f.r) { f.y = box.y + f.r; f.vy = Math.abs(f.vy); s.bounce--; }
        if (f.y > box.y + box.h - f.r) { f.y = box.y + box.h - f.r; f.vy = -Math.abs(f.vy); s.bounce--; }
        if (s.bounce <= 0 || s.t > 2.2) { s.mode = 'return'; s.t = 0; f.vx = 0; f.vy = 0; }
      } else if (s.mode === 'return') {
        const hx = box.x + box.w / 2, hy = box.y + 18;
        const dx = hx - f.x, dy = hy - f.y, dist = Math.hypot(dx, dy);
        const sp = 130 * dt;
        if (dist <= sp + 0.5) { f.x = hx; f.y = hy; s.mode = 'idle'; s.t = 0; s.cd = 0.55; }
        else { f.x += dx / dist * sp; f.y += dy / dist * sp; }
      }
    },
  },

  // ── 사용자 스킬5: 대방어가 꼬리로 플레이어를 치는 스킬 ──────
  defender_tail: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'tailT', dt, 1.32, -0.55)) {
        s.side = s.side === 'right' ? 'left' : 'right';
        const y = clamp(d.y - 11, box.y + 2, box.y + box.h - 24);
        warnBar(d, box.x, y, box.w, 22, 0.6, FISH_DARK[1]);
        s.tails = s.tails || [];
        s.tails.push({ t: 0, dur: 0.6, y, side: s.side });
      }
      if (s.tails && s.tails.length) {
        for (const T of s.tails) {
          T.t += dt;
          if (T.t >= T.dur && !T.spawned) {
            T.spawned = true;
            const x = T.side === 'left' ? box.x - 28 : box.x + box.w + 6;
            const vx = T.side === 'left' ? 420 : -420;
            d.bullets.push({ kind: 'wall', x, y: T.y, w: 24, h: 22, vx, color: FISH_DARK[0], outline: FISH_DARK[1], tail: true });
          }
        }
        s.tails = s.tails.filter((T) => T.t < T.dur + 1.5);
      }
      if (every(s, 'dropT', dt, 0.95, -0.6)) {
        addFish(d, box.x + 12 + rng() * (box.w - 24), box.y - 10, 0, 88 + rng() * 24, 4.4, FISH);
      }
    },
  },

  // ── 사용자 스킬6: 간고등어가 미사일이 돼서 날아가는 스킬 ────
  fish_missile: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      s.missiles = s.missiles || [];
      if (every(s, 'misT', dt, 1.05, -0.35)) {
        const tx = clamp(d.x + (rng() - 0.5) * 34, box.x + 12, box.x + box.w - 12);
        const ty = clamp(d.y + (rng() - 0.5) * 34, box.y + 12, box.y + box.h - 12);
        warnTarget(d, tx, ty, 12, 0.7, '#ff8a3a');
        s.missiles.push({ t: 0, dur: 0.7, tx, ty, launched: false });
      }
      for (const m of s.missiles) {
        m.t += dt;
        if (!m.launched && m.t >= m.dur) {
          m.launched = true;
          const edge = ['top', 'left', 'right', 'bottom'][Math.floor(rng() * 4)];
          let sx, sy;
          if (edge === 'top') { sx = clamp(m.tx + (rng() - 0.5) * 60, box.x + 8, box.x + box.w - 8); sy = box.y - 14; }
          else if (edge === 'bottom') { sx = clamp(m.tx + (rng() - 0.5) * 60, box.x + 8, box.x + box.w - 8); sy = box.y + box.h + 14; }
          else if (edge === 'left') { sx = box.x - 14; sy = clamp(m.ty + (rng() - 0.5) * 40, box.y + 8, box.y + box.h - 8); }
          else { sx = box.x + box.w + 14; sy = clamp(m.ty + (rng() - 0.5) * 40, box.y + 8, box.y + box.h - 8); }
          const ang = Math.atan2(m.ty - sy, m.tx - sx);
          const bl = { kind: 'circle', shape: 'fish', r: 6.2, x: sx, y: sy, vx: Math.cos(ang) * 208, vy: Math.sin(ang) * 208, color: '#ff8a3a', outline: '#ffe1b0' };
          d.bullets.push(bl);
          m.bullet = bl;
          m.trailT = 0;
        }
        if (m.launched && m.bullet) {
          m.trailT = (m.trailT || 0) + dt;
          if (m.trailT > 0.045) { m.trailT = 0; addFx(d, m.bullet.x, m.bullet.y, 1.5, 4.5, 0.22, 'rgba(255,180,90,0.7)'); }
          const dist = Math.hypot(m.bullet.x - m.tx, m.bullet.y - m.ty);
          if (dist < 11 || m.t > m.dur + 2.6) {
            // 폭발!
            const bx = m.bullet.x, by = m.bullet.y;
            d.bullets = d.bullets.filter((b) => b !== m.bullet);
            m.bullet = null; m.done = true;
            addFx(d, bx, by, 5, 28, 0.3, '#ffd24a');
            const base = rng() * Math.PI;
            for (let k = 0; k < 6; k++) {
              const a = base + k * Math.PI / 3;
              addCircle(d, bx, by, Math.cos(a) * 72, Math.sin(a) * 72, 3.5, HONEY[0], HONEY[1]);
            }
          }
        }
      }
      s.missiles = s.missiles.filter((m) => !m.done);
    },
  },

  // ══════════════════════════════════════════════════════════
  // 도전 1단계 — 여왕 Bee (5종): 로열 독침 십자/부채꼴 · 꿀방울 왕관 링 · 큰 독침 박자 하강 · 강화 빔 · 로열 부채꼴
  // ══════════════════════════════════════════════════════════
  // 여왕 스킬1: 로열 독침이 십자로 겹쳐 날아오는 스킬 (+ 부채꼴)
  queen_cross: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'crossT', dt, 0.98, -0.4)) {
        const cx = clamp(d.x, box.x + 10, box.x + box.w - 10);
        const cy = clamp(d.y, box.y + 10, box.y + box.h - 10);
        warnStingDir(d, cx, box.y - 8, Math.PI / 2, 150, 0.42, 3.2, 24, QUEEN_ROSE);
        warnStingDir(d, cx, box.y + box.h + 8, -Math.PI / 2, 150, 0.42, 3.2, 24, QUEEN_ROSE);
        warnStingDir(d, box.x - 8, cy, 0, 150, 0.42, 3.2, 24, QUEEN_ROSE);
        warnStingDir(d, box.x + box.w + 8, cy, Math.PI, 150, 0.42, 3.2, 24, QUEEN_ROSE);
        s.fanN = (s.fanN || 0) + 1;
        if (s.fanN % 2 === 0) {
          const sx = box.x + 24 + rng() * (box.w - 48), sy = box.y - 8;
          const ang = Math.atan2(d.y - sy, d.x - sx);
          for (let k = -2; k <= 2; k++) addSting(d, sx, sy, ang + k * 0.17, 132, 2.8, 11, QUEEN_GOLD);
        }
      }
      if (every(s, 'dropT', dt, 0.62, -0.35)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 72, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // 여왕 스킬2: 꿀방울이 왕관 모양 고리로 퍼지는 스킬
  queen_ring: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'ringT', dt, 1.35, -0.5)) {
        s.rot = (s.rot || 0) + 0.31;
        const n = 10, rad = 14;
        for (let i = 0; i < n; i++) {
          const a = s.rot + i * Math.PI * 2 / n;
          addCircle(d, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.cos(a) * 50, Math.sin(a) * 50, 4.2, QUEEN_GOLD[0], QUEEN_GOLD[1], 'hex');
        }
        s.wave = (s.wave || 0) + 1;
        if (s.wave % 2 === 0) {
          // 왕관의 세 보석: 위에서 큰 꿀방울 3개가 나지막이 떨어짐
          for (let k = -1; k <= 1; k++) addCircle(d, cx + k * 32, box.y - 8, 0, 86, 5.8, QUEEN_ROSE[0], QUEEN_ROSE[1]);
        }
      }
      if (every(s, 'dropT', dt, 0.55, -0.42)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 78, 4.0, HONEY[0], HONEY[1]);
      }
    },
  },

  // 여왕 스킬3: 큰 독침이 박자 맞춰 내려오는 스킬 (한 박자, 두 박자)
  queen_slam: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beatT', dt, 0.78, -0.45)) {
        s.beat = (s.beat || 0) + 1;
        const xs = s.beat % 2 === 0
          ? [clamp(d.x, box.x + 14, box.x + box.w - 14)]
          : [clamp(box.x + box.w * 0.28 + rng() * 34, box.x + 14, box.x + box.w - 14), clamp(box.x + box.w * 0.72 + rng() * 34 - 30, box.x + 14, box.x + box.w - 14)];
        for (const x of xs) {
          warnBar(d, x - 9, box.y, 18, box.h, 0.46, QUEEN_GOLD[0]);
          s.big = s.big || [];
          s.big.push({ t: 0, dur: 0.46, x });
        }
      }
      if (s.big && s.big.length) {
        for (const B of s.big) {
          B.t += dt;
          if (B.t >= B.dur && !B.spawned) {
            B.spawned = true;
            addSting(d, B.x, box.y - 18, Math.PI / 2, 136, 7.5, 24, QUEEN_GOLD);
            addCircle(d, B.x, box.y + box.h + 8, 0, -70, 4.2, HONEY[0], HONEY[1]);
          }
        }
        s.big = s.big.filter((B) => B.t < B.dur + 2.4);
      }
      if (every(s, 'dropT', dt, 1.3, -1.0)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 76, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // 여왕 스킬4: 강화된 로열 빔 (세로 2줄 + 가로 1줄)
  queen_beam: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beamT', dt, 1.5, -0.55)) {
        s.wav = (s.wav || 0) + 1;
        const x1 = box.x + 16 + rng() * (box.w * 0.36 - 16);
        const x2 = box.x + box.w * 0.64 + rng() * (box.w * 0.36 - 16);
        addBeam(d, x1 - 9, box.y, 18, box.h, 0.8, 0.34, QUEEN_ROSE);
        addBeam(d, x2 - 9, box.y, 18, box.h, 0.8, 0.34, QUEEN_ROSE);
        if (s.wav % 2 === 0) {
          const y = box.y + 16 + rng() * (box.h - 32);
          addBeam(d, box.x, y - 9, box.w, 18, 0.8, 0.34, QUEEN_GOLD);
        }
      }
      if (every(s, 'dropT', dt, 0.95, -0.7)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 80, 4.0, HONEY[0], HONEY[1]);
      }
    },
  },

  // 여왕 스킬5: 사방에서 일곱 갈래 독침 부채꼴이 좁혀 오는 스킬
  queen_fan: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'fanT', dt, 1.05, -0.4)) {
        s.dir = (s.dir || 0) + 1;
        const edge = ['top', 'right', 'bottom', 'left'][s.dir % 4];
        const { sx, sy, ang } = aimFromEdge(d, rng, edge);
        for (let k = -3; k <= 3; k++) addSting(d, sx, sy, ang + k * 0.13, 122 + Math.abs(k) * 4, 3.0, 12, QUEEN_GOLD);
        warnSting(d, rng, edge, 172, 0.5, -0.2, 3.2);
        warnSting(d, rng, edge, 172, 0.5, 0.2, 3.2);
      }
      if (every(s, 'dropT', dt, 0.85, -0.6)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 74, 4.2, HONEY[0], HONEY[1]);
      }
    },
  },

  // ══════════════════════════════════════════════════════════
  // 도전 2단계 — BEE game의 신 (5종): 빨간 천벌 빔 교차 · 회전 헤일로 고리 · 사방 독침 폭풍 · 거대 독침 연타 · 추적 꿀벌 빔
  // ══════════════════════════════════════════════════════════
  // 신 스킬1: 빨간 천벌 빔이 십자로 교차하는 스킬
  god_beam: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beamT', dt, 1.35, -0.6)) {
        s.w = (s.w || 0) + 1;
        const x1 = clamp(d.x + (s.w % 2 ? -30 : 30) + (rng() - 0.5) * 20, box.x + 14, box.x + box.w - 14);
        const x2 = clamp(box.x + box.w - (x1 - box.x), box.x + 14, box.x + box.w - 14);
        addBeam(d, x1 - 8, box.y, 16, box.h, 0.82, 0.32, GOD_RED);
        addBeam(d, x2 - 8, box.y, 16, box.h, 0.82, 0.32, GOD_RED);
        const y = clamp(d.y + (rng() - 0.5) * 28, box.y + 14, box.y + box.h - 14);
        addBeam(d, box.x, y - 8, box.w, 16, 0.82, 0.32, GOD_GOLD);
      }
      if (every(s, 'sparkT', dt, 0.7, -0.4)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 84, 3.8, GOD_RED[0], GOD_RED[1]);
      }
    },
  },

  // 신 스킬2: 회전하는 헤일로에서 고리 탄막이 쏟아지는 스킬
  god_halo: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'haloT', dt, 0.42, -0.3)) {
        s.rot = (s.rot || 0) + 0.36;
        const n = 7, rad = 16;
        for (let i = 0; i < n; i++) {
          const a = s.rot + i * Math.PI * 2 / n;
          addCircle(d, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.cos(a) * 74, Math.sin(a) * 74, 3.4, i % 2 ? GOD_GOLD[0] : GOD_RED[0], '#fff2d0');
        }
        s.wave = (s.wave || 0) + 1;
        if (s.wave % 4 === 0) {
          for (let i = 0; i < 6; i++) {
            const a = s.rot + i * Math.PI / 3 + 0.3;
            addSting(d, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, a, 108, 3.2, 12, GOD_RED);
          }
        }
      }
      if (every(s, 'dropT', dt, 0.9, -0.65)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, 0, 80, 3.8, GOD_GOLD[0], GOD_GOLD[1]);
      }
    },
  },

  // 신 스킬3: 사방에서 독침이 폭풍처럼 쏟아지는 스킬 (+ 중심 십각 폭발)
  god_storm: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'stT', dt, 0.11, -0.15)) {
        const edge = ['top', 'bottom', 'left', 'right'][Math.floor(rng() * 4)];
        const { sx, sy, ang } = aimFromEdge(d, rng, edge);
        addSting(d, sx, sy, ang + (rng() - 0.5) * 0.24, 130 + rng() * 46, 2.8, 12, GOD_RED);
      }
      if (every(s, 'novaT', dt, 1.55, -0.9)) {
        d.bullets.push({ kind: 'warnRing', x: cx, y: cy, rad: 16, t: 0, dur: 0.45, color: GOD_RED[0] });
        s.nova = 0.45;
      }
      if (s.nova !== undefined) {
        s.nova -= dt;
        if (s.nova <= 0) {
          s.nova = undefined;
          const off = rng() * Math.PI;
          for (let i = 0; i < 10; i++) addSting(d, cx, cy, off + i * Math.PI / 5, 118, 3.0, 12, GOD_GOLD);
        }
      }
    },
  },

  // 신 스킬4: 거대 독침이 연달아 내려꽂히는 스킬
  god_sting: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'beatT', dt, 0.66, -0.4)) {
        s.beat = (s.beat || 0) + 1;
        const x = clamp(d.x + (rng() - 0.5) * 30, box.x + 12, box.x + box.w - 12);
        warnBar(d, x - 10, box.y, 20, box.h, 0.4, GOD_RED[0]);
        s.big = s.big || [];
        s.big.push({ t: 0, dur: 0.4, x });
        if (s.beat % 3 === 0) {
          const x2 = clamp(box.x + box.w - x, box.x + 12, box.x + box.w - 12);
          warnBar(d, x2 - 10, box.y, 20, box.h, 0.4, GOD_RED[0]);
          s.big.push({ t: 0, dur: 0.4, x: x2 });
        }
      }
      if (s.big && s.big.length) {
        for (const B of s.big) {
          B.t += dt;
          if (B.t >= B.dur && !B.spawned) {
            B.spawned = true;
            addSting(d, B.x, box.y - 18, Math.PI / 2, 142, 8.2, 26, GOD_RED);
            for (let k = -1; k <= 1; k += 2) addCircle(d, B.x + k * 14, box.y - 6, k * 14, 78, 3.4, GOD_GOLD[0], GOD_GOLD[1]);
          }
        }
        s.big = s.big.filter((B) => B.t < B.dur + 2.2);
      }
    },
  },

  // 신 스킬5: 하트를 추적하는 꿀벌 빔이 좌우에서 좁혀 오는 스킬
  god_homing: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'homT', dt, 1.45, -0.55)) {
        s.w = (s.w || 0) + 1;
        const cx = clamp(d.x, box.x + 12, box.x + box.w - 12);
        const off = s.w % 2 === 0 ? 24 : 30;
        const lx = clamp(cx - off, box.x + 10, box.x + box.w - 10);
        const rx = clamp(cx + off, box.x + 10, box.x + box.w - 10);
        addBeam(d, lx - 7, box.y, 14, box.h, 0.78, 0.3, GOD_RED);
        addBeam(d, rx - 7, box.y, 14, box.h, 0.78, 0.3, GOD_RED);
        if (s.w % 3 === 0) {
          const y = box.y + (s.w % 2 ? 26 : box.h - 26);
          addBeam(d, box.x, y - 7, box.w, 14, 0.52, 0.36, GOD_GOLD);
        }
        for (let k = -1; k <= 1; k += 2) {
          const sx = cx + k * 26, sy = box.y - 8;
          const ang = Math.atan2(d.y - sy, d.x - sx);
          addCircle(d, sx, sy, Math.cos(ang) * 96, Math.sin(ang) * 96, 3.8, GOD_RED[0], GOD_RED[1]);
        }
      }
    },
  },

  // ══════════════════════════════════════════════════════════
  // 도전 3단계 — 인피니티 + Bee (6종): ∞ 8자 궤도 · 쌍뿔 번개 레이저 · 회전 꽃잎 나선 · 거대 하강 독침 + 좌우 압박 빔 · 미니 벌 떼 · 인피니티 대폭발
  // ══════════════════════════════════════════════════════════
  // 인피니티 스킬1: ∞ 8자(레무니스케이트) 궤도를 도는 탄막
  inf_figure8: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      const A = box.w / 2 - 14, B = box.h / 2 - 14;
      if (!s.orbit) {
        s.orbit = [];
        for (let lane = 0; lane < 2; lane++) {
          for (let k = 0; k < 5; k++) {
            const bl = {
              kind: 'circle', x: cx, y: cy, vx: 0, vy: 0, r: 3.6, shape: 'hex',
              color: lane ? INF_CYAN[0] : INF_VIOLET[0], outline: lane ? INF_CYAN[1] : INF_VIOLET[1],
              orbit: { lane, phase: (k * Math.PI * 2) / 5 },
            };
            d.bullets.push(bl);
            s.orbit.push(bl);
          }
        }
      }
      const w = 1.35;
      for (const bl of s.orbit) {
        const th = t * w + bl.orbit.phase;
        const dir = bl.orbit.lane === 0 ? 1 : -1;
        bl.x = cx + A * Math.sin(th) * dir;
        bl.y = cy + B * Math.sin(2 * th) * 0.92;
      }
      if (every(s, 'aimT', dt, 1.4, -0.7)) {
        warnSting(d, rng, ['top', 'bottom', 'left', 'right'][Math.floor(rng() * 4)], 168, 0.46, 0, 3.2);
        if (rng() < 0.5) warnSting(d, rng, 'top', 168, 0.46, 0.22, 3.0);
      }
      if (every(s, 'dropT', dt, 1.9, -1.3)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, 0, 70, 4.0, HONEY[0], HONEY[1]);
      }
    },
  },

  // 인피니티 스킬2: 쌍뿔에서 번개 레이저가 내리꽂히는 스킬
  inf_lightning: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'boltT', dt, 0.95, -0.45)) {
        s.bolt = (s.bolt || 0) + 1;
        const step = box.w / 4;
        const base = box.x + step * (Math.floor(rng() * 4) + 0.5);
        addBeam(d, clamp(base - 8, box.x, box.x + box.w - 16), box.y, 16, box.h, 0.56, 0.2, INF_VIOLET);
        if (s.bolt % 2 === 0) {
          addBeam(d, clamp(base + step - 8, box.x, box.x + box.w - 16), box.y, 16, box.h, 0.56, 0.2, INF_CYAN);
          addBeam(d, clamp(base - step - 8, box.x, box.x + box.w - 16), box.y, 16, box.h, 0.56, 0.2, INF_CYAN);
        }
        for (let k = 0; k < 4; k++) {
          addSting(d, box.x + box.w / 2, box.y - 8, Math.PI * 0.5 + (k - 1.5) * 0.32 + (s.bolt % 2 ? 0.16 : -0.16), 150, 3.0, 13, INF_GOLD);
        }
      }
      if (every(s, 'sparkT', dt, 0.5, -0.3)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y + box.h + 8, 0, -78, 3.6, INF_VIOLET[0], INF_VIOLET[1]);
      }
    },
  },

  // 인피니티 스킬3: 꽃잎 나선탄 + 여덟 장 꽃잎 독침
  inf_spiral: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'spT', dt, 0.14, -0.05)) {
        s.ang = (s.ang || 0) + 0.34;
        for (let k = 0; k < 2; k++) {
          const a = s.ang + k * Math.PI;
          addCircle(d, cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, Math.cos(a) * 62, Math.sin(a) * 62, 3.5, k ? INF_VIOLET[0] : INF_CYAN[0], k ? INF_VIOLET[1] : INF_CYAN[1]);
        }
      }
      if (every(s, 'petalT', dt, 2.0, -1.1)) {
        d.bullets.push({ kind: 'warnRing', x: cx, y: cy, rad: 16, t: 0, dur: 0.5, color: INF_GOLD[0] });
        s.petals = 0.5;
      }
      if (s.petals !== undefined) {
        s.petals -= dt;
        if (s.petals <= 0) {
          s.petals = undefined;
          const off = s.ang || 0;
          for (let i = 0; i < 8; i++) {
            const a = off + i * Math.PI / 4;
            addSting(d, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, a, 112, 3.6, 14, INF_GOLD);
          }
        }
      }
    },
  },

  // 인피니티 스킬4: 거대 독침이 내려오고 좌우에서 압박 빔이 좁혀 오는 스킬
  inf_grand: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      if (every(s, 'pressT', dt, 1.9, -0.95)) {
        addBeam(d, box.x, box.y, 14, box.h, 0.8, 0.34, INF_VIOLET);
        addBeam(d, box.x + box.w - 14, box.y, 14, box.h, 0.8, 0.34, INF_VIOLET);
      }
      if (every(s, 'slamT', dt, 1.0, -0.5)) {
        s.slam = (s.slam || 0) + 1;
        const x = s.slam % 2 === 0
          ? clamp(d.x, box.x + 14, box.x + box.w - 14)
          : box.x + 20 + rng() * (box.w - 40);
        warnBar(d, x - 11, box.y, 22, box.h, 0.62, INF_GOLD[0]);
        s.big = s.big || [];
        s.big.push({ t: 0, dur: 0.62, x });
      }
      if (s.big && s.big.length) {
        for (const B of s.big) {
          B.t += dt;
          if (B.t >= B.dur && !B.spawned) {
            B.spawned = true;
            addSting(d, B.x, box.y - 22, Math.PI / 2, 126, 9.2, 30, INF_GOLD);
            addCircle(d, B.x - 20, box.y - 6, 0, 72, 3.4, INF_CYAN[0], INF_CYAN[1]);
            addCircle(d, B.x + 20, box.y - 6, 0, 72, 3.4, INF_CYAN[0], INF_CYAN[1]);
          }
        }
        s.big = s.big.filter((B) => B.t < B.dur + 2.6);
      }
      if (every(s, 'dropT', dt, 1.3, -1.0)) {
        addCircle(d, box.x + 16 + rng() * (box.w - 32), box.y + box.h + 8, 0, -74, 3.8, INF_VIOLET[0], INF_VIOLET[1]);
      }
    },
  },

  // 인피니티 스킬5: 전방위에서 미니 벌 떼가 스쳤다 사라지는 스톰
  inf_swarm: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'swT', dt, 0.4, -0.25)) {
        s.edge = ((s.edge || 0) + 1) % 4;
        const edge = ['top', 'bottom', 'left', 'right'][s.edge];
        for (let k = 0; k < 4; k++) {
          let sx, sy, ang;
          if (edge === 'top') { sx = box.x + 14 + rng() * (box.w - 28); sy = box.y - 8 - k * 7; ang = Math.PI / 2 + (rng() - 0.5) * 0.5; }
          else if (edge === 'bottom') { sx = box.x + 14 + rng() * (box.w - 28); sy = box.y + box.h + 8 + k * 7; ang = -Math.PI / 2 + (rng() - 0.5) * 0.5; }
          else if (edge === 'left') { sx = box.x - 8 - k * 7; sy = box.y + 12 + rng() * (box.h - 24); ang = (rng() - 0.5) * 0.5; }
          else { sx = box.x + box.w + 8 + k * 7; sy = box.y + 12 + rng() * (box.h - 24); ang = Math.PI + (rng() - 0.5) * 0.5; }
          addCircle(d, sx, sy, Math.cos(ang) * 104, Math.sin(ang) * 104, 3.4, INF_GOLD[0], INF_GOLD[1], 'bee');
        }
      }
      if (every(s, 'aimT', dt, 1.3, -0.7)) {
        warnSting(d, rng, ['top', 'left', 'right'][Math.floor(rng() * 3)], 170, 0.44, 0, 3.2);
      }
    },
  },

  // 인피니티 스킬6: 이중 고리 대폭발 — ∞ 무한 대폭발
  inf_bigbang: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'ringT', dt, 2.3, -0.5)) {
        d.bullets.push({ kind: 'warnRing', x: cx, y: cy, rad: 18, t: 0, dur: 0.62, color: INF_GOLD[0] });
        s.blasts = s.blasts || [];
        s.blasts.push({ t: 0, dur: 0.62, n: 16, sp: 52, off: rng() * Math.PI });
        s.blasts.push({ t: 0, dur: 1.12, n: 12, sp: 44, off: rng() * Math.PI });
      }
      if (s.blasts && s.blasts.length) {
        for (const B of s.blasts) {
          B.t += dt;
          if (B.t >= B.dur && !B.spawned) {
            B.spawned = true;
            for (let i = 0; i < B.n; i++) {
              const a = B.off + i * Math.PI * 2 / B.n;
              addCircle(d, cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, Math.cos(a) * B.sp, Math.sin(a) * B.sp, 3.8, i % 2 ? INF_VIOLET[0] : INF_CYAN[0], '#ffffff');
            }
            addFx(d, cx, cy, 8, 44, 0.35, '#e6d6ff');
          }
        }
        s.blasts = s.blasts.filter((B) => B.t < B.dur + 1.0);
      }
      if (every(s, 'aimT', dt, 0.62, -0.3)) {
        warnSting(d, rng, ['top', 'bottom', 'left', 'right'][Math.floor(rng() * 4)], 164, 0.42, (rng() - 0.5) * 0.5, 3.0);
      }
    },
  },

  // ══════════════════════════════════════════════════════════
  // ?v=4 신규 일반 몬스터 8종의 고유 탄막 패턴
  // ══════════════════════════════════════════════════════════
  // ⑤ 수정 달팽이: 결정 조각이 세 갈래 나선 소용돌이로 천천히 퍼지고, 위에서 고드름 결정이 떨어짐
  snail_spiral: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'spT', dt, 0.18, -0.55)) {
        s.ang = (s.ang || 0) + 0.44;
        for (let k = 0; k < 3; k++) {
          const a = s.ang + k * Math.PI * 2 / 3;
          addCircle(d, cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, Math.cos(a) * 58, Math.sin(a) * 58, 4.4, CRYSTAL_C[0], CRYSTAL_C[1], 'hex');
        }
        if ((s.wave = (s.wave || 0) + 1) % 4 === 0) {
          const off = rng() * Math.PI;
          for (let i = 0; i < 6; i++) addCircle(d, cx, cy, Math.cos(off + i * Math.PI / 3) * 42, Math.sin(off + i * Math.PI / 3) * 42, 3.6, '#c9a0ff', '#f0e4ff', 'hex');
        }
      }
      if (every(s, 'dropT', dt, 0.95, -0.6)) {
        addSting(d, box.x + 14 + rng() * (box.w - 28), box.y - 8, Math.PI / 2, 92 + rng() * 20, 3.0, 12, CRYSTAL_C);
      }
    },
  },

  // ⑥ 버섯 도깨비: 포자가 북실북실 떨어지고, 바닥 표적이 톡톡 터지며 6방향 포자 폭발
  shroom_spore: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      s.pops = s.pops || [];
      if (every(s, 'puffT', dt, 0.46, -0.25)) {
        const x = box.x + 12 + rng() * (box.w - 24);
        addCircle(d, x, box.y - 8, (rng() - 0.5) * 22, 56 + rng() * 22, 4.0, SHROOM_C[0], SHROOM_C[1]);
      }
      if (every(s, 'popT', dt, 1.15, -0.55)) {
        const tx = box.x + 16 + rng() * (box.w - 32);
        const ty = box.y + 14 + rng() * (box.h - 28);
        warnTarget(d, tx, ty, 13, 0.68, SHROOM_C[0]);
        s.pops.push({ t: 0, dur: 0.68, x: tx, y: ty, done: false });
      }
      for (const P of s.pops) {
        P.t += dt;
        if (!P.done && P.t >= P.dur) {
          P.done = true;
          addFx(d, P.x, P.y, 5, 24, 0.28, '#e6c8ff');
          const off = rng() * Math.PI;
          for (let k = 0; k < 6; k++) {
            const a = off + k * Math.PI / 3;
            addCircle(d, P.x, P.y, Math.cos(a) * 66, Math.sin(a) * 66, 3.4, SHROOM_C[0], SHROOM_C[1]);
          }
        }
      }
      s.pops = s.pops.filter((P) => P.t < P.dur + 0.6);
    },
  },

  // ⑦ 바위 골렘 꼬마: 바닥 표적 위로 돌덩이가 묵직하게 낙하, 착지하며 6방향 파편
  golem_rocks: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      s.rocks = s.rocks || [];
      if (every(s, 'markT', dt, 1.0, -0.5)) {
        const tx = box.x + 16 + rng() * (box.w - 32);
        const ty = box.y + 14 + rng() * (box.h - 28);
        warnTarget(d, tx, ty, 15, 0.72, ROCK_C[0]);
        s.rocks.push({ t: 0, dur: 0.72, x: tx, y: ty, spawned: false, burst: false, rock: null });
      }
      if (every(s, 'pebT', dt, 0.42, -0.2)) {
        addCircle(d, box.x + 10 + rng() * (box.w - 20), box.y - 8, (rng() - 0.5) * 16, 74 + rng() * 22, 3.8, ROCK_C[0], ROCK_C[1], 'rock');
      }
      for (const R of s.rocks) {
        R.t += dt;
        if (!R.spawned && R.t >= R.dur) {
          R.spawned = true;
          R.rock = { kind: 'circle', shape: 'rock', r: 7.5, x: R.x, y: box.y - 10, vx: 0, vy: 230, color: ROCK_C[0], outline: ROCK_C[1] };
          d.bullets.push(R.rock);
          R.burstAt = R.t + (R.y - (box.y - 10)) / 230;
        }
        if (R.spawned && !R.burst && R.t >= R.burstAt) {
          R.burst = true;
          d.bullets = d.bullets.filter((b) => b !== R.rock);
          addFx(d, R.x, R.y, 6, 26, 0.3, '#ffe1a8');
          const off = rng() * Math.PI;
          for (let k = 0; k < 6; k++) {
            const a = off + k * Math.PI / 3;
            addCircle(d, R.x, R.y, Math.cos(a) * 68, Math.sin(a) * 68, 3.2, ROCK_C[0], ROCK_C[1], 'rock');
          }
        }
      }
      s.rocks = s.rocks.filter((R) => R.t < R.dur + 1.4);
    },
  },

  // ⑧ 별빛 슬라임: 중력을 받아 통통 튀는 별 탄막 + 별 모양 링
  slime_star: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      s.balls = s.balls || [];
      if (every(s, 'hopT', dt, 1.25, -0.45)) {
        for (let i = 0; i < 3; i++) {
          const bl = { kind: 'circle', shape: 'star', r: 5.2, x: box.x + 22 + (i + rng() * 0.5) * ((box.w - 44) / 3), y: box.y - 10 - i * 5, vx: (rng() - 0.5) * 130, vy: 30, color: STAR_C[0], outline: STAR_C[1] };
          d.bullets.push(bl); s.balls.push(bl);
        }
      }
      if (every(s, 'ringT', dt, 2.0, -1.3)) {
        const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        const off = rng() * Math.PI;
        for (let i = 0; i < 8; i++) {
          const a = off + i * Math.PI / 4;
          addCircle(d, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, Math.cos(a) * 50, Math.sin(a) * 50, 3.6, i % 2 ? STAR_C[0] : '#c9a0ff', i % 2 ? STAR_C[1] : '#f0e4ff', 'star');
        }
      }
      // 통통 튀기: 중력 + 벽/바닥 반사
      s.balls = s.balls.filter((bl) => d.bullets.includes(bl));
      for (const bl of s.balls) {
        bl.vy += 150 * dt;
        if (bl.x < box.x + bl.r) { bl.x = box.x + bl.r; bl.vx = Math.abs(bl.vx); }
        if (bl.x > box.x + box.w - bl.r) { bl.x = box.x + box.w - bl.r; bl.vx = -Math.abs(bl.vx); }
        if (bl.y < box.y + bl.r) { bl.y = box.y + bl.r; bl.vy = Math.abs(bl.vy); }
        if (bl.y > box.y + box.h - bl.r) { bl.y = box.y + box.h - bl.r; bl.vy = -Math.abs(bl.vy) * 0.82; if (Math.abs(bl.vy) < 24) bl.vy = -70; }
        if (bl.vy > 190) bl.vy = 190;
      }
    },
  },

  // ⑨ 유령 등불: 아래에서 푸른 불꽃이 일렁이며 떠오르고, 모서리 도깨비불이 부채꼴로 날아옴
  lantern_wisp: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'riseT', dt, 0.52, -0.3)) {
        s.col = ((s.col || 0) + 1) % 4;
        const x = box.x + 14 + s.col * ((box.w - 28) / 3) + (rng() - 0.5) * 8;
        addCircle(d, x, box.y + box.h + 8, Math.sin(t * 3 + s.col) * 14, -(50 + rng() * 16), 4.2, GHOST_C[0], GHOST_C[1], 'wisp');
      }
      if (every(s, 'cornerT', dt, 1.9, -1.0)) {
        s.cor = ((s.cor || 0) + 1) % 4;
        const corners = [[box.x + 10, box.y + 10], [box.x + box.w - 10, box.y + 10], [box.x + 10, box.y + box.h - 10], [box.x + box.w - 10, box.y + box.h - 10]];
        const [px0, py0] = corners[s.cor];
        const ang = Math.atan2(d.y - py0, d.x - px0);
        for (let k = -1; k <= 1; k++) addCircle(d, px0, py0, Math.cos(ang + k * 0.24) * 78, Math.sin(ang + k * 0.24) * 78, 3.8, '#9a7aff', '#e6d6ff', 'wisp');
      }
    },
  },

  // ⑩ 번개 박쥐: 좌우·위에서 날아오는 스파크가 사인파로 지그재그 질주
  bat_zigzag: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      s.bolts = s.bolts || [];
      s.bolts = s.bolts.filter((bl) => d.bullets.includes(bl));
      if (every(s, 'boltT', dt, 0.42, -0.2)) {
        s.lane = ((s.lane || 0) + 1) % 4;
        const fromLeft = s.lane % 2 === 0;
        const y = box.y + 14 + rng() * (box.h - 28);
        const bl = {
          kind: 'circle', shape: 'spark', r: 4.2, x: fromLeft ? box.x - 10 : box.x + box.w + 10, y,
          vx: fromLeft ? 88 : -88, vy: 0, color: SPARK_C[0], outline: SPARK_C[1],
          zig: { ph: rng() * 6.28, amp: 118, freq: 7.5, vertical: false },
        };
        d.bullets.push(bl); s.bolts.push(bl);
      }
      if (every(s, 'dropT', dt, 0.95, -0.55)) {
        const x = box.x + 12 + rng() * (box.w - 24);
        const bl = {
          kind: 'circle', shape: 'spark', r: 4.0, x, y: box.y - 10, vx: 0, vy: 96,
          color: '#c9a0ff', outline: '#f0e4ff', zig: { ph: rng() * 6.28, amp: 110, freq: 8.5, vertical: true },
        };
        d.bullets.push(bl); s.bolts.push(bl);
      }
      if (every(s, 'aimT', dt, 1.6, -1.0)) {
        warnSting(d, rng, ['top', 'left', 'right'][Math.floor(rng() * 3)], 172, 0.44, (rng() - 0.5) * 0.3, 3.2);
      }
      for (const bl of s.bolts) {
        if (!bl.zig) continue;
        if (bl.zig.vertical) bl.vx = Math.sin(t * bl.zig.freq + bl.zig.ph) * bl.zig.amp;
        else bl.vy = Math.sin(t * bl.zig.freq + bl.zig.ph) * bl.zig.amp;
      }
    },
  },

  // ⑪ 바람 여우: 두 갈래 회오리 바람 칼날 + 좌우에서 돌풍 벽
  fox_cyclone: {
    update(d, dt, t, rng) {
      const { box } = d;
      const s = d.state;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (every(s, 'spinT', dt, 0.11, -0.25)) {
        s.ang = (s.ang || 0) + 0.55;
        for (let k = 0; k < 2; k++) {
          const a = s.ang + k * Math.PI;
          addSting(d, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, a, 92, 3.0, 11, WIND_C);
        }
      }
      if (every(s, 'gustT', dt, 2.1, -1.1)) {
        s.side = s.side === 'right' ? 'left' : 'right';
        addWallPair(d, s.side, 60, clamp(d.y + (rng() - 0.5) * 20, box.y + 16, box.y + box.h - 16), 46, 13, WIND_C[0], WIND_C[1]);
      }
      if (every(s, 'leafT', dt, 0.7, -0.4)) {
        addCircle(d, box.x + 12 + rng() * (box.w - 24), box.y - 8, (rng() - 0.5) * 40, 70, 3.4, '#7fd6a8', '#e0fff0');
      }
    },
  },

  // ⑫ 황금 기사 인형: 금빛 방패 벽이 좌우에서 밀려오고, 창이 세 갈래로 찌르기 돌진
  knight_spear: {
    update(d, dt, t, rng) {
      tickWarns(d, dt);
      const { box } = d;
      const s = d.state;
      if (every(s, 'shieldT', dt, 1.9, -0.9)) {
        s.side = s.side === 'left' ? 'right' : 'left';
        addWallPair(d, s.side, 56, clamp(d.y, box.y + 18, box.y + box.h - 18), 46, 14, GOLDK_C[0], GOLDK_C[1]);
      }
      if (every(s, 'spearT', dt, 0.95, -0.35)) {
        s.thrust = ((s.thrust || 0) + 1) % 2;
        const fromLeft = s.thrust === 0;
        const baseY = clamp(d.y, box.y + 14, box.y + box.h - 14);
        for (let k = -1; k <= 1; k++) {
          const y = clamp(baseY + k * 20, box.y + 8, box.y + box.h - 8);
          const x = fromLeft ? box.x - 8 : box.x + box.w + 8;
          const ang = fromLeft ? 0 : Math.PI;
          d.bullets.push({ kind: 'warn', x, y, ang, len: 34, t: 0, dur: 0.38, speed: 172, r: 3.2, color: GOLDK_C[0], outline: GOLDK_C[1] });
        }
      }
    },
  },
};

function tickRingOnly(d) {
  // defender_clock 시작 예고만 정리 (실제 탄은 update 가 생성)
  d.bullets = d.bullets.filter((b) => b.kind !== 'warnRing' || b.t < b.dur);
}

export const PATTERN_IDS = Object.keys(PATTERNS);
