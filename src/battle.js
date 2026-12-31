// Bee-tale 전투 상태 머신 (순수 모듈 — 렌더/오디오 없이 동작, Node 테스트 가능)
import {
  ENEMIES, ITEMS, HEART_SPEED, HEART_R, INVULN_TIME, DODGE_CY, EXP_TABLE, statsForLv, statsForChar, charFor, BOX,
} from './config.js?v=5';
import { PATTERNS, NON_HAZARD, advanceTimed, timedExpired } from './patterns.js?v=5';

export const COMMANDS = ['fight', 'act', 'item', 'mercy'];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emit(b, type, data) {
  b.events.push({ type, ...(data || {}) });
}

function setMsgs(b, lines, after = null) {
  b.msgs = lines.slice();
  b.msgDone = false;
  b.phase = 'msg';
  b.after = after;
  b.phaseT = 0;
  for (const ln of lines) emit(b, 'text', { len: ln.length });
}

export function createBattle(player, enemyId, opts = {}) {
  const def = ENEMIES[enemyId];
  if (!def) throw new Error('unknown enemy: ' + enemyId);
  const seed = (opts.seed ?? Math.floor(Math.random() * 1e9)) >>> 0;
  // 플레이어 캐릭터별 고유 능력치 (하트 이동 속도 · 피적 무적 시간 · 방어 · 회복 효율 · ATK)
  const ch = charFor(player.char);
  const mods = ch.mods;
  const baseAtk = player.atk;
  const b = {
    seed, rng: mulberry32(seed),
    enemyId, enemy: def,
    hp: def.hp, maxHp: def.hp,
    player: {
      lv: player.lv, exp: player.exp,
      hp: Math.min(player.hp, player.maxHp), maxHp: player.maxHp, atk: baseAtk,
      gold: player.gold || 0, items: { ...(player.items || {}) },
      char: ch.id, speed: mods.speed, invuln: INVULN_TIME * mods.invuln, heal: mods.heal, def: mods.def,
    },
    phase: 'msg', msgs: def.introLines ? def.introLines.slice() : [def.intro], msgDone: false, after: 'menu', phaseT: 0,
    result: null, turn: 0,
    spareable: false, actFlags: {}, acted: {},
    cmdIdx: 0, subKind: null, subIdx: 0, subList: [],
    aim: null,
    fx: { slash: 0, dmg: 0, crit: false, blocked: false, enemyFlash: 0, enemyShake: 0, spareFx: 0, numberT: 0, numberX: 160, numberY: 52 },
    dodge: null,
    events: [],
    lastReward: null,
    // ?v=4 버프 아이템 효과 (전투 중 N턴 유지) — turns 0 이면 효과 없음
    buff: { atk: 0, def: 0, speed: 1, invuln: 0, turns: 0 },
    talkLine: null,
    _lastPattern: null,
    _spareAnnounced: false,
  };
  updateSpareable(b);
  return b;
}

// ── 메시지 ────────────────────────────────────────────────
export function battleAdvanceMessage(b) {
  if (b.phase !== 'msg') return;
  if (!b.msgDone) { b.msgDone = true; return; }
  b.msgs.shift();
  b.msgDone = false;
  if (b.msgs.length === 0) runAfter(b);
}

function runAfter(b) {
  const a = b.after;
  b.after = null;
  b.phaseT = 0;
  if (a === 'menu') { b.phase = 'menu'; b.subKind = null; b.subList = []; b.subIdx = 0; }
  else if (a === 'start_dodge') startDodge(b);
  else if (a === 'enemy_turn') queueEnemyTurn(b);
  else if (a === 'finish') { b.phase = 'done'; }
  else { b.phase = 'menu'; b.subKind = null; b.subList = []; }
}

// ── 커맨드 ────────────────────────────────────────────────
export function battleMoveCommand(b, d) {
  if (b.phase !== 'menu') return;
  b.cmdIdx = (b.cmdIdx + d + 4) % 4;
  emit(b, 'move');
}

export function battleSetCommand(b, idx) {
  if (b.phase !== 'menu') return;
  b.cmdIdx = ((idx % 4) + 4) % 4;
}

