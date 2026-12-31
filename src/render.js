// Bee-tale 렌더러 — 오버월드 타일/오브젝트, 전투 화면, UI, 텍스트
import { VW, VH, TILE, BOX, CMD_Y, CMD_H, ITEMS, PLAYER_NAME, ROUTE_LABEL, EXTRA_STAGES, CHARACTERS, charFor, statsForChar } from './config.js?v=5';
import { tileAt, mapWidth, mapHeight } from './maps.js?v=5';
import { hash2 } from './world.js?v=5';
import { parseRich } from './text.js?v=5';
import { CHAMPION_ENDING } from './story.js?v=5';
import { buffDesc } from './battle.js?v=5';
import {
  drawEnemySprite, drawOverworldChar, drawHeroSprite, drawSaveFlower, drawSign, drawStatue,
} from './sprites.js?v=5';

export const FONT = "'Galmuri11','DungGeunMo','Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',system-ui,sans-serif";

const GOLD = '#ffd24a';
const GOLD_L = '#ffe9a8';
const GOLD_D = '#c88a1e';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cssW = 320; this.cssH = 240; this.dpr = 1; this.scale = 1;
    this._wrap = new Map();
  }

  resize(cssW, cssH, dpr) {
    this.cssW = cssW; this.cssH = cssH; this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(cssW * dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * dpr));
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.scale = cssW / VW;
  }

  begin() {
    const ctx = this.ctx;
    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
  }

  fill(color, x = 0, y = 0, w = VW, h = VH) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  rect(x, y, w, h, color) { this.fill(color, x, y, w, h); }

  strokeBox(x, y, w, h, color = '#fff', lw = 2) {
    const ctx = this.ctx;
    ctx.lineWidth = lw;
    ctx.strokeStyle = color;
    ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
  }

  box(x, y, w, h, { fill = '#000', border = '#fff', lw = 2 } = {}) {
    this.fill(fill, x, y, w, h);
    this.strokeBox(x, y, w, h, border, lw);
  }

  text(str, x, y, opts = {}) {
    const { size = 10.5, color = '#fff', align = 'left', weight = 700, outline = null, shadow = null, alpha = 1 } = opts;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    if (outline) {
      ctx.lineWidth = Math.max(1.4, size * 0.2);
      ctx.strokeStyle = outline;
      ctx.lineJoin = 'round';
      ctx.strokeText(str, x, y);
    }
    if (shadow) { ctx.fillStyle = shadow; ctx.fillText(str, x + size * 0.09, y + size * 0.12); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  measure(str, size = 10.5, weight = 700) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    const w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  }

  wrapText(str, maxW, size = 10.5, weight = 700) {
    const key = `${size}|${weight}|${Math.round(maxW * 10)}|${str}`;
    const hit = this._wrap.get(key);
    if (hit) return hit;
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    const out = [];
    for (const para of String(str).split('\n')) {
      if (!para) { out.push(''); continue; }
      let line = '';
      let lw = 0;
      for (const ch of para) {
        const w = ctx.measureText(ch).width;
        if (lw + w > maxW && line.length > 0) {
          out.push(line.replace(/\s+$/, ''));
          if (ch === ' ') { line = ''; lw = 0; } else { line = ch; lw = w; }
        } else { line += ch; lw += w; }
      }
      if (line.length) out.push(line.replace(/\s+$/, ''));
    }
    ctx.restore();
    if (this._wrap.size > 900) this._wrap.clear();
    this._wrap.set(key, out);
    return out;
  }

  // 줄 수에 맞춰 폰트 크기를 줄이며 줄바꿈
  fitText(str, maxW, maxLines, sizes = [10.5, 10, 9.5, 9, 8.5, 8]) {
    for (const size of sizes) {
      const lines = this.wrapText(str, maxW, size);
      if (lines.length <= maxLines) return { size, lines, lh: size * 1.32 };
    }
    const size = sizes[sizes.length - 1];
    const lines = this.wrapText(str, maxW, size).slice(0, maxLines);
    return { size, lines, lh: size * 1.32 };
  }

  // ── [r]...[/r] 강조 마크업 지원 텍스트 ─────────────────────
  richWrap(str, maxW, size, weight = 700) {
    const key = `R|${size}|${weight}|${Math.round(maxW * 10)}|${str}`;
    const hit = this._wrap.get(key);
    if (hit) return hit;
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    const lines = [];
    let line = []; let lw = 0;
    const pushLine = () => { lines.push(line); line = []; lw = 0; };
    const tokens = parseRich(str);
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.ch === '\n') { pushLine(); continue; }
      const w = ctx.measureText(tk.ch).width;
      if (lw + w > maxW && line.length > 0) {
        pushLine();
        if (tk.ch === ' ') continue;
      }
      line.push({ ch: tk.ch, red: tk.red, w });
      lw += w;
    }
    if (line.length) pushLine();
    ctx.restore();
    if (this._wrap.size > 1500) this._wrap.clear();
    this._wrap.set(key, lines);
    return lines;
  }

  richFit(str, maxW, maxLines, sizes = [10.5, 10, 9.5, 9, 8.5, 8]) {
    for (const size of sizes) {
      const lines = this.richWrap(str, maxW, size);
      if (lines.length <= maxLines) return { size, lines, lh: size * 1.32 };
    }
    const size = sizes[sizes.length - 1];
    return { size, lines: this.richWrap(str, maxW, size).slice(0, maxLines), lh: size * 1.32 };
  }

  // 줄 목록 그리기. maxChars: 타자기로 보여 줄 글자 수. 반환: 그린 글자 수
  drawRichLines(lines, x, y, lh, size, opts = {}) {
    const { color = '#fff', red = '#ff4040', align = 'left', maxChars = Infinity, weight = 700, alpha = 1 } = opts;
    const ctx = this.ctx;
    let budget = maxChars;
    let drawnCount = 0;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    for (let li = 0; li < lines.length && budget > 0; li++) {
      const line = lines[li];
      const totalW = line.reduce((s, t) => s + t.w, 0);
      let cx = align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x;
      const cy = y + li * lh;
      let run = ''; let runRed = false; let runW = 0;
      const flush = () => {
        if (!run) return;
        ctx.fillStyle = runRed ? red : color;
        ctx.fillText(run, cx, cy);
        cx += runW; run = ''; runW = 0;
      };
      for (const tk of line) {
        if (budget <= 0) break;
        budget--; drawnCount++;
        if (tk.red !== runRed) { flush(); runRed = tk.red; }
        run += tk.ch; runW += tk.w;
      }
      flush();
    }
    ctx.restore();
    return drawnCount;
  }

  // 하트 픽셀 (cx, cy 중심)
  heart(cx, cy, color = '#ff2a3a', outline = '#7a0f1a', s = 1) {
    const ctx = this.ctx;
    const rows = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    const x0 = Math.round(cx - 3.5 * s), y0 = Math.round(cy - 3 * s);
    if (outline) {
      ctx.fillStyle = outline;
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < 7; c++) if (rows[r][c] === 'X') ctx.fillRect(x0 + (c - 1) * s, y0 + (r - 1) * s + s * 0.5, 3 * s, 3 * s);
    }
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < 7; c++) if (rows[r][c] === 'X') ctx.fillRect(x0 + c * s, y0 + r * s, s, s);
  }
}

// ── 타일 렌더링 ───────────────────────────────────────────────
const THEME_BG = { ruin: '#0a0916', crystal: '#090d18', underground: '#0c0a14', wind: '#08101a', judgment: '#120b04',
  marsh: '#07130f', frost: '#071021', ember: '#150806', observatory: '#060a1c', sanctum: '#0a0c14' };

// 물/샘 웅덩이 (테마별 색) — 노란 꿀 웅덩이 대신 푸른 물 · 회복 샘 · 황금빛 연못
function drawPool(ctx, x, y, t, tx, ty, theme) {
  const shim = Math.sin(t * 2.2 + tx * 0.9 + ty * 0.6);
  const P = {
    crystal: ['#12303e', '#1f5f78', '#7fe0ff', 'rgba(220,250,255,0.65)'],
    underground: ['#173d4a', '#2a7388', '#8fe6f8', 'rgba(230,252,255,0.75)'],
    wind: ['#10304a', '#1f5f88', '#7fd6ff', 'rgba(220,246,255,0.7)'],
    ruin: ['#15303e', '#245a70', '#7fd6ff', 'rgba(220,250,255,0.65)'],
    judgment: ['#6a4a10', '#b8862a', '#ffe08a', 'rgba(255,250,220,0.7)'],
    marsh: ['#12352c', '#1e5a44', '#7fe6b0', 'rgba(220,255,235,0.6)'],
    frost: ['#153a52', '#2a6a8c', '#a8f0ff', 'rgba(235,252,255,0.8)'],
    ember: ['#5a1206', '#c23a12', '#ffb040', 'rgba(255,230,150,0.9)'],
    observatory: ['#1a3050', '#3a6aa0', '#d8f0ff', 'rgba(255,255,255,0.9)'],
    sanctum: ['#12283c', '#1f4a6e', '#7fd0ff', 'rgba(220,245,255,0.8)'],
  }[theme] || ['#15303e', '#245a70', '#7fd6ff', 'rgba(220,250,255,0.65)'];
  ctx.fillStyle = P[0]; ctx.fillRect(x, y, 16, 16);
  ctx.fillStyle = P[1]; ctx.fillRect(x + 1, y + 1, 14, 14);
  // 돌 테두리
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x, y, 16, 1); ctx.fillRect(x, y, 1, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
  if ((tx + ty) % 3 === 0) {
    ctx.fillStyle = P[2];
    const ox = 3 + Math.round(Math.sin(t * 1.6 + tx + ty * 1.3) * 3);
    ctx.fillRect(x + ox, y + 4 + (ty % 2) * 5, 4, 1);
  }
  ctx.fillStyle = P[3];
  if (shim > 0.4) ctx.fillRect(x + 10 - Math.round(shim * 2), y + 10, 2, 2);
  if (shim < -0.5) ctx.fillRect(x + 5, y + 12, 2, 1);
}

