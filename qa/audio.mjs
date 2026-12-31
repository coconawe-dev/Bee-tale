// Bee-tale ?v=3 오디오 QA — iOS/iPadOS Safari 무음 대응(오디오 세션 playback · resume · 무음버퍼 언락) +
// 마스터 버스 실제 출력 RMS 측정 (타이틀/오버월드/전투/보스/도전 보스/효과음) + 소리 버튼 UI 상태
import { chromium } from '/workspace/.headless/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const PORT = process.env.QA_PORT || 8891;
const URL = `http://127.0.0.1:${PORT}/index.html?v=5`;
const OUT = '/workspace/render-local/beetale-audio';
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 실제 iOS 처럼 첫 사용자 제스처 전에는 AudioContext 가 잠겨(suspended) 있도록 자동재생 예외 플래그를 주지 않는다
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
// iOS 17+/iPadOS Safari 의 navigator.audioSession 을 흉내내어 'playback' 설정을 실제로 검증한다
await ctx.addInitScript(() => {
  try { Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true }); } catch { /* */ }
});
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE-ERR', m.text().slice(0, 200)); } });
const ev = (fn, arg) => page.evaluate(fn, arg);
const press = async (k, ms = 80) => { await page.keyboard.press(k); await sleep(ms); };

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__beetale && window.__beetale.frames > 3, null, { timeout: 30000 });
await sleep(350);

// 0) 첫 제스처 전: 잠금 대기 상태 + 소리 버튼 아이콘 '🔈'
const pre = await ev(() => ({ status: __beetale.audio.status(), btn: document.getElementById('btn-sound').textContent, waiting: document.getElementById('btn-sound').classList.contains('waiting'), ctx: !!__beetale.audio.ctx && __beetale.audio.ctx.state }));
check(pre.status === 'locked' && pre.btn === '🔈' && pre.waiting, `제스처 전: 소리 상태 locked (ctx=${pre.ctx ? 'suspended' : '없음'}) · 버튼 '${pre.btn}' (잠금 대기 펄스)`);

// 1) 첫 사용자 제스처(캔버스 클릭) → AudioContext 생성 · resume · audioSession=playback · 무음 1샘플 언락
await page.mouse.click(512, 500);
await sleep(900);
const post = await ev(() => ({ state: __beetale.audio.ctx && __beetale.audio.ctx.state, status: __beetale.audio.status(), btn: document.getElementById('btn-sound').textContent, session: navigator.audioSession && navigator.audioSession.type, sr: __beetale.audio.ctx && __beetale.audio.ctx.sampleRate, track: __beetale.audio.trackId, playing: __beetale.audio.isPlaying }));
check(post.state === 'running', `첫 제스처 → AudioContext state=${post.state} (sampleRate ${post.sr})`);
check(post.status === 'playing' && post.btn === '🔊', `소리 버튼 아이콘 → '${post.btn}' (재생 가능)`);
check(post.session === 'playback', `navigator.audioSession.type = '${post.session}' (무음 스위치 켜져도 재생)`);
check(post.playing === true && post.track === 'title', `첫 제스처 → 타이틀 BGM 즉시 재생 (track=${post.track})`);

// 2) 신호 체인 점검 + 분석기 연결 (master → compressor → destination)
const chain = await ev(() => {
  const a = __beetale.audio; const c = a.ctx;
  const an = c.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
  a.master.connect(an); window.__an = an;
  return {
    hasMaster: !!a.master, hasComp: !!a.comp, hasMusic: !!a.musicGain, hasSfx: !!a.sfxGain,
    masterVol: a.volume, masterGain: a.master.gain.value, musicGain: a.musicGain.gain.value, sfxGain: a.sfxGain.gain.value,
    compThreshold: a.comp.threshold.value, compRatio: a.comp.ratio.value,
    outChannels: c.destination.maxChannelCount, masterOuts: a.master.numberOfOutputs, compOuts: a.comp.numberOfOutputs,
  };
});
check(chain.hasMaster && chain.hasComp && chain.hasMusic && chain.hasSfx && chain.masterOuts === 1 && chain.compOuts === 1, '마스터 버스 연결: musicGain/sfxGain → master → compressor → destination');
check(Math.abs(chain.masterGain - 0.95) < 0.01 && Math.abs(chain.musicGain - 0.7) < 0.01 && Math.abs(chain.sfxGain - 1.0) < 0.01, `볼륨: master ${chain.masterGain} · music ${chain.musicGain} · sfx ${chain.sfxGain} · compressor ${chain.compThreshold}dB/${chain.compRatio}:1`);