export function battleSelectCommand(b) {
  if (b.phase !== 'menu') return;
  const cmd = COMMANDS[b.cmdIdx];
  b.subIdx = 0;
  b.subKind = null;
  b.subList = [];
  if (cmd === 'fight') {
    b.phase = 'aim'; b.aim = { pos: 0, dir: 1, speed: 1.35, t: 0 };
    emit(b, 'select');
  } else if (cmd === 'act') {
    b.phase = 'sub'; b.subKind = 'act'; b.subIdx = 0;
    b.subList = b.enemy.acts.map((a) => ({ id: a.id, name: a.name, desc: a.desc || '', disabled: false }));
    emit(b, 'select');
  } else if (cmd === 'item') {
    b.phase = 'sub'; b.subKind = 'item'; b.subIdx = 0;
    b.subList = [];
    for (const id of Object.keys(b.player.items)) {
      const n = b.player.items[id];
      if (n > 0 && ITEMS[id]) b.subList.push({ id, name: `${ITEMS[id].name}  x${n}`, desc: ITEMS[id].desc, disabled: false });
    }
    if (!b.subList.length) b.subList = [{ id: 'none', name: '(아이템 없음)', desc: '가진 아이템이 없어요.', disabled: true }];
    emit(b, 'select');
  } else if (cmd === 'mercy') {
    b.phase = 'sub'; b.subKind = 'mercy'; b.subIdx = 0;
    b.subList = [
      { id: 'spare', name: '자비 주기', desc: b.spareable ? '노란 이름의 적에게 자비를 베풀어요.' : '아직 자비를 구할 수 없어요.', disabled: !b.spareable },
      { id: 'flee', name: '도망가기', desc: (b.enemy.boss || b.enemy.noFlee) ? '이 상대에게서는 도망칠 수 없어요.' : '전투에서 도망쳐요.', disabled: !!(b.enemy.boss || b.enemy.noFlee) },
    ];
    emit(b, 'select');
  }
}

export function battleMoveSub(b, d) {
  if (b.phase !== 'sub' || !b.subList.length) return;
  b.subIdx = (b.subIdx + d + b.subList.length) % b.subList.length;
  emit(b, 'move');
}

export function battleCancelSub(b) {
  if (b.phase !== 'sub') return;
  b.phase = 'menu'; b.subKind = null; b.subList = []; b.subIdx = 0;
  emit(b, 'cancel');
}

export function battleConfirmSub(b) {
  if (b.phase !== 'sub') return;
  const item = b.subList[b.subIdx];
  if (!item) return;
  if (item.disabled) {
    const msg = b.subKind === 'mercy' && item.id === 'spare'
      ? '* 아직 자비를 구할 수 없어요. 먼저 ACT로 마음을 열어 보세요.'
      : b.subKind === 'mercy' && item.id === 'flee'
        ? '* 도망칠 수 없어요!'
        : '* 사용할 수 없어요.';
    emit(b, 'cancel');
    setMsgs(b, [msg], 'menu');
    return;
  }
  if (b.subKind === 'act') battleAct(b, item.id);
  else if (b.subKind === 'item') battleUseItem(b, item.id);
  else if (b.subKind === 'mercy') battleMercy(b, item.id);
}

// ── ACT ───────────────────────────────────────────────────
export function actCount(b) {
  return Object.values(b.acted || {}).reduce((s, n) => s + n, 0);
}

// 자비 가능 조건: spareFlags(ACT 플래그) + 누적 ACT 횟수(spareActs) + 버틴 적 턴 수(spareMinTurns)
export function updateSpareable(b) {
  if (b.enemy.unsaveable) { b.spareable = false; return; }
  const flagsOk = b.enemy.spareFlags.every((f) => !!b.actFlags[f]);
  const actsOk = actCount(b) >= (b.enemy.spareActs || 0);
  const turnsOk = (b.turn || 0) >= (b.enemy.spareMinTurns || 0);
  b.spareable = flagsOk && actsOk && turnsOk;
}

