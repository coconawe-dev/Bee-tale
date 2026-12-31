// Bee-tale 메인 게임 루프 — 오버월드/대화/상점/메뉴/전투/엔딩/입력/레이아웃
import { VW, VH, TILE, PLAYER_SPEED, ITEMS, ITEM_MAX, SHOP_STOCK, ENC_MIN_DIST, ENC_STEP, SAVE_KEY, ROUTE_LABEL, EXTRA_STAGES, EXTRA_UNLOCK_FLAG, EXTRA_CHAMPION_FLAG, CHARACTERS, CHARACTER_IDS, CHARACTER_KEY, charFor, charIndexOf, statsForChar, statsForLv, ROAMER_COUNTS, ENEMIES } from './config.js?v=4';
import { ZONES, mapWidth, mapHeight, tileAt } from './maps.js?v=4';
import {
  NPCS, OPENING_LINES, OPENING_TEXT, ENDINGS, CREDITS, DEFENDER_INTRO_LINES, BEE_INTRO_LINES,
  BEE_SPARE_TEXT, USER_INTRO_LINES, USER_KILL_TEXT, ROUTE_LOCKED, DEFENDER_AFTER,
  CHAMPION_ENDING, EXTRA_CLEAR_LINES, EXTRA_UNLOCK_NOTICE, resolveRoute,
} from './story.js?v=4';
import { stripRich } from './text.js?v=4';
import {
  defaultSave, loadFromStorage, saveToStorage, hasSave, saveSummary,
  isExtraUnlocked, extraStageUnlocked, extraStageCleared, extraProgressOf,
} from './save.js?v=4';
import { createTouchGuard } from './touchguard.js?v=4';
import {
  moveWithCollision, clampCamera, checkExit, checkTrigger, pickInteractable,
  createEncounterMeter, stepEncounterMeter, tileUnder, pickEncounter,
} from './world.js?v=4';
import * as B from './battle.js?v=4';
import { AudioEngine } from './audio.js?v=4';
import {
  Renderer, renderOverworld, renderBattle, renderTitle, renderIntro, renderShop,
  renderPauseMenu, renderGameOver, renderEnding, renderExtraSelect, renderCharSelect,
} from './render.js?v=4';

const NPC_PITCH = { arom: 2, jangdol: -1, monggeul: 1, kongi: 3, wing: 2, guard: -2 };
const DIR_VEC = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