function drawTile(ctx, zone, ch, tx, ty, t) {
  const x = tx * TILE, y = ty * TILE;
  const theme = zone.theme;
  const h = hash2(tx, ty, 7);
  const chk = (tx + ty) % 2 === 0;
  const above = tileAt(zone, tx, ty - 1);

  // ══ 고대 유적의 정원 (ruin): 보랏빛/남색 석조 바닥 · 기둥 · 작은 꽃 · 이끼 ══
  if (theme === 'ruin') {
    if (ch === '#') {
      ctx.fillStyle = '#15132a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2e2a52'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#45407a'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0f0d20'; ctx.fillRect(x, y + 8, 16, 1); ctx.fillRect(x + ((h * 12) | 0), y + 9, 1, 7);
      if (h < 0.35) { ctx.fillStyle = '#3f7a5a'; ctx.fillRect(x + 2 + ((h * 7) | 0), y + 8, 5, 2); }
      ctx.fillStyle = 'rgba(127,214,255,0.35)'; if (h > 0.82) ctx.fillRect(x + 6, y + 5, 2, 2);
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'ruin'); return; }
    if (ch === 'T') {
      // 룬이 새겨진 유적 기둥
      ctx.fillStyle = '#232042'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#4a4678'; ctx.fillRect(x + 4, y + 1, 8, 14);
      ctx.fillStyle = '#6c68a8'; ctx.fillRect(x + 5, y + 1, 2, 14);
      ctx.fillStyle = '#35315a'; ctx.fillRect(x + 9, y + 1, 2, 14);
      const gl = 0.45 + 0.35 * Math.sin(t * 2.2 + tx * 1.3 + ty);
      ctx.fillStyle = `rgba(170,130,255,${gl})`; ctx.fillRect(x + 7, y + 4, 2, 4); ctx.fillRect(x + 6, y + 8, 4, 1);
      ctx.fillStyle = '#5a568c'; ctx.fillRect(x + 2, y, 12, 2);
      ctx.fillStyle = '#3a3660'; ctx.fillRect(x + 2, y + 13, 12, 3);
      return;
    }
    // 바닥: 보랏빛 석조 타일
    ctx.fillStyle = chk ? '#2f2b52' : '#2a2749';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(14,12,30,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '.') {
      ctx.fillStyle = chk ? '#3a3564' : '#35305c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = 'rgba(130,120,210,0.18)'; ctx.fillRect(x + 2, y + 3, 12, 1);
      ctx.fillStyle = 'rgba(14,12,30,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    } else if (ch === ',' && h < 0.36) {
      const ox = 2 + (((h * 1000) | 0) % 10), oy = 3 + (((h * 733) | 0) % 9);
      if (h < 0.17) {
        ctx.fillStyle = '#3f7a5a'; ctx.fillRect(x + ox, y + oy, 4, 2); ctx.fillRect(x + ox + 1, y + oy - 1, 2, 1);
        ctx.fillStyle = '#5aa37a'; ctx.fillRect(x + ox, y + oy, 1, 1);
      } else {
        ctx.fillStyle = '#3f7a5a'; ctx.fillRect(x + ox + 2, y + oy + 2, 1, 3);
        const fc = h < 0.24 ? '#c9a0ff' : (h < 0.30 ? '#7fd6ff' : '#e8e4ff');
        ctx.fillStyle = fc; ctx.fillRect(x + ox, y + oy, 4, 2); ctx.fillRect(x + ox + 1, y + oy - 1, 2, 4);
        ctx.fillStyle = '#ffe14a'; ctx.fillRect(x + ox + 1, y + oy, 2, 1);
      }
    } else if (ch === '*') {
      ctx.fillStyle = 'rgba(18,14,40,0.5)'; ctx.fillRect(x + 3, y + 4, 3, 7); ctx.fillRect(x + 10, y + 2, 2, 8);
    }
    return;
  }

  // ══ 수정빛 회랑 (crystal): 차분한 석재 회랑 · 빛나는 크리스탈/횃불 ══
  if (theme === 'crystal') {
    if (ch === '#') {
      ctx.fillStyle = '#19202f'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2e3c56'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#3f5276'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#101624'; ctx.fillRect(x, y + 8, 16, 1); ctx.fillRect(x + ((h * 12) | 0), y + 9, 1, 7);
      if (h > 0.72) { ctx.fillStyle = 'rgba(90,216,255,0.55)'; ctx.fillRect(x + 5, y + 10, 2, 3); ctx.fillStyle = 'rgba(220,246,255,0.7)'; ctx.fillRect(x + 5, y + 10, 1, 1); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'crystal'); return; }
    if (ch === 'T') {
      // 빛나는 수정 기둥 (청록 + 보라 수정)
      ctx.fillStyle = '#1d2436'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#0f1622'; ctx.fillRect(x + 3, y + 13, 10, 3);
      // 중앙 큰 수정
      ctx.fillStyle = '#16202e'; ctx.fillRect(x + 5, y + 1, 6, 13);
      ctx.fillStyle = '#5ad8ff'; ctx.fillRect(x + 6, y + 2, 3, 11); ctx.fillStyle = '#e0f6ff'; ctx.fillRect(x + 6, y + 2, 1, 5);
      // 옆 수정
      ctx.fillStyle = '#16202e'; ctx.fillRect(x + 2, y + 6, 3, 8); ctx.fillRect(x + 11, y + 5, 3, 9);
      ctx.fillStyle = '#9a7aff'; ctx.fillRect(x + 3, y + 7, 1, 6); ctx.fillStyle = '#5ad8ff'; ctx.fillRect(x + 12, y + 6, 1, 7);
      const gl = 0.5 + 0.5 * Math.sin(t * 3 + tx + ty);
      ctx.fillStyle = `rgba(160,240,255,${0.25 + gl * 0.35})`; ctx.fillRect(x + 7, y + 4 + ((gl * 5) | 0), 1, 2);
      return;
    }
    // 석재 회랑 바닥
    ctx.fillStyle = chk ? '#343b52' : '#2f364c';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(16,22,36,0.6)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      ctx.fillStyle = '#262c40'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#1c2234'; ctx.fillRect(x + ((h * 9) | 0), y + 3, 2, 7); ctx.fillRect(x + 9, y + 7, 3, 5);
      ctx.fillStyle = '#3e4a68'; ctx.fillRect(x + 3, y + 10, 3, 2);
    } else if (h < 0.14) {
      ctx.fillStyle = 'rgba(140,170,220,0.16)'; ctx.fillRect(x + 4, y + 4, 6, 1);
    }
    return;
  }

  // ══ 고요한 지하 마을 (underground): 돌집 · 따뜻한 창문 · 회복 샘 ══
  if (theme === 'underground') {
    if (ch === '#') {
      ctx.fillStyle = '#1d1826'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3d3450'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#57496e'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#120e1a'; ctx.fillRect(x, y + 8, 16, 1); ctx.fillRect(x + ((h * 11) | 0), y + 9, 4, 3);
      return;
    }
    if (ch === 'H') {
      // 돌집: 회색 돌벽 · 짙은 남색 지붕 · 따뜻한 창문
      ctx.fillStyle = '#8a7f9a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#7a6f8a'; ctx.fillRect(x + ((h * 9) | 0), y + 6, 5, 1); ctx.fillRect(x + 2, y + 12, 6, 1);
      if (chk) {
        // 불 켜진 창
        ctx.fillStyle = '#3a2a1c'; ctx.fillRect(x + 4, y + 5, 8, 8);
        ctx.fillStyle = '#ffd27a'; ctx.fillRect(x + 5, y + 6, 6, 6);
        ctx.fillStyle = '#fff3c8'; ctx.fillRect(x + 6, y + 7, 2, 2);
        ctx.fillStyle = '#3a2a1c'; ctx.fillRect(x + 7, y + 6, 2, 6); ctx.fillRect(x + 5, y + 8, 6, 2);
      } else {
        ctx.fillStyle = '#6a5f7a'; ctx.fillRect(x + 2, y + 3, 12, 1); ctx.fillRect(x + 2, y + 10, 12, 1);
      }
      if (above !== 'H') {
        // 지붕 (짙은 남색 슬레이트)
        ctx.fillStyle = '#3f3558'; ctx.fillRect(x, y, 16, 10);
        ctx.fillStyle = '#2b2440'; ctx.fillRect(x, y + 8, 16, 3);
        ctx.fillStyle = '#5a4d7a'; ctx.fillRect(x + ((h * 10) | 0), y + 2, 3, 4);
      } else if (tileAt(zone, tx, ty + 1) !== 'H') {
        ctx.fillStyle = '#55506a'; ctx.fillRect(x, y + 13, 16, 3);
      }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'underground'); return; }
    if (ch === 'T') {
      ctx.fillStyle = chk ? '#4a4458' : '#443e52'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(x + 4, y, 8, 16);
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x + 5, y, 6, 16);
      return;
    }
    // 마을 바닥: 이끼 낀 자갈/돌길
    ctx.fillStyle = chk ? '#3d4a55' : '#374450';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(14,20,26,0.5)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === ',') {
      ctx.fillStyle = '#3a6a52'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#315c46'; ctx.fillRect(x, y + 15, 16, 1);
      if (h < 0.42) {
        const ox = 3 + (((h * 1000) | 0) % 8), oy = 3 + (((h * 733) | 0) % 8);
        ctx.fillStyle = '#4f8a66'; ctx.fillRect(x + ox, y + oy, 3, 2); ctx.fillStyle = '#6fb88a'; ctx.fillRect(x + ox, y + oy, 1, 1);
        if (h < 0.12) { ctx.fillStyle = '#ffd27a'; ctx.fillRect(x + ox + 1, y + oy - 2, 2, 2); }
      }
    } else if (h < 0.18) {
      ctx.fillStyle = '#4a5866'; ctx.fillRect(x + (((h * 1000) | 0) % 11), y + (((h * 331) | 0) % 11), 4, 2);
    }
    return;
  }

  // ══ 푸른 바람의 길 (wind): 석조 다리 · 푸른 이끼 · 푸른 등불 ══
  if (theme === 'wind') {
    if (ch === '#') {
      ctx.fillStyle = '#101724'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#243248'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#33496a'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0a0f18'; ctx.fillRect(x, y + 8, 16, 1);
      if (h < 0.4) { ctx.fillStyle = '#2f6a8a'; ctx.fillRect(x + 2 + ((h * 7) | 0), y + 9, 5, 2); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'wind'); return; }
    if (ch === 'T') {
      // 푸른 등불 석등
      ctx.fillStyle = chk ? '#28344a' : '#232e42'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#141c2a'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#46557a'; ctx.fillRect(x + 6, y + 6, 4, 8);
      ctx.fillStyle = '#6f84b0'; ctx.fillRect(x + 6, y + 6, 1, 8);
      ctx.fillStyle = '#232c40'; ctx.fillRect(x + 4, y + 1, 8, 6);
      const fl = 0.55 + 0.45 * Math.sin(t * 5 + tx * 1.7 + ty);
      ctx.fillStyle = `rgba(127,214,255,${0.25 + fl * 0.3})`; ctx.beginPath(); ctx.arc(x + 8, y + 4, 8 + fl * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fd6ff'; ctx.fillRect(x + 6, y + 2, 4, 4);
      ctx.fillStyle = '#e8fbff'; ctx.fillRect(x + 7, y + 3, 2, 2);
      return;
    }
    // 석조 다리 바닥
    ctx.fillStyle = chk ? '#39465e' : '#334057';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(12,20,32,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      ctx.fillStyle = '#2a3850'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#1f2c40'; ctx.fillRect(x + ((h * 9) | 0), y + 4, 2, 7); ctx.fillRect(x + 8, y + 8, 3, 5);
      ctx.fillStyle = '#3f6a8a'; ctx.fillRect(x + 3, y + 11, 3, 2);
    } else if (h < 0.4) {
      ctx.fillStyle = '#3a7a9a'; ctx.fillRect(x + (((h * 1000) | 0) % 10), y + 2 + (((h * 433) | 0) % 10), 4, 2);
      if (h < 0.14) { ctx.fillStyle = '#9fd8ff'; ctx.fillRect(x + 4, y + 7, 8, 1); }
    }
    return;
  }

  // ══ 안개 낀 늪지대 (marsh): 이끼 낀 초록 석조 · 연꽃 물웅덩이 · 나무 다리 · 이끼 석조 ══
  if (theme === 'marsh') {
    if (ch === '#') {
      ctx.fillStyle = '#0f1d17'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#1f3a2c'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#2f5a44'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#08130e'; ctx.fillRect(x, y + 8, 16, 1); ctx.fillRect(x + ((h * 12) | 0), y + 9, 1, 7);
      if (h < 0.4) { ctx.fillStyle = '#3f8a5a'; ctx.fillRect(x + 2 + ((h * 7) | 0), y + 9, 5, 2); }
      if (h > 0.82) { ctx.fillStyle = 'rgba(190,255,170,0.6)'; ctx.fillRect(x + 6, y + 5, 2, 2); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'marsh'); return; }
    if (ch === 'T') {
      // 늪지대 도깨비불 등불 기둥
      ctx.fillStyle = '#16261f'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#0c1712'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#3a4a3f'; ctx.fillRect(x + 6, y + 6, 4, 8);
      ctx.fillStyle = '#5a7a64'; ctx.fillRect(x + 6, y + 6, 1, 8);
      ctx.fillStyle = '#1a2a22'; ctx.fillRect(x + 4, y + 1, 8, 6);
      const fl = 0.55 + 0.45 * Math.sin(t * 4.2 + tx * 1.9 + ty);
      ctx.fillStyle = `rgba(140,255,170,${0.2 + fl * 0.3})`; ctx.beginPath(); ctx.arc(x + 8, y + 4, 8 + fl * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9dff9a'; ctx.fillRect(x + 6, y + 2, 4, 4);
      ctx.fillStyle = '#eaffd8'; ctx.fillRect(x + 7, y + 3, 2, 2);
      return;
    }
    if (ch === 'H') {
      // 이끼 낀 석조 (제실 벽 · 석문)
      ctx.fillStyle = '#33443c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#4a6150'; ctx.fillRect(x, y, 16, 3);
      ctx.fillStyle = '#22302a'; ctx.fillRect(x, y + 13, 16, 3);
      ctx.fillStyle = '#3f7a52'; ctx.fillRect(x + ((h * 8) | 0), y + 1, 6, 2);
      ctx.fillStyle = '#26352e'; ctx.fillRect(x + 3, y + 6, 10, 1); ctx.fillRect(x + 7, y + 6, 1, 7);
      ctx.fillStyle = '#5f7f6a'; ctx.fillRect(x + 4, y + 9, 2, 2);
      if (h > 0.7) { ctx.fillStyle = 'rgba(170,255,180,0.55)'; ctx.fillRect(x + 11, y + 5, 2, 2); }
      return;
    }
    if (ch === '.') {
      // 나무 다리 판자길
      ctx.fillStyle = chk ? '#5a3f24' : '#4e351e'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3a2814'; ctx.fillRect(x, y + 7, 16, 1); ctx.fillRect(x, y + 15, 16, 1);
      ctx.fillStyle = '#6e4f2e'; ctx.fillRect(x + (chk ? 2 : 10), y + 3, 5, 1); ctx.fillRect(x + (chk ? 9 : 3), y + 11, 4, 1);
      ctx.fillStyle = '#2a1c0e'; ctx.fillRect(x + 12, y + 5, 1, 1); ctx.fillRect(x + 3, y + 13, 1, 1);
      return;
    }
    // 늪지대 바닥: 이끼 낀 초록 흙
    ctx.fillStyle = chk ? '#22382c' : '#1e3328'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(8,20,14,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      ctx.fillStyle = chk ? '#1c3a30' : '#183228'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2a4f3e'; ctx.fillRect(x + ((h * 9) | 0), y + 3, 3, 2); ctx.fillRect(x + 9, y + 10, 4, 2);
      if (h > 0.6) { ctx.fillStyle = 'rgba(130,230,170,0.35)'; ctx.fillRect(x + 4, y + 6, 2, 2); }
    } else if (h < 0.35) {
      ctx.fillStyle = '#2f5a40'; ctx.fillRect(x + (((h * 1000) | 0) % 10), y + 2 + (((h * 433) | 0) % 10), 4, 2);
      ctx.fillStyle = '#4f8a66'; ctx.fillRect(x + 3, y + 8, 1, 3);
    }
    return;
  }

  // ══ 얼어붙은 얼음 동굴 (frost): 반짝이는 얼음 바닥 · 고드름 기둥 · 얼음 블록 ══
  if (theme === 'frost') {
    if (ch === '#') {
      ctx.fillStyle = '#131c2c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2a3f5c'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#4a6c94'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0a111c'; ctx.fillRect(x, y + 8, 16, 1);
      if (h < 0.4) { ctx.fillStyle = '#3a6a94'; ctx.fillRect(x + 2 + ((h * 7) | 0), y + 9, 5, 2); }
      if (h > 0.78) { ctx.fillStyle = 'rgba(200,245,255,0.7)'; ctx.fillRect(x + 6, y + 5, 2, 3); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'frost'); return; }
    if (ch === 'T') {
      // 고드름 기둥
      ctx.fillStyle = '#182338'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#0c1422'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#1c2c48'; ctx.fillRect(x + 5, y + 1, 6, 13);
      ctx.fillStyle = '#7fd0f0'; ctx.fillRect(x + 6, y + 2, 3, 11);
      ctx.fillStyle = '#e8fbff'; ctx.fillRect(x + 6, y + 2, 1, 6);
      ctx.fillStyle = '#4a9ac8'; ctx.fillRect(x + 2, y + 8, 3, 5); ctx.fillRect(x + 11, y + 6, 3, 7);
      ctx.fillStyle = '#bfeaff'; ctx.fillRect(x + 3, y + 9, 1, 3); ctx.fillRect(x + 12, y + 7, 1, 4);
      const gl = 0.5 + 0.5 * Math.sin(t * 3.2 + tx + ty);
      ctx.fillStyle = `rgba(190,240,255,${0.2 + gl * 0.4})`; ctx.fillRect(x + 7, y + 4 + ((gl * 5) | 0), 1, 2);
      return;
    }
    if (ch === 'H') {
      // 얼음 블록
      ctx.fillStyle = '#3a6a98'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#5688b8'; ctx.fillRect(x + 1, y + 1, 14, 2);
      ctx.fillStyle = '#8fd0f0'; ctx.fillRect(x + 1, y + 1, 2, 13);
      ctx.fillStyle = '#24486e'; ctx.fillRect(x, y + 13, 16, 3);
      ctx.fillStyle = 'rgba(220,248,255,0.55)'; ctx.fillRect(x + 5, y + 5, 5, 1); ctx.fillRect(x + 9, y + 9, 3, 1);
      if (h > 0.7) ctx.fillRect(x + 11, y + 4, 2, 2);
      return;
    }
    if (ch === '.') {
      // 반짝이는 얼음 길
      ctx.fillStyle = chk ? '#6ea8cc' : '#659ec2'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = 'rgba(230,250,255,0.65)'; ctx.fillRect(x + 2 + ((h * 6) | 0), y + 3 + (((h * 4) | 0) % 4), 5, 1);
      if (h > 0.5) ctx.fillRect(x + 9, y + 9, 3, 1);
      ctx.fillStyle = 'rgba(20,50,80,0.35)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      return;
    }
    // 얼음 바닥
    ctx.fillStyle = chk ? '#2f4a66' : '#2a435d'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(12,24,40,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      // 눈이 내려앉은 서식지
      ctx.fillStyle = chk ? '#3b5a78' : '#35526e'; ctx.fillRect(x, y, 16, 16);
      if (h > 0.45) { ctx.fillStyle = 'rgba(220,245,255,0.75)'; ctx.fillRect(x + ((h * 9) | 0), y + 4 + (((h * 7) | 0) % 8), 3, 2); }
      ctx.fillStyle = '#26405a'; ctx.fillRect(x + 10, y + 10, 3, 2);
    } else if (h < 0.3) {
      ctx.fillStyle = 'rgba(200,240,255,0.4)'; ctx.fillRect(x + (((h * 1000) | 0) % 10), y + 4 + (((h * 433) | 0) % 8), 3, 1);
    }
    return;
  }

  // ══ 타오르는 용암 단층 (ember): 현무암 · 붉은 용암 강 · 화산 다리 · 불꽃 등불 ══
  if (theme === 'ember') {
    if (ch === '#') {
      ctx.fillStyle = '#1a1214'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3a2224'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#5a3230'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0c0708'; ctx.fillRect(x, y + 8, 16, 1);
      if (h < 0.35) { ctx.fillStyle = '#ff7a2a'; ctx.fillRect(x + 3 + ((h * 7) | 0), y + 9, 4, 1); }
      if (h > 0.85) { ctx.fillStyle = 'rgba(255,150,60,0.6)'; ctx.fillRect(x + 7, y + 10, 2, 3); }
      return;
    }
    if (ch === '~') {
      // 용암 강 — 이글거리는 융암 + 식은 껍질
      const ph = t * 1.4 + tx * 0.7 + ty * 0.9;
      const glow = 0.5 + 0.5 * Math.sin(ph * 1.7);
      ctx.fillStyle = '#3a0d06'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#a82a0c'; ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = `rgba(255,${(120 + ((glow * 70) | 0))},40,0.75)`;
      const ox = 2 + Math.round(Math.sin(ph) * 3), oy = 3 + Math.round(Math.cos(ph * 0.8) * 3);
      ctx.fillRect(x + ox, y + oy, 7, 3);
      ctx.fillStyle = 'rgba(255,230,150,0.85)'; ctx.fillRect(x + ox + 2, y + oy + 1, 3, 1);
      ctx.fillStyle = '#2a0a05';
      if ((tx + ty) % 3 === 0) ctx.fillRect(x + 3, y + 11, 5, 2);
      if ((tx * 2 + ty) % 4 === 0) ctx.fillRect(x + 10, y + 7, 3, 1);
      ctx.fillStyle = 'rgba(60,14,6,0.6)'; ctx.fillRect(x, y, 16, 1); ctx.fillRect(x, y, 1, 16);
      return;
    }
    if (ch === 'T') {
      // 불꽃 등불 기둥
      ctx.fillStyle = '#241a1c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#120c0d'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#3e2c2c'; ctx.fillRect(x + 6, y + 6, 4, 8);
      ctx.fillStyle = '#5e4440'; ctx.fillRect(x + 6, y + 6, 1, 8);
      ctx.fillStyle = '#1e1416'; ctx.fillRect(x + 4, y + 1, 8, 6);
      const fl = 0.55 + 0.45 * Math.sin(t * 6 + tx * 1.7 + ty * 0.9);
      ctx.fillStyle = `rgba(255,140,50,${0.24 + fl * 0.3})`; ctx.beginPath(); ctx.arc(x + 8, y + 4, 8 + fl * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x + 6, y + 2, 4, 4);
      ctx.fillStyle = '#ffe07a'; ctx.fillRect(x + 7, y + 3, 2, 2);
      return;
    }
    if (ch === 'H') {
      // 현무암 주상절리 블록
      ctx.fillStyle = '#2c2226'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#4a3538'; ctx.fillRect(x, y, 16, 3);
      ctx.fillStyle = '#191215'; ctx.fillRect(x + 5, y + 3, 1, 13); ctx.fillRect(x + 10, y + 3, 1, 13);
      ctx.fillStyle = '#3a2a2c'; ctx.fillRect(x + 2, y + 9, 3, 2); ctx.fillRect(x + 11, y + 6, 3, 2);
      if (h > 0.6) { ctx.fillStyle = 'rgba(255,120,50,0.6)'; ctx.fillRect(x + 6, y + 5, 1, 4); }
      return;
    }
    if (ch === '.') {
      // 화산 다리 · 검은 화산재 길
      ctx.fillStyle = chk ? '#382c30' : '#31262a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = 'rgba(255,140,60,0.35)'; ctx.fillRect(x, y + 7, 16, 1);
      ctx.fillStyle = '#1c1417'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      if (h > 0.6) { ctx.fillStyle = 'rgba(255,170,90,0.5)'; ctx.fillRect(x + 3 + ((h * 7) | 0), y + 3, 2, 1); }
      return;
    }
    // 현무암 바닥
    ctx.fillStyle = chk ? '#241a1e' : '#20171a'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(8,4,5,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      // 불씨 서식지
      ctx.fillStyle = chk ? '#2c1e21' : '#281a1d'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3e2828'; ctx.fillRect(x + ((h * 9) | 0), y + 4, 4, 2); ctx.fillRect(x + 8, y + 10, 3, 2);
      if (h > 0.45) { ctx.fillStyle = '#ff8a3a'; ctx.fillRect(x + 4 + ((h * 5) | 0), y + 8, 2, 2); }
    } else if (h < 0.2) {
      ctx.fillStyle = '#4a2c28'; ctx.fillRect(x + (((h * 1000) | 0) % 10), y + 3 + (((h * 433) | 0) % 9), 4, 1);
    }
    return;
  }

  // ══ 별빛 천문대 (observatory): 밤하늘 유리 돔 · 별자리 바닥 · 달빛 샘 · 망원경 ══
  if (theme === 'observatory') {
    if (ch === '#') {
      ctx.fillStyle = '#11183a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#26306a'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#3c4a8e'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0a0f26'; ctx.fillRect(x, y + 8, 16, 1);
      if (h > 0.82) { ctx.fillStyle = 'rgba(220,230,255,0.7)'; ctx.fillRect(x + 4 + ((h * 7) | 0), y + 10, 1, 1); }
      if (h < 0.2) { ctx.fillStyle = 'rgba(220,230,255,0.6)'; ctx.fillRect(x + 9, y + 6, 1, 1); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'observatory'); return; }
    if (ch === 'T') {
      // 별빛 등불 기둥
      ctx.fillStyle = chk ? '#1e2650' : '#1a2248'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#0e1430'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#46558e'; ctx.fillRect(x + 6, y + 6, 4, 8);
      ctx.fillStyle = '#8a9ae0'; ctx.fillRect(x + 6, y + 6, 1, 8);
      ctx.fillStyle = '#141b3c'; ctx.fillRect(x + 4, y + 1, 8, 6);
      const fl = 0.55 + 0.45 * Math.sin(t * 3.6 + tx * 1.3 + ty * 1.1);
      ctx.fillStyle = `rgba(170,200,255,${0.22 + fl * 0.3})`; ctx.beginPath(); ctx.arc(x + 8, y + 4, 8 + fl * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#bcd4ff'; ctx.fillRect(x + 6, y + 2, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 7, y + 3, 2, 2);
      return;
    }
    if (ch === 'H') {
      // 유리 돔 벽 (은빛 프레임 + 별이 비치는 유리)
      ctx.fillStyle = '#6a7ac0'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2a3a7a'; ctx.fillRect(x + 2, y + 2, 12, 12);
      ctx.fillStyle = '#3d55a4'; ctx.fillRect(x + 2, y + 2, 12, 3);
      ctx.fillStyle = 'rgba(200,225,255,0.55)'; ctx.fillRect(x + 4, y + 6, 2, 5); ctx.fillRect(x + 7, y + 4, 2, 2);
      if (h > 0.7) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 10, y + 8, 2, 2); }
      ctx.fillStyle = '#8a9ae4'; ctx.fillRect(x + 7, y + 2, 2, 12);
      return;
    }
    if (ch === '.') {
      // 별자리 바닥 — 별 점과 연결선
      ctx.fillStyle = chk ? '#20285c' : '#1c2454'; ctx.fillRect(x, y, 16, 16);
      const sx = 3 + (((h * 900) | 0) % 10), sy = 3 + (((h * 577) | 0) % 10);
      ctx.fillStyle = 'rgba(140,165,255,0.4)';
      if (chk) { ctx.fillRect(x + sx, y + sy, 1, 1); ctx.fillRect(x + 12, y + 11, 1, 1); ctx.fillRect(x + sx, y + sy, 1, Math.max(1, 11 - sy)); }
      else { ctx.fillRect(x + 4, y + 4, 1, 1); ctx.fillRect(x + 11, y + 5, 1, 1); }
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; if (h > 0.6) ctx.fillRect(x + sx, y + sy, 2, 2);
      ctx.fillStyle = 'rgba(12,18,44,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      return;
    }
    // 천문대 바닥
    ctx.fillStyle = chk ? '#1a2048' : '#161c40'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(8,12,30,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      // 별이 쏟아지는 서식지 바닥
      ctx.fillStyle = chk ? '#1e2658' : '#1a2250'; ctx.fillRect(x, y, 16, 16);
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + tx * 0.9 + ty * 1.3);
      ctx.fillStyle = `rgba(210,225,255,${0.35 + tw * 0.55})`; ctx.fillRect(x + (((h * 11) | 0) % 13) + 1, y + (((h * 7) | 0) % 13) + 1, 2, 2);
      if (h > 0.55) { ctx.fillStyle = 'rgba(120,150,255,0.4)'; ctx.fillRect(x + 10, y + 11, 3, 1); }
    } else if (h < 0.16) {
      ctx.fillStyle = 'rgba(200,220,255,0.55)'; ctx.fillRect(x + 4 + (((h * 1000) | 0) % 8), y + 5, 1, 1);
    }
    return;
  }

  // ══ 잊혀진 기사 묘지 (sanctum): 고대 석관 · 푸른 성화 · 부서진 검 · 황금 문장 ══
  if (theme === 'sanctum') {
    if (ch === '#') {
      ctx.fillStyle = '#181b24'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2e3344'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#444c64'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#0c0e14'; ctx.fillRect(x, y + 8, 16, 1); ctx.fillRect(x + ((h * 12) | 0), y + 9, 1, 7);
      if (h < 0.35) { ctx.fillStyle = '#2a5a72'; ctx.fillRect(x + 2 + ((h * 7) | 0), y + 9, 5, 2); }
      if (h > 0.84) { ctx.fillStyle = 'rgba(130,200,255,0.55)'; ctx.fillRect(x + 6, y + 5, 2, 2); }
      return;
    }
    if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'sanctum'); return; }
    if (ch === 'T') {
      // 푸른 성화 기둥
      ctx.fillStyle = chk ? '#2a2f3e' : '#262b38'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#12151c'; ctx.fillRect(x + 3, y + 13, 10, 3);
      ctx.fillStyle = '#4c5670'; ctx.fillRect(x + 6, y + 6, 4, 8);
      ctx.fillStyle = '#7a88aa'; ctx.fillRect(x + 6, y + 6, 1, 8);
      ctx.fillStyle = '#1a1e2a'; ctx.fillRect(x + 4, y + 1, 8, 6);
      const fl = 0.55 + 0.45 * Math.sin(t * 4.6 + tx * 1.5 + ty * 0.8);
      ctx.fillStyle = `rgba(120,190,255,${0.22 + fl * 0.32})`; ctx.beginPath(); ctx.arc(x + 8, y + 4, 8 + fl * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fc8ff'; ctx.fillRect(x + 6, y + 2, 4, 4);
      ctx.fillStyle = '#eaf7ff'; ctx.fillRect(x + 7, y + 3, 2, 2);
      return;
    }
    if (ch === 'H') {
      // 고대 석관 · 묘역 석벽 (룬 + 황금 테두리)
      ctx.fillStyle = '#3a4052'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#55607a'; ctx.fillRect(x + 1, y + 1, 14, 2);
      ctx.fillStyle = '#222633'; ctx.fillRect(x, y + 13, 16, 3);
      ctx.fillStyle = '#b89a4a'; ctx.fillRect(x + 7, y + 4, 2, 7); ctx.fillRect(x + 4, y + 6, 8, 1);
      ctx.fillStyle = '#5a6a8a'; ctx.fillRect(x + 3, y + 10, 3, 1); ctx.fillRect(x + 10, y + 10, 3, 1);
      if (h > 0.7) { ctx.fillStyle = 'rgba(150,205,255,0.55)'; ctx.fillRect(x + 2, y + 4, 1, 3); }
      return;
    }
    if (ch === '.') {
      // 제단으로 향하는 석판 길 (황금 인레이)
      ctx.fillStyle = chk ? '#303848' : '#2b3242'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = 'rgba(184,154,74,0.45)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      if (chk) { ctx.fillStyle = 'rgba(184,154,74,0.28)'; ctx.fillRect(x + 5, y + 5, 6, 6); ctx.fillStyle = 'rgba(140,200,255,0.4)'; ctx.fillRect(x + 7, y + 7, 2, 2); }
      return;
    }
    // 묘지 바닥
    ctx.fillStyle = chk ? '#262b36' : '#222731'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = 'rgba(8,10,16,0.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (ch === '*') {
      // 묘지 흙 · 이끼 · 푸른 성화 가루
      ctx.fillStyle = chk ? '#1f2b2b' : '#1b2526'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2c4a44'; ctx.fillRect(x + ((h * 9) | 0), y + 4, 4, 2);
      if (h > 0.5) { ctx.fillStyle = 'rgba(130,200,255,0.5)'; ctx.fillRect(x + 9, y + 10, 2, 2); }
    } else if (h < 0.16) {
      ctx.fillStyle = '#333a48'; ctx.fillRect(x + (((h * 1000) | 0) % 10), y + 4 + (((h * 433) | 0) % 8), 4, 1);
    }
    return;
  }

  // ══ 황금빛 심판의 복도 (judgment): 대리석·황금 복도 + 붉은 카펫 + 기둥 ══
  if (theme === 'judgment') {
  if (ch === '#') {
    ctx.fillStyle = '#2b1c10'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(x, y, 16, 2);
    ctx.fillStyle = '#c9962e'; ctx.fillRect(x, y + 2, 16, 1);
    ctx.fillStyle = '#4a2c16'; ctx.fillRect(x + ((h * 10) | 0), y + 8, 4, 4);
    ctx.fillStyle = 'rgba(255,225,150,0.35)'; if (h > 0.7) ctx.fillRect(x + 5, y + 6, 2, 2);
    return;
  }
  if (ch === '~') { drawPool(ctx, x, y, t, tx, ty, 'judgment'); return; }
  if (ch === 'T') {
    // 대리석 황금 기둥
    ctx.fillStyle = chk ? '#c9962e' : '#bf8a24'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#f0d898'; ctx.fillRect(x + 3, y, 10, 16);
    ctx.fillStyle = '#fff3c8'; ctx.fillRect(x + 4, y, 3, 16);
    ctx.fillStyle = '#a8863a'; ctx.fillRect(x + 10, y, 2, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + 2, y + 2, 12, 2); ctx.fillRect(x + 2, y + 12, 12, 2);
    ctx.fillStyle = '#c9962e'; ctx.fillRect(x + 2, y, 12, 1);
    return;
  }
  ctx.fillStyle = chk ? '#f0c246' : '#dba832';
  ctx.fillRect(x, y, 16, 16);
  // 붉은 카펫 — 맵 가운데 두 열(20칸 맵이면 9·10열, 40칸 맵이면 19·20열)
  const zoneW = zone.rows[0].length;
  const carpA = Math.floor(zoneW / 2) - 1, carpB = Math.floor(zoneW / 2);
  if (tx === carpA || tx === carpB) {
    ctx.fillStyle = chk ? '#a4262c' : '#951f25'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(tx === carpA ? x : x + 15, y, 1, 16);
    if (tx === carpA && chk) { ctx.fillStyle = 'rgba(255,215,120,0.35)'; ctx.fillRect(x + 5, y + 6, 4, 4); }
  } else {
    ctx.fillStyle = 'rgba(150,90,10,0.35)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
    if (h < 0.12) { ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(x + 4, y + 5, 5, 1); }
  }
  }
}