export function battleAct(b, actId) {
  if (b.phase !== 'sub' && b.phase !== 'menu') return;
  const act = b.enemy.acts.find((a) => a.id === actId);
  if (!act) return;
  b.subKind = null; b.subList = []; b.subIdx = 0;
  b.acted[actId] = (b.acted[actId] || 0) + 1;
  if (act.flag) b.actFlags[act.flag] = true;
  updateSpareable(b);
  emit(b, 'act', { id: actId });
  const lines = [...act.text];
  // ?v=4 단계별 반응 대사 (mercyStages: 누적 ACT·버틴 턴이 쌓이면 단계별로 반응이 바뀜)
  const stages = b.enemy.mercyStages;
  if (stages) {
    if (b._stageShown === undefined) b._stageShown = 0;
    const totalActs = actCount(b);
    while (b._stageShown < stages.length) {
      const st = stages[b._stageShown];
      if (totalActs >= st.acts && (b.turn || 0) >= (st.turns || 0)) {
        if (st.line && !lines.includes(st.line)) lines.push(st.line);
        b._stageShown++;
      } else break;
    }
  }
  if (b.spareable && !b._spareAnnounced) {
    b._spareAnnounced = true;
    lines.push(`* ${b.enemy.short}의 이름이 노랗게 빛나요! (MERCY → 자비 주기 가능)`);
  }
  setMsgs(b, lines, 'enemy_turn');
}

// ── ITEM ──────────────────────────────────────────────────
// 버프 아이템 효과를 전투 상태에 반영 (같은 종류는 더 센 값으로 덮어쓰고, 지속 턴은 더 긴 쪽)
export function applyBuff(b, buff) {
  if (!buff) return;
  if (!b.buff || b.buff.turns <= 0) b.buff = { atk: 0, def: 0, speed: 1, invuln: 0, turns: 0 };
  b.buff.atk = Math.max(b.buff.atk, buff.atk || 0);
  b.buff.def = Math.max(b.buff.def, buff.def || 0);
  b.buff.speed = Math.max(b.buff.speed, buff.speed || 1);
  b.buff.invuln = Math.max(b.buff.invuln, buff.invuln || 0);
  b.buff.turns = Math.max(b.buff.turns, buff.turns || 1);
}

// 탄막 한 번이 끝날 때마다 버프 지속 턴 -1, 0이 되면 해제
export function tickBuff(b) {
  if (!b.buff || b.buff.turns <= 0) return;
  b.buff.turns -= 1;
  if (b.buff.turns <= 0) {
    b.buff = { atk: 0, def: 0, speed: 1, invuln: 0, turns: 0 };
    emit(b, 'buff_end');
  }
}

export function buffDesc(buff) {
  const parts = [];
  if (buff.atk) parts.push(`ATK +${buff.atk}`);
  if (buff.def) parts.push(`DEF +${buff.def}`);
  if (buff.speed && buff.speed !== 1) parts.push(`하트 속도 ×${buff.speed}`);
  if (buff.invuln) parts.push(`무적 시간 +${buff.invuln}초`);
  return `${buff.turns || 3}턴 동안 ${parts.join(' · ')}!`;
}

export function battleUseItem(b, itemId) {
  const it = ITEMS[itemId];
  if (!it) return;
  const cnt = b.player.items[itemId] || 0;
  if (cnt <= 0) return;
  b.subKind = null; b.subList = []; b.subIdx = 0;
  b.player.items[itemId] = cnt - 1;
  if (b.player.items[itemId] <= 0) delete b.player.items[itemId];
  const before = b.player.hp;
  let healed = 0;
  if (it.heal) {
    const healAmt = Math.max(1, Math.round(it.heal * (b.player.heal || 1)));
    b.player.hp = Math.min(b.player.maxHp, b.player.hp + healAmt);
    healed = b.player.hp - before;
  }
  if (it.buff) applyBuff(b, it.buff);
  emit(b, it.buff ? 'buff' : 'heal', { itemId, healed });
  let msg = `* ${it.name}을(를) 사용했어요.`;
  if (it.heal) msg += ` HP를 ${healed} 회복했어요!`;
  if (it.buff) msg += ` ${buffDesc(it.buff)}`;
  setMsgs(b, [msg], 'enemy_turn');
}

