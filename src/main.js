// Bee-tale 메인 게임 루프 — 오버월드/대화/상점/메뉴/전투/엔딩/입력/레이아웃
import { VW, VH, TILE, PLAYER_SPEED, ITEMS, ITEM_MAX, SHOP_STOCK, ENC_MIN_DIST, ENC_STEP, SAVE_KEY, ROUTE_LABEL } from './config.js?v=1';
import { ZONES, mapWidth, mapHeight } from './maps.js?v=1';
import {
  NPCS, OPENING_LINES, OPENING_TEXT, ENDINGS, CREDITS, DEFENDER_INTRO_LINES, BEE_INTRO_LINES,
  BEE_SPARE_TEXT, USER_INTRO_LINES, USER_KILL_TEXT, ROUTE_LOCKED, DEFENDER_AFTER,
} from './story.js?v=1';
import { stripRich } from './text.js?v=1';
import { defaultSave, loadFromStorage, saveToStorage, hasSave, saveSummary } from './save.js?v=1';
import { createTouchGuard } from './touchguard.js?v=1';
import {
  moveWithCollision, clampCamera, checkExit, checkTrigger, pickInteractable,
  createEncounterMeter, stepEncounterMeter, tileUnder,
} from './world.js?v=1';
import * as B from './battle.js?v=1';
import { AudioEngine } from './audio.js?v=1';
import {
  Renderer, renderOverworld, renderBattle, renderTitle, renderIntro, renderShop,
  renderPauseMenu, renderGameOver, renderEnding,
} from './render.js?v=1';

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
    this.zoneBannerT = 0;
    this.toastMsg = null;
    this.timers = [];
    this.ui = {
      titleItems: [], titleIdx: 0, shop: null, menu: null, gameoverIdx: 0,
    };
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
    // 투터치 줌 방지 (핀치·더블탭·제스처)
    this.touchGuard = createTouchGuard();
    this.touchGuard.install(document, window);
    this.audio.armUnlock(window);
    this.goTitle();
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
  goTitle() {
    this.mode = 'title';
    this.battle = null; this.dialogue = null; this.ending = null; this.gameover = null; this.encFx = null;
    this.refreshTitle();
    this.audio.stopBgm();
    this.audio.playBgm('title');
  }

  refreshTitle() {
    const st = safeStorage();
    const sum = saveSummary(st);
    const items = [{ label: '새로 시작' }];
    if (sum) items.push({ label: '이어하기', sub: `${sum.zoneName} · LV ${sum.lv} · HP ${sum.hp}/${sum.maxHp} · G ${sum.gold}` });
    else items.push({ label: '이어하기', disabled: true, sub: '저장된 여정이 없어요' });
    this.ui.titleItems = items;
    this.ui.titleIdx = sum ? 1 : 0;
  }

  startNewGame() {
    this.state = defaultSave();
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
    this.zoneBannerT = opts.banner === false ? 0 : 2.6;
    this.updateCamera();
    this.audio.playBgm(this.zone.music);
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
        if (this.ui.titleIdx === 0) this.startNewGame();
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
    const held = this.input.held;
    let dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    let dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    let moved = 0;
    const stepX = dx, stepY = dy;
    if (dx !== 0 || dy !== 0) {
      if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }
      if (stepX !== 0) pl.dir = stepX > 0 ? 'right' : 'left';
      if (stepY !== 0 && (stepX === 0 || Math.abs(stepY) > 0)) {
        if (stepX === 0) pl.dir = stepY > 0 ? 'down' : 'up';
      }
      if (stepX !== 0 && stepY !== 0) pl.dir = stepX > 0 ? 'right' : 'left';
      const res = moveWithCollision(zone, pl.x, pl.y, dx * PLAYER_SPEED * dt, dy * PLAYER_SPEED * dt);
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
    }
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

  setRoute(route) {
    this.state.route = route;
    this.state.flags.route = route;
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
    const info = [
      `장소: ${this.zone ? this.zone.name : '-'}`,
      `루트: ${st.route ? `${ROUTE_LABEL[st.route].icon} ${ROUTE_LABEL[st.route].name} (${ROUTE_LABEL[st.route].en})` : '미정'}`,
      `LV ${st.lv} · EXP ${st.exp} · ATK ${st.atk}`,
      `HP ${st.hp}/${st.maxHp} · G ${st.gold}`,
      `아이템: ${inv}`,
      `저장: 황금 꽃 앞에서 Z (${this.saveCount}회)`,
    ];
    const items = ['계속하기', this.audio.muted ? '🔇 음악 켜기' : '🔊 음악 끄기', '타이틀로'];
    const prev = this.ui.menu ? this.ui.menu.idx : 0;
    this.ui.menu = { idx: Math.min(prev, items.length - 1), items, info };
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
        if (m.idx === 0) { this.ui.menu = null; this.mode = 'overworld'; this.audio.sfx('select'); return; }
        if (m.idx === 1) { this.audio.sfx('select'); this.toggleMute(); this.refreshMenu(); continue; }
        if (m.idx === 2) { this.ui.menu = null; this.audio.sfx('cancel'); this.goTitle(); return; }
      }
    }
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
    this.audio.playBgm(b.enemy.boss ? 'boss' : 'battle');
    this.audio.sfx('start');
  }

  onBattleEvent(ev) {
    switch (ev.type) {
      case 'text': this.battleShown = 0; this.blipAcc = 0; break;
      case 'move': this.audio.sfx('move'); break;
      case 'select': this.audio.sfx('select'); break;
      case 'cancel': this.audio.sfx('cancel'); break;
      case 'act': this.enemyTalkT = 2.6; this.battleBubbleT = 2.6; this.audio.sfx('select'); break;
      case 'heal': this.audio.sfx('heal'); break;
      case 'spare': this.audio.sfx('spare'); break;
      case 'flee': this.audio.sfx('flee'); break;
      case 'slash':
        this.audio.sfx('slash');
        if (ev.blocked) { this.later(0.16, () => this.audio.sfx('cancel')); }
        else { this.enemyHurtT = 0.35; this.later(0.2, () => this.audio.sfx('hitEnemy')); }
        // 튜토리얼 간고등어전에서 FIGHT를 쓰면 몰살모드 확정!
        if (this.battle && this.battle.enemy.tutorial && !this.state.route) this.setRoute('genocide');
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
      const held = this.input.held;
      const mv = { x: (held.right ? 1 : 0) - (held.left ? 1 : 0), y: (held.down ? 1 : 0) - (held.up ? 1 : 0) };
      B.battleStepDodge(b, dt, mv);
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
    this.battle = null;
    this.mode = 'overworld';
    this.encMeter = createEncounterMeter();
    this.encMeter.grace = ENC_MIN_DIST + ENC_STEP;
    this.zoneBannerT = 0;
    this.updateCamera();

    if (eid === 'tutorial_fish') {
      if (res === 'spare' && !this.state.route) this.setRoute('pacifist');
      if (res === 'kill' && !this.state.route) this.setRoute('genocide');
      this.openDialogue({ lines: ROUTE_LOCKED[this.state.route] || ['* 길이 열렸어요.'] });
    } else if (eid === 'defender') {
      this.state.flags.defender_done = true;
      if (res === 'spare') this.state.flags.defender_spared = true;
      else if (res === 'kill') this.state.flags.defender_killed = true;
      this.openDialogue({ lines: res === 'spare' ? DEFENDER_AFTER.spare : DEFENDER_AFTER.kill });
    } else if (eid === 'bee_final') {
      this.state.flags.final_done = true;
      this.state.flags.bee_spared = true;
      const pl = this.player;
      this.state.x = pl.x; this.state.y = pl.y; this.state.dir = pl.dir;
      saveToStorage(safeStorage(), this.state);
      this.startEnding('pacifist');
      return;
    } else if (eid === 'user') {
      this.state.flags.final_done = true;
      this.state.flags.user_killed = true;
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
    const e = ENDINGS[type];
    this.ending = {
      type, title: e.title, lines: e.lines.slice(),
      idx: 0, shown: 0, done: false, phase: 'lines',
      credits: CREDITS.slice(), creditShown: 0,
    };
    this.mode = 'ending';
    this.battle = null;
    this.audio.stopBgm();
    this.audio.playBgm(type === 'pacifist' ? 'victory' : 'gameover');
    if (type === 'pacifist') this.audio.sfx('spare');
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
        else { this.ending = null; this.goTitle(); this.audio.sfx('select'); return; }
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
