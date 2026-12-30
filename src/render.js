// Bee-tale 렌더러 — 오버월드 타일/오브젝트, 전투 화면, UI, 텍스트
import { VW, VH, TILE, BOX, CMD_Y, CMD_H, ITEMS, PLAYER_NAME, ROUTE_LABEL } from './config.js?v=1';
import { tileAt, mapWidth } from './maps.js?v=1';
import { hash2 } from './world.js?v=1';
import { parseRich } from './text.js?v=1';
import {
  drawEnemySprite, drawOverworldChar, drawSaveFlower, drawSign, drawStatue,
} from './sprites.js?v=1';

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
const THEME_BG = { flower: '#0c1408', honey: '#120c05', village: '#140d06', vigil: '#08070c', throne: '#120a04' };

function drawTile(ctx, zone, ch, tx, ty, t) {
  const x = tx * TILE, y = ty * TILE;
  const theme = zone.theme;
  const h = hash2(tx, ty, 7);
  const chk = (tx + ty) % 2 === 0;
  const above = tileAt(zone, tx, ty - 1);

  if (theme === 'flower') {
    if (ch === '#') {
      ctx.fillStyle = '#1f4a24'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#2c6a30'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#3a8238'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#17381b'; ctx.fillRect(x + ((h * 12) | 0), y + 9, 4, 3);
      ctx.fillStyle = '#5aa348'; ctx.fillRect(x + 2 + ((h * 8) | 0), y + 5, 2, 2);
      return;
    }
    if (ch === '~') {
      drawHoneyPool(ctx, x, y, t, tx, ty, false);
      return;
    }
    if (ch === 'T') {
      ctx.fillStyle = '#6a8f3a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3d6a2a'; ctx.beginPath(); ctx.arc(x + 8, y + 8, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a8f38'; ctx.beginPath(); ctx.arc(x + 7, y + 6, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a4a1c'; ctx.fillRect(x + 7, y + 12, 2, 4);
      return;
    }
    // 바닥
    ctx.fillStyle = chk ? '#6fb244' : '#65a63c';
    ctx.fillRect(x, y, 16, 16);
    if (ch === ',') {
      // 황금 꽃 / 풀 / 흰 꽃
      if (h < 0.55) {
        const ox = 3 + ((h * 100) % 8) | 0, oy = 3 + ((h * 731) % 8) | 0;
        ctx.fillStyle = '#3f8a32'; ctx.fillRect(x + ox + 2, y + oy + 3, 1, 4);
        ctx.fillStyle = '#ffd83a'; ctx.fillRect(x + ox, y + oy, 5, 2); ctx.fillRect(x + ox + 1, y + oy - 1, 3, 4);
        ctx.fillStyle = '#ff9d2e'; ctx.fillRect(x + ox + 2, y + oy + 1, 1, 1);
      } else if (h < 0.82) {
        const ox = 2 + ((h * 1000) % 11) | 0, oy = 4 + ((h * 533) % 8) | 0;
        ctx.fillStyle = '#4c9338'; ctx.fillRect(x + ox, y + oy, 1, 3); ctx.fillRect(x + ox + 3, y + oy + 1, 1, 3); ctx.fillRect(x + ox + 1, y + oy + 2, 2, 1);
      } else {
        const ox = 3 + ((h * 1000) % 9) | 0, oy = 3 + ((h * 377) % 8) | 0;
        ctx.fillStyle = '#3f8a32'; ctx.fillRect(x + ox + 2, y + oy + 3, 1, 3);
        ctx.fillStyle = '#fffbe6'; ctx.fillRect(x + ox + 1, y + oy, 3, 3); ctx.fillStyle = '#ffd83a'; ctx.fillRect(x + ox + 2, y + oy + 1, 1, 1);
      }
    } else if (ch === '*') {
      ctx.fillStyle = 'rgba(40,90,30,0.25)'; ctx.fillRect(x + 2, y + 5, 3, 6); ctx.fillRect(x + 9, y + 3, 2, 7);
    } else {
      // 은은한 풀결
      if (h < 0.25) { ctx.fillStyle = '#5c9c36'; ctx.fillRect(x + ((h * 1000) % 12) | 0, y + ((h * 331) % 12) | 0, 3, 1); }
    }
    return;
  }

  if (theme === 'honey') {
    if (ch === '#') {
      ctx.fillStyle = '#3b2410'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#6a4520'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#8a5c28'; ctx.fillRect(x + ((h * 10) | 0), y + 1, 3, 2);
      ctx.fillStyle = '#2a180a'; ctx.fillRect(x + ((h * 11) | 0), y + 9, 4, 3);
      ctx.fillStyle = '#ffb020'; ctx.fillRect(x + 7, y + 6, 2, 2);
      return;
    }
    if (ch === '~') { drawHoneyPool(ctx, x, y, t, tx, ty, true); return; }
    if (ch === 'T') {
      ctx.fillStyle = chk ? '#c88a2a' : '#bd7f22'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#5a3410'; ctx.fillRect(x + 2, y, 12, 16);
      ctx.fillStyle = '#8a5a1e'; ctx.fillRect(x + 4, y, 8, 16);
      ctx.fillStyle = '#c98a2a'; ctx.fillRect(x + 4, y + 2, 8, 2); ctx.fillRect(x + 4, y + 12, 8, 2);
      ctx.fillStyle = '#ffb020'; ctx.fillRect(x + 5, y + 6, 6, 4);
      return;
    }
    ctx.fillStyle = chk ? '#c88a2a' : '#bd7f22';
    ctx.fillRect(x, y, 16, 16);
    if (ch === '*') {
      ctx.fillStyle = '#a9621c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#8f4f14'; ctx.fillRect(x + ((h * 9) | 0), y + 3, 2, 7); ctx.fillRect(x + 9, y + 7, 3, 5);
      ctx.fillStyle = '#e09a2c'; ctx.fillRect(x + 3, y + 10, 3, 2);
    } else {
      // 벌집 타일 결
      ctx.fillStyle = 'rgba(120,70,10,0.35)';
      ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      if (h < 0.2) { ctx.fillStyle = '#dba040'; ctx.fillRect(x + 4, y + 4, 3, 2); }
    }
    return;
  }

  if (theme === 'village') {
    if (ch === '#') {
      ctx.fillStyle = '#472c12'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#7a4e20'; ctx.fillRect(x, y, 16, 4);
      ctx.fillStyle = '#2f1c0a'; ctx.fillRect(x + ((h * 11) | 0), y + 9, 4, 3);
      return;
    }
    if (ch === 'H') {
      ctx.fillStyle = '#e0a020'; ctx.fillRect(x, y, 16, 16);
      // 육각 창
      if (chk) {
        ctx.fillStyle = '#7a4a12'; ctx.fillRect(x + 4, y + 4, 8, 8);
        ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + 5, y + 5, 6, 6);
        ctx.fillStyle = '#7a4a12'; ctx.fillRect(x + 7, y + 5, 2, 6); ctx.fillRect(x + 5, y + 7, 6, 2);
      } else {
        ctx.fillStyle = '#d09018'; ctx.fillRect(x + 2, y + 2, 12, 1); ctx.fillRect(x + 2, y + 9, 12, 1);
      }
      if (above !== 'H') {
        // 지붕
        ctx.fillStyle = '#a85c14'; ctx.fillRect(x, y, 16, 10);
        ctx.fillStyle = '#7a3e0c'; ctx.fillRect(x, y + 8, 16, 3);
        ctx.fillStyle = '#d07a2a'; ctx.fillRect(x + ((h * 10) | 0), y + 2, 3, 4);
      } else if (tileAt(zone, tx, ty + 1) !== 'H') {
        ctx.fillStyle = '#8a4c10'; ctx.fillRect(x, y + 13, 16, 3);
      }
      return;
    }
    if (ch === '~') { drawHoneyPool(ctx, x, y, t, tx, ty, true); return; }
    if (ch === 'T') {
      ctx.fillStyle = chk ? '#d6a04a' : '#c99440'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#6a3e14'; ctx.fillRect(x + 4, y, 8, 16);
      ctx.fillStyle = '#a86a22'; ctx.fillRect(x + 5, y, 6, 16);
      return;
    }
    ctx.fillStyle = chk ? '#d6a04a' : '#c99440';
    ctx.fillRect(x, y, 16, 16);
    if (ch === ',') {
      ctx.fillStyle = '#7fbf4a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#6aa93c'; ctx.fillRect(x, y + 15, 16, 1);
      if (h < 0.5) {
        const ox = 3 + ((h * 100) % 8) | 0, oy = 3 + ((h * 731) % 8) | 0;
        ctx.fillStyle = '#ffd83a'; ctx.fillRect(x + ox, y + oy, 4, 4); ctx.fillStyle = '#ff8a5a'; ctx.fillRect(x + ox + 1, y + oy + 1, 2, 2);
      } else if (h < 0.75) {
        const ox = 4 + ((h * 1000) % 8) | 0, oy = 4 + ((h * 533) % 7) | 0;
        ctx.fillStyle = '#4b8a34'; ctx.fillRect(x + ox, y + oy, 1, 4); ctx.fillRect(x + ox + 2, y + oy + 1, 1, 3);
      }
    } else if (h < 0.14) {
      ctx.fillStyle = '#c0863a'; ctx.fillRect(x + ((h * 1000) % 11) | 0, y + ((h * 331) % 11) | 0, 4, 2);
    }
    return;
  }

  if (theme === 'vigil') {
    if (ch === '#') {
      ctx.fillStyle = '#14131c'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#3a3550'; ctx.fillRect(x, y, 16, 3);
      ctx.fillStyle = '#242233'; ctx.fillRect(x + ((h * 10) | 0), y + 8, 4, 3);
      // 벽 등
      if (tx % 4 === 2 && ty % 5 === 1) {
        ctx.fillStyle = '#ffb020'; ctx.fillRect(x + 6, y + 5, 4, 4);
        ctx.fillStyle = 'rgba(255,190,60,0.18)'; ctx.fillRect(x, y, 16, 16);
      }
      return;
    }
    if (ch === '~') { drawHoneyPool(ctx, x, y, t, tx, ty, false); return; }
    if (ch === 'T') {
      ctx.fillStyle = chk ? '#2e2d40' : '#29283a'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#191826'; ctx.fillRect(x + 3, y, 10, 16);
      ctx.fillStyle = '#37354e'; ctx.fillRect(x + 5, y, 4, 16);
      ctx.fillStyle = '#ffb020'; ctx.fillRect(x + 6, y + 3, 4, 5);
      ctx.fillStyle = 'rgba(255,190,60,0.25)'; ctx.fillRect(x + 7, y + 8, 2, 3);
      return;
    }
    ctx.fillStyle = chk ? '#2e2d40' : '#29283a';
    ctx.fillRect(x, y, 16, 16);
    if (ch === '*') {
      ctx.fillStyle = '#3c2a40'; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#56304a'; ctx.fillRect(x + ((h * 9) | 0), y + 4, 2, 7); ctx.fillRect(x + 8, y + 8, 3, 5);
      ctx.fillStyle = '#7a3a4a'; ctx.fillRect(x + 3, y + 11, 3, 2);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      if (h < 0.16) { ctx.fillStyle = '#3b3952'; ctx.fillRect(x + 4, y + 4, 3, 2); }
    }
    return;
  }

  // throne
  if (ch === '#') {
    ctx.fillStyle = '#2b1410'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(x, y, 16, 2);
    ctx.fillStyle = '#5a2a1a'; ctx.fillRect(x + ((h * 10) | 0), y + 8, 4, 4);
    return;
  }
  if (ch === '~') { drawHoneyPool(ctx, x, y, t, tx, ty, true); return; }
  if (ch === 'T') {
    ctx.fillStyle = '#b8862a'; ctx.fillRect(x + 2, y, 12, 16);
    ctx.fillStyle = '#e8b83a'; ctx.fillRect(x + 4, y, 4, 16);
    ctx.fillStyle = '#7a5a16'; ctx.fillRect(x + 2, y + 2, 12, 2); ctx.fillRect(x + 2, y + 12, 12, 2);
    return;
  }
  ctx.fillStyle = chk ? '#f0c246' : '#dba832';
  ctx.fillRect(x, y, 16, 16);
  if (tx === 9 || tx === 10) {
    ctx.fillStyle = chk ? '#a4262c' : '#951f25'; ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(tx === 9 ? x : x + 15, y, 1, 16);
  } else {
    ctx.fillStyle = 'rgba(150,90,10,0.35)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
  }
}