// ── MERCY ─────────────────────────────────────────────────
export function battleMercy(b, choice) {
  b.subKind = null; b.subList = []; b.subIdx = 0;
  if (choice === 'spare') {
    if (!b.spareable) {
      emit(b, 'cancel');
      setMsgs(b, ['* 아직 자비를 구할 수 없어요. 먼저 ACT로 마음을 열어 보세요.'], 'menu');
      return;
    }
    const gift = Math.ceil(b.enemy.gold / 2);
    const lines = [...b.enemy.spareText];
    if (gift > 0 && !lines.some((l) => /G \+/.test(l))) lines.push(`* 호의의 선물로 G +${gift} 를 받았어요.`);
    b.player.gold += gift;
    b.lastReward = { exp: 0, gold: gift, lvUp: 0 };
    b.result = 'spare';
    b.fx.spareFx = 1;
    emit(b, 'spare');
    setMsgs(b, lines, 'finish');
    return;
  }
  if (choice === 'flee') {
    if (b.enemy.boss || b.enemy.noFlee) {
      emit(b, 'cancel');
      setMsgs(b, ['* 도망칠 수 없어요!'], 'menu');
      return;
    }
    b.result = 'flee';
    emit(b, 'flee');
    setMsgs(b, ['* 무사히 도망쳤어요!'], 'finish');
  }
}

// ── FIGHT ─────────────────────────────────────────────────
export function battleAimStep(b, dt) {
  if (b.phase !== 'aim' || !b.aim) return;
  const a = b.aim;
  dt = Math.min(Math.max(dt, 0), 0.05);
  a.t += dt;
  a.pos += a.dir * a.speed * dt;
  if (a.pos >= 1) { a.pos = 2 - a.pos; a.dir = -1; }
  if (a.pos <= 0) { a.pos = -a.pos; a.dir = 1; }
}

export function aimQuality(pos) {
  return Math.max(0, Math.min(1, 1 - Math.abs(pos - 0.5) / 0.5));
}

export function fightDamage(b, q) {
  const base = (b.player.atk + ((b.buff && b.buff.turns > 0) ? b.buff.atk : 0)) * 2 + 6 - b.enemy.def;
  let dmg = Math.max(1, Math.round(base * (0.55 + 1.25 * q)));
  const crit = q >= 0.9;
  if (crit) dmg = Math.round(dmg * 1.35);
  return { dmg, crit };
}

export function battleAimConfirm(b) {
  if (b.phase !== 'aim' || !b.aim) return null;
  const q = aimQuality(b.aim.pos);
  let { dmg, crit } = fightDamage(b, q);
  const blocked = !!b.enemy.noKill;
  if (blocked) { dmg = 0; crit = false; }
  b.aim = null;
  if (!blocked) b.hp = Math.max(0, b.hp - dmg);
  b.fx.dmg = dmg; b.fx.crit = crit; b.fx.blocked = blocked;
  b.fx.slash = 1; b.fx.enemyFlash = blocked ? 0 : 1; b.fx.enemyShake = blocked ? 0 : 1; b.fx.numberT = 0;
  b.fx.numberX = 160 + (b.rng() * 34 - 17); b.fx.numberY = 46;
  b.phase = 'fight_fx'; b.phaseT = 0;
  emit(b, 'slash', { dmg, crit, blocked });
  return { dmg, crit, q, blocked };
}

function applyKill(b) {
  const def = b.enemy;
  b.player.gold += def.gold;
  b.player.exp += def.exp;
  const lvMsgs = [];
  let gained = 0;
  while (b.player.lv < EXP_TABLE.length && b.player.exp >= EXP_TABLE[b.player.lv]) {
    b.player.lv += 1; gained++;
    const st = statsForChar(b.player.char, b.player.lv);
    b.player.maxHp = st.maxHp; b.player.atk = st.atk; b.player.hp = st.maxHp;
    lvMsgs.push(`* LV이 ${b.player.lv}이 되었어요! (최대 HP ${st.maxHp}, ATK ${st.atk})`);
  }
  b.lastReward = { exp: def.exp, gold: def.gold, lvUp: gained };
  return { reward: b.lastReward, lvMsgs };
}

