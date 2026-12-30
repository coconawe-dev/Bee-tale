// Bee-tale 오디오 — Web Audio API 8비트 칩튠 BGM 시퀀서 + 효과음 (Node import 안전)

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToFreq(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let semi = SEMI[m[1][0]];
  if (m[1][1] === '#') semi += 1;
  if (m[1][1] === 'b') semi -= 1;
  const oct = parseInt(m[2], 10);
  const midi = 12 * (oct + 1) + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function parseSeq(str) {
  const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, d] = tok.split(':');
    const beats = d ? parseFloat(d) : 1;
    if (n === '-') out.push({ f: 0, beats });
    else out.push({ f: noteToFreq(n), beats, name: n });
  }
  return out;
}

// 트랙 정의 — 채널: { wave, vol, seq }
export const TRACKS = {
  // 황금 꽃밭·꿀빛 회랑·감시의 복도 (따뜻한 96 BPM)
  overworld: {
    bpm: 96,
    ch: [
      { wave: 'triangle', vol: 0.115, seq: parseSeq(
        'E4:1 G4:1 A4:1 G4:1 | E4:1 D4:1 C4:2 | D4:1 E4:1 G4:1 A4:1 | C5:2 A4:1 G4:1 | ' +
        'E4:1 G4:1 A4:1 C5:1 | B4:1 A4:1 G4:2 | A4:1 G4:1 E4:1 D4:1 | C4:3 -:1') },
      { wave: 'triangle', vol: 0.10, seq: parseSeq(
        'C3:2 E3:2 | A2:2 E3:2 | F2:2 C3:2 | G2:2 D3:2 | C3:2 E3:2 | A2:2 E3:2 | F2:2 G2:2 | C3:2 G2:2') },
      { wave: 'sine', vol: 0.055, seq: parseSeq(
        'G4:4 | E4:4 | A4:4 | B4:4 | G4:4 | E4:4 | A4:2 B4:2 | C5:4') },
    ],
  },
  // 벌집 마을 (포근한 104 BPM)
  village: {
    bpm: 104,
    ch: [
      { wave: 'square', vol: 0.055, seq: parseSeq(
        'G4:1 A4:1 B4:1 D5:1 | B4:1 A4:1 G4:2 | E4:1 G4:1 A4:1 B4:1 | A4:2 G4:2 | ' +
        'D5:1 B4:1 A4:1 B4:1 | D5:1 E5:1 D5:2 | B4:1 A4:1 G4:1 E4:1 | G4:3 -:1') },
      { wave: 'triangle', vol: 0.11, seq: parseSeq(
        'G2:2 D3:2 | E2:2 B2:2 | C3:2 G3:2 | D3:2 A2:2 | G2:2 D3:2 | E2:2 B2:2 | C3:2 D3:2 | G2:2 D3:2') },
      { wave: 'sine', vol: 0.045, seq: parseSeq(
        'D4:4 | B3:4 | E4:4 | D4:4 | D4:4 | E4:4 | C4:2 D4:2 | B3:4') },
    ],
  },
  // 일반 전투 (빠른 148 BPM, A 단조)
  battle: {
    bpm: 148,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'A4:0.5 A4:0.5 C5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:0.5 | ' +
        'A4:0.5 A4:0.5 C5:0.5 E5:0.5 G5:0.5 E5:0.5 D5:1 | ' +
        'F4:0.5 F4:0.5 A4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:0.5 | ' +
        'E4:0.5 E4:0.5 G4:0.5 B4:0.5 A4:0.5 G4:0.5 E4:1') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'A2:0.5 A2:0.5 A2:0.5 A2:0.5 A2:0.5 A2:0.5 A2:0.5 A2:0.5 | ' +
        'A2:0.5 A2:0.5 A2:0.5 A2:0.5 G2:0.5 G2:0.5 G2:0.5 G2:0.5 | ' +
        'F2:0.5 F2:0.5 F2:0.5 F2:0.5 F2:0.5 F2:0.5 F2:0.5 F2:0.5 | ' +
        'E2:0.5 E2:0.5 E2:0.5 E2:0.5 E2:0.5 E2:0.5 E2:0.5 E2:0.5') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'A3:0.5 E4:0.5 A4:0.5 E4:0.5 A3:0.5 E4:0.5 A4:0.5 E4:0.5 | ' +
        'A3:0.5 E4:0.5 A4:0.5 E4:0.5 G3:0.5 D4:0.5 G4:0.5 D4:0.5 | ' +
        'F3:0.5 C4:0.5 F4:0.5 C4:0.5 F3:0.5 C4:0.5 F4:0.5 C4:0.5 | ' +
        'E3:0.5 B3:0.5 E4:0.5 B3:0.5 E3:0.5 B3:0.5 E4:0.5 B3:0.5') },
    ],
  },
  // 보스 (162 BPM, D 단조 — 거미 줄리 · 황금 여왕)
  boss: {
    bpm: 162,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'D5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:0.5 D5:0.5 A4:1 | ' +
        'Bb4:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 Bb4:0.5 F4:1 | ' +
        'G4:0.5 Bb4:0.5 A4:0.5 G4:0.5 F4:0.5 G4:0.5 D4:1 | ' +
        'A4:0.5 C5:0.5 E5:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'D2:1 D2:1 D3:1 A2:1 | Bb1:1 Bb1:1 Bb2:1 F2:1 | G2:1 G2:1 G2:1 D3:1 | A2:1 A2:1 A2:1 E3:1') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 | ' +
        'Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 | ' +
        'G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25') },
    ],
  },
  // 자비/승리 (밝은 112 BPM, C 장조)
  victory: {
    bpm: 112,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'C5:1 E5:1 G5:1 C6:1 | A5:0.5 G5:0.5 E5:1 G5:1 E5:1 | A5:1 F5:1 A5:1 C6:1 | G5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:2') },
      { wave: 'triangle', vol: 0.11, seq: parseSeq(
        'C3:1 C3:1 G2:1 C3:1 | A2:1 A2:1 E2:1 A2:1 | F2:1 F2:1 C3:1 F2:1 | G2:1 G2:1 G2:1 C3:1') },
      { wave: 'sine', vol: 0.045, seq: parseSeq('E4:4 | C4:4 | A4:4 | D4:2 C4:2') },
    ],
  },
  // 게임 오버 (느린 72 BPM)
  gameover: {
    bpm: 72,
    ch: [
      { wave: 'triangle', vol: 0.12, seq: parseSeq('E4:1 D4:1 C4:1 B3:1 A3:4') },
      { wave: 'sine', vol: 0.08, seq: parseSeq('A2:4 E2:4') },
    ],
  },
  // 타이틀 (잔잔한 84 BPM)
  title: {
    bpm: 84,
    ch: [
      { wave: 'triangle', vol: 0.1, seq: parseSeq(
        'C5:1.5 A4:0.5 G4:1 E4:1 | F4:1 A4:1 G4:2 | C5:1.5 A4:0.5 G4:1 C5:1 | A4:1 G4:1 C4:2') },
      { wave: 'sine', vol: 0.075, seq: parseSeq('C3:2 C3:2 | F2:2 G2:2 | C3:2 C3:2 | F2:2 G2:2 |') },
    ],
  },
};