// RMS 측정 헬퍼 (master 버스 출력)
async function measure(ms = 1000) {
  return ev(async (ms) => {
    const an = window.__an; const buf = new Float32Array(an.fftSize);
    let peak = 0, sumSq = 0, n = 0, peakAbs = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      an.getFloatTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) { s += buf[i] * buf[i]; const a = Math.abs(buf[i]); if (a > peakAbs) peakAbs = a; }
      const rms = Math.sqrt(s / buf.length);
      if (rms > peak) peak = rms; sumSq += rms * rms; n++;
      await new Promise((r) => setTimeout(r, 18));
    }
    return { peak, avg: Math.sqrt(sumSq / Math.max(1, n)), peakAbs, n };
  }, ms);
}
const fmt = (m) => `peak ${m.peak.toFixed(4)} · avg ${m.avg.toFixed(4)} · peakAbs ${m.peakAbs.toFixed(3)}`;

// 3) 트랙별 BGM RMS (타이틀/오버월드/마을/일반전투/보스/승리/게임오버/도전 보스 2곡)
const TRACKS_EXPECT = ['title', 'overworld', 'village', 'battle', 'boss', 'victory', 'gameover',
  'tut_fish', 'mob_frog', 'mob_fly', 'mob_ice', 'mob_fire', 'boss_defender', 'boss_bee', 'boss_user', 'boss_god', 'extra_boss', 'infinity',
  'mob_snail', 'mob_shroom', 'mob_golem', 'mob_slime', 'mob_lantern', 'mob_bat', 'mob_fox', 'mob_knight',
  'marsh', 'frost', 'ember', 'observatory', 'sanctum'];
const trackRms = {};
for (const id of TRACKS_EXPECT) {
  await ev((tid) => { const a = __beetale.audio; a.stopBgm(); a.playBgm(tid); }, id);
  await sleep(280);
  const m = await measure(1100);
  trackRms[id] = m;
  const playing = await ev(() => ({ t: __beetale.audio.playingTrack, p: __beetale.audio.isPlaying }));
  check(m.peak > 0.02 && playing.p && playing.t === id, `BGM ${id}: ${fmt(m)}`);
  if (id === 'infinity') await page.screenshot({ path: `${OUT}/audio-title-playing.png` });
}

// 4) 도전 보스 전투에 각 보스 BGM·전용 효과음 연결 확인
await ev(() => { __beetale.startNewGame(); });
for (let i = 0; i < 10; i++) { if (await ev(() => __beetale.mode === 'overworld')) break; await ev(() => { const it = __beetale.intro; if (it) { it.shown = 999; it.done = true; } }); await press('z', 60); }
await sleep(200);
const ow = await ev(() => ({ track: __beetale.audio.playingTrack, isPlaying: __beetale.audio.isPlaying }));
check(ow.track === 'overworld' && ow.isPlaying, `오버월드 진입 → overworld BGM 재생 (${ow.track})`);
const owRms = await measure(900);
check(owRms.peak > 0.02, `오버월드 BGM 실측: ${fmt(owRms)}`);