// main 이 FIGHT 연출(약 0.9초)이 끝난 뒤 호출
export function battleAfterFight(b) {
  if (b.phase !== 'fight_fx') return;
  const lines = [];
  if (b.fx.blocked) {
    // 죽일 수 없는 상대 (Bee)
    lines.push(`* 공격이 통하지 않아요! ${b.enemy.name}는 쓰러뜨릴 수 없어요.`);
    lines.push('* …자비(MERCY)로 살려 줄 수밖에 없어요!');
    setMsgs(b, lines, 'enemy_turn');
    return;
  }
  if (b.fx.crit) lines.push('* 크리티컬 히트!!');
  if (b.hp <= 0) {
    const { reward, lvMsgs } = applyKill(b);
    lines.push(...b.enemy.killText);
    lines.push(`* EXP +${reward.exp}, G +${reward.gold} 을 얻었어요.`);
    lines.push(...lvMsgs);
    b.result = 'kill';
    setMsgs(b, lines, 'finish');
  } else {
    lines.push(`* ${b.enemy.short}에게 ${b.fx.dmg}의 피해를 입혔어요!`);
    setMsgs(b, lines, 'enemy_turn');
  }
}

// ── 적 턴 / 탄막 ──────────────────────────────────────────
export function enemyPhase(b) {
  if (!b.enemy.final) return 1;
  if (b.hp <= b.maxHp / 3) return 3;
  if (b.hp <= (b.maxHp * 2) / 3) return 2;
  return 1;
}

export function pickPattern(b) {
  const list = b.enemy.patterns;
  if (list.length === 1) return list[0];
  if (b.enemy.cycle) return list[Math.max(0, b.turn - 1) % list.length];
  if (b.enemy.final) return list[Math.min(list.length - 1, enemyPhase(b) - 1)];
  return b.hp <= b.maxHp * 0.55 ? list[1] : list[0];
}

export function enemyDamage(b) {
  let dmg = b.enemy.atk;
  if (b.enemy.final && !b.enemy.cycle && enemyPhase(b) >= 3) dmg += 1;
  if (b.spareable && !b.enemy.unsaveable) dmg = Math.max(1, dmg - 1);
  // 캐릭터 고유 방어 (기사는 -1 → 더 아프고, 궁수는 +1 → 덜 아프다)
  const pdef = b.player.def || 0;
  if (pdef !== 0) dmg = Math.max(1, dmg - pdef);
  // ?v=4 방어 버프 (이끼 방패약 · 수정 방울 · 수정 이슬차 · 황금 만병초)
  const bdef = (b.buff && b.buff.turns > 0) ? (b.buff.def || 0) : 0;
  if (bdef !== 0) dmg = Math.max(1, dmg - bdef);
  return dmg;
}

function queueEnemyTurn(b) {
  b.turn++;
  updateSpareable(b);   // ?v=4 버틴 턴 수 조건(spareMinTurns) 반영
  const pat = pickPattern(b);
  const lines = [b.enemy.turnMsg];
  if (b._lastPattern && pat.id !== b._lastPattern) {
    lines.push(b.enemy.cycle
      ? `* ${b.enemy.name}의 공격이 바뀌었어요!`
      : (b.enemy.final
        ? `* ${b.enemy.name}의 기세가 달라졌어요!`
        : `* ${b.enemy.name}의 공격이 달라졌어요!`));
  }
  b._lastPattern = pat.id;
  b.talkLine = b.enemy.talk[Math.floor(b.rng() * b.enemy.talk.length)];
  emit(b, 'enemy_turn');
  setMsgs(b, lines, 'start_dodge');
}

export function startDodge(b) {
  const pat = pickPattern(b);
  const w = pat.box.w, h = pat.box.h;
  const box = { x: 160 - w / 2, y: DODGE_CY - h / 2, w, h };
  b.dodge = {
    pattern: pat.id, dur: pat.dur, t: 0, box,
    x: 160, y: DODGE_CY, r: HEART_R,
    invuln: 0, hitFlash: 0, hits: 0,
    bullets: [], state: {}, ended: false,
  };
  b.phase = 'dodge'; b.phaseT = 0;
  emit(b, 'dodge_start', { pattern: pat.id });
}

export function bulletHitsHeart(bl, hx, hy, hr) {
  if (bl.kind === 'wall' || bl.kind === 'beam') {
    const nx = Math.max(bl.x, Math.min(hx, bl.x + bl.w));
    const ny = Math.max(bl.y, Math.min(hy, bl.y + bl.h));
    return Math.hypot(hx - nx, hy - ny) < hr;
  }
  return Math.hypot(hx - bl.x, hy - bl.y) < (bl.r || 0) + hr;
}