function safeStorage() {
  try { return window.localStorage; } catch { return null; }
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.audio = new AudioEngine();
    this.time = 0;
    this.mode = 'boot';
    this.state = null;
    this.zone = null;
    this.player = { x: 104, y: 123, dir: 'down', frame: 0, animT: 0, moving: false };
    this.cam = { x: 0, y: 0 };
    this.dialogue = null;
    this.battle = null;
    this.ending = null;
    this.gameover = null;
    this.encFx = null;
    this.encMeter = createEncounterMeter();
    // ?v=4 맵 위를 돌아다니는 몬스터 심볼들 (안전 구역인 고요한 지하 마을은 0마리)
    this.roamers = [];
    this.roamT = 9;
    this.zoneBannerT = 0;
    this.toastMsg = null;
    this.timers = [];
    this.ui = {
      titleItems: [], titleIdx: 0, titleBadge: null, shop: null, menu: null, gameoverIdx: 0,
      extraIdx: 0, extraList: [], charIdx: 0, charFrom: 'title',
    };
    this.extraFrom = 'title';   // 도전 단계 선택 화면으로 어디서 들어왔는지 ('title' | 'overworld')
    this.extraReturn = null;
    // 가상 아날로그 조이스틱 상태 (dx·dy: -1..1, 베이스 반지름 기준)
    this.joy = { active: false, pointerId: null, dx: 0, dy: 0, cx: 0, cy: 0, radius: 46, menuDir: null, repeatT: 0 };
    this._soundUiT = 0;
    this.input = {
      held: { left: false, right: false, up: false, down: false },
      edges: [],
    };
    this.battleShown = 0; this.battleT = 0; this.blipAcc = 0;
    this.enemyTalkT = 0; this.enemyHurtT = 0; this.battleBubbleT = 0; this.shakeT = 0;
    this.lastSavedAt = 0; this.saveCount = 0;
    this.wakeT = 0;
    this.frames = 0;
    this._last = 0;
    this._running = false;
    this._acc = 0;
  }

  // ── 초기화 ───────────────────────────────────────────────
  init() {
    this.setupTouchDetection();
    this.layout();
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('orientationchange', () => setTimeout(() => this.layout(), 120));
    this.setupKeyboard();
    this.setupTouchButtons();
    this.setupJoystick();
    this.setupSoundButton();
    // 투터치 줌 방지 (핀치·더블탭·제스처)
    this.touchGuard = createTouchGuard();
    this.touchGuard.install(document, window);
    // 소리 상태 UI ↔ AudioEngine 연동 + 첫 제스처 언락 (iOS/iPadOS Safari 포함)
    this.audio.onStateChange = () => this.refreshSoundButton();
    this.audio.armUnlock(window);
    this.refreshSoundButton();
    this.goTitle();
  }

  // ── 소리 상태 버튼 (상단 우측, 🔊 재생 가능 / 🔇 꺼짐 / 🔈 잠금 대기) ──
  setupSoundButton() {
    const btn = document.getElementById('btn-sound');
    if (!btn) return;
    const onTap = (e) => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      this.audio.unlock();
      this.audio.userToggleSound();
      this.refreshSoundButton();
      if (this.ui.menu) this.refreshMenu();
      if (this.ui.shop) this.ui.shop.msg = this.audio.muted ? '🔇 음소거됨' : '🔊 소리 켜짐';
    };
    btn.addEventListener('pointerdown', onTap);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  refreshSoundButton() {
    const btn = document.getElementById('btn-sound');
    if (!btn) return;
    const st = this.audio.status();
    const icon = st === 'playing' ? '🔊' : st === 'muted' ? '🔇' : '🔈';
    const label = st === 'playing' ? '소리 켜짐 — 누르면 음소거' : st === 'muted' ? '소리 꺼짐 — 누르면 켜기' : '소리 잠금 — 누르면 켜기';
    if (btn.textContent !== icon) btn.textContent = icon;
    if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
    if (btn.title !== label) btn.title = label;
    btn.dataset.state = st;
    btn.classList.toggle('waiting', st === 'locked');
    btn.classList.toggle('muted', st === 'muted');
  }

  // ── 가상 아날로그 조이스틱 (포인터 이벤트 + setPointerCapture) ──
  setupJoystick() {
    const base = document.getElementById('joy-base');
    const knob = document.getElementById('joy-knob');
    if (!base || !knob) return;
    const R = () => Math.max(34, base.getBoundingClientRect().width / 2 - 12);
    const center = () => { const r = base.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const apply = (cx, cy) => {
      const rad = R();
      let dx = cx - this.joy.cx, dy = cy - this.joy.cy;
      const m = Math.hypot(dx, dy);
      const lim = Math.min(m, rad);
      if (m > 0.0001) { dx = (dx / m) * lim; dy = (dy / m) * lim; }
      // 데드존 0.14 (미세 멸림 무시) + 살짝 재스케일해 가장자리에서 최대 1
      let nx = dx / rad, ny = dy / rad;
      const mag = Math.hypot(nx, ny);
      const DEAD = 0.14;
      if (mag < DEAD) { nx = 0; ny = 0; }
      else { const k = Math.min(1, (mag - DEAD) / (1 - DEAD) * 1.02 + 0.0); nx = (nx / mag) * k; ny = (ny / mag) * k; }
      this.joy.dx = Math.max(-1, Math.min(1, nx));
      this.joy.dy = Math.max(-1, Math.min(1, ny));
      knob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
      base.classList.toggle('active', this.joy.active);
    };
    const down = (e) => {
      if (this.joy.active) return; // 이미 다른 손가락이 조이스틱을 잡음 (Z/X 멀티터치 보호)
      e.preventDefault();
      this.audio.unlock();
      this.joy.active = true;
      this.joy.pointerId = e.pointerId;
      const c = center();
      this.joy.cx = c.x; this.joy.cy = c.y;
      try { base.setPointerCapture(e.pointerId); } catch { /* */ }
      apply(e.clientX, e.clientY);
    };
    const move = (e) => {
      if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
      e.preventDefault();
      apply(e.clientX, e.clientY);
    };
    const up = (e) => {
      if (!this.joy.active || (e.pointerId !== undefined && e.pointerId !== this.joy.pointerId)) return;
      e.preventDefault();
      this.joy.active = false; this.joy.pointerId = null; this.joy.dx = 0; this.joy.dy = 0;
      this.joy.menuDir = null; this.joy.repeatT = 0;
      knob.style.transform = 'translate(0px, 0px)';
      base.classList.remove('active');
    };
    base.addEventListener('pointerdown', down);
    base.addEventListener('pointermove', move);
    base.addEventListener('pointerup', up);
    base.addEventListener('pointercancel', up);
    base.addEventListener('lostpointercapture', up);
    base.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => { if (this.joy.active) { this.joy.active = false; this.joy.dx = 0; this.joy.dy = 0; knob.style.transform = 'translate(0px, 0px)'; base.classList.remove('active'); } });
  }

  // 키보드 방향키 + 조이스틱 아날로그를 합쳐 이동 벡터(최대 1)를 만든다
  moveVector() {
    const held = this.input.held;
    let x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    let y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (this.joy.active) { x += this.joy.dx; y += this.joy.dy; }
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y, mag: Math.min(1, m) };
  }

  // 메뉴용 조이스틱 엣지 트리거 + 꾹 밀고 있을 때 반복 (첫 0.38초 후 0.15초 간격)
  updateJoystickEdges(dt) {
    const j = this.joy;
    let dir = null;
    const ax = Math.abs(j.dx), ay = Math.abs(j.dy);
    if (j.active) {
      if (ax > 0.5 && ax > ay * 1.25) dir = j.dx > 0 ? 'right' : 'left';
      else if (ay > 0.5 && ay > ax * 1.25) dir = j.dy > 0 ? 'down' : 'up';
    }
    if (dir !== j.menuDir) {
      j.menuDir = dir; j.repeatT = 0;
      if (dir) this.pushEdge(dir);
    } else if (dir) {
      j.repeatT += dt;
      if (j.repeatT >= 0.38) { j.repeatT -= 0.15; this.pushEdge(dir); }
    }
  }

  // ── 플레이어 캐릭터 선택 ──────────────────────────────────
  loadSelectedChar() {
    try {
      const v = window.localStorage.getItem(CHARACTER_KEY);
      return CHARACTER_IDS.includes(v) ? v : 'knit';
    } catch { return 'knit'; }
  }

  saveSelectedChar(id) {
    try { window.localStorage.setItem(CHARACTER_KEY, id); } catch { /* */ }
  }

  // 캐릭터 능력치를 세이브 상태에 반영 (HP 비율 유지)
  applyCharStats(st, lv = st.lv) {
    const c = charFor(st.char);
    st.char = c.id;
    const s = statsForChar(c.id, lv);
    const ratio = st.maxHp > 0 ? Math.max(0, Math.min(1, (st.hp ?? st.maxHp) / st.maxHp)) : 1;
    st.maxHp = s.maxHp; st.atk = s.atk; st.def = s.def;
    st.hp = Math.max(1, Math.min(st.maxHp, Math.round(st.maxHp * ratio)));
    return st;
  }

  openCharSelect(from = 'title') {
    let id = this.state && this.state.char ? this.state.char : this.loadSelectedChar();
    if (from === 'title') {
      const save = loadFromStorage(safeStorage());
      id = save ? save.char : this.loadSelectedChar();
    }
    this.ui.charFrom = from === 'menu' ? 'menu' : 'title';
    this.ui.charIdx = charIndexOf(id);
    this.mode = 'charsel';
    this.battle = null; this.dialogue = null; this.encFx = null;
    this.audio.stopBgm();
    this.audio.playBgm('title');
    this.audio.sfx('select');
  }

  confirmCharSelect() {
    const c = CHARACTERS[this.ui.charIdx];
    this.saveSelectedChar(c.id);
    if (this.state) {
      this.state.char = c.id;
      this.applyCharStats(this.state, this.state.lv);
      if (this.zone) saveToStorage(safeStorage(), this.state);
    } else {
      // 타이틀에서 바꿀 때: 저장된 세이브가 있으면 그 세이브의 캐릭터도 함께 바꿔 둔다
      const sv = loadFromStorage(safeStorage());
      if (sv) {
        sv.char = c.id;
        this.applyCharStats(sv, sv.lv);
        saveToStorage(safeStorage(), sv);
      }
    }
    this.audio.sfx('buy');
    this.audio.sfx('select');
    if (this.ui.charFrom === 'menu' && this.zone) {
      this.mode = 'overworld';
      this.audio.stopBgm(); this.audio.playBgm(this.zone.music);
      this.toast(`🎭 캐릭터를 「${c.name}」 (으)로 바꿨어요!`);
    } else {
      this.goTitle('char');
    }
  }

  updateCharSelect(dt, edges) {
    const n = CHARACTERS.length;
    for (const e of edges) {
      if (e === 'left' || e === 'up') { this.ui.charIdx = (this.ui.charIdx + n - 1) % n; this.audio.sfx('move'); }
      else if (e === 'right' || e === 'down') { this.ui.charIdx = (this.ui.charIdx + 1) % n; this.audio.sfx('move'); }
      else if (e === 'cancel' || e === 'menu') {
        this.audio.sfx('cancel');
        if (this.ui.charFrom === 'menu' && this.zone) {
          this.mode = 'overworld';
          this.audio.stopBgm(); this.audio.playBgm(this.zone.music);
        } else {
          this.goTitle('char');
        }
        return;
      } else if (e === 'confirm') {
        this.confirmCharSelect();
        return;
      }
    }
  }

  setupTouchDetection() {
    const params = new URLSearchParams(location.search);
    let touch = params.has('touch') || matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
    if (params.has('notouch')) touch = false;
    document.body.classList.toggle('touch', touch);
    this.isTouch = touch;
  }

  layout() {
    const vw = Math.max(280, window.innerWidth);
    const vh = Math.max(320, window.innerHeight);
    const portrait = vh >= vw * 1.02;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('landscape', !portrait);
    let cw, ch;
    if (this.isTouch) {
      if (portrait) {
        const footH = 158;
        const availH = Math.max(160, vh - footH - 10);
        cw = Math.min(vw - 8, availH * 4 / 3);
        ch = cw * 3 / 4;
        this.canvas.style.left = ((vw - cw) / 2) + 'px';
        this.canvas.style.top = (10 + Math.max(0, (availH - ch) / 2)) + 'px';
      } else {
        const col = Math.max(150, Math.min(162, vw * 0.2));
        cw = Math.min((vh - 8) * 4 / 3, vw - col * 2);
        ch = cw * 3 / 4;
        this.canvas.style.left = ((vw - cw) / 2) + 'px';
        this.canvas.style.top = ((vh - ch) / 2) + 'px';
      }
    } else {
      cw = Math.min(vw, vh * 4 / 3);
      ch = cw * 3 / 4;
      this.canvas.style.left = ((vw - cw) / 2) + 'px';
      this.canvas.style.top = ((vh - ch) / 2) + 'px';
    }
    this.canvas.style.position = 'absolute';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.resize(Math.round(cw), Math.round(ch), dpr);
    this.view = { vw, vh, cw, ch, portrait };
  }

  setupKeyboard() {
    const dirOf = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (dirOf[k]) {
        e.preventDefault();
        const d = dirOf[k];
        if (!this.input.held[d]) this.pushEdge(d);
        this.input.held[d] = true;
        return;
      }
      if (k === 'z' || k === 'Z' || k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) this.pushEdge('confirm'); return; }
      if (k === 'x' || k === 'X' || k === 'Shift' || k === 'Escape' || k === 'Backspace') { e.preventDefault(); if (!e.repeat) this.pushEdge('cancel'); return; }
      if (k === 'c' || k === 'C' || k === 'Tab') { e.preventDefault(); if (!e.repeat) this.pushEdge('menu'); return; }
      if (k === 'm' || k === 'M') { this.toggleMute(); }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key;
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[k];
      if (dir) this.input.held[dir] = false;
    });
    window.addEventListener('blur', () => { for (const k of Object.keys(this.input.held)) this.input.held[k] = false; });
  }

  setupTouchButtons() {
    const bindHold = (el, dir) => {
      if (!el) return;
      const down = (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* */ } el.classList.add('active'); if (!this.input.held[dir]) this.pushEdge(dir); this.input.held[dir] = true; };
      const up = (e) => { e.preventDefault(); el.classList.remove('active'); this.input.held[dir] = false; };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bindHold(document.getElementById('dpad-up'), 'up');
    bindHold(document.getElementById('dpad-down'), 'down');
    bindHold(document.getElementById('dpad-left'), 'left');
    bindHold(document.getElementById('dpad-right'), 'right');

    const bindTap = (el, action) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('active');
        this.audio.unlock();
        this.pushEdge(action);
      });
      const up = (e) => { el.classList.remove('active'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bindTap(document.getElementById('btn-z'), 'confirm');
    bindTap(document.getElementById('btn-x'), 'cancel');
    bindTap(document.getElementById('btn-menu'), 'menu');
    // 캔버스 탭 = 확인 (대화 넘기기 편하게) — 단, 전투 탄막 중에는 무시
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.mode === 'overworld' || this.mode === 'title' || this.mode === 'intro' || this.mode === 'gameover' || this.mode === 'ending' || this.mode === 'shop' || this.mode === 'menu') {
        if (e.pointerType === 'touch' || e.pointerType === 'pen') return; // 터치는 버튼으로만
      }
    });
  }

  pushEdge(a) { this.input.edges.push(a); }

  toggleMute() {
    const m = this.audio.toggleMute();
    if (this.ui.menu) this.refreshMenu();
    if (this.ui.shop) this.ui.shop.msg = m ? '🔇 음소거됨 (M)' : '🔊 소리 켜짐';
    return m;
  }

  later(sec, fn) { this.timers.push({ t: sec, fn }); }

  // ── 타이틀 / 새 게임 ──────────────────────────────────────
  goTitle(focus) {
    this.mode = 'title';
    this.battle = null; this.dialogue = null; this.ending = null; this.gameover = null; this.encFx = null;
    this.refreshTitle();
    if (focus === 'extra' || focus === 'char') {
      const i = this.ui.titleItems.findIndex((it) => it.action === focus && !it.disabled);
      if (i >= 0) this.ui.titleIdx = i;
    }
    this.audio.stopBgm();
    this.audio.playBgm('title');
  }

  refreshTitle() {
    const st = safeStorage();
    const sum = saveSummary(st);
    const save = loadFromStorage(st);
    // 타이틀 마스코트/미리보기 = 현재 선택한 자기 캐릭터 (기본: 모란 니트 아이)
    this.ui.previewChar = this.loadSelectedChar();
    const items = [{ label: '새로 시작', action: 'new' }];
    if (sum) items.push({ label: '이어하기', action: 'continue', sub: `${sum.zoneName} · LV ${sum.lv} · HP ${sum.hp}/${sum.maxHp} · G ${sum.gold}` });
    else items.push({ label: '이어하기', action: 'continue', disabled: true, sub: '저장된 여정이 없어요' });
    // 도전 단계 (EXTRA) — 본편 엔딩을 클리어한 세이브에서만 열린다
    if (isExtraUnlocked(save)) {
      const prog = extraProgressOf(save);
      const champ = !!(save.flags && save.flags[EXTRA_CHAMPION_FLAG]);
      items.push({
        label: '도전 단계 (EXTRA)', action: 'extra',
        sub: champ ? '👑 완전 정복! 세 도전 모두 클리어' : `도전 ${prog}/3 클리어 · 여왕 Bee → 신 → 인피니티 + Bee`,
      });
      this.ui.titleBadge = champ ? CHAMPION_ENDING.badge : null;
    } else {
      items.push({ label: '도전 단계 (EXTRA)', action: 'extra', disabled: true, sub: '본편 엔딩을 클리어하면 열려요' });
      this.ui.titleBadge = null;
    }
    items.push({ label: '🎭 캐릭터 선택', action: 'char', sub: `현재: ${charFor(this.ui.previewChar).name} · ${charFor(this.ui.previewChar).tag}` });
    this.ui.titleItems = items;
    this.ui.titleIdx = sum ? 1 : 0;
  }

  startNewGame() {
    this.state = defaultSave();
    this.state.char = this.loadSelectedChar();
    this.applyCharStats(this.state, this.state.lv);
    this.mode = 'intro';
    this.intro = { lines: OPENING_LINES, idx: 0, shown: 0, done: false };
    this.audio.stopBgm();
    this.audio.sfx('start');
  }

  continueGame() {
    const st = safeStorage();
    const s = loadFromStorage(st);
    if (!s) { this.audio.sfx('cancel'); return; }
    this.state = s;
    this.saveSelectedChar(s.char);
    this.enterZone(s.zone, { x: s.x, y: s.y, dir: s.dir, banner: false });
    this.mode = 'overworld';
    this.audio.sfx('select');
  }

  enterZone(zoneId, opts = {}) {
    this.zone = ZONES[zoneId];
    this.player.x = opts.x ?? this.zone.spawn.x;
    this.player.y = opts.y ?? this.zone.spawn.y;
    this.player.dir = opts.dir || 'down';
    this.player.frame = 0; this.player.animT = 0; this.player.moving = false;
    this.state.zone = zoneId;
    this.encMeter = createEncounterMeter();
    this.encMeter.grace = 40;
    this.roamT = 9;
    this.spawnRoamers();
    this.zoneBannerT = opts.banner === false ? 0 : 2.6;
    this.updateCamera();
    this.audio.playBgm(this.zone.music);
  }

  // ── ?v=4 맵 위 몬스터 로머 ──────────────────────────────────
  // '*' 서식지 타일 위를 천천히 돌아다니는 몬스터 심볼. 닿으면 그 몬스터와 바로 전투!
  // 꽃밭은 튜토리얼(간고등어) 완료 전에는 나오지 않고, 고요한 지하 마을은 안전 구역이라 0마리.
  spawnRoamers(reset = true) {
    const zone = this.zone;
    if (!zone) return;
    if (reset) this.roamers = [];
    const count = ROAMER_COUNTS[zone.id] || 0;
    if (!count) return;
    if (zone.id === 'flower_field' && !(this.state && this.state.flags.tutorial_done)) return;
    const rows = zone.rows;
    const tiles = [];
    for (let y = 1; y < rows.length - 1; y++) {
      for (let x = 1; x < rows[0].length - 1; x++) if (rows[y][x] === '*') tiles.push({ x, y });
    }
    if (!tiles.length) return;
    let guard = 0;
    while (this.roamers.length < count && guard++ < count * 60) {
      const t = tiles[Math.floor(Math.random() * tiles.length)];
      const px = t.x * TILE + TILE / 2, py = t.y * TILE + TILE / 2;
      if (Math.hypot(px - this.player.x, py - this.player.y) < 90) continue;
      if (this.roamers.some((r) => Math.hypot(r.x - px, r.y - py) < 44)) continue;
      const enemyId = pickEncounter(zone.id, Math.random) || 'frog';
      const en = ENEMIES[enemyId];
      this.roamers.push({
        x: px, y: py, tx: t.x, ty: t.y, px: -1, py: -1, enemyId, sprite: en.sprite, name: en.short, dir: 'down',
        speed: 22 + Math.random() * 12, waitT: 0.2 + Math.random() * 0.7,
        animT: Math.random() * 5, phase: Math.random() * 6.283,
      });
    }
  }

  updateRoamers(dt) {
    const zone = this.zone;
    if (!zone || !this.roamers.length) return;
    for (const rm of this.roamers) {
      rm.animT += dt;
      if (rm.waitT > 0) { rm.waitT -= dt; continue; }
      const gx = rm.tx * TILE + TILE / 2, gy = rm.ty * TILE + TILE / 2;
      const dx = gx - rm.x, dy = gy - rm.y;
      const dist = Math.hypot(dx, dy);
      const step = rm.speed * dt;
      if (dist <= step + 0.01) {
        rm.x = gx; rm.y = gy;
        const opts = [];
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = rm.tx + ax, ny = rm.ty + ay;
          if (tileAt(zone, nx, ny) !== '*') continue;
          if (rm.px === nx && rm.py === ny && Math.random() < 0.6) continue;
          opts.push([nx, ny, ax, ay]);
        }
        if (opts.length) {
          const [nx, ny, ax, ay] = opts[Math.floor(Math.random() * opts.length)];
          rm.px = rm.tx; rm.py = rm.ty;
          rm.tx = nx; rm.ty = ny;
          rm.dir = ax > 0 ? 'right' : ax < 0 ? 'left' : ay > 0 ? 'down' : 'up';
          rm.waitT = 0.25 + Math.random() * 0.55;
        } else {
          rm.waitT = 0.8;
        }
      } else {
        rm.x += (dx / dist) * step; rm.y += (dy / dist) * step;
      }
    }
    // 플레이어가 로머와 닿으면 그 몬스터와 바로 전투 ("!" 연출은 기존 encFx 공유)
    if (!this.dialogue && !this.encFx) {
      for (const rm of this.roamers) {
        if (Math.hypot(rm.x - this.player.x, rm.y - this.player.y) < 13) {
          this.encFx = { t: 0, enemy: rm.enemyId, roamer: true };
          this.roamers = this.roamers.filter((r) => r !== rm);
          this.audio.sfx('encounter');
          break;
        }
      }
    }
  }

  updateCamera() {
    const c = clampCamera(this.player.x - VW / 2, this.player.y - VH / 2, this.zone, VW, VH);
    this.cam.x = c.x; this.cam.y = c.y;
  }

  // ── 프레임 루프 ───────────────────────────────────────────
  start() {
    this._running = true;
    this._last = performance.now();
    const loop = (now) => {
      if (!this._running) return;
      let dt = (now - this._last) / 1000;
      this._last = now;
      if (!(dt > 0)) dt = 0.016;
      dt = Math.min(dt, 0.05);
      try { this.update(dt); this.render(); } catch (err) { console.error(err); }
      this.frames++;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(dt) {
    this.time += dt;
    // 조이스틱 메뉴 엣지/반복 + 소리 상태 버튼 갱신
    this.updateJoystickEdges(dt);
    this._soundUiT += dt;
    if (this._soundUiT >= 0.4) { this._soundUiT = 0; this.refreshSoundButton(); }
    // 타이머
    if (this.timers.length) {
      for (const tm of this.timers) tm.t -= dt;
      const due = this.timers.filter((t) => t.t <= 0);
      this.timers = this.timers.filter((t) => t.t > 0);
      for (const d of due) d.fn();
    }
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.zoneBannerT > 0) this.zoneBannerT -= dt;
    if (this.wakeT > 0) this.wakeT = Math.max(0, this.wakeT - dt);
    if (this.toastMsg) { this.toastMsg.t -= dt; if (this.toastMsg.t <= 0) this.toastMsg = null; }

    const edges = this.input.edges;
    this.input.edges = [];

    switch (this.mode) {
      case 'title': this.updateTitle(dt, edges); break;
      case 'intro': this.updateIntro(dt, edges); break;
      case 'overworld': this.updateOverworld(dt, edges); break;
      case 'battle': this.updateBattle(dt, edges); break;
      case 'shop': this.updateShop(dt, edges); break;
      case 'menu': this.updateMenu(dt, edges); break;
      case 'gameover': this.updateGameOver(dt, edges); break;
      case 'ending': this.updateEnding(dt, edges); break;
      case 'extra': this.updateExtraSelect(dt, edges); break;
      case 'charsel': this.updateCharSelect(dt, edges); break;
      default: break;
    }
  }

  render() {
    const R = this.renderer;
    switch (this.mode) {
      case 'title': renderTitle(R, this); break;
      case 'intro': renderIntro(R, this); break;
      case 'overworld': renderOverworld(R, this); break;
      case 'battle': renderBattle(R, this); break;
      case 'shop':
        renderOverworld(R, this);
        renderShop(R, this);
        break;
      case 'menu': renderPauseMenu(R, this); break;
      case 'gameover': renderGameOver(R, this); break;
      case 'ending': renderEnding(R, this); break;
      case 'extra': renderExtraSelect(R, this); break;
      case 'charsel': renderCharSelect(R, this); break;
      default: break;
    }
  }

  // ── 타이틀 ────────────────────────────────────────────────
  updateTitle(dt, edges) {
    const n = this.ui.titleItems.length;
    for (const e of edges) {
      if (e === 'up' || e === 'left') { this.ui.titleIdx = (this.ui.titleIdx + n - 1) % n; this.audio.sfx('move'); }
      else if (e === 'down' || e === 'right') { this.ui.titleIdx = (this.ui.titleIdx + 1) % n; this.audio.sfx('move'); }
      else if (e === 'confirm') {
        const it = this.ui.titleItems[this.ui.titleIdx];
        if (it.disabled) { this.audio.sfx('cancel'); continue; }
        this.audio.unlock();
        if (it.action === 'new') this.startNewGame();
        else if (it.action === 'extra') this.openExtraSelect('title');
        else if (it.action === 'char') this.openCharSelect('title');
        else this.continueGame();
        return;
      }
    }
  }

  // ── 인트로 ────────────────────────────────────────────────
  updateIntro(dt, edges) {
    const it = this.intro;
    if (!it) { this.mode = 'overworld'; return; }
    if (!it.done) {
      const full = it.lines[it.idx] || '';
      it.shown += dt * 22;
      this.blipAcc += dt * 22;
      if (this.blipAcc > 3.2) { this.blipAcc = 0; this.audio.sfx('blip', { pitch: -2 }); }
      if (it.shown >= full.length) { it.shown = full.length; it.done = true; }
    }
    for (const e of edges) {
      if (e === 'confirm' || e === 'cancel') {
        if (!it.done) { it.shown = (it.lines[it.idx] || '').length; it.done = true; }
        else {
          it.idx++;
          if (it.idx >= it.lines.length) {
            this.intro = null;
            this.enterZone('flower_field', { x: this.state.x, y: this.state.y, dir: 'down', banner: true });
            this.wakeT = 1.1; // 아이가 눈을 뜨는 연출
            this.audio.sfx('start');
            this.mode = 'overworld';
            return;
          }
          it.shown = 0; it.done = false;
        }
      }
    }
  }

  // ── 오버월드 ──────────────────────────────────────────────
  updateOverworld(dt, edges) {
    // 대화 중
    if (this.dialogue) { this.updateDialogue(dt, edges); return; }
    // 조우 "!" 연출 중
    if (this.encFx) {
      this.encFx.t += dt;
      for (const e of edges) { /* 연출 중 입력 무시 */ }
      if (this.encFx.t >= 0.8) {
        const enemyId = this.encFx.enemy;
        this.encFx = null;
        this.startBattle(enemyId);
      }
      return;
    }
    const zone = this.zone;
    const pl = this.player;
    // ?v=4 로머가 전투 등으로 줄었으면 주기적으로 다시 채운다
    if (this.roamT > 0) {
      this.roamT -= dt;
      if (this.roamT <= 0) {
        this.roamT = 8;
        const want = ROAMER_COUNTS[zone.id] || 0;
        if (want && this.roamers.length < want) this.spawnRoamers(false);
      }
    }
    // 키보드(방향키/WASD) + 아날로그 조이스틱을 합친 이동 벡터 (8방향 아날로그)
    const vec = this.moveVector();
    const dx = vec.x, dy = vec.y;
    const charSpeed = charFor(this.state.char).mods.speed;
    let moved = 0;
    if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
      if (Math.abs(dx) >= Math.abs(dy) * 1.15) pl.dir = dx > 0 ? 'right' : 'left';
      else pl.dir = dy > 0 ? 'down' : 'up';
      const res = moveWithCollision(zone, pl.x, pl.y, dx * PLAYER_SPEED * charSpeed * dt, dy * PLAYER_SPEED * charSpeed * dt);
      moved = Math.hypot(res.x - pl.x, res.y - pl.y);
      pl.x = res.x; pl.y = res.y;
      pl.moving = moved > 0.01;
      if (pl.moving) pl.animT += dt;
      pl.frame = pl.moving ? Math.floor(pl.animT * 8) % 4 : 0;
    } else {
      pl.moving = false; pl.frame = 0;
    }
    this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
    this.updateCamera();

    // 출구
    const exitO = checkExit(zone, pl.x, pl.y, this.state.flags);
    if (exitO) {
      this.audio.sfx('move');
      this.enterZone(exitO.to, { x: exitO.tx, y: exitO.ty, dir: exitO.dir, banner: true });
      return;
    }
    // 트리거
    // ?v=4 맵 위 몬스터 로머 — 이동/ 접촉 전투 확인
    this.updateRoamers(dt);
    if (this.encFx) return;
    const trig = checkTrigger(zone, pl.x, pl.y, this.state.flags);
    if (trig && trig.id === 'tutorial') {
      this.state.flags.tutorial_done = true;
      this.audio.sfx('encounter');
      this.startBattle('tutorial_fish');
      return;
    }
    if (trig && trig.id === 'defender_gate') {
      this.state.flags.defender_gate_done = true;
      this.openDialogue({
        speaker: '대방어', pitch: -1, lines: DEFENDER_INTRO_LINES,
        onEnd: () => this.startBattle('defender'),
      });
      return;
    }

    // 조우 미터
    if (moved > 0.001) {
      const onEnc = tileUnder(zone, pl.x, pl.y - 3) === '*';
      const enc = stepEncounterMeter(this.encMeter, moved, onEnc, zone.id, Math.random);
      if (enc) {
        this.encFx = { t: 0, enemy: enc };
        this.audio.sfx('encounter');
        return;
      }
    }

    // 입력(상호작용·메뉴)
    for (const e of edges) {
      if (e === 'confirm') {
        const o = pickInteractable(zone, pl.x, pl.y, pl.dir);
        if (o) { this.interact(o); return; }
      } else if (e === 'menu' || e === 'cancel') {
        this.openMenu();
        return;
      }
    }
  }

  interact(o) {
    if (o.type === 'npc') {
      this.talkToNpc(o.id);
    } else if (o.type === 'final') {
      this.interactFinal();
    } else if (o.type === 'sign' || o.type === 'statue') {
      this.audio.sfx('select');
      this.openDialogue({ lines: String(o.text).split('\n'), pitch: 0 });
    } else if (o.type === 'save') {
      this.interactSave(o);
    } else if (o.type === 'chest') {
      this.interactChest(o);
    }
  }

  // ?v=4 보물 상자 — 한 번 열면 flag 로 기억, 골드 + 아이템 획득
  interactChest(o) {
    const key = 'chest_' + o.id;
    if (this.state.flags[key]) {
      this.audio.sfx('select');
      this.openDialogue({ lines: ['* 상자는 이미 비어 있어요.'] });
      return;
    }
    this.state.flags[key] = true;
    const lines = ['* 낡은 보물 상자를 열었어요!'];
    if (o.gold) { this.state.gold += o.gold; lines.push(`* 반짝이는 동전 G +${o.gold} 를 얻었어요!`); }
    if (o.item && ITEMS[o.item]) {
      this.giveItem(o.item, o.count || 1);
      lines.push(`* ${ITEMS[o.item].name} x${o.count || 1} 을(를) 얻었어요!`);
    }
    this.audio.sfx('buy');
    this.openDialogue({ lines });
  }

  interactFinal() {
    if (this.state.flags.final_done) {
      const post = this.state.route === 'pacifist'
        ? ['Bee: "…인간, 또 왔어? 뭐, 쉬다 가."', '* Bee가 날개를 살랑이며 반겨 줍니다.']
        : ['* 마지막 복도는 조용합니다…'];
      this.openDialogue({ lines: post, speaker: this.state.route === 'pacifist' ? 'Bee' : null, pitch: -2 });
      return;
    }
    this.audio.sfx('select');
    if (this.state.route === 'pacifist') {
      this.openDialogue({ speaker: 'Bee', pitch: -2, lines: BEE_INTRO_LINES, onEnd: () => this.startBattle('bee_final') });
    } else {
      this.openDialogue({ speaker: '간고등어,대방어 사용자', pitch: -2, lines: USER_INTRO_LINES, onEnd: () => this.startBattle('user') });
    }
  }

  // 루트는 한 번만 확정된다 — 이미 확정된 루트(불살/몰살)는 어떤 전투에서도 덮어쓰지 않는다.
  setRoute(route) {
    if (!this.state) return false;
    const next = resolveRoute(this.state.route, route === 'pacifist' ? 'spare' : route === 'genocide' ? 'kill' : null);
    if (!next || next === this.state.route) { this.state.flags.route = this.state.route || this.state.flags.route; return false; }
    this.state.route = next;
    this.state.flags.route = next;
    return true;
  }

  interactSave() {
    const pl = this.player;
    this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
    this.state.hp = this.state.maxHp;
    const ok = saveToStorage(safeStorage(), this.state);
    this.lastSavedAt = Date.now();
    this.saveCount++;
    this.audio.sfx('save');
    this.openDialogue({
      lines: ['* 황금 꽃의 향기가 가슴을 채웁니다…', ok ? '* 여정을 기록했어요! HP가 가득 찼어요.' : '* 저장에 실패했어요… (브라우저 저장 공간을 확인해 주세요)'],
    });
  }

  talkToNpc(id) {
    const npc = NPCS[id];
    if (!npc) return;
    const res = npc.talk(this.state.flags) || { lines: ['…'] };
    this.audio.sfx('select');
    this.openDialogue({
      lines: res.lines, speaker: npc.name, pitch: NPC_PITCH[id] ?? 0,
      onEnd: () => {
        if (res.setFlag) this.state.flags[res.setFlag] = true;
        if (res.give) {
          this.giveItem(res.give.item, res.give.count);
          this.toast(`🎁 ${ITEMS[res.give.item].name} x${res.give.count} 를 받았어요!`);
          this.audio.sfx('buy');
        }
        if (res.action === 'shop') this.openShop();
        else if (res.action === 'heal') this.healFull();
      },
    });
  }

  giveItem(id, n) {
    this.state.items[id] = Math.min(ITEM_MAX, (this.state.items[id] || 0) + n);
  }

  healFull() {
    const before = this.state.hp;
    this.state.hp = this.state.maxHp;
    if (this.state.hp > before) this.audio.sfx('heal');
    this.toast('💛 HP가 가득 찼어요!');
  }

  toast(text) { this.toastMsg = { text, t: 2.4 }; }

  openDialogue({ lines, speaker = null, pitch = 0, onEnd = null }) {
    const arr = Array.isArray(lines) ? lines.slice() : String(lines).split('\n');
    this.dialogue = { lines: arr, idx: 0, shown: 0, done: false, speaker, pitch, onEnd, blipAcc: 0 };
  }

  updateDialogue(dt, edges) {
    const d = this.dialogue;
    if (!d) return;
    if (!d.done) {
      const fullLen = stripRich(d.lines[d.idx] || '').length;
      d.shown += dt * 36;
      d.blipAcc += dt * 36;
      if (d.blipAcc > 2.6) { d.blipAcc = 0; this.audio.sfx('blip', { pitch: d.pitch }); }
      if (d.shown >= fullLen) { d.shown = fullLen; d.done = true; }
    }
    for (const e of edges) {
      if (e === 'confirm' || e === 'cancel') {
        if (!d.done) { d.shown = stripRich(d.lines[d.idx] || '').length; d.done = true; }
        else {
          d.idx++;
          if (d.idx >= d.lines.length) {
            const cb = d.onEnd;
            this.dialogue = null;
            if (cb) cb();
            return;
          }
          d.shown = 0; d.done = false; d.blipAcc = 0;
        }
      } else if (e === 'menu') {
        // 대화 중 메뉴는 무시
      }
    }
  }

  // ── 상점 ──────────────────────────────────────────────────
  openShop() {
    this.mode = 'shop';
    this.ui.shop = { idx: 0, stock: SHOP_STOCK.slice(), msg: '' };
    this.audio.sfx('select');
  }

  updateShop(dt, edges) {
    const s = this.ui.shop;
    if (!s) { this.mode = 'overworld'; return; }
    const n = s.stock.length;
    for (const e of edges) {
      if (e === 'up') { s.idx = (s.idx + n - 1) % n; s.msg = ''; this.audio.sfx('move'); }
      else if (e === 'down') { s.idx = (s.idx + 1) % n; s.msg = ''; this.audio.sfx('move'); }
      else if (e === 'cancel' || e === 'menu') { this.ui.shop = null; this.mode = 'overworld'; this.audio.sfx('cancel'); return; }
      else if (e === 'confirm') {
        const id = s.stock[s.idx];
        const it = ITEMS[id];
        const owned = this.state.items[id] || 0;
        if (owned >= ITEM_MAX) { s.msg = `${it.name}은(는) 더 이상 들 수 없어요! (최대 ${ITEM_MAX}개)`; this.audio.sfx('cancel'); }
        else if (this.state.gold < it.price) { s.msg = `골드가 부족해요! (필요: ${it.price} G)`; this.audio.sfx('cancel'); }
        else {
          this.state.gold -= it.price;
          this.state.items[id] = owned + 1;
          s.msg = `${it.name}을(를) 샀어요! (G -${it.price})`;
          this.audio.sfx('buy');
        }
      }
    }
  }

  // ── 일시정지 메뉴 ─────────────────────────────────────────
  refreshMenu() {
    const st = this.state;
    const invArr = Object.keys(st.items).filter((k) => st.items[k] > 0).map((k) => `${ITEMS[k].name} x${st.items[k]}`);
    const inv = invArr.length ? invArr.slice(0, 3).join(', ') + (invArr.length > 3 ? ` 외 ${invArr.length - 3}종` : '') : '없음';
    const ch = charFor(st.char);
    const info = [
      `장소: ${this.zone ? this.zone.name : '-'}`,
      `캐릭터: ${ch.name} (${ch.tag})`,
      `루트: ${st.route ? `${ROUTE_LABEL[st.route].icon} ${ROUTE_LABEL[st.route].name} (${ROUTE_LABEL[st.route].en})` : '미정'}`,
      `LV ${st.lv} · EXP ${st.exp} · ATK ${st.atk} · DEF ${st.def ?? ch.mods.def}`,
      `HP ${st.hp}/${st.maxHp} · G ${st.gold}`,
      `아이템: ${inv}`,
      `저장: 빛나는 꽃 앞에서 Z (${this.saveCount}회)`,
    ];
    const items = ['계속하기', this.audio.muted ? '🔇 음악 켜기' : '🔊 음악 끄기', '🎭 캐릭터 선택'];
    const actions = ['resume', 'mute', 'char'];
    if (isExtraUnlocked(st)) { items.push('👑 도전 단계 (EXTRA)'); actions.push('extra'); }
    items.push('타이틀로'); actions.push('title');
    const prev = this.ui.menu ? this.ui.menu.idx : 0;
    this.ui.menu = { idx: Math.min(prev, items.length - 1), items, actions, info };
  }

  openMenu() {
    this.mode = 'menu';
    this.ui.menu = { idx: 0, items: [], info: [] };
    this.refreshMenu();
    this.audio.sfx('select');
  }

  updateMenu(dt, edges) {
    const m = this.ui.menu;
    if (!m) { this.mode = 'overworld'; return; }
    const n = m.items.length;
    for (const e of edges) {
      if (e === 'up') { m.idx = (m.idx + n - 1) % n; this.audio.sfx('move'); }
      else if (e === 'down') { m.idx = (m.idx + 1) % n; this.audio.sfx('move'); }
      else if (e === 'cancel' || e === 'menu') { this.ui.menu = null; this.mode = 'overworld'; this.audio.sfx('cancel'); return; }
      else if (e === 'confirm') {
        const act = (m.actions && m.actions[m.idx]) || null;
        if (act === 'resume' || m.idx === 0) { this.ui.menu = null; this.mode = 'overworld'; this.audio.sfx('select'); return; }
        if (act === 'mute' || (m.idx === 1 && !m.actions)) { this.audio.sfx('select'); this.toggleMute(); this.refreshMenu(); continue; }
        if (act === 'extra') { this.ui.menu = null; this.openExtraSelect('menu'); return; }
        if (act === 'char') { this.openCharSelect('menu'); return; }
        if (act === 'title' || m.idx === 2) { this.ui.menu = null; this.audio.sfx('cancel'); this.goTitle(); return; }
      }
    }
  }

  // ── 도전 단계 (EXTRA) ────────────────────────────────────
  openExtraSelect(from = 'title') {
    let save = null;
    if (from === 'menu' && this.state) {
      save = this.state;
    } else {
      save = loadFromStorage(safeStorage());
      if (!isExtraUnlocked(save)) { this.audio.sfx('cancel'); return; }
      this.state = save;
      this.zone = ZONES[this.state.zone] || ZONES.flower_field;
    }
    this.extraFrom = from === 'menu' ? 'overworld' : 'title';
    this.refreshExtraList();
    // 가장 먼저 도전할 수 있는(아직 클리어하지 않은) 단계를 기본 선택
    const firstOpen = this.ui.extraList.findIndex((it) => it.unlocked && !it.cleared);
    this.ui.extraIdx = firstOpen >= 0 ? firstOpen : 0;
    this.battle = null; this.dialogue = null; this.encFx = null; this.ending = null; this.gameover = null;
    this.mode = 'extra';
    this.audio.stopBgm();
    this.audio.playBgm('title');
    this.audio.sfx('select');
  }

  refreshExtraList() {
    this.ui.extraList = EXTRA_STAGES.map((st) => ({
      ...st,
      unlocked: extraStageUnlocked(this.state, st.stage),
      cleared: extraStageCleared(this.state, st.stage),
    }));
  }

  updateExtraSelect(dt, edges) {
    const n = EXTRA_STAGES.length;
    for (const e of edges) {
      if (e === 'up') { this.ui.extraIdx = (this.ui.extraIdx + n - 1) % n; this.audio.sfx('move'); }
      else if (e === 'down') { this.ui.extraIdx = (this.ui.extraIdx + 1) % n; this.audio.sfx('move'); }
      else if (e === 'cancel' || e === 'menu') {
        this.audio.sfx('cancel');
        if (this.extraFrom === 'overworld' && this.zone) {
          this.mode = 'overworld';
          this.audio.stopBgm();
          this.audio.playBgm(this.zone.music);
        } else {
          this.goTitle('extra');
        }
        return;
      } else if (e === 'confirm') {
        const it = this.ui.extraList[this.ui.extraIdx];
        if (!it || !it.unlocked) {
          this.audio.sfx('cancel');
          this.toast('🔒 이전 단계를 먼저 클리어해 주세요!');
          continue;
        }
        this.beginExtraStage(it.stage);
        return;
      }
    }
  }

  // 도전 단계 진입 — HP 전체 회복 + 회복 아이템이 하나도 없으면 기본 회복 아이템 지급
  beginExtraStage(stage) {
    if (!extraStageUnlocked(this.state, stage)) { this.audio.sfx('cancel'); return; }
    const st = EXTRA_STAGES[stage - 1];
    this.state.hp = this.state.maxHp;
    const healKeys = ['honeybread', 'royaljelly', 'honeybrew', 'goldhoney'];
    const healCnt = healKeys.reduce((sum, k) => sum + (this.state.items[k] || 0), 0);
    if (healCnt === 0) {
      this.giveItem('honeybread', 2);
      this.giveItem('royaljelly', 1);
    }
    this.extraActiveStage = stage;
    this.startBattle(st.enemyId, {});
  }

  finishExtraBattle(stage, res) {
    const st = EXTRA_STAGES[stage - 1];
    if (!st) { this.mode = 'overworld'; return; }
    const cleared = res === 'spare' || res === 'kill';
    if (!cleared) { this.refreshExtraList(); this.mode = 'extra'; return; }
    this.state.flags[st.flag] = true;
    this.state.extraProgress = Math.max(this.state.extraProgress || 0, stage);
    this.state.cleared = true;
    this.state.extraUnlocked = true;
    this.state.flags[EXTRA_UNLOCK_FLAG] = true;
    const isLast = stage >= EXTRA_STAGES.length;
    if (isLast) this.state.flags[EXTRA_CHAMPION_FLAG] = true;
    saveToStorage(safeStorage(), this.state);
    this.audio.sfx('save');
    if (isLast) {
      this.startEnding('extra');
      return;
    }
    const next = EXTRA_STAGES[stage];
    this.refreshExtraList();
    this.ui.extraIdx = stage; // 새로 열린 다음 단계를 바로 선택
    this.mode = 'extra';
    this.audio.stopBgm();
    this.audio.playBgm('title');
    this.toast(`🏆 ${stage}단계 클리어! ${next.stage}단계 「${next.name}」 해금!`);
  }

  // ── 전투 ──────────────────────────────────────────────────
  startBattle(enemyId, opts = {}) {
    const b = B.createBattle(this.state, enemyId, opts);
    this.battle = b;
    this.battleShown = 0;
    this.battleT = 0;
    this.blipAcc = 0;
    this.enemyTalkT = 0;
    this.enemyHurtT = 0;
    this.battleBubbleT = 0;
    this.mode = 'battle';
    this.dialogue = null;
    this.encFx = null;
    this.audio.playBgm(b.enemy.bgm || (b.enemy.boss ? 'boss' : 'battle'));
    this.audio.sfx('start');
    // 도전 3단계 보스 전용 등장 효과음 (여왕 Bee=royal / 신=thunder / 인피니티 + Bee=cosmic)
    if (b.enemy.extra) {
      const fxName = ['royal', 'thunder', 'cosmic'][b.enemy.extra - 1];
      if (fxName) this.later(0.25, () => this.audio.sfx(fxName));
    }
  }

  onBattleEvent(ev) {
    switch (ev.type) {
      case 'text': this.battleShown = 0; this.blipAcc = 0; break;
      case 'move': this.audio.sfx('move'); break;
      case 'select': this.audio.sfx('select'); break;
      case 'cancel': this.audio.sfx('cancel'); break;
      case 'act': this.enemyTalkT = 2.6; this.battleBubbleT = 2.6; this.audio.sfx('select'); break;
      case 'heal': this.audio.sfx('heal'); break;
      case 'buff': this.audio.sfx('levelup'); break;
      case 'buff_end': this.audio.sfx('shrink'); break;
      case 'spare': this.audio.sfx('spare'); break;
      case 'flee': this.audio.sfx('flee'); break;
      case 'slash':
        this.audio.sfx('slash');
        if (ev.blocked) { this.later(0.16, () => this.audio.sfx('cancel')); }
        else { this.enemyHurtT = 0.35; this.later(0.2, () => this.audio.sfx('hitEnemy')); }
        // 루트는 여기서 확정하지 않는다 — 튜토리얼 간고등어전이 "끝난 결과"(처치=몰살 / 자비=불살)로만
        // finishBattle 에서 한 번 확정한다. (FIGHT 를 눌렀다가 마음이 바뀌어 MERCY 로 살려 줘도 몰살로 뒤집히지 않게)
        break;
      case 'hurt': this.audio.sfx('hurt'); this.shakeT = 0.28; break;
      case 'enemy_turn': this.audio.sfx('shrink'); this.enemyTalkT = 2.2; this.battleBubbleT = 2.2; break;
      case 'dodge_start': this.audio.sfx('shrink'); break;
      case 'dodge_end': this.audio.sfx('move'); break;
      case 'player_die': this.audio.sfx('hurt'); break;
      default: break;
    }
  }

  updateBattle(dt, edges) {
    const b = this.battle;
    if (!b) { this.mode = 'overworld'; return; }
    this.battleT += dt;
    b.phaseT += dt;
    if (this.enemyTalkT > 0) this.enemyTalkT -= dt;
    if (this.enemyHurtT > 0) this.enemyHurtT -= dt;
    if (this.battleBubbleT > 0) this.battleBubbleT -= dt;
    if (b.fx.enemyFlash > 0) b.fx.enemyFlash = Math.max(0, b.fx.enemyFlash - dt * 3.6);
    if (b.fx.enemyShake > 0) b.fx.enemyShake = Math.max(0, b.fx.enemyShake - dt * 4.2);
    if (b.phase === 'fight_fx') b.fx.numberT = b.phaseT;
    for (const ev of b.events.splice(0)) this.onBattleEvent(ev);

    for (const e of edges) {
      if (b.phase === 'msg') {
        if (e === 'confirm' || e === 'cancel') {
          const wasDone = b.msgDone;
          B.battleAdvanceMessage(b);
          if (wasDone) this.battleShown = 0;
          else this.battleShown = stripRich(b.msgs[0] || '').length;
        }
      } else if (b.phase === 'menu') {
        if (e === 'left' || e === 'up') B.battleMoveCommand(b, -1);
        else if (e === 'right' || e === 'down') B.battleMoveCommand(b, 1);
        else if (e === 'confirm') B.battleSelectCommand(b);
      } else if (b.phase === 'sub') {
        if (e === 'up') B.battleMoveSub(b, -1);
        else if (e === 'down') B.battleMoveSub(b, 1);
        else if (e === 'confirm') B.battleConfirmSub(b);
        else if (e === 'cancel') B.battleCancelSub(b);
      } else if (b.phase === 'aim') {
        if (e === 'confirm') { B.battleAimConfirm(b); this.battleShown = 0; }
      }
    }

    if (b.phase === 'msg') {
      if (!b.msgDone) {
        const msg = b.msgs[0] || '';
        const msgLen = stripRich(msg).length;
        this.battleShown += dt * 38;
        this.blipAcc += dt * 38;
        if (this.blipAcc > 2.5) { this.blipAcc = 0; this.audio.sfx('blip', { pitch: 0 }); }
        if (this.battleShown >= msgLen) { b.msgDone = true; this.battleShown = msgLen; }
      }
    } else if (b.phase === 'aim') {
      B.battleAimStep(b, dt);
    } else if (b.phase === 'fight_fx') {
      if (b.phaseT >= 0.95) { B.battleAfterFight(b); this.battleShown = 0; this.blipAcc = 0; }
    } else if (b.phase === 'dodge') {
      // 아날로그 조이스틱 360도 정밀 이동 + 키보드 방향키
      const v = this.moveVector();
      B.battleStepDodge(b, dt, { x: v.x, y: v.y });
    }

    if (b.phase === 'done') this.finishBattle();
  }

  finishBattle() {
    const b = this.battle;
    if (!b) return;
    const res = b.result;
    if (res === 'dead') { this.enterGameOver(); return; }
    B.battleApplyToState(b, this.state);
    if (b.lastReward && b.lastReward.lvUp > 0) this.later(0.1, () => this.audio.sfx('levelup'));
    const eid = b.enemyId;
    const extraStage = b.enemy.extra || 0;
    this.battle = null;
    this.mode = 'overworld';
    this.encMeter = createEncounterMeter();
    this.encMeter.grace = ENC_MIN_DIST + ENC_STEP;
    this.zoneBannerT = 0;
    if (this.zone) this.updateCamera();

    // 도전 단계 (EXTRA) 보스 — 클리어(격파 또는 자비) 시 다음 단계 해금 / 3단계는 완전 정복 엔딩
    if (extraStage) { this.finishExtraBattle(extraStage, res); return; }

    if (eid === 'tutorial_fish') {
      // 공식 규칙: 첫 간고등어를 FIGHT로 처치 → 몰살모드 / MERCY(자비)로 살려 주면 → 불살모드.
      // 튜토리얼이 끝난 실제 결과(res)로만 확정하고, 이미 확정된 루트는 그대로 둔다.
      const next = resolveRoute(this.state.route, res === 'spare' ? 'spare' : res === 'kill' ? 'kill' : null);
      if (next && next !== this.state.route) this.setRoute(next);
      this.spawnRoamers();   // 튜토리얼 완료 → 드디어 꽃밭에 몬스터 로머가 나타난다
      this.openDialogue({ lines: ROUTE_LOCKED[this.state.route] || ['* 길이 열렸어요.'] });
    } else if (eid === 'defender') {
      this.state.flags.defender_done = true;
      if (res === 'spare') this.state.flags.defender_spared = true;
      else if (res === 'kill') this.state.flags.defender_killed = true;
      this.openDialogue({ lines: res === 'spare' ? DEFENDER_AFTER.spare : DEFENDER_AFTER.kill });
    } else if (eid === 'bee_final') {
      this.state.flags.final_done = true;
      this.state.flags.bee_spared = true;
      this.state.cleared = true;
      this.state.extraUnlocked = true;
      this.state.flags[EXTRA_UNLOCK_FLAG] = true;
      const pl = this.player;
      this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
      saveToStorage(safeStorage(), this.state);
      this.startEnding('pacifist');
      return;
    } else if (eid === 'user') {
      this.state.flags.final_done = true;
      this.state.flags.user_killed = true;
      this.state.cleared = true;
      this.state.extraUnlocked = true;
      this.state.flags[EXTRA_UNLOCK_FLAG] = true;
      const pl = this.player;
      this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
      saveToStorage(safeStorage(), this.state);
      this.startEnding('genocide');
      return;
    }
    this.audio.playBgm(this.zone.music);
  }

  // ── 게임 오버 ─────────────────────────────────────────────
  enterGameOver() {
    this.mode = 'gameover';
    this.battle = null;
    this.gameover = { t: 0 };
    this.ui.gameoverIdx = 0;
    this.audio.stopBgm();
    this.audio.sfx('gameover');
  }

  updateGameOver(dt, edges) {
    const go = this.gameover;
    go.t += dt;
    if (go.t < 0.8) return;
    for (const e of edges) {
      if (e === 'up' || e === 'down') { this.ui.gameoverIdx = 1 - this.ui.gameoverIdx; this.audio.sfx('move'); }
      else if (e === 'confirm') {
        if (this.ui.gameoverIdx === 0) {
          const s = loadFromStorage(safeStorage());
          this.state = s || defaultSave();
          if (!s) this.state.items = { honeybread: 2 };
          this.gameover = null;
          this.enterZone(this.state.zone, { x: this.state.x, y: this.state.y, dir: this.state.dir, banner: true });
          this.mode = 'overworld';
          this.audio.sfx('select');
          return;
        }
        this.gameover = null;
        this.goTitle();
        return;
      }
    }
  }

  // ── 엔딩 ──────────────────────────────────────────────────
  startEnding(type) {
    const e = type === 'extra' ? CHAMPION_ENDING : ENDINGS[type];
    if (!e) return;
    // 본편 엔딩(불살/몰살) 클리어 또는 도전 3단계 완전 정복 → 도전 단계 (EXTRA) 해금을 세이브에 기록
    if (this.state) {
      this.state.cleared = true;
      this.state.extraUnlocked = true;
      this.state.flags[EXTRA_UNLOCK_FLAG] = true;
      if (type === 'extra') {
        this.state.flags[EXTRA_CHAMPION_FLAG] = true;
        this.state.extraProgress = EXTRA_STAGES.length;
      }
      saveToStorage(safeStorage(), this.state);
    }
    this.ending = {
      type, title: e.title, lines: e.lines.slice(),
      idx: 0, shown: 0, done: false, phase: 'lines',
      credits: (type === 'extra' ? e.credits : CREDITS).slice(), creditShown: 0,
    };
    this.mode = 'ending';
    this.battle = null;
    this.audio.stopBgm();
    this.audio.playBgm(type === 'genocide' ? 'gameover' : 'victory');
    if (type === 'pacifist') this.audio.sfx('spare');
    if (type === 'extra') { this.audio.sfx('champion'); this.later(0.5, () => this.audio.sfx('cosmic')); }
  }

  updateEnding(dt, edges) {
    const e = this.ending;
    if (!e) { this.goTitle(); return; }
    if (e.phase === 'lines') {
      if (!e.done) {
        const full = e.lines[e.idx] || '';
        e.shown += dt * 26;
        this.blipAcc += dt * 26;
        if (this.blipAcc > 3.0) { this.blipAcc = 0; this.audio.sfx('blip', { pitch: e.type === 'pacifist' ? 2 : -3 }); }
        if (e.shown >= full.length) { e.shown = full.length; e.done = true; }
      }
      for (const ev of edges) {
        if (ev !== 'confirm' && ev !== 'cancel') continue;
        if (!e.done) { e.shown = (e.lines[e.idx] || '').length; e.done = true; }
        else {
          e.idx++;
          if (e.idx >= e.lines.length) { e.phase = 'credits'; e.creditShown = 0; this.audio.sfx('select'); return; }
          e.shown = 0; e.done = false; this.blipAcc = 0;
        }
      }
    } else {
      if (e.creditShown < e.credits.length) e.creditShown = Math.min(e.credits.length, e.creditShown + dt * 2.4);
      for (const ev of edges) {
        if (ev !== 'confirm' && ev !== 'cancel') continue;
        if (e.creditShown < e.credits.length) { e.creditShown = e.credits.length; this.audio.sfx('select'); }
        else { this.ending = null; this.goTitle(isExtraUnlocked(this.state) ? 'extra' : null); this.audio.sfx('select'); return; }
      }
    }
  }

  // ── QA 디버그 헬퍼 ─────────────────────────────────────────
  debugTeleport(zoneId, x, y, dir = 'down') {
    this.dialogue = null; this.encFx = null;
    this.enterZone(zoneId, { x, y, dir, banner: false });
    this.mode = 'overworld';
  }
  debugSave() {
    const pl = this.player;
    this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
    return saveToStorage(safeStorage(), this.state);
  }
}

// ── 브라우저 부트 ─────────────────────────────────────────────
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const boot = () => {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    try {
      const game = new Game(canvas);
      window.__beetale = game;
      game.init();
      game.start();
    } catch (err) {
      console.error('Bee-tale boot failed:', err);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