function drawHoneyPool(ctx, x, y, t, tx, ty, bright) {
  const shim = Math.sin(t * 2.2 + tx * 0.9 + ty * 0.6);
  const above = null;
  ctx.fillStyle = bright ? '#c97a14' : '#b06410';
  ctx.fillRect(x, y, 16, 16);
  ctx.fillStyle = bright ? '#ffb020' : '#e89a1e';
  ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.fillStyle = 'rgba(255,230,150,0.55)';
  const ox = 3 + Math.round(Math.sin(t * 1.6 + tx + ty * 1.3) * 3);
  ctx.fillRect(x + ox, y + 4 + (ty % 2) * 5, 4, 1);
  ctx.fillStyle = 'rgba(255,255,220,0.7)';
  if (shim > 0.4) ctx.fillRect(x + 11 - ox / 2, y + 10, 2, 2);
  if (shim < -0.5) ctx.fillRect(x + 5, y + 12, 2, 1);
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
  items.sort((a, b) => a.y - b.y);

  for (const it of items) {
    if (it.player) {
      const pl = g.player;
      drawOverworldChar(ctx, 'player', pl.x, pl.y, pl.dir, pl.frame, t);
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
        // 장돌 상회 간판 & 꿀단지
        pxRect(ctx, o.x + 12, o.y - 14, 8, 10, '#b5742a'); pxRect(ctx, o.x + 13, o.y - 16, 6, 3, '#ffb020'); pxRect(ctx, o.x + 12, o.y - 15, 8, 1, '#7a4a1a');
        R_Label(ctx, '꿀가게', o.x, o.y - 30, '#ffe14a');
      } else if (o.id === 'monggeul') {
        R_Label(ctx, '꿀탕', o.x, o.y - 30, '#ffc0d0');
      }
    } else if (o.type === 'save') drawSaveFlower(ctx, o.x, o.y, t);
    else if (o.type === 'sign') drawSign(ctx, o.x, o.y);
    else if (o.type === 'statue') drawStatue(ctx, o.x, o.y, t);
  }

  // 출구 화살표
  for (const o of zone.objects) {
    if (o.type !== 'exit') continue;
    const left = o.x <= 4;
    const ax = left ? 12 : mapWidth(zone) - 16;
    const ay = o.y + 2;
    const bob = Math.round(Math.sin(t * 4) * 1.5);
    ctx.fillStyle = '#ffe14a';
    if (left) { ctx.fillRect(ax - 3 - bob, ay + 2, 8, 2); ctx.fillRect(ax - 4 - bob, ay + 4, 2, 2); ctx.fillRect(ax - 3 - bob, ay + 3, 2, 4); }
    else { ctx.fillRect(ax + 3 + bob, ay + 2, 8, 2); ctx.fillRect(ax + 10 + bob, ay + 4, 2, 2); ctx.fillRect(ax + 9 + bob, ay + 3, 2, 4); }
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

  // 적 스프라이트 (Bee 는 키가 커서 살짝 작게·아래로)
  const SPR = { bee_final: { s: 1.8, cy: 57 } };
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
    if (sel) R.heart(x + 9, y + h / 2, '#ff2a3a', null, 1);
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
    // 오른쪽: 목록 박스
    const sx = BOX.x + BOX.w - 140, sy = BOX.y, sw = 140, sh = BOX.h;
    R.box(sx, sy, sw, sh, { fill: '#000', border: '#fff', lw: 2 });
    const n = b.subList.length;
    const rowH = Math.min(15, (sh - 12) / Math.max(1, n));
    const startY = sy + 7;
    for (let i = 0; i < n; i++) {
      const item = b.subList[i];
      const sel = i === b.subIdx;
      let col = '#fff';
      if (item.disabled) col = '#6a6a6a';
      else if (b.subKind === 'mercy' && item.id === 'spare') col = '#ffe14a';
      if (sel && !item.disabled) col = '#ffe14a';
      const yy = startY + i * rowH;
      if (sel) R.heart(sx + 12, yy + rowH / 2 - 1, '#ff2a3a', null, 1);
      R.text(item.name, sx + 21, yy + 1, { size: 9, color: col, weight: sel ? 800 : 700 });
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

function drawHeart(R, x, y, invuln, hitFlash, time) {
  const blink = invuln > 0 && Math.floor(invuln * 16) % 2 === 0;
  if (blink) return;
  R.heart(x, y, hitFlash > 0 ? '#ffffff' : '#ff2a3a', '#7a0f1a', 1.15);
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
  drawHeart(R, d.x, d.y, d.invuln, d.hitFlash, g.time);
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
  // 배경 그라데이션
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  grd.addColorStop(0, '#1a1006');
  grd.addColorStop(0.55, '#2b1a08');
  grd.addColorStop(1, '#120b04');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, VW, VH);
  // 육각 무늬
  ctx.strokeStyle = 'rgba(255,190,60,0.08)'; ctx.lineWidth = 1;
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
    ctx.fillStyle = `rgba(255,215,90,${a})`;
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  // 마스코트 꿀벌
  const bob = Math.sin(t * 2.2) * 3;
  drawEnemySprite(ctx, 'bee_final', 160, 50 + bob, 1.9, { t, happy: true, hurt: false, blink: (t % 3.4) < 0.12, talk: false });
  // 타이틀 로고
  R.text('BEE-TALE', 160, 100, { size: 40, color: '#ffd24a', align: 'center', weight: 900, outline: '#4a2604', shadow: 'rgba(0,0,0,0.6)' });
  R.text('💛 황금 꽃밭의 이야기 💛', 160, 144, { size: 10.5, color: '#ffe9a8', align: 'center', outline: '#2a1606' });

  // 메뉴
  const items = g.ui.titleItems;
  const baseY = 170;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const sel = i === g.ui.titleIdx;
    const y = baseY + i * 20;
    let col = it.disabled ? '#6a5a40' : (sel ? '#ffe14a' : '#fff');
    if (sel && !it.disabled) {
      R.fill('rgba(255,210,74,0.10)', 92, y - 3, 136, 18);
      R.strokeBox(92, y - 3, 136, 18, '#ffe14a', 1.2);
      R.heart(103, y + 6, '#ff2a3a', null, 1);
    }
    R.text(it.label, 160 + (sel && !it.disabled ? 5 : 0), y, { size: 11, color: col, align: 'center', weight: 800, outline: '#000' });
    if (it.sub) R.text(it.sub, 160, y + 12, { size: 7.5, color: '#b9a37a', align: 'center' });
  }
  R.text('방향키/Z 또는 화면 버튼 · X: 취소', 160, 228, { size: 7.5, color: '#9a865c', align: 'center' });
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
  R.text('🐝 장돌 상회 — 꿀가게', bx + 12, by + 9, { size: 11, color: '#ffe14a' });
  R.text(`소지금 G ${g.state.gold}`, bx + bw - 12, by + 11, { size: 9.5, color: '#fff', align: 'right' });
  R.fill('#3a2a10', bx + 8, by + 26, bw - 16, 1);
  const rowH = 28;
  for (let i = 0; i < ui.stock.length; i++) {
    const id = ui.stock[i];
    const it = ITEMS[id];
    const y = by + 32 + i * rowH;
    const sel = i === ui.idx;
    const owned = g.state.items[id] || 0;
    const canAfford = g.state.gold >= it.price && owned < 8;
    if (sel) {
      R.fill('rgba(255,210,74,0.12)', bx + 6, y, bw - 12, rowH - 3);
      R.strokeBox(bx + 6, y, bw - 12, rowH - 3, '#ffe14a', 1.2);
      R.heart(bx + 17, y + 12, '#ff2a3a', null, 1);
    }
    R.text(it.name, bx + 28, y + 3, { size: 10, color: sel ? '#ffe14a' : (canAfford ? '#fff' : '#8a7a5a') });
    R.text(it.desc, bx + 28, y + 14, { size: 7.5, color: '#a8987a', weight: 600 });
    R.text(`${it.price} G`, bx + bw - 14, y + 4, { size: 9.5, color: canAfford ? '#ffe14a' : '#a0564a', align: 'right' });
    R.text(`보유 ${owned}`, bx + bw - 14, y + 15, { size: 7, color: owned >= 8 ? '#ff8a6a' : '#8a7a5a', align: 'right' });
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
  const bx = 60, by = 26, bw = 200, bh = 188;
  R.box(bx, by, bw, bh, { fill: '#120c05', border: '#ffe14a', lw: 2 });
  R.text('🌸 메뉴', bx + 12, by + 9, { size: 11, color: '#ffe14a' });
  // 상태
  const st = g.state;
  const info = ui.info;
  let yy = by + 28;
  for (const ln of info) { R.text(ln, bx + 12, yy, { size: 8, color: '#c9b48a' }); yy += 11; }
  yy += 4;
  R.fill('#3a2a10', bx + 8, yy, bw - 16, 1);
  yy += 8;
  for (let i = 0; i < ui.items.length; i++) {
    const it = ui.items[i];
    const sel = i === ui.idx;
    if (sel) { R.fill('rgba(255,210,74,0.12)', bx + 6, yy - 2, bw - 12, 17); R.strokeBox(bx + 6, yy - 2, bw - 12, 17, '#ffe14a', 1.2); R.heart(bx + 17, yy + 6, '#ff2a3a', null, 1); }
    R.text(it, bx + 28, yy, { size: 9.5, color: sel ? '#ffe14a' : '#fff' });
    yy += 19;
  }
  R.text('Z 확인 · X 닫기', bx + bw / 2, by + bh - 16, { size: 7.5, color: '#9a865c', align: 'center' });
}

// ── 게임 오버 ─────────────────────────────────────────────────
export function renderGameOver(R, g) {
  R.begin();
  R.fill('#000');
  const t = g.time;
  // 부서진 하트
  const broken = g.gameover && g.gameover.t > 0.3;
  if (!broken) R.heart(160, 88, '#ff2a3a', '#7a0f1a', 2.4);
  else {
    R.heart(152, 92, '#ff2a3a', '#7a0f1a', 1.6);
    R.heart(168, 92, '#ff2a3a', '#7a0f1a', 1.6);
  }
  R.text('당신은 쓰러졌습니다…', 160, 118, { size: 13, color: '#ff6a5a', align: 'center', outline: '#2a0000' });
  R.text('꿀은 아직 따뜻합니다. 다시 일어나요.', 160, 137, { size: 9, color: '#c9a06a', align: 'center' });
  if (g.gameover && g.gameover.t > 0.8) {
    const items = ['마지막 황금 꽃에서 다시 도전', '타이틀로'];
    for (let i = 0; i < items.length; i++) {
      const sel = i === g.ui.gameoverIdx;
      const y = 164 + i * 20;
      if (sel) { R.strokeBox(54, y - 3, 212, 18, '#ffe14a', 1.2); R.heart(68, y + 6, '#ff2a3a', null, 1); }
      R.text(items[i], 167 + (sel ? 3 : 0), y, { size: 9.5, color: sel ? '#ffe14a' : '#fff', align: 'center' });
    }
  }
}

// ── 엔딩 ──────────────────────────────────────────────────────
export function renderEnding(R, g) {
  const ctx = R.ctx;
  const e = g.ending;
  const t = g.time;
  R.begin();
  // 하늘 그라데이션
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  if (e.type === 'pacifist') {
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
    const a = (e.type === 'pacifist' ? 0.5 : 0.18) * (0.5 + 0.5 * Math.sin(t * 2 + i));
    ctx.fillStyle = e.type === 'pacifist' ? `rgba(255,220,100,${a})` : `rgba(170,170,200,${a})`;
    ctx.fillRect(x | 0, y | 0, 2, 2);
  }
  if (e.phase === 'lines') {
    R.text(e.title, 160, 30, { size: 13, color: e.type === 'pacifist' ? '#ffe14a' : '#b9b9d0', align: 'center', outline: '#000' });
    // 마지막 몇 줄만 보이도록 순차 표시
    let yy = 62;
    for (let i = 0; i <= e.idx && i < e.lines.length; i++) {
      const full = e.lines[i];
      const isCur = i === e.idx;
      const shown = isCur ? full.slice(0, Math.floor(e.shown)) : full;
      const alpha = isCur ? 1 : Math.max(0.3, 0.9 - (e.idx - i) * 0.18);
      for (const part of shown.split('\n')) {
        R.text(part, 160, yy, { size: 10, color: e.type === 'pacifist' ? '#fff3d0' : '#d0d0e0', align: 'center', alpha, weight: 600 });
        yy += 16;
      }
      yy += 7;
    }
    if (e.done && Math.floor(t * 2.5) % 2 === 0) R.text('▼  Z', 300, 222, { size: 9, color: '#ffe14a', align: 'right' });
    if (e.type === 'pacifist') {
      const bob = Math.sin(t * 2.4) * 2;
      drawEnemySprite(ctx, 'bee_final', 46, 202 + bob, 1.25, { t, happy: true, hurt: false, blink: (t % 3) < 0.1, talk: false });
    }
  } else if (e.phase === 'credits') {
    R.text(e.credits[0] || '🐝 BEE-TALE 💛', 160, 26, { size: 15, color: '#ffd24a', align: 'center', outline: '#3a1e04' });
    R.text('— 만든 이 —', 160, 52, { size: 9, color: '#c9a06a', align: 'center' });
    let yy = 68;
    for (let i = 1; i < e.credits.length; i++) {
      const a = e.creditShown > i ? 1 : 0;
      if (a) R.text(e.credits[i], 160, yy, { size: 9.5, color: i === e.credits.length - 1 ? '#ffe14a' : '#fff3d0', align: 'center', weight: i === 0 ? 800 : 600 });
      yy += 17;
    }
    if (e.creditShown >= e.credits.length) {
      R.text(`당신의 LV : ${g.state.lv}   ·   모은 골드 : G ${g.state.gold}`, 160, 198, { size: 9, color: '#c9a06a', align: 'center' });
      if (Math.floor(t * 2.5) % 2 === 0) R.text('Z — 타이틀로', 160, 220, { size: 9.5, color: '#ffe14a', align: 'center' });
    } else {
      R.text('Z — 건너뛰기', 304, 224, { size: 8, color: '#9a865c', align: 'right' });
    }
  }
}