const bossBgm = {};
for (const [eid, expect] of [['tutorial_fish', 'tut_fish'], ['frog', 'mob_frog'], ['fly', 'mob_fly'], ['icegoblin', 'mob_ice'], ['firegoblin', 'mob_fire'],
  ['crystal_snail', 'mob_snail'], ['mushroom_goblin', 'mob_shroom'], ['rock_golem', 'mob_golem'], ['star_slime', 'mob_slime'],
  ['ghost_lantern', 'mob_lantern'], ['thunder_bat', 'mob_bat'], ['wind_fox', 'mob_fox'], ['gold_knight', 'mob_knight'],
  ['defender', 'boss_defender'], ['bee_final', 'boss_bee'], ['user', 'boss_user'], ['queen_bee', 'extra_boss'], ['bee_god', 'boss_god'], ['infinity_bee', 'infinity']]) {
  await ev((e) => { __beetale.startBattle(e, { seed: 3 }); }, eid);
  await sleep(650); // 등장 효과음 포함 구간
  const info = await ev(() => ({ track: __beetale.audio.trackId, playing: __beetale.audio.isPlaying, playingTrack: __beetale.audio.playingTrack }));
  const m = await measure(900);
  bossBgm[eid] = m;
  check(info.track === expect && info.playing && info.playingTrack === expect, `${eid}: BGM '${info.track}' (기대 ${expect}) · isPlaying=${info.playing}`);
  check(m.peak > 0.02, `${eid} BGM 실측: ${fmt(m)}`);
  await page.screenshot({ path: `${OUT}/audio-battle-${eid}.png` });
}
// 신 전용 효과음 thunder / 인피니티 cosmic / 여왕 royal: 도전 보스 등장 시 later(0.25) 로 재생됨 — 직접 측정
for (const sfxName of ['royal', 'thunder', 'cosmic', 'slash', 'hurt', 'hitEnemy', 'spare', 'levelup', 'champion']) {
  await ev(() => __beetale.audio.stopBgm());
  await sleep(120);
  await ev((n) => __beetale.audio.sfx(n), sfxName);
  const m = await measure(420);
  check(m.peak > 0.02, `효과음 ${sfxName}: ${fmt(m)}`);
}

// 5) 음소거 → 무음, 해제 → 재생 + 소리 버튼 클릭으로 상태 전환
await ev(() => { __beetale.audio.playBgm('infinity'); });
await sleep(400);
await page.click('#btn-sound');
await sleep(250);
const muted = await ev(() => ({ muted: __beetale.audio.muted, btn: document.getElementById('btn-sound').textContent, status: __beetale.audio.status() }));
const mMuted = await measure(600);
check(muted.muted === true && muted.btn === '🔇' && muted.status === 'muted', `소리 버튼 클릭 → 음소거 (버튼 '${muted.btn}')`);
check(mMuted.peak < 0.002, `음소거 중 출력 무음: ${fmt(mMuted)}`);
await page.click('#btn-sound');
await sleep(400);
const un = await ev(() => ({ muted: __beetale.audio.muted, btn: document.getElementById('btn-sound').textContent, status: __beetale.audio.status(), playing: __beetale.audio.isPlaying }));
const mUn = await measure(800);
check(un.muted === false && un.btn === '🔊' && un.status === 'playing' && un.playing, `소리 버튼 다시 클릭 → 해제·재생 (버튼 '${un.btn}', isPlaying=${un.playing})`);
check(mUn.peak > 0.02, `해제 후 출력 복귀: ${fmt(mUn)}`);