function bulletOut(bl, box) {
  const M = 40;
  if (timedExpired(bl)) return true;
  if (NON_HAZARD.has(bl.kind) || bl.kind === 'beam') return false;
  if (bl.kind === 'wall') {
    return bl.x > box.x + box.w + M || bl.x + bl.w < box.x - M || bl.y > box.y + box.h + M || bl.y + bl.h < box.y - M;
  }
  return bl.x < box.x - M || bl.x > box.x + box.w + M || bl.y < box.y - M || bl.y > box.y + box.h + M;
}

export function hitPlayer(b, dmg) {
  const d = b.dodge;
  b.player.hp = Math.max(0, b.player.hp - dmg);
  const binv = (b.buff && b.buff.turns > 0) ? (b.buff.invuln || 0) : 0;
  if (d) { d.invuln = (b.player.invuln || INVULN_TIME) + binv; d.hitFlash = 0.3; d.hits++; }
  emit(b, 'hurt', { dmg });
}

// 반환: null | { ended:true } | { dead:true }
export function battleStepDodge(b, dt, mv = { x: 0, y: 0 }) {
  if (b.phase !== 'dodge' || !b.dodge) return null;
  const d = b.dodge;
  dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.05) : 0;
  d.t += dt;
  if (d.invuln > 0) d.invuln = Math.max(0, d.invuln - dt);
  if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);

  let mx = mv.x || 0, my = mv.y || 0;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const bspeed = (b.buff && b.buff.turns > 0) ? (b.buff.speed || 1) : 1;
  const hs = HEART_SPEED * (b.player.speed || 1) * bspeed;
  d.x = Math.max(d.box.x + d.r, Math.min(d.box.x + d.box.w - d.r, d.x + mx * hs * dt));
  d.y = Math.max(d.box.y + d.r, Math.min(d.box.y + d.box.h - d.r, d.y + my * hs * dt));

  PATTERNS[d.pattern].update(d, dt, d.t, b.rng);
  advanceTimed(d, dt);

  for (const bl of d.bullets) {
    if (NON_HAZARD.has(bl.kind) || bl.kind === 'beam') continue;
    bl.x += (bl.vx || 0) * dt;
    bl.y += (bl.vy || 0) * dt;
  }

  if (d.invuln <= 0) {
    for (const bl of d.bullets) {
      if (NON_HAZARD.has(bl.kind)) continue;
      if (bl.kind === 'beam' && bl.t < bl.warnT) continue; // 발사 예고 중에는 무해
      if (bulletHitsHeart(bl, d.x, d.y, d.r)) {
        hitPlayer(b, enemyDamage(b));
        break;
      }
    }
  }

  d.bullets = d.bullets.filter((bl) => !bulletOut(bl, d.box));

  if (b.player.hp <= 0) {
    b.dodge = null;
    b.result = 'dead';
    b.phase = 'done';
    emit(b, 'player_die');
    return { dead: true };
  }
  if (d.t >= d.dur) {
    b.dodge = null;
    b.phase = 'menu'; b.subKind = null; b.subList = []; b.subIdx = 0;
    b.phaseT = 0;
    tickBuff(b);   // 버프 아이템 지속 턴 -1 (탄막 한 번 끝날 때마다)
    emit(b, 'dodge_end');
    return { ended: true };
  }
  return null;
}

// 전투 결과를 세이브 상태에 반영
export function battleApplyToState(b, state) {
  state.lv = b.player.lv;
  state.exp = b.player.exp;
  state.maxHp = b.player.maxHp;
  state.atk = b.player.atk;
  state.gold = b.player.gold;
  state.items = { ...b.player.items };
  state.hp = b.result === 'dead' ? Math.max(1, Math.floor(b.player.maxHp / 2)) : Math.max(1, b.player.hp);
  return state;
}

// 메인 렌더에서 사용: 현재 보여 줄 메뉴 설명 문구
export function menuFlavor(b) {
  const f = b.enemy.flavor;
  if (b.phase === 'menu') return f[b.turn % f.length];
  return '';
}