// ── 테마별 장식 오버레이 (화면 밖 카메라 좌표 기준) ──
function drawThemeOverlay(ctx, zone, cam, t) {
  if (zone.theme === 'judgment') {
    // 창문에서 쏟아지는 빛줄기
    for (let i = 0; i < 6; i++) {
      const wx = cam.x + 14 + i * 56 + Math.sin(t * 0.5 + i) * 3;
      const grd = ctx.createLinearGradient(wx, 14, wx + 50, 176);
      grd.addColorStop(0, 'rgba(255,242,196,0.20)');
      grd.addColorStop(1, 'rgba(255,242,196,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(wx, 14); ctx.lineTo(wx + 13, 14); ctx.lineTo(wx + 60, 176); ctx.lineTo(wx + 28, 176);
      ctx.closePath(); ctx.fill();
    }
    // 떠다니는 먼지
    for (let i = 0; i < 14; i++) {
      const s = (i + 1) * 37.7;
      const px0 = cam.x + ((s * 5.1 + Math.sin(t * 0.5 + i) * 12) % VW);
      const py0 = cam.y + 18 + ((t * (7 + (i % 4) * 3) + s * 2.3) % 150);
      ctx.fillStyle = `rgba(255,240,190,${0.15 + 0.2 * ((Math.sin(t * 1.7 + i) + 1) / 2)})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  } else if (zone.theme === 'ruin') {
    // 반딧불이 (보라/하늘)
    for (let i = 0; i < 16; i++) {
      const s = (i + 1) * 43.1;
      const px0 = cam.x + ((s * 5.7 + Math.sin(t * 0.7 + i * 1.3) * 16 + t * 6) % VW);
      const py0 = cam.y + 20 + ((Math.cos(t * 0.6 + i) * 0.5 + 0.5) * 190);
      const a = 0.2 + 0.5 * ((Math.sin(t * 2.4 + i * 1.7) + 1) / 2);
      ctx.fillStyle = i % 2 ? `rgba(190,150,255,${a})` : `rgba(127,214,255,${a})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  } else if (zone.theme === 'wind') {
    // 바람결
    ctx.strokeStyle = 'rgba(160,220,255,0.20)'; ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const s = (i + 1) * 71.3;
      const x0 = cam.x + ((t * (60 + i * 8) + s * 4) % (VW + 80)) - 40;
      const y0 = cam.y + 30 + ((i * 53) % 170);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 16, y0 - 3); ctx.lineTo(x0 + 26, y0); ctx.stroke();
    }
  } else if (zone.theme === 'crystal') {
    // 수정빛 반짝임
    for (let i = 0; i < 12; i++) {
      const s = (i + 1) * 59.3;
      const px0 = cam.x + ((s * 6.1) % VW);
      const py0 = cam.y + 18 + ((s * 3.7) % 200);
      if (Math.sin(t * 2.2 + i * 2.1) > 0.82) { ctx.fillStyle = 'rgba(200,245,255,0.7)'; ctx.fillRect(px0 | 0, py0 | 0, 2, 2); }
    }
  } else if (zone.theme === 'marsh') {
    // 몽환적인 초록 안개 띠 + 떠다니는 반딧불 포자
    for (let i = 0; i < 5; i++) {
      const bandY = cam.y + 26 + i * 46 + Math.sin(t * 0.4 + i) * 6;
      const bandX = cam.x - 40 + ((t * (10 + i * 3) + i * 90) % (VW + 120));
      const grd = ctx.createRadialGradient(bandX, bandY, 4, bandX, bandY, 70);
      grd.addColorStop(0, 'rgba(150,230,190,0.13)'); grd.addColorStop(1, 'rgba(150,230,190,0)');
      ctx.fillStyle = grd; ctx.fillRect(bandX - 74, bandY - 30, 148, 60);
    }
    for (let i = 0; i < 18; i++) {
      const s = (i + 1) * 41.7;
      const px0 = cam.x + ((s * 5.3 + Math.sin(t * 0.7 + i * 1.3) * 18 + t * 5) % VW);
      const py0 = cam.y + 20 + ((Math.cos(t * 0.5 + i) * 0.5 + 0.5) * 190);
      const a = 0.2 + 0.55 * ((Math.sin(t * 2.2 + i * 1.7) + 1) / 2);
      ctx.fillStyle = i % 3 ? `rgba(170,255,190,${a})` : `rgba(240,255,170,${a})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  } else if (zone.theme === 'frost') {
    // 푸른 오로라 커튼 + 눈송이
    for (let i = 0; i < 4; i++) {
      const x0 = cam.x + ((t * (14 + i * 5) + i * 130) % (VW + 160)) - 80;
      const y0 = cam.y + 16 + i * 14;
      const grd = ctx.createLinearGradient(x0, y0, x0 + 60, y0 + 90);
      grd.addColorStop(0, i % 2 ? 'rgba(110,255,200,0.16)' : 'rgba(130,180,255,0.16)');
      grd.addColorStop(1, 'rgba(130,180,255,0)');
      ctx.fillStyle = grd; ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 26, y0 + 30, x0 + 12, y0 + 110); ctx.lineTo(x0 + 74, y0 + 110); ctx.quadraticCurveTo(x0 + 70, y0 + 30, x0 + 46, y0); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const s = (i + 1) * 33.1;
      const px0 = cam.x + ((s * 5.9 + Math.sin(t * 0.9 + i) * 14) % VW);
      const py0 = cam.y + ((t * (16 + (i % 5) * 5) + s * 3.1) % (VH + 20)) - 10;
      ctx.fillStyle = `rgba(225,248,255,${0.35 + 0.4 * ((i % 3) / 2)})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  } else if (zone.theme === 'ember') {
    // 떠오르는 불똥 + 아래쪽 열기 잔상
    const grd = ctx.createLinearGradient(0, cam.y + 140, 0, cam.y + VH);
    grd.addColorStop(0, 'rgba(255,110,40,0)'); grd.addColorStop(1, 'rgba(255,110,40,0.10)');
    ctx.fillStyle = grd; ctx.fillRect(cam.x, cam.y + 140, VW, 100);
    for (let i = 0; i < 22; i++) {
      const s = (i + 1) * 37.9;
      const px0 = cam.x + ((s * 6.3 + Math.sin(t * 1.4 + i * 1.9) * 12) % VW);
      const py0 = cam.y + VH - ((t * (30 + (i % 5) * 9) + s * 4.1) % (VH + 20));
      const a = 0.35 + 0.5 * ((Math.sin(t * 5 + i) + 1) / 2);
      ctx.fillStyle = i % 2 ? `rgba(255,150,60,${a})` : `rgba(255,220,120,${a})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  } else if (zone.theme === 'observatory') {
    // 반짝이는 별 + 가끔 떨어지는 별똥별 + 은은한 성운
    for (let i = 0; i < 30; i++) {
      const s = (i + 1) * 29.3;
      const px0 = cam.x + ((s * 7.1) % VW);
      const py0 = cam.y + ((s * 4.3) % VH);
      const tw = 0.5 + 0.5 * Math.sin(t * (1.2 + (i % 4) * 0.5) + i * 2.1);
      ctx.fillStyle = `rgba(215,230,255,${0.15 + tw * 0.6})`;
      ctx.fillRect(px0 | 0, py0 | 0, (i % 7 === 0) ? 2 : 1, (i % 7 === 0) ? 2 : 1);
    }
    const shoot = (t * 0.22) % 1;
    if (shoot < 0.18) {
      const k = shoot / 0.18;
      const sx = cam.x + 40 + ((Math.floor(t * 0.22) * 97) % (VW - 90)) + k * 44;
      const sy = cam.y + 26 + ((Math.floor(t * 0.22) * 53) % 70) + k * 26;
      ctx.strokeStyle = `rgba(230,240,255,${0.7 * (1 - k)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 10, sy - 6); ctx.stroke();
    }
    const neb = ctx.createRadialGradient(cam.x + VW * 0.5, cam.y + 70, 10, cam.x + VW * 0.5, cam.y + 70, 150);
    neb.addColorStop(0, 'rgba(110,120,255,0.08)'); neb.addColorStop(1, 'rgba(110,120,255,0)');
    ctx.fillStyle = neb; ctx.fillRect(cam.x, cam.y, VW, 190);
  } else if (zone.theme === 'sanctum') {
    // 푸른 성화의 온기 — 천천히 떠오르는 영혼 불꽃
    for (let i = 0; i < 16; i++) {
      const s = (i + 1) * 43.7;
      const px0 = cam.x + ((s * 5.7 + Math.sin(t * 0.6 + i * 1.4) * 14) % VW);
      const py0 = cam.y + VH - ((t * (11 + (i % 4) * 4) + s * 3.3) % (VH + 20));
      const a = 0.18 + 0.4 * ((Math.sin(t * 1.8 + i) + 1) / 2);
      ctx.fillStyle = i % 3 ? `rgba(130,200,255,${a})` : `rgba(200,235,255,${a})`;
      ctx.fillRect(px0 | 0, py0 | 0, 2, 2);
    }
  }
}

// ── 장식 오브젝트 (충돌 없음) ─────────────────────────────────
function drawDeco(ctx, o, t) {
  if (o.kind === 'portal') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctx.save();
    ctx.translate(o.x, o.y - 6);
    ctx.fillStyle = `rgba(150,110,255,${0.1 + pulse * 0.08})`;
    ctx.beginPath(); ctx.ellipse(0, 4, 20 + pulse * 3, 9 + pulse * 2, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + t * 1.2;
      ctx.fillStyle = k % 2 ? '#b98aff' : '#7fd6ff';
      ctx.fillRect(Math.round(Math.cos(a) * 11) - 1, Math.round(Math.sin(a) * 5.5) - 4, 2, 2);
    }
    ctx.fillStyle = `rgba(190,150,255,${0.16 + pulse * 0.12})`; ctx.fillRect(-6, -28, 12, 26);
    ctx.fillStyle = `rgba(255,255,255,${0.22 + pulse * 0.2})`; ctx.fillRect(-2, -26, 4, 22);
    ctx.restore();
    return;
  }
  if (o.kind === 'ruin_pillar') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 7, o.y - 2, 14, 3);
    ctx.fillStyle = '#4a4678'; ctx.fillRect(o.x - 5, o.y - 22, 10, 21);
    ctx.fillStyle = '#6c68a8'; ctx.fillRect(o.x - 4, o.y - 22, 2, 21);
    ctx.fillStyle = '#35315a'; ctx.fillRect(o.x + 2, o.y - 22, 3, 21);
    ctx.fillStyle = '#2a2749'; ctx.fillRect(o.x - 5, o.y - 24, 10, 3);
    ctx.fillStyle = '#3f7a5a'; ctx.fillRect(o.x - 5, o.y - 6, 4, 5);
    ctx.fillStyle = '#c9a0ff'; ctx.fillRect(o.x - 3, o.y - 8, 2, 2);
    return;
  }
  if (o.kind === 'crystal') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + o.x);
    ctx.fillStyle = `rgba(90,216,255,${0.08 + pulse * 0.08})`;
    ctx.beginPath(); ctx.arc(o.x, o.y - 8, 14 + pulse * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16202e'; ctx.fillRect(o.x - 6, o.y - 16, 12, 15);
    ctx.fillStyle = '#5ad8ff'; ctx.fillRect(o.x - 4, o.y - 15, 4, 13); ctx.fillRect(o.x, o.y - 18, 4, 16);
    ctx.fillStyle = '#e0f6ff'; ctx.fillRect(o.x - 3, o.y - 14, 1, 5); ctx.fillRect(o.x + 1, o.y - 17, 1, 6);
    ctx.fillStyle = '#9a7aff'; ctx.fillRect(o.x + 4, o.y - 10, 2, 8);
    return;
  }
  if (o.kind === 'lamp') {
    const flick = 0.5 + 0.5 * Math.sin(t * 6 + o.x * 0.7);
    ctx.fillStyle = `rgba(255,200,110,${0.10 + flick * 0.08})`;
    ctx.beginPath(); ctx.arc(o.x, o.y - 22, 26 + flick * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 4, o.y - 1, 8, 2);
    ctx.fillStyle = '#3a3550'; ctx.fillRect(o.x - 1, o.y - 22, 2, 22);
    ctx.fillStyle = '#57527a'; ctx.fillRect(o.x - 4, o.y - 28, 8, 2);
    ctx.fillStyle = '#2a2740'; ctx.fillRect(o.x - 3, o.y - 27, 6, 6);
    ctx.fillStyle = flick > 0.5 ? '#ffe9a8' : '#ffd27a'; ctx.fillRect(o.x - 2, o.y - 26, 4, 4);
    ctx.fillStyle = '#fffbe6'; ctx.fillRect(o.x - 1, o.y - 25, 2, 2);
    return;
  }
  if (o.kind === 'altar') {
    // 고대 유적 제단 — 룬이 새겨진 석탁 + 떠오르는 보랏빛 수정
    const pulse = 0.5 + 0.5 * Math.sin(t * 2 + o.x * 0.05);
    ctx.fillStyle = 'rgba(170,130,255,0.10)'; ctx.beginPath(); ctx.arc(o.x, o.y - 12, 22 + pulse * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 14, o.y - 3, 28, 4);
    ctx.fillStyle = '#3a3560'; ctx.fillRect(o.x - 12, o.y - 10, 24, 8);
    ctx.fillStyle = '#57528a'; ctx.fillRect(o.x - 11, o.y - 10, 22, 2);
    ctx.fillStyle = '#2a2749'; ctx.fillRect(o.x - 8, o.y - 8, 3, 5); ctx.fillRect(o.x - 1, o.y - 8, 3, 5); ctx.fillRect(o.x + 6, o.y - 8, 3, 5);
    ctx.fillStyle = `rgba(190,150,255,${0.5 + pulse * 0.4})`; ctx.fillRect(o.x - 2, o.y - 17 - Math.round(pulse * 2), 4, 7);
    ctx.fillStyle = '#e8e4ff'; ctx.fillRect(o.x - 1, o.y - 16 - Math.round(pulse * 2), 2, 3);
    return;
  }
  if (o.kind === 'banner') {
    // 심판의 복도 깃발 — 붉은 천 + 황금 문장
    const sway = Math.round(Math.sin(t * 2 + o.x * 0.03) * 1);
    ctx.fillStyle = '#3a2a10'; ctx.fillRect(o.x - 9, o.y - 34, 18, 2);
    ctx.fillStyle = '#a4262c'; ctx.fillRect(o.x - 7 + sway, o.y - 32, 14, 22);
    ctx.fillStyle = '#c73a40'; ctx.fillRect(o.x - 7 + sway, o.y - 32, 3, 22);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(o.x - 4 + sway, o.y - 26, 8, 2); ctx.fillRect(o.x - 1 + sway, o.y - 29, 2, 8);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(o.x - 7 + sway, o.y - 12, 14, 2);
    return;
  }
  // ══ ?v=5 새 테마 장식 (늪지대 · 얼음 동굴 · 용암 단층 · 천문대 · 기사 묘지) ══
  if (o.kind === 'lily') {
    // 연꽃 + 연잎
    const sw = Math.round(Math.sin(t * 2 + o.x * 0.05) * 1);
    ctx.fillStyle = '#2f7a52'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f9a66'; ctx.fillRect(o.x - 4, o.y - 2, 3, 1);
    ctx.fillStyle = '#ff9ad0'; ctx.fillRect(o.x - 2 + sw, o.y - 7, 4, 2); ctx.fillRect(o.x - 3 + sw, o.y - 6, 6, 2);
    ctx.fillStyle = '#ffe1f0'; ctx.fillRect(o.x - 1 + sw, o.y - 8, 2, 2);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(o.x - 1 + sw, o.y - 5, 2, 1);
    return;
  }
  if (o.kind === 'reeds') {
    // 갈대 · 부들
    const sw = Math.round(Math.sin(t * 1.6 + o.x * 0.04) * 1.5);
    for (let i = 0; i < 3; i++) {
      const bx = o.x - 5 + i * 5, hh = 14 + (i % 2) * 5;
      ctx.fillStyle = '#3f7a52'; ctx.fillRect(bx, o.y - hh, 1, hh);
      ctx.fillStyle = '#8fbf6a'; ctx.fillRect(bx, o.y - hh, 1, 4);
      ctx.fillStyle = i % 2 ? '#6a4a2a' : '#3a6a44'; ctx.fillRect(bx - 1 + sw, o.y - hh - 4, 3, 4);
    }
    return;
  }
  if (o.kind === 'moss_rock') {
    // 이끼 낀 바위
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 8, o.y - 2, 16, 3);
    ctx.fillStyle = '#3a4a44'; ctx.fillRect(o.x - 7, o.y - 8, 14, 7);
    ctx.fillStyle = '#2a3834'; ctx.fillRect(o.x - 5, o.y - 11, 10, 4);
    ctx.fillStyle = '#4a6150'; ctx.fillRect(o.x - 3, o.y - 12, 6, 2);
    ctx.fillStyle = '#3f7a52'; ctx.fillRect(o.x - 6, o.y - 7, 5, 2); ctx.fillRect(o.x + 1, o.y - 4, 4, 2);
    ctx.fillStyle = '#6a8a76'; ctx.fillRect(o.x - 4, o.y - 10, 2, 1);
    return;
  }
  if (o.kind === 'willow') {
    // 늪지대 수양버들
    const sw = Math.round(Math.sin(t * 1.3 + o.x * 0.03) * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 9, o.y - 2, 18, 3);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(o.x - 3, o.y - 26, 6, 25);
    ctx.fillStyle = '#5a442a'; ctx.fillRect(o.x - 3, o.y - 26, 2, 25);
    ctx.fillStyle = '#1f4a3a'; ctx.fillRect(o.x - 14 + sw, o.y - 36, 28, 12);
    ctx.fillStyle = '#2f6a4c'; ctx.fillRect(o.x - 11 + sw, o.y - 39, 22, 6);
    ctx.fillStyle = '#4f9a6a'; ctx.fillRect(o.x - 8 + sw, o.y - 39, 6, 2);
    ctx.fillStyle = '#2f6a4c'; ctx.fillRect(o.x - 13 + sw, o.y - 24, 3, 10); ctx.fillRect(o.x + 9 + sw, o.y - 24, 3, 9); ctx.fillRect(o.x - 5 + sw, o.y - 28, 2, 8); ctx.fillRect(o.x + 3 + sw, o.y - 28, 2, 9);
    return;
  }
  if (o.kind === 'icicle') {
    // 바닥에서 솟은 고드름 · 천장 고드름
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(o.x - 7, o.y - 1, 14, 2);
    ctx.fillStyle = '#4a9ac8'; ctx.fillRect(o.x - 5, o.y - 12, 4, 12); ctx.fillRect(o.x + 1, o.y - 16, 4, 16); ctx.fillRect(o.x - 1, o.y - 8, 3, 8);
    ctx.fillStyle = '#bfeaff'; ctx.fillRect(o.x - 4, o.y - 12, 1, 8); ctx.fillRect(o.x + 2, o.y - 16, 1, 11);
    ctx.fillStyle = '#e8fbff'; ctx.fillRect(o.x + 2, o.y - 17, 2, 2);
    return;
  }
  if (o.kind === 'snow_pile') {
    // 눈더미
    ctx.fillStyle = 'rgba(180,230,255,0.20)'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 4, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfe6f6'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 3, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4fdff'; ctx.beginPath(); ctx.ellipse(o.x - 2, o.y - 5, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (o.kind === 'frost_crystal') {
    // 서리 결정
    const gl = 0.5 + 0.5 * Math.sin(t * 2.6 + o.x * 0.2);
    ctx.fillStyle = `rgba(150,230,255,${0.10 + gl * 0.10})`; ctx.beginPath(); ctx.arc(o.x, o.y - 8, 12 + gl * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c344e'; ctx.fillRect(o.x - 6, o.y - 14, 12, 13);
    ctx.fillStyle = '#7fe0ff'; ctx.fillRect(o.x - 4, o.y - 13, 3, 12); ctx.fillRect(o.x + 1, o.y - 17, 3, 16);
    ctx.fillStyle = '#e8fbff'; ctx.fillRect(o.x - 3, o.y - 12, 1, 5); ctx.fillRect(o.x + 2, o.y - 16, 1, 6);
    return;
  }
  if (o.kind === 'frost_lamp') {
    // 얼음 등불
    const fl = 0.5 + 0.5 * Math.sin(t * 4 + o.x * 0.1);
    ctx.fillStyle = `rgba(140,220,255,${0.10 + fl * 0.10})`; ctx.beginPath(); ctx.arc(o.x, o.y - 16, 18 + fl * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 4, o.y - 1, 8, 2);
    ctx.fillStyle = '#3a5a7a'; ctx.fillRect(o.x - 1, o.y - 16, 2, 16);
    ctx.fillStyle = '#6a9ac0'; ctx.fillRect(o.x - 4, o.y - 22, 8, 7);
    ctx.fillStyle = fl > 0.5 ? '#c8f4ff' : '#8fd8ff'; ctx.fillRect(o.x - 2, o.y - 21, 4, 5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(o.x - 1, o.y - 20, 2, 2);
    return;
  }
  if (o.kind === 'lava_vent') {
    // 용암 분출구 — 이글이글 끓는 균열
    const bub = (t * 1.3 + o.x * 0.07) % 1;
    ctx.fillStyle = 'rgba(255,120,40,0.12)'; ctx.beginPath(); ctx.arc(o.x, o.y - 3, 14 + bub * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0c08'; ctx.fillRect(o.x - 9, o.y - 4, 18, 5);
    ctx.fillStyle = '#c23a12'; ctx.fillRect(o.x - 7, o.y - 3, 14, 3);
    ctx.fillStyle = '#ffb040'; ctx.fillRect(o.x - 4 + Math.round(Math.sin(t * 2 + o.x) * 2), o.y - 3, 5, 2);
    ctx.fillStyle = '#ffe07a'; ctx.fillRect(o.x - 6 + Math.round(bub * 10), o.y - 7 - Math.round(bub * 4), 2, 2);
    return;
  }
  if (o.kind === 'basalt_rock') {
    // 현무암 바위
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(o.x - 8, o.y - 2, 16, 3);
    ctx.fillStyle = '#2a2024'; ctx.fillRect(o.x - 7, o.y - 9, 14, 8);
    ctx.fillStyle = '#3e2c2e'; ctx.fillRect(o.x - 5, o.y - 13, 10, 5);
    ctx.fillStyle = '#191215'; ctx.fillRect(o.x - 2, o.y - 12, 1, 11); ctx.fillRect(o.x + 3, o.y - 8, 1, 7);
    ctx.fillStyle = 'rgba(255,120,50,0.75)'; ctx.fillRect(o.x - 5, o.y - 5, 3, 1); ctx.fillRect(o.x + 2, o.y - 11, 2, 1);
    return;
  }
  if (o.kind === 'brazier') {
    // 불꽃 화로
    const fl = 0.5 + 0.5 * Math.sin(t * 7 + o.x * 0.3);
    ctx.fillStyle = `rgba(255,150,60,${0.12 + fl * 0.10})`; ctx.beginPath(); ctx.arc(o.x, o.y - 16, 20 + fl * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 6, o.y - 1, 12, 2);
    ctx.fillStyle = '#2e2224'; ctx.fillRect(o.x - 2, o.y - 12, 4, 11); ctx.fillRect(o.x - 6, o.y - 5, 12, 2);
    ctx.fillStyle = '#4a3638'; ctx.fillRect(o.x - 7, o.y - 17, 14, 5); ctx.fillStyle = '#1c1214'; ctx.fillRect(o.x - 6, o.y - 17, 12, 1);
    ctx.fillStyle = '#ff7a2a'; ctx.fillRect(o.x - 4, o.y - 25 - Math.round(fl * 2), 8, 8);
    ctx.fillStyle = '#ffb84a'; ctx.fillRect(o.x - 2, o.y - 23 - Math.round(fl * 2), 4, 5);
    ctx.fillStyle = '#fff0a8'; ctx.fillRect(o.x - 1, o.y - 21 - Math.round(fl * 2), 2, 3);
    return;
  }
  if (o.kind === 'ember_rock') {
    // 불씨가 박힌 돌
    const gl = 0.5 + 0.5 * Math.sin(t * 3 + o.x * 0.11);
    ctx.fillStyle = `rgba(255,130,50,${0.08 + gl * 0.10})`; ctx.beginPath(); ctx.arc(o.x, o.y - 5, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33262a'; ctx.fillRect(o.x - 6, o.y - 7, 12, 6); ctx.fillRect(o.x - 4, o.y - 10, 8, 3);
    ctx.fillStyle = `rgba(255,${150 + ((gl * 60) | 0)},60,0.95)`; ctx.fillRect(o.x - 3, o.y - 7, 2, 2); ctx.fillRect(o.x + 2, o.y - 5, 2, 2); ctx.fillRect(o.x - 1, o.y - 9, 1, 1);
    return;
  }
  if (o.kind === 'telescope') {
    // 별빛 천문대 망원경 (삼각대 + 구리 경통)
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 7, o.y - 1, 14, 2);
    ctx.fillStyle = '#4a5580'; ctx.fillRect(o.x - 1, o.y - 14, 2, 13);
    ctx.fillStyle = '#3a4468'; ctx.fillRect(o.x - 5, o.y - 4, 10, 2);
    ctx.fillStyle = '#2a3250'; ctx.fillRect(o.x - 6, o.y - 7, 2, 7); ctx.fillRect(o.x + 4, o.y - 7, 2, 7);
    ctx.save(); ctx.translate(o.x, o.y - 19); ctx.rotate(-0.5);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-9, -3, 18, 6);
    ctx.fillStyle = '#c89a4a'; ctx.fillRect(-9, -3, 18, 2);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(6, -3, 3, 6);
    ctx.fillStyle = '#4a341c'; ctx.fillRect(-11, -2, 3, 4);
    ctx.restore();
    return;
  }
  if (o.kind === 'star_lamp') {
    // 떠 있는 별 등불
    const bob = Math.sin(t * 2 + o.x * 0.05) * 2;
    const tw = 0.5 + 0.5 * Math.sin(t * 3.4 + o.x * 0.09);
    ctx.fillStyle = `rgba(180,205,255,${0.10 + tw * 0.12})`; ctx.beginPath(); ctx.arc(o.x, o.y - 16 + bob, 13 + tw * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8f0ff'; ctx.fillRect(o.x - 1, o.y - 22 + bob, 2, 12); ctx.fillRect(o.x - 6, o.y - 17 + bob, 12, 2);
    ctx.fillStyle = '#bcd4ff'; ctx.fillRect(o.x - 3, o.y - 20 + bob, 6, 8); ctx.fillRect(o.x - 5, o.y - 18 + bob, 10, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(o.x - 2, o.y - 19 + bob, 4, 6);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(o.x - 1, o.y - 17 + bob, 2, 2);
    return;
  }
  if (o.kind === 'moon_ripple') {
    // 달빛 샘 위 달 그림자 + 물결
    const r = (t * 0.5 + o.x * 0.03) % 1;
    ctx.fillStyle = `rgba(230,244,255,${0.35 * (1 - r)})`; ctx.beginPath(); ctx.ellipse(o.x, o.y - 2, 6 + r * 9, 3 + r * 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,250,255,0.55)'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 2, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (o.kind === 'constellation') {
    // 별자리 문양 (별 + 이음선)
    const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + o.x * 0.07 + o.y * 0.05);
    ctx.strokeStyle = `rgba(170,200,255,${0.25 + tw * 0.2})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(o.x - 9, o.y - 4); ctx.lineTo(o.x - 2, o.y - 11); ctx.lineTo(o.x + 6, o.y - 7); ctx.lineTo(o.x + 9, o.y - 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(o.x - 2, o.y - 11); ctx.lineTo(o.x + 2, o.y - 2); ctx.stroke();
    for (const [dx, dy, s] of [[-9, -4, 2], [-2, -11, 2], [6, -7, 2], [9, -14, 2], [2, -2, 2]]) {
      ctx.fillStyle = `rgba(240,248,255,${0.5 + tw * 0.5})`; ctx.fillRect(o.x + dx - 1, o.y + dy - 1, s, s);
    }
    return;
  }
  if (o.kind === 'broken_sword') {
    // 땅에 꽂힌 부서진 검
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x - 7, o.y - 2, 14, 3);
    ctx.save(); ctx.translate(o.x, o.y - 2); ctx.rotate(0.16);
    ctx.fillStyle = '#5a6478'; ctx.fillRect(-4, -22, 4, 16);            // 칼날 아래 조각
    ctx.fillStyle = '#9aa8c0'; ctx.fillRect(-4, -22, 1, 16);
    ctx.fillStyle = '#8a97ae'; ctx.fillRect(1, -28, 3, 6);              // 부러진 윗조각(떠 있음)
    ctx.fillStyle = '#b89a4a'; ctx.fillRect(-7, -9, 12, 2);            // 가드
    ctx.fillStyle = '#4a3a24'; ctx.fillRect(-2, -7, 3, 7);             // 손잡이
    ctx.fillStyle = '#b89a4a'; ctx.fillRect(-3, -1, 5, 2);
    ctx.restore();
    if (Math.sin(t * 2 + o.x) > 0.7) { ctx.fillStyle = 'rgba(170,210,255,0.7)'; ctx.fillRect(o.x - 3, o.y - 16, 2, 2); }
    return;
  }
  if (o.kind === 'tomb') {
    // 고대 석관 (비석 + 룬)
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(o.x - 10, o.y - 2, 20, 3);
    ctx.fillStyle = '#3a4052'; ctx.fillRect(o.x - 8, o.y - 16, 16, 14);
    ctx.fillStyle = '#55607a'; ctx.fillRect(o.x - 8, o.y - 16, 16, 2); ctx.fillRect(o.x - 8, o.y - 16, 2, 14);
    ctx.fillStyle = '#222633'; ctx.fillRect(o.x - 8, o.y - 4, 16, 2);
    ctx.fillStyle = '#b89a4a'; ctx.fillRect(o.x - 1, o.y - 14, 2, 7); ctx.fillRect(o.x - 4, o.y - 11, 8, 2);
    ctx.fillStyle = 'rgba(140,200,255,0.6)'; ctx.fillRect(o.x - 5, o.y - 7, 2, 2); ctx.fillRect(o.x + 3, o.y - 7, 2, 2);
    return;
  }
  if (o.kind === 'blue_flame') {
    // 푸른 성화
    const fl = 0.5 + 0.5 * Math.sin(t * 5 + o.x * 0.2 + o.y * 0.1);
    ctx.fillStyle = `rgba(110,190,255,${0.12 + fl * 0.12})`; ctx.beginPath(); ctx.arc(o.x, o.y - 12, 18 + fl * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(o.x - 6, o.y - 1, 12, 2);
    ctx.fillStyle = '#3a4052'; ctx.fillRect(o.x - 5, o.y - 5, 10, 4); ctx.fillStyle = '#55607a'; ctx.fillRect(o.x - 5, o.y - 5, 10, 1);
    ctx.fillStyle = '#4aa8ff'; ctx.fillRect(o.x - 4, o.y - 16 - Math.round(fl * 2), 8, 11);
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(o.x - 2, o.y - 18 - Math.round(fl * 2), 4, 9);
    ctx.fillStyle = '#f0faff'; ctx.fillRect(o.x - 1, o.y - 16 - Math.round(fl * 2), 2, 4);
    return;
  }
  if (o.kind === 'crest') {
    // 바닥에 새겨진 황금 문장 (방패 + 검)
    const gl = 0.5 + 0.5 * Math.sin(t * 1.8 + o.x * 0.05);
    ctx.fillStyle = `rgba(255,215,120,${0.10 + gl * 0.12})`; ctx.beginPath(); ctx.ellipse(o.x, o.y - 4, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b89a4a'; ctx.beginPath(); ctx.moveTo(o.x - 7, o.y - 11); ctx.lineTo(o.x + 7, o.y - 11); ctx.lineTo(o.x + 7, o.y - 4); ctx.lineTo(o.x, o.y + 1); ctx.lineTo(o.x - 7, o.y - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2f3e'; ctx.fillRect(o.x - 1, o.y - 10, 2, 8); ctx.fillRect(o.x - 4, o.y - 7, 8, 1);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(o.x - 5, o.y - 10, 2, 2);
    return;
  }
}

// ?v=4 보물 상자 — 닫힘/열림 상태
export function drawChest(ctx, o, t, opened) {
  const x = o.x, y = o.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 8, y - 1, 16, 3);
  if (opened) {
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x - 7, y - 8, 14, 8);
    ctx.fillStyle = '#3a2410'; ctx.fillRect(x - 6, y - 7, 12, 4);
    ctx.fillStyle = '#8a5a2a'; ctx.fillRect(x - 7, y - 12, 14, 4);
    ctx.fillStyle = '#c9a03a'; ctx.fillRect(x - 7, y - 12, 14, 1);
    return;
  }
  const gl = 0.55 + 0.45 * Math.sin(t * 3 + o.x * 0.1);
  ctx.fillStyle = `rgba(255,225,120,${0.08 + gl * 0.08})`;
  ctx.beginPath(); ctx.arc(x, y - 6, 12 + gl * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2410'; ctx.fillRect(x - 7, y - 10, 14, 10);
  ctx.fillStyle = '#8a5a2a'; ctx.fillRect(x - 6, y - 9, 12, 4);
  ctx.fillStyle = '#a06a30'; ctx.fillRect(x - 6, y - 5, 12, 4);
  ctx.fillStyle = '#ffd24a'; ctx.fillRect(x - 6, y - 6, 12, 1); ctx.fillRect(x - 1, y - 7, 2, 3);
  ctx.fillStyle = '#fff7c0'; ctx.fillRect(x - 5 + ((gl * 6) | 0), y - 11 - ((gl * 2) | 0), 1, 1);
}

// ── 공용 HUD ─────────────────────────────────────────────────
export function drawTopHud(R, g, { battle = false } = {}) {
  const st = g.state;
  const p = battle && g.battle ? g.battle.player : st;
  R.fill(battle ? 'rgba(0,0,0,0.72)' : 'rgba(10,6,2,0.62)', 0, 0, VW, 17);
  R.text(`${PLAYER_NAME}`, 6, 3, { size: 9, color: '#fff', outline: '#000' });
  R.text(`LV ${p.lv}`, 32, 3, { size: 9, color: '#fff', outline: '#000' });
  // HP 바
  R.text('HP', 82, 3.5, { size: 8, color: '#ffe14a', outline: '#000' });
  const bx = 98, by = 5, bw = 48, bh = 7;
  R.fill('#3d1c1c', bx, by, bw, bh);
  const ratio = Math.max(0, Math.min(1, p.hp / p.maxHp));
  R.fill(p.hp <= p.maxHp * 0.3 ? '#ff5a4a' : '#ffe14a', bx, by, Math.round(bw * ratio), bh);
  R.strokeBox(bx, by, bw, bh, '#fff', 1);
  R.text(`${p.hp} / ${p.maxHp}`, bx + bw + 4, 3.5, { size: 8, color: '#fff', outline: '#000' });
  // 루트 배지 (불살모드 / 몰살모드)
  const route = st && st.route;
  if (route && ROUTE_LABEL[route]) {
    const rl = ROUTE_LABEL[route];
    R.text(`${rl.icon} ${rl.name}`, 254, 3.4, { size: 8.5, color: rl.color, align: 'center', outline: '#000', weight: 800 });
  }
  R.text(`G ${p.gold}`, 314, 3, { size: 9, color: '#ffe14a', align: 'right', outline: '#000' });
}

// ── 오버월드 렌더 ─────────────────────────────────────────────
export function renderOverworld(R, g) {
  const ctx = R.ctx;
  const zone = g.zone;
  const t = g.time;
  R.begin();
  R.fill(THEME_BG[zone.theme] || '#0c0906');

  ctx.save();
  ctx.translate(-Math.round(g.cam.x), -Math.round(g.cam.y));
  const tx0 = Math.max(0, Math.floor(g.cam.x / TILE));
  const tx1 = Math.min(zone.rows[0].length - 1, Math.floor((g.cam.x + VW) / TILE));
  for (let ty = 0; ty < zone.rows.length; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) drawTile(ctx, zone, zone.rows[ty][tx], tx, ty, t);
  }

  // y 정렬 오브젝트 + 플레이어
  const items = [];
  for (const o of zone.objects) {
    if (o.type === 'final' && g.state.flags.final_done) continue;
    if (o.type === 'exit' || o.type === 'trigger') continue;
    items.push({ y: o.y, o });
  }
  items.push({ y: g.player.y, player: true });
  // ?v=4 맵 위 몬스터 로머 (걸어 다니는 몬스터 심볼)
  for (const rm of (g.roamers || [])) items.push({ y: rm.y, roamer: rm });
  items.sort((a, b) => a.y - b.y);

  for (const it of items) {
    if (it.player) {
      const pl = g.player;
      drawOverworldChar(ctx, g.state.char || 'knit', pl.x, pl.y, pl.dir, pl.frame, t);
      continue;
    }
    if (it.roamer) {
      const rm = it.roamer;
      const t0 = t + (rm.phase || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(rm.x, rm.y + 1, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
      const bob = Math.sin(t0 * 4) * 1.4;
      const near = Math.hypot(g.player.x - rm.x, g.player.y - rm.y) < 52;
      drawEnemySprite(ctx, rm.sprite || 'frog', rm.x, rm.y - 9 + bob, 0.62, { t: t0, happy: false, hurt: false, blink: (t0 % 3.2) < 0.12, talk: false });
      if (near) {
        const bb = Math.round(Math.sin(t * 12) * 1.2);
        pxRect(ctx, rm.x - 5, rm.y - 39 + bb, 10, 12, '#fff');
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.strokeRect(rm.x - 4.5, rm.y - 38.5 + bb, 9, 11);
        pxRect(ctx, rm.x - 1, rm.y - 37 + bb, 2, 5, '#e0302a');
        pxRect(ctx, rm.x - 1, rm.y - 31 + bb, 2, 2, '#e0302a');
      }
      continue;
    }
    const o = it.o;
    if (o.type === 'final') {
      // 루트에 따라 마지막 복도의 최종 존재가 갈린다: 불살= Bee / 몰살= 간고등어,대방어 사용자
      const pac = g.state.route === 'pacifist';
      const sid = pac ? 'bee_final' : 'user';
      const bob = Math.sin(t * 2.2) * 1.5;
      drawEnemySprite(ctx, sid, o.x, o.y - 13 + bob, 0.55, { t, happy: false, hurt: false, blink: (t % 3.4) < 0.12, talk: false });
      R_Label(ctx, pac ? 'Bee' : '간고등어,대방어 사용자', o.x, o.y - 36, pac ? '#ffd24a' : '#ff8a6a');
      continue;
    }
    if (o.type === 'npc') {
      const pl = g.player;
      let dir = 'down';
      const dx = pl.x - o.x, dy = pl.y - o.y;
      if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
      else dir = dy > 0 ? 'down' : 'up';
      drawOverworldChar(ctx, o.id, o.x, o.y, dir, 0, t);
      if (o.id === 'jangdol') {
        // 장돌 상회 나무 간판 & 등불
        pxRect(ctx, o.x + 12, o.y - 14, 8, 9, '#b5742a'); pxRect(ctx, o.x + 13, o.y - 16, 6, 3, '#ffd27a'); pxRect(ctx, o.x + 12, o.y - 13, 8, 1, '#7a4a1a');
        R_Label(ctx, '잡화상', o.x, o.y - 30, '#ffe14a');
      } else if (o.id === 'monggeul') {
        R_Label(ctx, '회복 샘', o.x, o.y - 30, '#8fe6f8');
      }
    } else if (o.type === 'save') drawSaveFlower(ctx, o.x, o.y, t);
    else if (o.type === 'sign') drawSign(ctx, o.x, o.y);
    else if (o.type === 'statue') drawStatue(ctx, o.x, o.y, t);
    else if (o.type === 'chest') drawChest(ctx, o, t, !!g.state.flags['chest_' + o.id]);
    else if (o.type === 'deco') drawDeco(ctx, o, t);
  }

  // 테마별 빛줄기 · 반딧불 · 바람결
  drawThemeOverlay(ctx, zone, g.cam, t);

  // 출구 화살표 (?v=5: 좌·우 가장자리뿐 아니라 북쪽·남쪽 출구도 표시 + 잠긴 출구는 흐린 색)
  for (const o of zone.objects) {
    if (o.type !== 'exit') continue;
    const zw = mapWidth(zone), zh = mapHeight(zone);
    const left = o.x <= 4, right = o.x + o.w >= zw - 4;
    const locked = !!(o.need && !g.state.flags[o.need]);
    const bob = Math.round(Math.sin(t * 4) * 1.5);
    ctx.fillStyle = locked ? '#7a7a92' : '#ffe14a';
    if (left || right) {
      const ax = left ? 12 : zw - 16;
      const ay = o.y + 2;
      if (left) { ctx.fillRect(ax - 3 - bob, ay + 2, 8, 2); ctx.fillRect(ax - 4 - bob, ay + 4, 2, 2); ctx.fillRect(ax - 3 - bob, ay + 3, 2, 4); }
      else { ctx.fillRect(ax + 3 + bob, ay + 2, 8, 2); ctx.fillRect(ax + 10 + bob, ay + 4, 2, 2); ctx.fillRect(ax + 9 + bob, ay + 3, 2, 4); }
    } else if (o.y <= 4) {
      // 북쪽 출구 — 위쪽 화살표
      const ax = o.x + o.w / 2, ay = 14;
      ctx.fillRect(ax - 1, ay + 2 - bob, 2, 8); ctx.fillRect(ax - 2, ay + 2 - bob, 4, 2); ctx.fillRect(ax - 3, ay + 3 - bob, 2, 2); ctx.fillRect(ax + 1, ay + 3 - bob, 2, 2);
    } else if (o.y + o.h >= zh - 4) {
      // 남쪽 출구 — 아래쪽 화살표
      const ax = o.x + o.w / 2, ay = zh - 24;
      ctx.fillRect(ax - 1, ay + 4 + bob, 2, 8); ctx.fillRect(ax - 2, ay + 10 + bob, 4, 2); ctx.fillRect(ax - 3, ay + 9 + bob, 2, 2); ctx.fillRect(ax + 1, ay + 9 + bob, 2, 2);
    }
  }
  ctx.restore();

  // 아이가 눈을 뜨는 연출 (오프닝 직후 검은 눈객싹이 열림)
  if (g.wakeT > 0) {
    const k = Math.min(1, g.wakeT / 1.1);
    const eh = (VH / 2) * k;
    R.fill('#000', 0, 0, VW, eh);
    R.fill('#000', 0, VH - eh, VW, eh);
  }

  // 화면 공간 UI
  drawTopHud(R, g, { battle: false });

  // 지역 이름 배너 (진입 직후 2.6초)
  if (g.zoneBannerT > 0) {
    const a = Math.min(1, g.zoneBannerT / 0.5, (2.6 - g.zoneBannerT) / 0.5 + 1);
    R.text(zone.name, 160, 24, { size: 12, color: '#ffe9a8', align: 'center', outline: '#2a1606', alpha: Math.max(0, Math.min(1, g.zoneBannerT)) });
  }

  // 조우 "!" 연출
  if (g.encFx && g.encFx.t >= 0) {
    const sx = g.player.x - g.cam.x, sy = g.player.y - g.cam.y;
    const pop = Math.min(1, g.encFx.t / 0.12);
    const bounce = Math.sin(g.encFx.t * 18) * 2;
    const w = 14 * pop, h = 18 * pop;
    R.fill('#fff', sx - w / 2, sy - 38 + bounce, w, h);
    R.strokeBox(sx - w / 2, sy - 38 + bounce, w, h, '#111', 2);
    R.text('!', sx, sy - 37 + bounce, { size: 13, color: '#e0302a', align: 'center', weight: 900 });
  }

  // 토스트 (아이템 획득 등 — 지역 배너(y=24)와 겹치지 않게 아래쪽에)
  if (g.toastMsg) {
    const a = Math.max(0, Math.min(1, g.toastMsg.t / 0.4));
    const tw = R.measure(g.toastMsg.text, 9) + 20;
    R.box(160 - tw / 2, 44, tw, 18, { fill: 'rgba(20,14,4,0.9)', border: '#ffe14a', lw: 1.3 });
    R.text(g.toastMsg.text, 160, 48, { size: 9, color: '#ffe9a8', align: 'center', alpha: a });
  }

  // 대화 상자
  if (g.dialogue) renderDialogue(R, g);
}

function pxRect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function R_Label(ctx, str, cx, y, color) {
  ctx.save();
  ctx.font = `700 7px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const w = ctx.measureText(str).width + 8;
  ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w), 11);
  ctx.strokeStyle = 'rgba(255,225,150,0.65)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(cx - w / 2) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, 10);
  ctx.fillStyle = color; ctx.fillText(str, Math.round(cx), Math.round(y) + 2);
  ctx.restore();
}

// 오버월드 대화 상자
export function renderDialogue(R, g) {
  const d = g.dialogue;
  const bx = 14, by = 164, bw = 292, bh = 68;
  R.box(bx, by, bw, bh, { fill: 'rgba(0,0,0,0.94)', border: '#fff', lw: 2 });
  if (d.speaker) {
    const nw = R.measure(d.speaker, 9) + 14;
    R.box(bx + 8, by - 11, nw, 16, { fill: '#000', border: '#ffe14a', lw: 1.5 });
    R.text(d.speaker, bx + 15, by - 8, { size: 9, color: '#ffe14a' });
  }
  const line = d.lines[d.idx] || '';
  const fit = R.richFit(line, bw - 22, 4, [10.5, 10, 9.5, 9, 8.5]);
  R.drawRichLines(fit.lines, bx + 11, by + 10, fit.lh, fit.size, { color: '#fff', maxChars: Math.floor(d.shown) });
  if (d.done) {
    const blink = Math.floor(g.time * 3) % 2 === 0;
    if (blink) R.text('▼', bx + bw - 16, by + bh - 15, { size: 9, color: '#ffe14a' });
  }
  // 쪽수 표시
  if (d.lines.length > 1) R.text(`${d.idx + 1}/${d.lines.length}`, bx + bw - 12, by - 9, { size: 7.5, color: '#9a8a6a', align: 'right' });
}

// ── 전투 렌더 ─────────────────────────────────────────────────
function drawBattleBg(R, t) {
  const ctx = R.ctx;
  R.fill('#07060a');
  ctx.fillStyle = 'rgba(255,180,60,0.05)';
  for (let row = 0, y = 10; y < VH; y += 22, row++) {
    for (let x = 10 + (row % 2) * 13; x < VW; x += 26) {
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 16; i++) {
    const seed = (i + 1) * 97.13;
    const px0 = (seed * 7.3 + Math.sin(t * 0.4 + i) * 8) % VW;
    const py = VH - ((t * (5 + (i % 5) * 1.6) + seed * 3.1) % (VH + 20));
    const a = 0.06 + 0.1 * ((Math.sin(t * 2 + i * 1.7) + 1) / 2);
    ctx.fillStyle = `rgba(255,210,90,${a})`;
    ctx.fillRect(px0 | 0, py | 0, 2, 2);
  }
}

export function renderBattle(R, g) {
  const ctx = R.ctx;
  const b = g.battle;
  const t = g.time;
  R.begin();
  drawBattleBg(R, t);
  drawTopHud(R, g, { battle: true });

  // 적 스프라이트 (Bee 는 키가 커서 살짝 작게·아래로 / 도전 단계 보스는 56·64 도트 캔버스)
  const SPR = {
    bee_final: { s: 1.8, cy: 57 },
    queen_bee: { s: 1.58, cy: 54 },
    bee_god: { s: 1.58, cy: 54 },
    infinity_bee: { s: 1.44, cy: 53 },
  };
  const spCfg = SPR[b.enemy.sprite] || { s: 1.9, cy: 54 };
  const entering = b.turn === 0 && b.phase === 'msg' && b.msgs[0] === b.enemy.intro;
  let ex = 160, ey = spCfg.cy;
  if (entering) {
    const k = Math.min(1, g.battleT * 3.2);
    ex = 160 + (1 - k) * 80 * (1 - k);
    ctx.save(); ctx.globalAlpha = Math.max(0.15, k);
  }
  const shake = b.fx.enemyShake > 0 ? Math.sin(t * 80) * 3 * b.fx.enemyShake : 0;
  const hurt = b.fx.enemyFlash > 0.55 || g.enemyHurtT > 0;
  const st = {
    t,
    happy: b.spareable || b.result === 'spare',
    hurt,
    blink: (t % 3.2) < 0.12,
    talk: g.enemyTalkT > 0,
  };
  drawEnemySprite(ctx, b.enemy.sprite, ex + shake, ey, spCfg.s, st);
  if (entering) ctx.restore();

  // 자비 가능 반짝이
  if (b.spareable && b.result !== 'kill') {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.8 + i * Math.PI / 3;
      const rx = 160 + Math.cos(a) * (34 + Math.sin(t * 3 + i) * 4);
      const ry = spCfg.cy + Math.sin(a) * (28 + Math.cos(t * 2 + i) * 3);
      ctx.fillStyle = i % 2 ? '#ffe14a' : '#fff7c0';
      ctx.fillRect(Math.round(rx), Math.round(ry), 2, 2);
    }
  }

  // 적 이름 + HP 바
  const nameCol = b.spareable ? '#ffe14a' : '#fff';
  R.text(b.enemy.name, 160, 99, { size: 8.5, color: nameCol, align: 'center', outline: '#000' });
  if (b.spareable) R.text('✦ 자비 가능 ✦', 250, 100, { size: 7.5, color: '#ffe14a', outline: '#000' });
  const hbw = 64, hbx = 160 - hbw / 2, hby = 108;
  R.fill('#2a1414', hbx, hby, hbw, 4);
  R.fill(b.spareable ? '#ffe14a' : '#ffb020', hbx, hby, Math.round(hbw * Math.max(0, b.hp / b.maxHp)), 4);
  R.strokeBox(hbx, hby, hbw, 4, '#fff', 1);

  // 적 말풍선 (턴 시작 대사)
  if (g.battleBubbleT > 0 && b.talkLine) {
    const tw = R.measure(b.talkLine, 8) + 14;
    const bxx = Math.min(VW - tw - 4, 224), byy = 20;
    R.box(bxx, byy, tw, 16, { fill: 'rgba(20,14,6,0.92)', border: '#ffe14a', lw: 1.5 });
    R.text(b.talkLine, bxx + 7, byy + 4, { size: 8, color: '#ffe9a8' });
  }

  // 단계별 본문
  if (b.phase === 'msg') {
    drawMessageBox(R, b, g);
  } else if (b.phase === 'menu' || b.phase === 'sub') {
    drawMenuPhase(R, b, g);
  } else if (b.phase === 'aim') {
    drawAimPhase(R, b, g);
  } else if (b.phase === 'fight_fx') {
    drawFightFx(R, b, g);
  } else if (b.phase === 'dodge') {
    drawDodgePhase(R, b, g);
  }
}

function drawMessageBox(R, b, g) {
  const ctx = R.ctx;
  R.box(BOX.x, BOX.y, BOX.w, BOX.h, { fill: '#000', border: '#fff', lw: 2 });
  const msg = b.msgs[0] || '';
  const fit = R.richFit(msg, BOX.w - 22, 4, [10.5, 10, 9.5, 9, 8.5, 8]);
  R.drawRichLines(fit.lines, BOX.x + 11, BOX.y + 11, fit.lh, fit.size, { color: '#fff', maxChars: Math.floor(g.battleShown) });
  if (b.msgDone) {
    const blink = Math.floor(g.time * 3) % 2 === 0;
    if (blink) R.text('▼', BOX.x + BOX.w - 16, BOX.y + BOX.h - 15, { size: 9, color: '#ffe14a' });
  }
  // 쪽수
  if (b.msgs.length > 1 && b.phase === 'msg') R.text(`${b.msgs.length}`, BOX.x + BOX.w - 16, BOX.y + 5, { size: 7.5, color: '#6a6a6a', align: 'right' });
}

function drawCommandBar(R, b, g) {
  const names = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 71.5, w = 66, y = CMD_Y, h = CMD_H;
    const sel = b.phase === 'menu' && b.cmdIdx === i;
    const spareGlow = i === 3 && b.spareable;
    R.box(x, y, w, h, { fill: sel ? 'rgba(60,40,8,0.9)' : 'rgba(0,0,0,0.85)', border: sel ? '#ffe14a' : (spareGlow ? '#ffe14a' : '#fff'), lw: sel ? 2.2 : 1.6 });
    const col = i === 3 && b.spareable ? '#ffe14a' : (sel ? '#ffe14a' : '#fff');
    R.text(names[i], x + w / 2 + (sel ? 3 : 0), y + 8, { size: 9.5, color: col, align: 'center', weight: 800 });
    if (sel) { const hc = charFor(b.player.char); R.heart(x + 9, y + h / 2, hc.heart, hc.heartOutline, 1); }
  }
}

function drawMenuPhase(R, b, g) {
  const ctx = R.ctx;
  R.box(BOX.x, BOX.y, BOX.w, BOX.h, { fill: '#000', border: '#fff', lw: 2 });
  if (b.phase === 'sub') {
    // 왼쪽: 선택 항목 설명
    const cur = b.subList[b.subIdx];
    const head = b.subKind === 'act' ? `* ${b.enemy.short}` : b.subKind === 'item' ? '* 소지품' : '* MERCY';
    R.text(head, BOX.x + 11, BOX.y + 11, { size: 9.5, color: '#ffe14a' });
    if (cur && cur.desc) {
      const fit = R.richFit('* ' + cur.desc, 132, 3, [9.5, 9, 8.5, 8]);
      R.drawRichLines(fit.lines, BOX.x + 11, BOX.y + 27, fit.lh, fit.size, { color: '#ddd' });
    }
    // 오른쪽: 목록 박스 (아이템이 많아지면 6줄 창으로 스크롤)
    const sx = BOX.x + BOX.w - 140, sy = BOX.y, sw = 140, sh = BOX.h;
    R.box(sx, sy, sw, sh, { fill: '#000', border: '#fff', lw: 2 });
    const n = b.subList.length;
    const visible = Math.min(n, 6);
    const rowH = visible <= 4 ? 15 : 12;
    const start = Math.max(0, Math.min(b.subIdx - 2, n - visible));
    const startY = sy + 6;
    for (let r = 0; r < visible; r++) {
      const i = start + r;
      const item = b.subList[i];
      const sel = i === b.subIdx;
      let col = '#fff';
      if (item.disabled) col = '#6a6a6a';
      else if (b.subKind === 'mercy' && item.id === 'spare') col = '#ffe14a';
      if (sel && !item.disabled) col = '#ffe14a';
      const yy = startY + r * rowH;
      if (sel) { const hc = charFor(b.player.char); R.heart(sx + 12, yy + rowH / 2 - 1, hc.heart, hc.heartOutline, 1); }
      R.text(item.name, sx + 21, yy + 1, { size: rowH >= 15 ? 9 : 8.5, color: col, weight: sel ? 800 : 700 });
    }
    if (n > visible) {
      R.text(`${b.subIdx + 1}/${n}`, sx + sw - 6, sy + 4, { size: 7, color: '#9a865c', align: 'right' });
      if (start > 0) R.text('▲', sx + sw / 2, sy + 3, { size: 6.5, color: '#ffe14a', align: 'center' });
      if (start + visible < n) R.text('▼', sx + sw / 2, sy + sh - 11, { size: 6.5, color: '#ffe14a', align: 'center' });
    }
  } else {
    // 기본 설명 문구 (빨간 강조 마크업 지원)
    const flavor = b.enemy.flavor[b.turn % b.enemy.flavor.length];
    const fit = R.richFit(flavor, BOX.w - 22, 3, [10.5, 10, 9.5, 9]);
    R.drawRichLines(fit.lines, BOX.x + 11, BOX.y + 12, fit.lh, fit.size, { color: '#fff' });
    // 턴/힌트
    if (b.spareable) {
      R.text('* MERCY → 자비 주기 로 살려 줄 수 있어요!', BOX.x + 11, BOX.y + BOX.h - 18, { size: 8, color: '#ffe14a' });
    } else if (b.enemy.spareHint) {
      R.text(`힌트: ${b.enemy.spareHint}`, BOX.x + BOX.w - 11, BOX.y + BOX.h - 16, { size: 7.5, color: '#8a7a5a', align: 'right' });
    }
    // ?v=4 버프 아이템 지속 표시
    if (b.buff && b.buff.turns > 0) {
      const bl = `✦ 버프: ${buffDesc(b.buff)}`;
      const onRight = b.spareable;
      R.text(bl, onRight ? BOX.x + BOX.w - 11 : BOX.x + 11, onRight ? BOX.y + BOX.h - 29 : BOX.y + BOX.h - 29, { size: 7.5, color: '#9fe6ff', align: onRight ? 'right' : 'left' });
    }
  }
  drawCommandBar(R, b, g);
}

function drawAimPhase(R, b, g) {
  const ctx = R.ctx;
  const a = b.aim;
  R.box(BOX.x, BOX.y, BOX.w, BOX.h, { fill: '#000', border: '#fff', lw: 2 });
  R.text('Z 를 눌러 가운데에서 멈춰라!', 160, BOX.y + 12, { size: 9.5, color: '#ffe9a8', align: 'center' });
  const gx = BOX.x + 24, gw = BOX.w - 48, gy = BOX.y + 42, gh = 26;
  // 트랙
  R.fill('#1a1408', gx, gy, gw, gh);
  R.strokeBox(gx, gy, gw, gh, '#fff', 1.5);
  // 중앙 목표 영역 (노란 반투명)
  R.fill('rgba(255,225,74,0.28)', gx + gw / 2 - 9, gy + 1, 18, gh - 2);
  R.fill('rgba(255,225,74,0.55)', gx + gw / 2 - 3, gy + 1, 6, gh - 2);
  // 초록빛 오른쪽? Undertale: 목표=노랑? 가운데가 흰 테두리.
  R.strokeBox(gx + gw / 2 - 9, gy, 18, gh, '#fff', 1.5);
  // 커서
  const cx = gx + 4 + a.pos * (gw - 8);
  R.fill('#fff', cx - 3, gy - 4, 6, gh + 8);
  R.fill('#ffe14a', cx - 2, gy - 2, 4, gh + 4);
}

function drawFightFx(R, b, g) {
  const ctx = R.ctx;
  R.box(BOX.x, BOX.y, BOX.w, BOX.h, { fill: '#000', border: '#fff', lw: 2 });
  const k = Math.min(1, b.phaseT / 0.35);
  // 대각선 베기 이펙트
  if (k < 1) {
    const ctxs = R.ctx;
    ctxs.save();
    ctxs.globalAlpha = 1 - k;
    ctxs.strokeStyle = '#fff'; ctxs.lineWidth = 5 - k * 3;
    ctxs.beginPath();
    ctxs.moveTo(160 - 50 + k * 18, 24 - k * 8);
    ctxs.lineTo(160 + 50 - k * 18, 94 + k * 8);
    ctxs.stroke();
    ctxs.strokeStyle = '#ffe14a'; ctxs.lineWidth = 2;
    ctxs.beginPath();
    ctxs.moveTo(160 - 38 + k * 18, 31 - k * 8);
    ctxs.lineTo(160 + 38 - k * 18, 88 + k * 8);
    ctxs.stroke();
    ctxs.restore();
  }
  // 데미지 숫자
  if (b.fx.numberT > 0.02) {
    const rise = Math.min(26, b.fx.numberT * 34);
    const col = b.fx.crit ? '#ff6a3a' : '#ffe14a';
    R.text(String(b.fx.dmg), b.fx.numberX, b.fx.numberY + 8 - rise, { size: 20, color: col, align: 'center', weight: 900, outline: '#2a0a00' });
    if (b.fx.crit) R.text('CRITICAL!', b.fx.numberX, b.fx.numberY - 8 - rise, { size: 9.5, color: '#ff6a3a', align: 'center', weight: 900, outline: '#2a0a00' });
  }
  // 안내
  R.text('* 명중!', BOX.x + 11, BOX.y + 12, { size: 10, color: '#fff' });
}

function drawHeart(R, x, y, invuln, hitFlash, time, cols) {
  const blink = invuln > 0 && Math.floor(invuln * 16) % 2 === 0;
  if (blink) return;
  const c = cols || { heart: '#ff2a3a', heartOutline: '#7a0f1a' };
  R.heart(x, y, hitFlash > 0 ? '#ffffff' : c.heart, c.heartOutline, 1.15);
}

function drawDodgePhase(R, b, g) {
  const ctx = R.ctx;
  const d = b.dodge;
  const box = d.box;
  R.box(box.x, box.y, box.w, box.h, { fill: '#000', border: '#fff', lw: 2.4 });

  // 탄막 (박스 안 클리핑)
  ctx.save();
  ctx.beginPath(); ctx.rect(box.x + 1, box.y + 1, box.w - 2, box.h - 2); ctx.clip();
  for (const bl of d.bullets) {
    if (bl.kind === 'warn') {
      const a = 0.35 + 0.45 * Math.sin(d.t * 26);
      ctx.save();
      ctx.strokeStyle = bl.color; ctx.globalAlpha = a; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bl.x, bl.y); ctx.lineTo(bl.x + Math.cos(bl.ang) * bl.len, bl.y + Math.sin(bl.ang) * bl.len);
      ctx.stroke();
      ctx.fillStyle = bl.color; ctx.globalAlpha = a + 0.2;
      ctx.beginPath(); ctx.arc(bl.x + Math.cos(bl.ang) * (bl.len - 2), bl.y + Math.sin(bl.ang) * (bl.len - 2), 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (bl.kind === 'warnRing') {
      const p = bl.t / bl.dur;
      ctx.save();
      ctx.strokeStyle = bl.color; ctx.globalAlpha = 0.35 + 0.5 * p; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.rad * (0.6 + p * 0.7), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (bl.kind === 'warnBar') {
      const a = 0.22 + 0.42 * Math.abs(Math.sin(bl.t * 24));
      ctx.save();
      ctx.globalAlpha = a; ctx.fillStyle = bl.color; ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
      ctx.globalAlpha = 0.9; ctx.strokeStyle = bl.color; ctx.lineWidth = 1.5;
      ctx.strokeRect(bl.x + 0.5, bl.y + 0.5, bl.w - 1, bl.h - 1);
      ctx.restore();
    } else if (bl.kind === 'warnTarget') {
      const p = Math.min(1, bl.t / bl.dur);
      const r = bl.r * (1.6 - 0.6 * p);
      ctx.save();
      ctx.strokeStyle = bl.color; ctx.globalAlpha = 0.5 + 0.45 * Math.abs(Math.sin(bl.t * 24)); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bl.x - r - 3, bl.y); ctx.lineTo(bl.x - r + 2, bl.y);
      ctx.moveTo(bl.x + r - 2, bl.y); ctx.lineTo(bl.x + r + 3, bl.y);
      ctx.moveTo(bl.x, bl.y - r - 3); ctx.lineTo(bl.x, bl.y - r + 2);
      ctx.moveTo(bl.x, bl.y + r - 2); ctx.lineTo(bl.x, bl.y + r + 3);
      ctx.stroke();
      ctx.restore();
    } else if (bl.kind === 'warnLine') {
      const a = 0.3 + 0.5 * Math.abs(Math.sin(bl.t * 28));
      ctx.save();
      ctx.strokeStyle = bl.color; ctx.globalAlpha = a; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(bl.x1, bl.y1); ctx.lineTo(bl.x2, bl.y2); ctx.stroke();
      ctx.restore();
    } else if (bl.kind === 'fx') {
      const p = Math.min(1, bl.t / bl.dur);
      const r = bl.r0 + (bl.r1 - bl.r0) * p;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = bl.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = bl.color;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, r * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (bl.kind === 'beam') {
      const charging = bl.t < bl.warnT;
      const p = Math.min(1, bl.t / bl.warnT);
      const vert = bl.h >= bl.w;
      ctx.save();
      if (charging) {
        ctx.globalAlpha = 0.14 + 0.2 * p; ctx.fillStyle = bl.color;
        ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
        ctx.globalAlpha = 0.55 + 0.4 * Math.abs(Math.sin(bl.t * 20));
        ctx.strokeStyle = bl.color; ctx.lineWidth = 1.5;
        ctx.strokeRect(bl.x + 0.5, bl.y + 0.5, bl.w - 1, bl.h - 1);
        ctx.globalAlpha = 0.35 + 0.5 * p;
        if (vert) ctx.fillRect(bl.x + bl.w / 2 - 1, bl.y, 2, bl.h * p);
        else ctx.fillRect(bl.x, bl.y + bl.h / 2 - 1, bl.w * p, 2);
        // 빔을 쏠 작은 꿀벌
        ctx.globalAlpha = 1;
        let bx, by;
        if (vert) { bx = bl.x + bl.w / 2; by = bl.y + 7; }
        else { bx = bl.x < box.x + 4 ? bl.x + 9 : bl.x + bl.w - 9; by = bl.y + bl.h / 2; }
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(bx - 5, by - 6, 3, 3); ctx.fillRect(bx + 2, by - 6, 3, 3);
        ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(bx, by, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1206'; ctx.fillRect(bx - 1, by - 4, 2, 8);
        ctx.fillStyle = '#1a1206'; ctx.fillRect(bx - 4, by - 1, 8, 1.6);
      } else {
        const fp = (bl.t - bl.warnT) / bl.dur;
        const a = fp > 0.7 ? Math.max(0, 1 - (fp - 0.7) / 0.3) : 1;
        ctx.globalAlpha = 0.38 * a; ctx.fillStyle = bl.color;
        ctx.fillRect(bl.x - 4, bl.y - 4, bl.w + 8, bl.h + 8);
        ctx.globalAlpha = 0.95 * a; ctx.fillStyle = bl.color;
        ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
        ctx.fillStyle = bl.core;
        if (vert) ctx.fillRect(bl.x + 3, bl.y, bl.w - 6, bl.h);
        else ctx.fillRect(bl.x, bl.y + 3, bl.w, bl.h - 6);
      }
      ctx.restore();
    } else if (bl.kind === 'wall') {
      ctx.fillStyle = bl.color; ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
      ctx.fillStyle = bl.outline; ctx.fillRect(bl.x, bl.y, 2, bl.h); ctx.fillRect(bl.x + bl.w - 2, bl.y, 2, bl.h);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let yy = bl.y + 4; yy < bl.y + bl.h - 2; yy += 8) ctx.fillRect(bl.x + 3 + ((yy / 8) % 2) * 4, yy, 3, 3);
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(bl.x + 0.5, bl.y + 0.5, bl.w - 1, bl.h - 1);
      if (bl.tail) {
        ctx.fillStyle = bl.outline;
        if (bl.vx > 0) { ctx.fillRect(bl.x - 6, bl.y + 2, 6, 4); ctx.fillRect(bl.x - 6, bl.y + bl.h - 6, 6, 4); }
        else { ctx.fillRect(bl.x + bl.w, bl.y + 2, 6, 4); ctx.fillRect(bl.x + bl.w, bl.y + bl.h - 6, 6, 4); }
      }
    } else if (bl.kind === 'sting') {
      ctx.save();
      ctx.translate(bl.x, bl.y); ctx.rotate(bl.angle);
      ctx.fillStyle = bl.outline; ctx.fillRect(-bl.len, -bl.r, bl.len * 2, bl.r * 2);
      ctx.fillStyle = bl.color; ctx.fillRect(-bl.len + 2, -bl.r + 1.5, bl.len * 2 - 4, bl.r * 2 - 3);
      ctx.fillStyle = '#fff'; ctx.fillRect(bl.len - 5, -1.5, 5, 3);
      ctx.restore();
    } else if (bl.shape === 'hex') {
      ctx.save();
      ctx.translate(bl.x, bl.y); ctx.rotate(d.t * 2);
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const px = Math.cos(a) * (bl.r + 1), py = Math.sin(a) * (bl.r + 1); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = bl.outline; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-1.5, -1.5, 2, 2);
      ctx.restore();
    } else if (bl.shape === 'fish' || bl.shape === 'bigfish') {
      const ang = Math.atan2(bl.vy || 0, (bl.vx || 0) || 0.0001);
      const L = bl.r * 2.05, Wd = bl.r * 1.2;
      ctx.save();
      ctx.translate(bl.x, bl.y); ctx.rotate(ang);
      // 꼬리지느러미
      ctx.fillStyle = bl.outline;
      ctx.beginPath(); ctx.moveTo(-L * 0.72, 0); ctx.lineTo(-L * 1.38, -Wd * 0.9); ctx.lineTo(-L * 1.05, 0); ctx.lineTo(-L * 1.38, Wd * 0.9); ctx.closePath(); ctx.fill();
      // 몸통
      ctx.beginPath(); ctx.ellipse(0, 0, L, Wd, 0, 0, Math.PI * 2); ctx.fillStyle = bl.outline; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, L - 1.6, Wd - 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = bl.color; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -Wd * 0.22, (L - 1.6) * 0.88, (Wd - 1.6) * 0.5, 0, Math.PI, Math.PI * 2); ctx.fillStyle = 'rgba(20,40,70,0.45)'; ctx.fill();
      // 눈
      ctx.fillStyle = '#ffffff'; ctx.fillRect(L * 0.42, -Wd * 0.22, 2.6, 2.6);
      ctx.fillStyle = '#101820'; ctx.fillRect(L * 0.42 + 1, -Wd * 0.22 + 1, 1.4, 1.4);
      ctx.restore();
    } else if (bl.shape === 'bee') {
      // 미니 벌 떼 (전방위 미니 벌 스톰)
      ctx.save();
      ctx.fillStyle = 'rgba(230,240,255,0.55)';
      ctx.beginPath(); ctx.ellipse(bl.x - bl.r * 0.5, bl.y - bl.r * 0.8, bl.r * 0.9, bl.r * 0.55, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bl.x + bl.r * 0.5, bl.y - bl.r * 0.8, bl.r * 0.9, bl.r * 0.55, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r + 1.2, 0, Math.PI * 2); ctx.fillStyle = bl.outline; ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2); ctx.fillStyle = bl.color; ctx.fill();
      ctx.fillStyle = '#1a1206'; ctx.fillRect(Math.round(bl.x - 1), Math.round(bl.y - bl.r), 2, Math.round(bl.r * 2));
      ctx.restore();
    } else if (bl.shape === 'star') {
      // ?v=4 별빛 슬라임 · 별 탄막
      ctx.save();
      ctx.translate(bl.x, bl.y); ctx.rotate(d.t * 3.4);
      const R0 = bl.r + 1.6, r0 = bl.r * 0.45;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? R0 : r0;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = bl.outline; ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = (i % 2 === 0 ? R0 : r0) - 1.1;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = bl.color; ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    } else if (bl.shape === 'spark') {
      // ?v=4 번개 박쥐 · 지그재그 스파크
      ctx.save();
      ctx.translate(bl.x, bl.y);
      ctx.rotate(Math.atan2(bl.vy || 0, (bl.vx || 0) || 0.0001) + Math.PI / 2);
      ctx.fillStyle = bl.outline;
      ctx.beginPath();
      ctx.moveTo(0, -bl.r - 2.2); ctx.lineTo(bl.r * 0.8, -bl.r * 0.2); ctx.lineTo(bl.r * 0.25, 0.2); ctx.lineTo(bl.r * 0.7, bl.r + 2.0); ctx.lineTo(-bl.r * 0.7, -0.2); ctx.lineTo(-bl.r * 0.2, -0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      ctx.moveTo(0, -bl.r - 0.6); ctx.lineTo(bl.r * 0.45, -bl.r * 0.2); ctx.lineTo(bl.r * 0.05, 0.1); ctx.lineTo(bl.r * 0.4, bl.r + 0.4); ctx.lineTo(-bl.r * 0.35, -0.2); ctx.lineTo(-bl.r * 0.05, -0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (bl.shape === 'wisp') {
      // ?v=4 유령 등불 · 푸른 도깨비불
      ctx.save();
      const fl = 0.75 + 0.25 * Math.sin(d.t * 14 + bl.x * 0.4);
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r + 2.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(110,200,255,0.22)'; ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r + 0.8, 0, Math.PI * 2);
      ctx.fillStyle = bl.outline; ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.fillStyle = bl.color; ctx.fill();
      ctx.fillStyle = '#eafaff';
      ctx.beginPath(); ctx.moveTo(bl.x - bl.r * 0.45, bl.y - bl.r * 0.2); ctx.lineTo(bl.x, bl.y - bl.r * (1.1 + fl * 0.5)); ctx.lineTo(bl.x + bl.r * 0.45, bl.y - bl.r * 0.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#123a5a'; ctx.fillRect(bl.x - 1.6, bl.y - 0.6, 1.2, 1.4); ctx.fillRect(bl.x + 0.6, bl.y - 0.6, 1.2, 1.4);
      ctx.restore();
    } else if (bl.shape === 'rock') {
      // ?v=4 바위 골렘 · 돌덩이/파편
      ctx.save();
      ctx.translate(bl.x, bl.y); ctx.rotate(bl.x * 0.12 + d.t * 1.6);
      ctx.fillStyle = bl.outline;
      ctx.beginPath();
      ctx.moveTo(-bl.r, -bl.r * 0.4); ctx.lineTo(-bl.r * 0.35, -bl.r); ctx.lineTo(bl.r * 0.7, -bl.r * 0.7); ctx.lineTo(bl.r, bl.r * 0.2); ctx.lineTo(bl.r * 0.3, bl.r); ctx.lineTo(-bl.r * 0.75, bl.r * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      ctx.moveTo(-bl.r * 0.72, -bl.r * 0.25); ctx.lineTo(-bl.r * 0.25, -bl.r * 0.72); ctx.lineTo(bl.r * 0.5, -bl.r * 0.45); ctx.lineTo(bl.r * 0.68, bl.r * 0.1); ctx.lineTo(bl.r * 0.15, bl.r * 0.7); ctx.lineTo(-bl.r * 0.55, bl.r * 0.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-bl.r * 0.45, -bl.r * 0.5, Math.max(1, bl.r * 0.4), Math.max(1, bl.r * 0.3));
      ctx.restore();
    } else if (bl.shape === 'bubble') {
      ctx.save();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.fillStyle = bl.color; ctx.fill();
      ctx.strokeStyle = bl.outline; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(bl.x - bl.r * 0.5, bl.y - bl.r * 0.5, 1.5, 1.5);
      ctx.restore();
    } else {
      // 꿀방울/원형탄
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r + 1, 0, Math.PI * 2);
      ctx.fillStyle = bl.outline; ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.fillStyle = bl.color; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(bl.x - bl.r * 0.45, bl.y - bl.r * 0.5, 1.5, 1.5);
    }
  }
  // 하트
  drawHeart(R, d.x, d.y, d.invuln, d.hitFlash, g.time, charFor(b.player.char || 'knit'));
  ctx.restore();

  // 탄막 시간 게이지 (박스 아래 얇은 바)
  const p = Math.max(0, 1 - d.t / d.dur);
  const gw = box.w - 16;
  R.fill('rgba(255,255,255,0.14)', box.x + 8, box.y + box.h + 4, gw, 2.5);
  R.fill('#ffe14a', box.x + 8, box.y + box.h + 4, gw * p, 2.5);

  // 피격 시 붉은 화면 플래시
  if (d.hitFlash > 0) {
    R.fill(`rgba(255,40,40,${Math.min(0.28, d.hitFlash * 0.9)})`, 0, 0, VW, VH);
  }
}

// ── 타이틀 ────────────────────────────────────────────────────
export function renderTitle(R, g) {
  const ctx = R.ctx;
  const t = g.time;
  R.begin();
  // 배경 그라데이션 (보랏빛 지하 유적)
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  grd.addColorStop(0, '#15102c');
  grd.addColorStop(0.55, '#221640');
  grd.addColorStop(1, '#0c0818');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, VW, VH);
  // 육각 무늬
  ctx.strokeStyle = 'rgba(190,150,255,0.08)'; ctx.lineWidth = 1;
  for (let row = 0, y = 14; y < VH + 20; y += 30, row++) {
    for (let x = 16 + (row % 2) * 22; x < VW + 20; x += 44) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; const px = x + Math.cos(a) * 17, py = y + Math.sin(a) * 17; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.stroke();
    }
  }
  // 반짝이 입자
  for (let i = 0; i < 26; i++) {
    const seed = (i + 3) * 53.7;
    const x = (seed * 5.1) % VW;
    const y = (240 - ((t * (8 + (i % 4) * 3) + seed * 2.7) % 260));
    const a = 0.25 + 0.35 * ((Math.sin(t * 2.4 + i) + 1) / 2);
    ctx.fillStyle = `rgba(210,180,255,${a})`;
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  // 타이틀 로고
  R.text('BEE-TALE', 160, 7, { size: 29, color: '#ffd24a', align: 'center', weight: 900, outline: '#4a2604', shadow: 'rgba(0,0,0,0.6)' });
  R.text('💛 고대 유적의 이야기 💛', 160, 38, { size: 9, color: '#ffe9a8', align: 'center', outline: '#1a1030' });
  if (g.ui.titleBadge) R.text(g.ui.titleBadge, 312, 6, { size: 8.5, color: '#ffe14a', align: 'right', outline: '#2a1406' });

  // 마스코트/미리보기 = 현재 선택한 자기 캐릭터 (기본: 노란 니트 아이)
  const ch = charFor(g.ui.previewChar || 'knit');
  const bob = Math.abs(Math.sin(t * 2.2)) * 4;
  const frame = Math.floor(t * 4) % 4;
  ctx.fillStyle = 'rgba(190,150,255,0.10)';
  ctx.beginPath(); ctx.ellipse(160, 108, 46, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(160, 107, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  drawHeroSprite(ctx, ch.id, 160, 108 - bob, 'down', frame, t, 1.9);
  R.heart(202, 88 - bob, ch.heart, ch.heartOutline, 1.3);
  R.text(`내 캐릭터: ${ch.name} · ${ch.tag}`, 160, 111, { size: 8, color: ch.heart, align: 'center', outline: '#140c26' });

  // 메뉴
  const items = g.ui.titleItems;
  const baseY = 127;
  const rowH = 19.5;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const sel = i === g.ui.titleIdx;
    const y = baseY + i * rowH;
    const isExtra = it.action === 'extra';
    const isChar = it.action === 'char';
    const border = isExtra ? '#c09aff' : (isChar ? '#9fe6ff' : '#ffe14a');
    const selCol = isExtra ? '#e6d0ff' : (isChar ? '#c8f0ff' : '#ffe14a');
    const col = it.disabled ? '#6a5a40' : (sel ? selCol : (isExtra ? '#e6d0ff' : (isChar ? '#c8f0ff' : '#fff')));
    if (sel && !it.disabled) {
      R.fill(isExtra ? 'rgba(160,110,255,0.14)' : 'rgba(255,210,74,0.10)', 84, y - 3, 152, 16);
      R.strokeBox(84, y - 3, 152, 16, border, 1.2);
      R.heart(95, y + 5, ch.heart, ch.heartOutline, 1);
    }
    R.text(it.label, 160 + (sel && !it.disabled ? 5 : 0), y, { size: 10, color: col, align: 'center', weight: 800, outline: '#000' });
  }
  const cur = items[g.ui.titleIdx];
  if (cur && cur.sub) R.text(cur.sub, 160, 215, { size: 7.2, color: cur.disabled ? '#8a7a60' : '#c9b8e0', align: 'center' });
  R.text('방향키/조이스틱 + Z · X: 취소', 160, 229, { size: 7.2, color: '#9a8fb8', align: 'center' });
}

// ── 인트로 ────────────────────────────────────────────────────
export function renderIntro(R, g) {
  R.begin();
  R.fill('#000');
  const d = g.intro;
  const t = g.time;
  // 지금까지의 줄 + 현재 타이핑 중인 줄
  let yy = 84;
  for (let i = 0; i <= d.idx && i < d.lines.length; i++) {
    const full = d.lines[i];
    const isCur = i === d.idx;
    const shown = isCur ? full.slice(0, Math.floor(d.shown)) : full;
    const parts = shown.split('\n');
    const alpha = isCur ? 1 : Math.max(0.35, 1 - (d.idx - i) * 0.15);
    for (const part of parts) {
      R.text(part, 160, yy, { size: 10.5, color: '#ffe9a8', align: 'center', alpha });
      yy += 17;
    }
    yy += 8;
  }
  if (d.done && Math.floor(t * 2.5) % 2 === 0) {
    R.text('▼  Z 를 눌러 계속', 160, 212, { size: 8.5, color: '#9a865c', align: 'center' });
  }
}

// ── 상점 UI ───────────────────────────────────────────────────
export function renderShop(R, g) {
  const ui = g.ui.shop;
  const ctx = R.ctx;
  R.begin();
  R.fill('rgba(0,0,0,0.78)', 0, 0, VW, VH);
  const bx = 14, by = 30, bw = 292, bh = 190;
  R.box(bx, by, bw, bh, { fill: '#120c05', border: '#ffe14a', lw: 2 });
  R.text('🏮 장돌 상회 — 잡화점', bx + 12, by + 9, { size: 11, color: '#ffe14a' });
  R.text(`소지금 G ${g.state.gold}`, bx + bw - 12, by + 11, { size: 9.5, color: '#fff', align: 'right' });
  R.fill('#3a2a10', bx + 8, by + 26, bw - 16, 1);
  const rowH = 28;
  const n = ui.stock.length;
  const visible = Math.min(4, n);
  const start = Math.max(0, Math.min(ui.idx - 1, n - visible));
  for (let r = 0; r < visible; r++) {
    const i = start + r;
    const id = ui.stock[i];
    const it = ITEMS[id];
    const y = by + 32 + r * rowH;
    const sel = i === ui.idx;
    const owned = g.state.items[id] || 0;
    const canAfford = g.state.gold >= it.price && owned < 8;
    if (sel) {
      R.fill('rgba(255,210,74,0.12)', bx + 6, y, bw - 12, rowH - 3);
      R.strokeBox(bx + 6, y, bw - 12, rowH - 3, '#ffe14a', 1.2);
      { const hc = charFor(g.state.char); R.heart(bx + 17, y + 12, hc.heart, hc.heartOutline, 1); }
    }
    R.text(it.name, bx + 28, y + 3, { size: 10, color: sel ? '#ffe14a' : (canAfford ? '#fff' : '#8a7a5a') });
    R.text(it.desc, bx + 28, y + 14, { size: 7.5, color: '#a8987a', weight: 600 });
    R.text(`${it.price} G`, bx + bw - 14, y + 4, { size: 9.5, color: canAfford ? '#ffe14a' : '#a0564a', align: 'right' });
    R.text(`보유 ${owned}`, bx + bw - 14, y + 15, { size: 7, color: owned >= 8 ? '#ff8a6a' : '#8a7a5a', align: 'right' });
  }
  if (n > visible) {
    R.text(`${ui.idx + 1}/${n}`, bx + bw - 12, by + 11, { size: 8.5, color: '#c9b48a', align: 'right' });
    if (start > 0) R.text('▲', bx + 18, by + 32, { size: 7, color: '#ffe14a' });
    if (start + visible < n) R.text('▼', bx + 18, by + bh - 42, { size: 7, color: '#ffe14a' });
  }
  R.fill('#3a2a10', bx + 8, by + bh - 26, bw - 16, 1);
  R.text(ui.msg || 'Z: 구매    X: 나가기', bx + 12, by + bh - 19, { size: 8.5, color: ui.msg ? '#ffe9a8' : '#9a865c' });
}

// ── 일시정지 메뉴 ─────────────────────────────────────────────
export function renderPauseMenu(R, g) {
  const ui = g.ui.menu;
  const ctx = R.ctx;
  R.begin();
  renderOverworld(R, g);
  R.fill('rgba(0,0,0,0.74)', 0, 0, VW, VH);
  const bx = 56, by = 18, bw = 208, bh = 204;
  R.box(bx, by, bw, bh, { fill: '#120c05', border: '#ffe14a', lw: 2 });
  R.text('🌸 메뉴', bx + 12, by + 8, { size: 11, color: '#ffe14a' });
  // 상태
  const st = g.state;
  const info = ui.info;
  let yy = by + 25;
  for (const ln of info) { R.text(ln, bx + 12, yy, { size: 7.6, color: '#c9b48a' }); yy += 10; }
  yy += 3;
  R.fill('#3a2a10', bx + 8, yy, bw - 16, 1);
  yy += 6;
  for (let i = 0; i < ui.items.length; i++) {
    const it = ui.items[i];
    const sel = i === ui.idx;
    const isExtra = (ui.actions && ui.actions[i] === 'extra');
    const isChar = (ui.actions && ui.actions[i] === 'char');
    const hc = charFor(g.state.char);
    if (sel) { R.fill(isExtra ? 'rgba(160,110,255,0.14)' : 'rgba(255,210,74,0.12)', bx + 6, yy - 2, bw - 12, 15); R.strokeBox(bx + 6, yy - 2, bw - 12, 15, isExtra ? '#c09aff' : (isChar ? '#9fe6ff' : '#ffe14a'), 1.2); R.heart(bx + 17, yy + 4, hc.heart, hc.heartOutline, 1); }
    R.text(it, bx + 28, yy, { size: 9.2, color: sel ? (isExtra ? '#e6d0ff' : (isChar ? '#c8f0ff' : '#ffe14a')) : (isExtra ? '#e6d0ff' : (isChar ? '#c8f0ff' : '#fff')) });
    yy += 16;
  }
  R.text('Z 확인 · X 닫기', bx + bw / 2, by + bh - 14, { size: 7.5, color: '#9a865c', align: 'center' });
}

// ── 게임 오버 ─────────────────────────────────────────────────
export function renderGameOver(R, g) {
  R.begin();
  R.fill('#000');
  const t = g.time;
  // 부서진 하트
  const broken = g.gameover && g.gameover.t > 0.3;
  const ghc = charFor(g.state ? g.state.char : 'knit');
  if (!broken) R.heart(160, 88, ghc.heart, ghc.heartOutline, 2.4);
  else {
    R.heart(152, 92, ghc.heart, ghc.heartOutline, 1.6);
    R.heart(168, 92, ghc.heart, ghc.heartOutline, 1.6);
  }
  R.text('당신은 쓰러졌습니다…', 160, 118, { size: 13, color: '#ff6a5a', align: 'center', outline: '#2a0000' });
  R.text('불씨는 아직 따뜻합니다. 다시 일어나요.', 160, 137, { size: 9, color: '#c9a06a', align: 'center' });
  if (g.gameover && g.gameover.t > 0.8) {
    const items = ['마지막 황금 꽃에서 다시 도전', '타이틀로'];
    for (let i = 0; i < items.length; i++) {
      const sel = i === g.ui.gameoverIdx;
      const y = 164 + i * 20;
      if (sel) { R.strokeBox(54, y - 3, 212, 18, '#ffe14a', 1.2); R.heart(68, y + 6, ghc.heart, ghc.heartOutline, 1); }
      R.text(items[i], 167 + (sel ? 3 : 0), y, { size: 9.5, color: sel ? '#ffe14a' : '#fff', align: 'center' });
    }
  }
}

// ── 엔딩 ──────────────────────────────────────────────────────
export function renderEnding(R, g) {
  const ctx = R.ctx;
  const e = g.ending;
  const t = g.time;
  const isExtra = e.type === 'extra';
  R.begin();
  // 하늘 그라데이션
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  if (isExtra) {
    grd.addColorStop(0, '#150a2c'); grd.addColorStop(0.5, '#3c1c62'); grd.addColorStop(1, '#12081c');
  } else if (e.type === 'pacifist') {
    grd.addColorStop(0, '#2a1c08'); grd.addColorStop(0.5, '#4a3208'); grd.addColorStop(1, '#1a1104');
  } else {
    grd.addColorStop(0, '#0b0b12'); grd.addColorStop(0.5, '#17121c'); grd.addColorStop(1, '#07060a');
  }
  ctx.fillStyle = grd; ctx.fillRect(0, 0, VW, VH);
  // 입자
  for (let i = 0; i < 30; i++) {
    const seed = (i + 1) * 41.3;
    const x = (seed * 6.7 + Math.sin(t * 0.6 + i) * 10) % VW;
    const y = 240 - ((t * (10 + (i % 4) * 4) + seed * 2.3) % 270);
    const a = (e.type === 'pacifist' || isExtra ? 0.5 : 0.18) * (0.5 + 0.5 * Math.sin(t * 2 + i));
    ctx.fillStyle = isExtra ? `rgba(215,190,255,${a})` : (e.type === 'pacifist' ? `rgba(255,220,100,${a})` : `rgba(170,170,200,${a})`);
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  if (e.phase === 'lines') {
    if (isExtra) {
      R.text(CHAMPION_ENDING.badge, 160, 12, { size: 10, color: '#ffe14a', align: 'center', outline: '#2a1406' });
    }
    R.text(e.title, 160, 30, { size: 12.5, color: isExtra ? '#e6d0ff' : (e.type === 'pacifist' ? '#ffe14a' : '#b9b9d0'), align: 'center', outline: '#000' });
    // 마지막 몇 줄만 보이도록 순차 표시
    let yy = 62;
    for (let i = 0; i <= e.idx && i < e.lines.length; i++) {
      const full = e.lines[i];
      const isCur = i === e.idx;
      const shown = isCur ? full.slice(0, Math.floor(e.shown)) : full;
      const alpha = isCur ? 1 : Math.max(0.3, 0.9 - (e.idx - i) * 0.18);
      for (const part of shown.split('\n')) {
        R.text(part, 160, yy, { size: 9.5, color: isExtra ? '#f4eaff' : (e.type === 'pacifist' ? '#fff3d0' : '#d0d0e0'), align: 'center', alpha, weight: 600 });
        yy += 15;
      }
      yy += 7;
    }
    if (e.done && Math.floor(t * 2.5) % 2 === 0) R.text('▼  Z', 300, 222, { size: 9, color: '#ffe14a', align: 'right' });
    const heroId = charFor(g.state.char || 'knit').id;
    const heroFrame = Math.floor(t * 4) % 4;
    const hbob = Math.sin(t * 2.4) * 2;
    if (e.type === 'pacifist') {
      drawHeroSprite(ctx, heroId, 286, 204 + hbob, 'left', heroFrame, t, 1.5);
      drawEnemySprite(ctx, 'bee_final', 46, 202 + hbob, 1.25, { t, happy: true, hurt: false, blink: (t % 3) < 0.1, talk: false });
    } else if (e.type === 'genocide') {
      drawHeroSprite(ctx, heroId, 46, 204 + hbob, 'right', heroFrame, t, 1.5);
    } else if (isExtra) {
      drawHeroSprite(ctx, heroId, 40, 206 + hbob, 'right', heroFrame, t, 1.6);
      drawEnemySprite(ctx, 'infinity_bee', 282, 198 + hbob * 0.5, 0.95, { t, happy: false, hurt: false, blink: false, talk: false });
    }
  } else if (e.phase === 'credits') {
    R.text(e.credits[0] || '🐝 BEE-TALE 💛', 160, 26, { size: 15, color: '#ffd24a', align: 'center', outline: '#3a1e04' });
    R.text(isExtra ? '— 완전 정복 기념 기록 —' : '— 만든 이 —', 160, 50, { size: 9, color: '#c9a06a', align: 'center' });
    let yy = 64;
    for (let i = 1; i < e.credits.length; i++) {
      const a = e.creditShown > i ? 1 : 0;
      if (a) R.text(e.credits[i], 160, yy, { size: 9.2, color: i === e.credits.length - 1 ? '#ffe14a' : (isExtra ? '#f4eaff' : '#fff3d0'), align: 'center', weight: i === 0 ? 800 : 600 });
      yy += 15.3;
    }
    if (e.creditShown >= e.credits.length) {
      R.text(`당신의 LV : ${g.state.lv}   ·   모은 골드 : G ${g.state.gold}`, 160, 197, { size: 8.5, color: '#c9a06a', align: 'center' });
      if (!isExtra) R.text('👑 도전 단계 (EXTRA) 해금! 타이틀에서 도전하세요', 160, 209, { size: 8, color: '#e6d0ff', align: 'center', outline: '#1a1030' });
      if (isExtra) R.text(`최종 칭호 : ${CHAMPION_ENDING.badge}`, 160, 209, { size: 8.5, color: '#ffe14a', align: 'center', outline: '#2a1406' });
      if (Math.floor(t * 2.5) % 2 === 0) R.text('Z — 타이틀로', 160, 224, { size: 9.5, color: '#ffe14a', align: 'center' });
    } else {
      R.text('Z — 건너뛰기', 304, 224, { size: 8, color: '#9a865c', align: 'right' });
    }
  }
}

// ── 도전 단계 (EXTRA) 선택 화면 ──────────────────────────────────
export function renderExtraSelect(R, g) {
  const ctx = R.ctx;
  const t = g.time;
  R.begin();
  // 우주빛 배경 (보랏빛 그라데이션 + ∞ 무늬 + 입자)
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  grd.addColorStop(0, '#140a26');
  grd.addColorStop(0.55, '#231040');
  grd.addColorStop(1, '#0c0616');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(190,150,255,0.08)'; ctx.lineWidth = 1;
  for (let row = 0, y = 14; y < VH + 20; y += 30, row++) {
    for (let x = 16 + (row % 2) * 22; x < VW + 20; x += 44) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; const px0 = x + Math.cos(a) * 17, py0 = y + Math.sin(a) * 17; if (i === 0) ctx.moveTo(px0, py0); else ctx.lineTo(px0, py0); }
      ctx.closePath(); ctx.stroke();
    }
  }
  for (let i = 0; i < 26; i++) {
    const seed = (i + 5) * 47.3;
    const x = (seed * 5.3) % VW;
    const y = 240 - ((t * (7 + (i % 4) * 3) + seed * 2.9) % 260);
    const a = 0.22 + 0.35 * ((Math.sin(t * 2.2 + i) + 1) / 2);
    ctx.fillStyle = i % 2 ? `rgba(190,150,255,${a})` : `rgba(110,210,255,${a})`;
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  R.text('👑 도전 단계 (EXTRA) 👑', 160, 6, { size: 13, color: '#ffe14a', align: 'center', weight: 900, outline: '#2a1406', shadow: 'rgba(0,0,0,0.6)' });
  R.text('본편 엔딩을 클리어해 열린 최종 도전! 차례로 정복하세요', 160, 23, { size: 7.8, color: '#c9b4ff', align: 'center', outline: '#140a26' });

  const list = g.ui.extraList || [];
  const idx = g.ui.extraIdx || 0;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const sel = i === idx;
    const y = 35 + i * 47;
    const x = 16, w = 288, h = 42;
    const border = sel ? (it.unlocked ? it.color : '#6a6a80') : 'rgba(255,255,255,0.28)';
    R.box(x, y, w, h, { fill: sel ? 'rgba(40,22,72,0.92)' : 'rgba(16,10,30,0.86)', border, lw: sel ? 2.2 : 1.4 });
    if (sel) R.heart(x + 11, y + h / 2, '#ff2a3a', null, 1);
    // 미니 보스 스프라이트
    const spr = ['queen_bee', 'bee_god', 'infinity_bee'][i];
    ctx.save();
    if (!it.unlocked) ctx.globalAlpha = 0.35;
    drawEnemySprite(ctx, spr, x + 36, y + h / 2, 0.6, { t, happy: false, hurt: false, blink: (t % 3.2) < 0.12, talk: false });
    ctx.restore();
    R.text(it.title, x + 66, y + 6, { size: 10, color: it.unlocked ? (sel ? '#ffe14a' : '#fff') : '#6a6480', weight: 800, outline: '#000' });
    R.text(it.sub, x + 66, y + 20, { size: 7.8, color: it.unlocked ? '#c9b4ff' : '#5c5670', weight: 600 });
    // 상태 배지
    let badge, bc;
    if (it.cleared) { badge = '✓ 클리어'; bc = '#ffe14a'; }
    else if (it.unlocked) { badge = '도전 가능'; bc = '#9fe6a0'; }
    else { badge = '🔒 잠김'; bc = '#7a748f'; }
    R.text(badge, x + w - 10, y + 7, { size: 8.5, color: bc, align: 'right', outline: '#000' });
    if (!it.unlocked) R.text('이전 단계 클리어 시 해금', x + w - 10, y + 22, { size: 7, color: '#6a6480', align: 'right' });
    else if (it.cleared) R.text('다시 도전 OK', x + w - 10, y + 22, { size: 7, color: '#a8986a', align: 'right' });
  }

  // 안내
  R.text('Z: 도전   X: 돌아가기   (도전 전 HP 가득 회복 · 회복 아이템 없으면 기본 지급)', 160, 181, { size: 7.4, color: '#9a8fc0', align: 'center' });
  const cur = list[idx];
  if (cur) {
    const msg = cur.unlocked
      ? (cur.cleared ? `「${cur.name}」 다시 도전! 이전 단계도 자유롭게 도전할 수 있어요.` : `「${cur.name}」에게 도전합니다!`)
      : '🔒 이전 단계를 먼저 클리어하면 열려요.';
    R.box(36, 190, 248, 17, { fill: 'rgba(20,12,40,0.9)', border: cur.unlocked ? cur.color : '#55506a', lw: 1.2 });
    R.text(msg, 160, 194, { size: 8, color: cur.unlocked ? '#ffe9a8' : '#8a84a0', align: 'center' });
  }
  // 진행도 (클리어한 단계 수)
  const done = list.filter((it) => it.cleared).length;
  R.text(`도전 진행도 ${done} / ${list.length}`, 160, 211, { size: 7.8, color: '#c9b4ff', align: 'center' });
  if (done >= list.length) R.text('🏆 완전 정복!', 160, 221, { size: 8.5, color: '#ffe14a', align: 'center', outline: '#2a1406' });

  // 토스트 (클리어 알림)
  if (g.toastMsg) {
    const a = Math.max(0, Math.min(1, g.toastMsg.t / 0.4));
    const tw = R.measure(g.toastMsg.text, 9) + 20;
    R.box(160 - tw / 2, 44, tw, 18, { fill: 'rgba(20,14,4,0.95)', border: '#ffe14a', lw: 1.3 });
    R.text(g.toastMsg.text, 160, 48, { size: 9, color: '#ffe9a8', align: 'center', alpha: a });
  }
}

// ── 캐릭터 선택 화면 (플레이어 자신의 캐릭터 5종) ────────────────────
export function renderCharSelect(R, g) {
  const ctx = R.ctx;
  const t = g.time;
  R.begin();
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  grd.addColorStop(0, '#141026'); grd.addColorStop(0.55, '#221a3c'); grd.addColorStop(1, '#0c0818');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 22; i++) {
    const seed = (i + 5) * 47.3;
    const x = (seed * 5.3) % VW;
    const y = 240 - ((t * (7 + (i % 4) * 3) + seed * 2.9) % 260);
    const a = 0.22 + 0.35 * ((Math.sin(t * 2.2 + i) + 1) / 2);
    ctx.fillStyle = i % 2 ? `rgba(190,150,255,${a})` : `rgba(110,210,255,${a})`;
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  const idx = g.ui.charIdx || 0;
  const ch = CHARACTERS[idx];
  R.text('🎭 캐릭터 선택', 160, 6, { size: 13, color: '#ffe14a', align: 'center', weight: 900, outline: '#1a1030', shadow: 'rgba(0,0,0,0.6)' });
  R.text('◀ ▶ (또는 ▲▼) 로 고르고  Z 로 결정', 160, 22, { size: 7.4, color: '#c9b4ff', align: 'center' });

  // 큰 미리보기 카드
  const bx = 14, by = 32, bw = 292, bh = 132;
  R.box(bx, by, bw, bh, { fill: 'rgba(18,12,34,0.92)', border: ch.heart, lw: 2 });
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(bx + 4, by + 4, 102, bh - 8);
  const bob = Math.abs(Math.sin(t * 2.6)) * 3;
  const frame = Math.floor(t * 4.5) % 4;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(bx + 55, by + 108, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
  drawHeroSprite(ctx, ch.id, bx + 55, by + 104 - bob, 'down', frame, t, 2.5);
  R.heart(bx + 90, by + 20, ch.heart, ch.heartOutline, 1.5);

  // 오른쪽 정보
  const tx = bx + 114;
  R.text(ch.name, tx, by + 7, { size: 12, color: '#fff', weight: 800, outline: '#000' });
  const tagW = R.measure(ch.tag, 8) + 12;
  R.box(tx, by + 24, tagW, 13, { fill: 'rgba(0,0,0,0.5)', border: ch.heart, lw: 1 });
  R.text(ch.tag, tx + 6, by + 27, { size: 8, color: ch.heart, weight: 800 });
  const fit = R.wrapText(ch.desc, bw - 126, 7.8);
  fit.slice(0, 3).forEach((ln, i) => R.text(ln, tx, by + 42 + i * 10.5, { size: 7.8, color: '#d8d0ea', weight: 600 }));
  R.text(`▶ ${ch.stats}`, tx, by + 75, { size: 8.5, color: '#ffe14a', weight: 800 });
  R.text('마음의 하트 색', tx, by + 89, { size: 7.4, color: '#9a8fc0' });
  R.heart(tx + 66, by + 92, ch.heart, ch.heartOutline, 1.2);
  const st1 = statsForChar(ch.id, 1);
  R.text(`LV1 기준: HP ${st1.maxHp} · ATK ${st1.atk} · DEF ${st1.def}`, tx, by + 103, { size: 7.4, color: '#a898c8' });
  R.text(`속도 ×${ch.mods.speed.toFixed(2)} · 무적 ${(1.0 * ch.mods.invuln).toFixed(1)}초 · 회복 ×${ch.mods.heal.toFixed(1)}`, tx, by + 114, { size: 7.2, color: '#8f86b8' });

  // 하단: 5종 슬롯
  const n = CHARACTERS.length;
  const slotW = 56, gap = 4;
  const startX = Math.round((VW - (n * slotW + (n - 1) * gap)) / 2);
  for (let i = 0; i < n; i++) {
    const c = CHARACTERS[i];
    const x = startX + i * (slotW + gap), y = 170, h = 44;
    const sel = i === idx;
    R.box(x, y, slotW, h, { fill: sel ? 'rgba(45,30,80,0.95)' : 'rgba(14,10,28,0.9)', border: sel ? c.heart : 'rgba(255,255,255,0.25)', lw: sel ? 2.2 : 1.2 });
    drawHeroSprite(ctx, c.id, x + slotW / 2, y + 30, 'down', sel ? frame : 0, t, 1.15);
    R.text(c.short, x + slotW / 2, y + 32, { size: 6.6, color: sel ? c.heart : '#c8c0dc', align: 'center', weight: 700, outline: '#000' });
  }
  R.text(`Z: 결정   X: 돌아가기   (${idx + 1}/${n})`, 160, 223, { size: 8, color: '#9a8fc0', align: 'center' });
}