export const TRACK_IDS = Object.keys(TRACKS);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.trackId = null;
    this.playingTrack = null;
    this.timer = null;
    this.channels = [];
    this.spb = 0.5;
    this.isPlaying = false;
    this._armed = false;
    this.volume = 0.85;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.55;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  unlock() {
    const c = this.ensure();
    if (!c) return;
    try {
      if (c.state !== 'running' && c.resume) c.resume();
      const buf = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch { /* ignore */ }
    if (this.trackId && !this.isPlaying) this._start();
  }

  // iOS/iPadOS Safari: 첫 터치·클릭·키 입력에서 언락
  armUnlock(target) {
    if (this._armed || typeof window === 'undefined') return;
    this._armed = true;
    const t = target || window;
    const evs = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const fn = () => { this.unlock(); };
    for (const e of evs) t.addEventListener(e, fn, { passive: true });
    // iOS 'interrupted' 복귀
    if (this.ctx && this.ctx.addEventListener) {
      this.ctx.addEventListener('statechange', () => { if (this.trackId && this.ctx.state === 'running' && !this.isPlaying) this._start(); });
    }
    this._unlockFn = fn;
  }

  playBgm(id) {
    if (this.trackId === id && (this.isPlaying || !this.ctx || this.ctx.state !== 'running')) return;
    this.trackId = id;
    const c = this.ensure();
    if (c && c.state === 'running') this._start();
  }

  stopBgm() {
    this.trackId = null;
    this._stop();
  }

  _stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.isPlaying = false;
    this.playingTrack = null;
    this.channels = [];
  }

  _start() {
    this._stop();
    const c = this.ctx;
    const tr = TRACKS[this.trackId];
    if (!c || !tr) return;
    this.spb = 60 / tr.bpm;
    const t0 = c.currentTime + 0.12;
    this.channels = tr.ch.map((ch) => ({ ...ch, i: 0, nextTime: t0 }));
    this.isPlaying = true;
    this.playingTrack = this.trackId;
    this.timer = setInterval(() => this._tick(), 30);
    this._tick();
  }

  _tick() {
    const c = this.ctx;
    if (!c || !this.isPlaying) return;
    const horizon = c.currentTime + 0.28;
    for (const ch of this.channels) {
      let guard = 0;
      while (ch.nextTime < horizon && guard++ < 64) {
        const note = ch.seq[ch.i];
        if (!note) { ch.i = 0; continue; }
        this._schedNote(ch, note, ch.nextTime);
        ch.nextTime += note.beats * this.spb;
        ch.i = (ch.i + 1) % ch.seq.length;
      }
    }
  }

  _schedNote(ch, note, t) {
    if (!note || !note.f) return;
    const c = this.ctx;
    const dur = Math.max(0.04, note.beats * this.spb);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = ch.wave;
    osc.frequency.setValueAtTime(note.f, t);
    const atk = Math.min(0.02, dur * 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(ch.vol, t + atk);
    g.gain.setValueAtTime(ch.vol * 0.85, Math.max(t + atk, t + dur * 0.7));
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 0.98);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // ── 효과음 ─────────────────────────────────────────────
  _tone(freq, t, dur, wave = 'square', vol = 0.08, slideTo = null) {
    const c = this.ctx;
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(t, dur, vol = 0.15, freq = 1200, q = 1) {
    const c = this.ctx;
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
  }

  sfx(name, opts = {}) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const t = c.currentTime + 0.005;
    const arp = (notes, step, wave, vol, dur) => notes.forEach((f, i) => this._tone(f, t + i * step, dur, wave, vol));
    switch (name) {
      case 'blip': this._tone(460 + (opts.pitch || 0) * 70 + ((opts.i || 0) % 3) * 18, t, 0.03, 'square', 0.03); break;
      case 'move': this._tone(620, t, 0.045, 'square', 0.055); break;
      case 'select': this._tone(880, t, 0.045, 'square', 0.065); this._tone(1320, t + 0.045, 0.07, 'square', 0.06); break;
      case 'cancel': this._tone(440, t, 0.08, 'square', 0.06, 260); break;
      case 'slash': this._noise(t, 0.16, 0.26, 2400, 0.8); this._tone(700, t, 0.18, 'sawtooth', 0.07, 140); break;
      case 'hitEnemy': this._noise(t, 0.12, 0.24, 700, 1); this._tone(180, t, 0.16, 'triangle', 0.16, 70); break;
      case 'hurt': this._tone(300, t, 0.28, 'sawtooth', 0.14, 70); this._noise(t, 0.14, 0.13, 520, 1); break;
      case 'heal': arp([523, 659, 784, 1047], 0.07, 'triangle', 0.09, 0.12); break;
      case 'spare': arp([659, 784, 988, 1319, 1568], 0.07, 'square', 0.06, 0.1); this._noise(t, 0.3, 0.05, 5200, 0.5); break;
      case 'save': arp([523, 659, 784, 1047, 1319], 0.1, 'triangle', 0.1, 0.2); break;
      case 'encounter': [0, 1, 2].forEach((i) => { this._tone(i % 2 ? 660 : 880, t + i * 0.09, 0.08, 'square', 0.085); }); break;
      case 'levelup': arp([523, 659, 784, 1047, 1319], 0.085, 'square', 0.075, 0.1); break;
      case 'buy': this._tone(988, t, 0.05, 'square', 0.065); this._tone(1319, t + 0.055, 0.1, 'square', 0.065); break;
      case 'flee': this._tone(700, t, 0.22, 'triangle', 0.09, 200); break;
      case 'gameover': arp([392, 330, 262, 196], 0.28, 'triangle', 0.13, 0.32); break;
      case 'shrink': this._tone(520, t, 0.12, 'square', 0.04, 320); break;
      case 'start': this._tone(523, t, 0.06, 'square', 0.07); this._tone(784, t + 0.06, 0.06, 'square', 0.07); this._tone(1047, t + 0.12, 0.12, 'square', 0.07); break;
      default: break;
    }
  }
}