// 6) iOS 'interrupted'/'suspended' 시뮬레이션: suspend → 잠금 대기 UI('🔈') + 스케줄러 정지 → 주기 점검(700ms)·statechange 로 자동 resume·BGM 재개
// 관찰 창(90ms) 동안 700ms 주기 점검 타이머가 먼저 resume() 시키지 않도록 잠시 멈춰 두고, 관찰 후 다시 켠다
await ev(() => { const a = __beetale.audio; if (a._watchTimer) { clearInterval(a._watchTimer); a._watchTimer = null; } });
await ev(() => __beetale.audio.ctx.suspend());
await sleep(90);
const susp = await ev(() => ({ state: __beetale.audio.ctx.state, status: __beetale.audio.status(), btn: document.getElementById('btn-sound').textContent, waiting: document.getElementById('btn-sound').classList.contains('waiting'), playing: __beetale.audio.isPlaying, track: __beetale.audio.trackId }));
check(susp.status === 'locked' && susp.btn === '🔈' && susp.waiting && susp.playing === false, `suspend(중단) 감지: state=${susp.state} · 버튼 '${susp.btn}' 잠금 대기 · 스케줄러 정지`);
await ev(() => { const a = __beetale.audio; if (!a._watchTimer) a._watchTimer = setInterval(() => a._watchState(), 700); });
await sleep(1400);
const resumed = await ev(() => ({ state: __beetale.audio.ctx.state, status: __beetale.audio.status(), btn: document.getElementById('btn-sound').textContent, muted: __beetale.audio.muted, playing: __beetale.audio.isPlaying, track: __beetale.audio.trackId, playingTrack: __beetale.audio.playingTrack }));
const mRes = await measure(800);
check(resumed.state === 'running' && resumed.status === 'playing' && resumed.btn === '🔊' && resumed.muted === false, `중단 후 자동 복구(statechange + 주기 점검 resume): state=${resumed.state}, 버튼 '${resumed.btn}'`);
check(resumed.playing === true && resumed.playingTrack === resumed.track && mRes.peak > 0.02, `중단 후 BGM 자동 재개 (${resumed.playingTrack}) · 실측 ${fmt(mRes)}`);
// 잠금 대기 중 소리 버튼 한 번 누르기 → resume·재생 (음소거 아님)
await ev(() => __beetale.audio.ctx.suspend());
await sleep(40);
await page.click('#btn-sound');
await sleep(700);
const tapRes = await ev(() => ({ state: __beetale.audio.ctx.state, status: __beetale.audio.status(), btn: document.getElementById('btn-sound').textContent, muted: __beetale.audio.muted, playing: __beetale.audio.isPlaying }));
check(tapRes.state === 'running' && tapRes.status === 'playing' && tapRes.btn === '🔊' && tapRes.muted === false && tapRes.playing === true, `잠금 대기 중 소리 버튼 한 번 → 언락·재생 (state=${tapRes.state}, muted=${tapRes.muted})`);

// 7) wake() (visibilitychange/pageshow/focus 복귀) 도 resume 한다
await ev(() => __beetale.audio.ctx.suspend());
await sleep(300);
await ev(() => __beetale.audio.wake());
await sleep(450);
const woke = await ev(() => ({ state: __beetale.audio.ctx.state, playing: __beetale.audio.isPlaying }));
check(woke.state === 'running' && woke.playing, `wake() 복귀 → state=${woke.state} · 재생=${woke.playing}`);

// 8) 상태 요약 출력
console.log('\n── 오디오 RMS 요약 (master 버스, 0~1) ──');
for (const id of TRACKS_EXPECT) console.log(`  BGM ${id.padEnd(14)} peak ${trackRms[id].peak.toFixed(4)}  avg ${trackRms[id].avg.toFixed(4)}  peakAbs ${trackRms[id].peakAbs.toFixed(3)}`);
for (const [k, v] of Object.entries(bossBgm)) console.log(`  전투 ${k.padEnd(12)} peak ${v.peak.toFixed(4)}  avg ${v.avg.toFixed(4)}  peakAbs ${v.peakAbs.toFixed(3)}`);
console.log(`  오버월드 BGM           peak ${owRms.peak.toFixed(4)}  avg ${owRms.avg.toFixed(4)}`);

check(errs.length === 0, `콘솔/페이지 오류 0건 (${errs.length})`);
await b.close();
console.log(fail ? `\nAUDIO QA FAIL ${fail}` : '\nAUDIO QA ALL PASS');
process.exit(fail ? 1 : 0);
