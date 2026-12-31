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
  // 도전 단계 보스 (격렬한 172 BPM, E 단조 — 여왕 Bee · BEE game의 신)
  extra_boss: {
    bpm: 172,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'E5:0.5 B4:0.5 E5:0.5 G5:0.5 F#5:0.5 E5:0.5 D5:0.5 E5:0.5 | ' +
        'C5:0.5 E5:0.5 G5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:0.5 | ' +
        'D5:0.5 F#5:0.5 A5:0.5 F#5:0.5 G5:0.5 F#5:0.5 E5:0.5 D5:0.5 | ' +
        'B4:0.5 D#5:0.5 F#5:0.5 B5:0.5 A5:0.5 G5:0.5 F#5:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'E2:1 E2:0.5 E2:0.5 B1:1 B2:1 | C2:1 C2:0.5 C2:0.5 G2:1 G2:1 | D2:1 D2:0.5 D2:0.5 A2:1 A2:1 | B1:1 B1:0.5 B1:0.5 F#2:1 B2:1') },
      { wave: 'sawtooth', vol: 0.032, seq: parseSeq(
        'E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 | ' +
        'C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 | ' +
        'D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 | ' +
        'B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25') },
    ],
  },
  // 인피니티 + Bee 최종 보스 (184 BPM, A 단조 — 무한 ∞ 테마)
  infinity: {
    bpm: 184,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'A5:0.5 E5:0.5 C5:0.5 E5:0.5 A5:0.5 G5:0.5 E5:1 | ' +
        'F5:0.5 C5:0.5 A4:0.5 C5:0.5 F5:0.5 E5:0.5 C5:1 | ' +
        'G5:0.5 D5:0.5 B4:0.5 D5:0.5 G5:0.5 F5:0.5 D5:1 | ' +
        'E5:0.5 B4:0.5 G#4:0.5 B4:0.5 E5:0.5 D5:0.5 B4:1') },
      { wave: 'triangle', vol: 0.15, seq: parseSeq(
        'A1:1 A1:1 E2:1 A2:1 | F1:1 F1:1 C2:1 F2:1 | G1:1 G1:1 D2:1 G2:1 | E1:1 E1:1 B1:1 E2:1') },
      { wave: 'sawtooth', vol: 0.032, seq: parseSeq(
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 | ' +
        'F2:0.25 C3:0.25 F3:0.25 C3:0.25 F2:0.25 C3:0.25 F3:0.25 C3:0.25 F2:0.25 C3:0.25 F3:0.25 C3:0.25 F2:0.25 C3:0.25 F3:0.25 C3:0.25 | ' +
        'G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 | ' +
        'E2:0.25 B2:0.25 E3:0.25 B2:0.25 E2:0.25 B2:0.25 E3:0.25 B2:0.25 E2:0.25 B2:0.25 E3:0.25 B2:0.25 E2:0.25 B2:0.25 E3:0.25 B2:0.25') },
    ],
  },
  // ══ 캐릭터·보스별 전용 전투 BGM (지우 님 요청: "노래도 캐릭터마다 바꿔줘") ══
  // 11개 적/보스가 각자 다른 멜로디·템포·음색을 갖는다. (battle/boss 는 범용 폴백)
  // ① 튜토리얼 간고등어 — 짭짤 발랄한 입문 행진곡 (126 BPM, F 장조)
  tut_fish: {
    bpm: 126,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'F4:0.5 F4:0.5 A4:0.5 C5:0.5 A4:0.5 F4:0.5 G4:0.5 A4:0.5 | ' +
        'Bb4:0.5 Bb4:0.5 D5:0.5 F5:0.5 D5:0.5 Bb4:0.5 C5:1 | ' +
        'A4:0.5 C5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 | ' +
        'G4:0.5 A4:0.5 G4:0.5 E4:0.5 F4:1 -:1') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'F2:1 C3:1 F2:1 C3:1 | Bb2:1 F3:1 Bb2:1 F3:1 | F2:1 C3:1 D3:1 A2:1 | G2:1 C3:1 F2:1 C3:1') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'A4:0.5 -:0.5 C5:0.5 -:0.5 A4:0.5 -:0.5 C5:0.5 -:0.5 | ' +
        'D5:0.5 -:0.5 F5:0.5 -:0.5 D5:0.5 -:0.5 F5:0.5 -:0.5 | ' +
        'C5:0.5 -:0.5 F5:0.5 -:0.5 C5:0.5 -:0.5 F5:0.5 -:0.5 | ' +
        'C5:0.5 -:0.5 E5:0.5 -:0.5 C5:1 -:1') },
    ],
  },
  // ② 프록 — 개굴개굴 폴짝폴짝 통통 튀는 개구리 행진 (132 BPM, G 장조)
  mob_frog: {
    bpm: 132,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'G4:0.5 B4:0.5 D5:0.5 B4:0.5 D5:0.5 G5:0.5 E5:0.5 D5:0.5 | ' +
        'C5:0.5 E5:0.5 G5:0.5 E5:0.5 A5:0.5 G5:0.5 F#5:0.5 D5:0.5 | ' +
        'B4:0.5 D5:0.5 G5:0.5 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:0.5 | ' +
        'A4:0.5 C5:0.5 D5:0.5 F#5:0.5 G5:0.5 D5:0.5 G4:1') },
      { wave: 'triangle', vol: 0.135, seq: parseSeq(
        'G2:0.5 D3:0.5 G2:0.5 D3:0.5 G2:0.5 D3:0.5 G2:0.5 D3:0.5 | ' +
        'C3:0.5 G3:0.5 C3:0.5 G3:0.5 C3:0.5 G3:0.5 C3:0.5 G3:0.5 | ' +
        'G2:0.5 D3:0.5 G2:0.5 D3:0.5 E2:0.5 B2:0.5 E2:0.5 B2:0.5 | ' +
        'C3:0.5 G3:0.5 D3:0.5 A3:0.5 G2:1 G2:1') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'D4:0.5 -:0.5 B4:0.5 -:0.5 D4:0.5 -:0.5 B4:0.5 -:0.5 | ' +
        'E4:0.5 -:0.5 C5:0.5 -:0.5 E4:0.5 -:0.5 C5:0.5 -:0.5 | ' +
        'D4:0.5 -:0.5 B4:0.5 -:0.5 E4:0.5 -:0.5 B4:0.5 -:0.5 | ' +
        'E4:0.5 -:0.5 D5:0.5 -:0.5 D4:1 -:1') },
    ],
  },
  // ③ 날파리 — 윙윙거리는 고음 16분음표 날갯소리 (160 BPM, D 도리안)
  mob_fly: {
    bpm: 160,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'D5:0.25 F5:0.25 A5:0.25 F5:0.25 D5:0.25 F5:0.25 A5:0.25 C6:0.25 A5:0.5 F5:0.5 D5:0.5 E5:0.5 | ' +
        'F5:0.25 A5:0.25 C6:0.25 A5:0.25 G5:0.25 E5:0.25 C5:0.25 E5:0.25 G5:0.5 E5:0.5 C5:0.5 D5:0.5 | ' +
        'D5:0.25 G5:0.25 B5:0.25 G5:0.25 A5:0.25 F5:0.25 D5:0.25 F5:0.25 A5:0.5 C6:0.5 A5:1 | ' +
        'G5:0.25 E5:0.25 C5:0.25 E5:0.25 A5:0.25 E5:0.25 C#5:0.25 E5:0.25 D5:0.5 C5:0.5 D5:1') },
      { wave: 'triangle', vol: 0.125, seq: parseSeq(
        'D2:0.5 D2:0.5 A2:0.5 D3:0.5 D2:0.5 D2:0.5 A2:0.5 D3:0.5 | ' +
        'C2:0.5 C2:0.5 G2:0.5 C3:0.5 C2:0.5 C2:0.5 G2:0.5 C3:0.5 | ' +
        'G2:0.5 G2:0.5 D3:0.5 G3:0.5 G2:0.5 G2:0.5 D3:0.5 G3:0.5 | ' +
        'A2:0.5 A2:0.5 E3:0.5 A3:0.5 D2:0.5 A2:0.5 D3:1') },
      { wave: 'sawtooth', vol: 0.028, seq: parseSeq(
        'D4:0.25 A4:0.25 D5:0.25 A4:0.25 D4:0.25 A4:0.25 D5:0.25 A4:0.25 D4:0.25 A4:0.25 D5:0.25 A4:0.25 D4:0.25 A4:0.25 D5:0.25 A4:0.25 | ' +
        'C4:0.25 G4:0.25 C5:0.25 G4:0.25 C4:0.25 G4:0.25 C5:0.25 G4:0.25 C4:0.25 G4:0.25 C5:0.25 G4:0.25 C4:0.25 G4:0.25 C5:0.25 G4:0.25 | ' +
        'G3:0.25 D4:0.25 G4:0.25 D4:0.25 G3:0.25 D4:0.25 G4:0.25 D4:0.25 G3:0.25 D4:0.25 G4:0.25 D4:0.25 G3:0.25 D4:0.25 G4:0.25 D4:0.25 | ' +
        'A3:0.25 E4:0.25 A4:0.25 E4:0.25 A3:0.25 E4:0.25 A4:0.25 E4:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25') },
    ],
  },
  // ④ 아이스 고블린 — 얼음 결정이 반짝이는 차가운 왈츠풍 (118 BPM, B 단조)
  mob_ice: {
    bpm: 118,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'B4:1 D5:1 F#5:1 E5:1 | D5:1 C#5:1 B4:2 | G4:1 B4:1 D5:1 C#5:1 | F#4:1 A#4:1 B4:2') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'B1:2 F#2:2 | G2:2 D2:2 | G1:2 D2:2 | F#1:2 B1:2') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'F#6:0.5 -:1.5 D6:0.5 -:1.5 | B5:0.5 -:1.5 F#6:0.5 -:1.5 | G6:0.5 -:1.5 D6:0.5 -:1.5 | A#5:0.5 -:1.5 B5:1 -:1') },
    ],
  },
  // ⑤ 파이어 고블린 — 이글이글 타오르는 불꽃 스타카토 (154 BPM, E 프리지안)
  mob_fire: {
    bpm: 154,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'E5:0.5 F5:0.5 E5:0.5 D5:0.5 E5:0.5 G5:0.5 A5:1 | ' +
        'Bb5:0.5 A5:0.5 G5:0.5 F5:0.5 E5:0.5 D5:0.5 E5:1 | ' +
        'C5:0.5 E5:0.5 G5:0.5 E5:0.5 C5:0.5 E5:0.5 G5:1 | ' +
        'A5:0.5 G5:0.5 F5:0.5 E5:0.5 D5:0.5 B4:0.5 E5:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'E2:0.5 E2:0.5 -:0.5 E2:0.5 E2:0.5 E2:0.5 D3:0.5 E3:0.5 | ' +
        'E2:0.5 E2:0.5 -:0.5 E2:0.5 F2:0.5 F2:0.5 -:0.5 F2:0.5 | ' +
        'C2:0.5 C2:0.5 -:0.5 C2:0.5 C2:0.5 C2:0.5 G2:0.5 C3:0.5 | ' +
        'A2:0.5 A2:0.5 -:0.5 A2:0.5 B2:0.5 B2:0.5 -:0.5 B2:0.5') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 | ' +
        'F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 | ' +
        'C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25') },
    ],
  },
  // ⑥ 중간보스 대방어 — 묵직한 참치의 느긋한 행진곡 (138 BPM, C 단조)
  boss_defender: {
    bpm: 138,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'C5:1 Eb5:1 D5:1 C5:1 | Bb4:1 Ab4:1 G4:2 | C5:1 Eb5:1 G5:1 F5:1 | Eb5:1 D5:1 C5:2') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'C2:1 C2:1 G2:1 C3:1 | Ab2:1 Ab2:1 Eb3:1 Ab2:1 | C2:1 C2:1 G2:1 C3:1 | F2:1 G2:1 C3:1 C2:1') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'C3:0.5 G3:0.5 C4:0.5 G3:0.5 C3:0.5 G3:0.5 C4:0.5 G3:0.5 | ' +
        'Ab2:0.5 Eb3:0.5 Ab3:0.5 Eb3:0.5 Ab2:0.5 Eb3:0.5 Ab3:0.5 Eb3:0.5 | ' +
        'C3:0.5 G3:0.5 C4:0.5 G3:0.5 C3:0.5 G3:0.5 C4:0.5 G3:0.5 | ' +
        'F3:0.5 C4:0.5 G3:0.5 D4:0.5 C3:0.5 G3:0.5 C4:0.5 G3:0.5') },
    ],
  },
  // ⑦ 불살 최종보스 Bee — 벌들의 왕녀가 분노하는 격정 테마 (168 BPM, D 단조)
  boss_bee: {
    bpm: 168,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'D5:0.5 A4:0.5 D5:0.5 F5:0.5 E5:0.5 D5:0.5 C#5:0.5 D5:0.5 | ' +
        'A4:0.5 D5:0.5 F5:0.5 A5:0.5 G5:0.5 F5:0.5 E5:1 | ' +
        'Bb4:0.5 D5:0.5 F5:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 G4:0.5 | ' +
        'A4:0.5 C#5:0.5 E5:0.5 A5:0.5 D5:1 -:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'D2:0.5 D2:0.5 D3:0.5 A2:0.5 D2:0.5 D2:0.5 D3:0.5 A2:0.5 | ' +
        'D2:0.5 D2:0.5 F2:0.5 C3:0.5 D2:0.5 D2:0.5 F2:0.5 A2:0.5 | ' +
        'Bb1:0.5 Bb1:0.5 F2:0.5 Bb2:0.5 G1:0.5 G1:0.5 D2:0.5 G2:0.5 | ' +
        'A1:0.5 A1:0.5 E2:0.5 A2:0.5 D2:1 D2:1') },
      { wave: 'sawtooth', vol: 0.032, seq: parseSeq(
        'D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 | ' +
        'Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 D2:0.25 A2:0.25 D3:0.25 A2:0.25 D2:0.25 A2:0.25 D3:0.25 A2:0.25') },
    ],
  },
  // ⑧ 몰살 최종보스 간고등어,대방어 사용자(스틱맨) — 196 BPM, E 단조의 초고속 긴장 테마
  boss_user: {
    bpm: 196,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'E5:0.25 E5:0.25 G5:0.25 E5:0.25 B4:0.25 E5:0.25 F#5:0.25 G5:0.25 A5:0.25 G5:0.25 F#5:0.25 E5:0.25 D5:0.25 E5:0.25 B4:0.5 | ' +
        'E5:0.25 G5:0.25 B5:0.25 G5:0.25 A5:0.25 F#5:0.25 D5:0.25 F#5:0.25 G5:0.25 E5:0.25 B4:0.25 E5:0.25 F#5:0.5 D#5:0.5 | ' +
        'C5:0.25 E5:0.25 G5:0.25 E5:0.25 D5:0.25 F#5:0.25 A5:0.25 F#5:0.25 B4:0.25 D#5:0.25 F#5:0.25 B5:0.25 A5:0.5 G5:0.5 | ' +
        'F#5:0.25 E5:0.25 D#5:0.25 E5:0.25 B5:0.5 A5:0.5 G5:0.5 F#5:0.5 E5:1') },
      { wave: 'triangle', vol: 0.145, seq: parseSeq(
        'E2:0.5 E2:0.5 E3:0.5 E2:0.5 E2:0.5 E2:0.5 B2:0.5 E3:0.5 | ' +
        'E2:0.5 E2:0.5 E3:0.5 E2:0.5 E2:0.5 E2:0.5 B2:0.5 E3:0.5 | ' +
        'C2:0.5 C2:0.5 G2:0.5 C3:0.5 B1:0.5 B1:0.5 F#2:0.5 B2:0.5 | ' +
        'A1:0.5 A1:0.5 E2:0.5 A2:0.5 E2:0.5 E2:0.5 B2:0.5 E3:0.5') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 | ' +
        'E3:0.25 G3:0.25 B3:0.25 G3:0.25 E3:0.25 G3:0.25 B3:0.25 G3:0.25 E3:0.25 G3:0.25 B3:0.25 G3:0.25 E3:0.25 G3:0.25 B3:0.25 G3:0.25 | ' +
        'C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25 E3:0.25 B3:0.25 E4:0.25 B3:0.25') },
    ],
  },
  // ⑨ 도전 2단계 BEE game의 신 — 천둥과 성가가 울리는 장엄 테마 (176 BPM, F 단조)
  boss_god: {
    bpm: 176,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'F5:0.5 C5:0.5 Ab5:0.5 G5:0.5 F5:0.5 Eb5:0.5 C5:0.5 Eb5:0.5 | ' +
        'Db5:0.5 F5:0.5 Ab5:0.5 F5:0.5 G5:0.5 Ab5:0.5 Bb5:1 | ' +
        'C6:0.5 Bb5:0.5 Ab5:0.5 G5:0.5 F5:0.5 Eb5:0.5 F5:0.5 G5:0.5 | ' +
        'Ab5:0.5 G5:0.5 F5:0.5 Eb5:0.5 F5:1 -:1') },
      { wave: 'triangle', vol: 0.145, seq: parseSeq(
        'F1:0.5 F1:0.5 F2:0.5 C2:0.5 F1:0.5 F1:0.5 F2:0.5 C3:0.5 | ' +
        'Db2:0.5 Db2:0.5 Ab2:0.5 Db3:0.5 Db2:0.5 Db2:0.5 Ab2:0.5 Db3:0.5 | ' +
        'C2:0.5 C2:0.5 G2:0.5 C3:0.5 C2:0.5 C2:0.5 G2:0.5 C3:0.5 | ' +
        'Db2:0.5 Db2:0.5 Ab2:0.5 C2:0.5 F1:1 F2:1') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 F3:0.25 C4:0.25 F4:0.25 C4:0.25 | ' +
        'Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 | ' +
        'C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 | ' +
        'Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 Db3:0.25 Ab3:0.25 Db4:0.25 Ab3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25 C3:0.25 G3:0.25 C4:0.25 G3:0.25') },
    ],
  },
  // ══ ?v=4 신규 일반 몬스터 8종 전용 전투 BGM ══
  // ⑫ 수정 달팽이 — 반짝이는 결정이 반짝이는 잔잔한 100 BPM, D 장조
  mob_snail: {
    bpm: 100,
    ch: [
      { wave: 'square', vol: 0.065, seq: parseSeq(
        'D5:1 F#5:1 A5:1 F#5:1 | G5:1 B5:1 A5:2 | F#5:1 D5:1 E5:1 F#5:1 | D5:3 -:1') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'D2:2 A2:2 | G2:2 D3:2 | B2:2 F#2:2 | D2:2 A2:2') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'A4:2 D5:2 | B4:2 D5:2 | A4:2 B4:2 | A4:4') },
    ],
  },
  // ⑬ 버섯 도깨비 — 톡톡 튀는 장난꾸러기 행진 (134 BPM, G 믹소리디언)
  mob_shroom: {
    bpm: 134,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'G4:0.5 A4:0.5 B4:0.5 D5:0.5 C5:0.5 B4:0.5 A4:1 | ' +
        'G4:0.5 B4:0.5 D5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:1 | ' +
        'D5:0.5 E5:0.5 D5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1 | ' +
        'B4:0.5 A4:0.5 G4:0.5 E4:0.5 G4:2') },
      { wave: 'triangle', vol: 0.135, seq: parseSeq(
        'G2:1 D3:1 G2:1 D3:1 | G2:1 D3:1 F2:1 C3:1 | D2:1 A2:1 E2:1 B2:1 | G2:1 D3:1 G2:2') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'D4:0.5 -:0.5 B4:0.5 -:0.5 D4:0.5 -:0.5 B4:0.5 -:0.5 | ' +
        'F4:0.5 -:0.5 C5:0.5 -:0.5 F4:0.5 -:0.5 C5:0.5 -:0.5 | ' +
        'A3:0.5 -:0.5 D4:0.5 -:0.5 A3:0.5 -:0.5 D4:0.5 -:0.5 | ' +
        'G3:0.5 -:0.5 D4:0.5 -:0.5 G3:1 -:1') },
    ],
  },
  // ⑭ 바위 골렘 꼬마 — 묵직하게 쿵쿵 내딛는 돌행진 (144 BPM, C 단조)
  mob_golem: {
    bpm: 144,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'C5:1 C5:0.5 D5:0.5 Eb5:1 D5:1 | C5:1 Bb4:1 Ab4:2 | G4:1 G4:0.5 Ab4:0.5 Bb4:1 C5:1 | G4:2 C5:2') },
      { wave: 'triangle', vol: 0.145, seq: parseSeq(
        'C2:1 C2:1 G2:1 C3:1 | Ab1:1 Ab1:1 Eb2:1 Ab2:1 | Eb2:1 Eb2:1 Bb2:1 Eb3:1 | G2:1 G2:1 C2:2') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'C3:0.5 G3:0.5 C4:0.5 G3:0.5 C3:0.5 G3:0.5 C4:0.5 G3:0.5 | ' +
        'Ab2:0.5 Eb3:0.5 Ab3:0.5 Eb3:0.5 Ab2:0.5 Eb3:0.5 Ab3:0.5 Eb3:0.5 | ' +
        'Eb3:0.5 Bb3:0.5 Eb4:0.5 Bb3:0.5 Eb3:0.5 Bb3:0.5 Eb4:0.5 Bb3:0.5 | ' +
        'G2:0.5 D3:0.5 G3:0.5 D3:0.5 G2:0.5 D3:0.5 G3:0.5 D3:0.5') },
    ],
  },
  // ⑮ 별빛 슬라임 — 통통 튀는 별사탕 뱀파티 (128 BPM, C 장조)
  mob_slime: {
    bpm: 128,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'E5:0.5 G5:0.5 C6:0.5 G5:0.5 E5:0.5 G5:0.5 A5:0.5 G5:0.5 | ' +
        'F5:0.5 A5:0.5 C6:0.5 A5:0.5 F5:0.5 A5:0.5 G5:0.5 F5:0.5 | ' +
        'E5:0.5 G5:0.5 E5:0.5 D5:0.5 C5:0.5 D5:0.5 E5:0.5 G5:0.5 | ' +
        'D5:0.5 E5:0.5 D5:0.5 B4:0.5 C5:1 -:1') },
      { wave: 'triangle', vol: 0.135, seq: parseSeq(
        'C3:0.5 C3:0.5 G2:0.5 C3:0.5 C3:0.5 C3:0.5 G2:0.5 C3:0.5 | ' +
        'F2:0.5 F2:0.5 C3:0.5 F3:0.5 F2:0.5 F2:0.5 C3:0.5 F3:0.5 | ' +
        'C3:0.5 C3:0.5 G2:0.5 C3:0.5 A2:0.5 A2:0.5 E3:0.5 A3:0.5 | ' +
        'G2:0.5 G2:0.5 D3:0.5 G2:0.5 C3:1 C3:1') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'C5:0.5 -:0.5 E5:0.5 -:0.5 G5:0.5 -:0.5 C6:0.5 -:0.5 | ' +
        'A5:0.5 -:0.5 F5:0.5 -:0.5 A5:0.5 -:0.5 C6:0.5 -:0.5 | ' +
        'G5:0.5 -:0.5 E5:0.5 -:0.5 C5:0.5 -:0.5 E5:0.5 -:0.5 | ' +
        'D5:0.5 -:0.5 B4:0.5 -:0.5 C5:1 -:1') },
    ],
  },
  // ⑯ 유령 등불 — 어둠 속을 떠도는 푸르스름한 108 BPM, A 단조
  mob_lantern: {
    bpm: 108,
    ch: [
      { wave: 'square', vol: 0.06, seq: parseSeq(
        'A4:1 C5:1 E5:1 D5:1 | C5:1 B4:1 A4:2 | E4:1 A4:1 C5:1 B4:1 | G#4:1 B4:1 A4:2') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'A2:2 E2:2 | A2:2 E2:2 | F2:2 C3:2 | E2:2 A2:2') },
      { wave: 'sine', vol: 0.055, seq: parseSeq(
        'E5:2 -:2 | C5:2 A4:2 | F4:2 A4:2 | E4:2 -:2') },
    ],
  },
  // ⑰ 번개 박쥐 — 파직파직 초고속 16분음표 스파크 (178 BPM, D 단조)
  mob_bat: {
    bpm: 178,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'D5:0.25 D#5:0.25 E5:0.25 F5:0.25 E5:0.25 D#5:0.25 D5:0.25 C#5:0.25 D5:0.25 E5:0.25 F5:0.25 G5:0.25 F5:0.5 E5:0.25 D5:0.25 | ' +
        'A5:0.25 G5:0.25 F5:0.25 E5:0.25 F5:0.25 G5:0.25 A5:0.25 Bb5:0.25 A5:0.25 G5:0.25 F5:0.25 E5:0.25 D5:0.5 C#5:0.5 | ' +
        'Bb4:0.25 C5:0.25 D5:0.25 E5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 Bb4:0.25 A4:0.25 G4:0.25 A4:0.25 Bb4:0.25 C5:0.25 D5:0.25 E5:0.25 | ' +
        'F5:0.25 E5:0.25 D5:0.25 C#5:0.25 D5:0.5 A4:0.5 D5:0.5 A4:0.5 D5:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'D2:0.5 D2:0.5 D3:0.5 D2:0.5 D2:0.5 D2:0.5 A2:0.5 D3:0.5 | ' +
        'A2:0.5 A2:0.5 E3:0.5 A2:0.5 A2:0.5 A2:0.5 E3:0.5 A3:0.5 | ' +
        'Bb1:0.5 Bb1:0.5 F2:0.5 Bb2:0.5 Bb1:0.5 Bb1:0.5 F2:0.5 Bb2:0.5 | ' +
        'G2:0.5 G2:0.5 D3:0.5 G2:0.5 A2:0.5 A2:0.5 E3:0.5 A3:0.5') },
      { wave: 'sawtooth', vol: 0.028, seq: parseSeq(
        'D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 D3:0.25 A3:0.25 D4:0.25 A3:0.25 | ' +
        'A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 | ' +
        'Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 Bb2:0.25 F3:0.25 Bb3:0.25 F3:0.25 | ' +
        'G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25 A2:0.25 E3:0.25 A3:0.25 E3:0.25') },
    ],
  },
  // ⑱ 바람 여우 — 휘이잉 부는 바람을 타고 달리는 150 BPM, E 도리안
  mob_fox: {
    bpm: 150,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'E5:0.5 G5:0.5 A5:0.5 B5:0.5 A5:0.5 G5:0.5 E5:1 | ' +
        'F#5:0.5 A5:0.5 B5:0.5 A5:0.5 G5:0.5 F#5:0.5 E5:1 | ' +
        'D5:0.5 E5:0.5 F#5:0.5 A5:0.5 B5:0.5 A5:0.5 D6:1 | ' +
        'B5:0.5 A5:0.5 F#5:0.5 E5:0.5 D5:1 E5:1') },
      { wave: 'triangle', vol: 0.14, seq: parseSeq(
        'E2:0.5 E2:0.5 B2:0.5 E3:0.5 E2:0.5 E2:0.5 B2:0.5 E3:0.5 | ' +
        'D2:0.5 D2:0.5 A2:0.5 D3:0.5 D2:0.5 D2:0.5 A2:0.5 D3:0.5 | ' +
        'G2:0.5 G2:0.5 D3:0.5 G3:0.5 G2:0.5 G2:0.5 D3:0.5 G3:0.5 | ' +
        'A2:0.5 A2:0.5 E3:0.5 A3:0.5 E2:0.5 B2:0.5 E3:1') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'B4:0.5 E5:0.5 G5:0.5 E5:0.5 B4:0.5 E5:0.5 A5:0.5 G5:0.5 | ' +
        'A4:0.5 D5:0.5 F#5:0.5 D5:0.5 A4:0.5 D5:0.5 G5:0.5 F#5:0.5 | ' +
        'G4:0.5 B4:0.5 D5:0.5 B4:0.5 G4:0.5 B4:0.5 D5:0.5 E5:0.5 | ' +
        'A4:0.5 C#5:0.5 E5:0.5 C#5:0.5 E5:1 -:1') },
    ],
  },
  // ⑲ 황금 기사 인형 — 심판의 복도를 지키는 장엄한 행진곡 (156 BPM, B 단조)
  mob_knight: {
    bpm: 156,
    ch: [
      { wave: 'square', vol: 0.075, seq: parseSeq(
        'B4:0.5 C#5:0.5 D5:0.5 F#5:0.5 E5:0.5 D5:0.5 C#5:0.5 B4:0.5 | ' +
        'A4:0.5 B4:0.5 C#5:0.5 E5:0.5 D5:0.5 C#5:0.5 B4:1 | ' +
        'F#4:0.5 G4:0.5 A4:0.5 B4:0.5 C#5:0.5 D5:0.5 E5:1 | ' +
        'D5:0.5 C#5:0.5 B4:0.5 A4:0.5 B4:2') },
      { wave: 'triangle', vol: 0.145, seq: parseSeq(
        'B1:0.5 B1:0.5 F#2:0.5 B2:0.5 B1:0.5 B1:0.5 F#2:0.5 B2:0.5 | ' +
        'G2:0.5 G2:0.5 D3:0.5 G3:0.5 F#2:0.5 F#2:0.5 C#3:0.5 F#3:0.5 | ' +
        'F#2:0.5 F#2:0.5 C#3:0.5 F#3:0.5 G2:0.5 G2:0.5 D3:0.5 G3:0.5 | ' +
        'E2:0.5 E2:0.5 B2:0.5 E3:0.5 B1:1 F#2:1 B2:1') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 | ' +
        'G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 F#2:0.25 C#3:0.25 F#3:0.25 C#3:0.25 F#2:0.25 C#3:0.25 F#3:0.25 C#3:0.25 | ' +
        'F#2:0.25 C#3:0.25 F#3:0.25 C#3:0.25 F#2:0.25 C#3:0.25 F#3:0.25 C#3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 G2:0.25 D3:0.25 G3:0.25 D3:0.25 | ' +
        'E2:0.25 B2:0.25 E3:0.25 B2:0.25 E2:0.25 B2:0.25 E3:0.25 B2:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25 B2:0.25 F#3:0.25 B3:0.25 F#3:0.25') },
    ],
  },
  // ══ ?v=5 새 테마 맵 5곳 전용 BGM (기존 26트랙 + 5 = 31트랙) ══
  // 안개 낀 늪지대 — 몽환적인 90 BPM, 낮게 깔리는 안개 패드
  marsh: {
    bpm: 90,
    ch: [
      { wave: 'triangle', vol: 0.10, seq: parseSeq(
        'A4:1.5 C5:0.5 B4:1 A4:1 | F4:1 G4:1 A4:2 | E4:1.5 G4:0.5 B4:1 A4:1 | C5:2 B4:1.5 -:0.5 | ' +
        'D5:1 C5:1 B4:1 A4:1 | G4:1.5 F4:0.5 E4:2 | F4:1 A4:1 G4:1 E4:1 | D4:3 -:1') },
      { wave: 'triangle', vol: 0.10, seq: parseSeq(
        'A2:2 E3:2 | F2:2 C3:2 | E2:2 B2:2 | A2:2 E3:2 | D2:2 A2:2 | G2:2 D3:2 | F2:2 C3:2 | E2:2 A2:2') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'E4:4 | C4:4 | B3:4 | A3:4 | D4:4 | B3:4 | C4:4 | A3:4') },
    ],
  },
  // 얼어붙은 얼음 동굴 — 반짝이는 얼음 방울 104 BPM
  frost: {
    bpm: 104,
    ch: [
      { wave: 'sine', vol: 0.105, seq: parseSeq(
        'E5:1 B4:1 G5:1 E5:1 | D5:1 A4:1 F#5:1 D5:1 | E5:1 C5:1 A5:1 E5:1 | B4:1 G4:1 D5:2 | ' +
        'G5:1 E5:1 B4:1 D5:1 | C5:1 E5:1 A5:2 | F#5:1 D5:1 E5:1 C5:1 | B4:3 -:1') },
      { wave: 'triangle', vol: 0.105, seq: parseSeq(
        'E3:2 B2:2 | D3:2 A2:2 | A2:2 E3:2 | G2:2 D3:2 | G2:2 D3:2 | A2:2 E3:2 | D3:2 A2:2 | E3:2 B2:2') },
      { wave: 'square', vol: 0.04, seq: parseSeq(
        'B5:0.5 E5:0.5 G5:0.5 E5:0.5 B5:0.5 E5:0.5 G5:0.5 E5:0.5 | A5:0.5 D5:0.5 F#5:0.5 D5:0.5 A5:0.5 D5:0.5 F#5:0.5 D5:0.5 | ' +
        'C6:0.5 E5:0.5 A5:0.5 E5:0.5 C6:0.5 E5:0.5 A5:0.5 E5:0.5 | B5:0.5 D5:0.5 G5:0.5 D5:0.5 B5:0.5 D5:0.5 G5:0.5 D5:0.5') },
    ],
  },
  // 타오르는 용암 단층 — 이글이글 몰아치는 124 BPM
  ember: {
    bpm: 124,
    ch: [
      { wave: 'square', vol: 0.07, seq: parseSeq(
        'D4:0.5 F4:0.5 G4:0.5 A4:0.5 C5:1 A4:1 | D4:0.5 F4:0.5 G4:0.5 Bb4:0.5 A4:2 | G4:0.5 A4:0.5 C5:0.5 D5:0.5 F5:1 D5:1 | C5:1 Bb4:1 A4:2 | ' +
        'D5:0.5 C5:0.5 A4:0.5 F4:0.5 G4:1 A4:1 | Bb4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:2 | F4:0.5 G4:0.5 A4:0.5 Bb4:0.5 C5:1 A4:1 | D4:3 -:1') },
      { wave: 'triangle', vol: 0.13, seq: parseSeq(
        'D2:0.5 D2:0.5 D2:0.5 D2:0.5 A2:0.5 A2:0.5 D2:0.5 D2:0.5 | Bb1:0.5 Bb1:0.5 Bb1:0.5 Bb1:0.5 F2:0.5 F2:0.5 Bb1:0.5 Bb1:0.5 | ' +
        'G1:0.5 G1:0.5 G1:0.5 G1:0.5 D2:0.5 D2:0.5 G1:0.5 G1:0.5 | A1:0.5 A1:0.5 A1:0.5 A1:0.5 E2:0.5 E2:0.5 A1:0.5 A1:0.5 | ' +
        'D2:0.5 D2:0.5 D2:0.5 D2:0.5 A2:0.5 A2:0.5 D2:0.5 D2:0.5 | Bb1:0.5 Bb1:0.5 Bb1:0.5 Bb1:0.5 F2:0.5 F2:0.5 Bb1:0.5 Bb1:0.5 | ' +
        'G1:0.5 G1:0.5 G1:0.5 G1:0.5 A1:0.5 A1:0.5 A1:0.5 A1:0.5 | D2:0.5 D2:0.5 D2:0.5 D2:0.5 A1:0.5 A1:0.5 A1:0.5 A1:0.5') },
      { wave: 'sawtooth', vol: 0.03, seq: parseSeq(
        'D3:0.5 A3:0.5 D4:0.5 A3:0.5 D3:0.5 A3:0.5 D4:0.5 A3:0.5 | Bb2:0.5 F3:0.5 Bb3:0.5 F3:0.5 Bb2:0.5 F3:0.5 Bb3:0.5 F3:0.5 | ' +
        'G2:0.5 D3:0.5 G3:0.5 D3:0.5 G2:0.5 D3:0.5 G3:0.5 D3:0.5 | A2:0.5 E3:0.5 A3:0.5 E3:0.5 A2:0.5 E3:0.5 A3:0.5 E3:0.5 | ' +
        'D3:0.5 A3:0.5 D4:0.5 A3:0.5 D3:0.5 A3:0.5 D4:0.5 A3:0.5 | Bb2:0.5 F3:0.5 Bb3:0.5 F3:0.5 Bb2:0.5 F3:0.5 Bb3:0.5 F3:0.5 | ' +
        'G2:0.5 D3:0.5 G3:0.5 D3:0.5 A2:0.5 E3:0.5 A3:0.5 E3:0.5 | D3:0.5 A3:0.5 D4:0.5 A3:0.5 D3:0.5 A3:0.5 D4:0.5 A3:0.5') },
    ],
  },
  // 별빛 천문대 — 별이 쏟아지는 밤하늘 84 BPM
  observatory: {
    bpm: 84,
    ch: [
      { wave: 'triangle', vol: 0.105, seq: parseSeq(
        'G4:1.5 B4:0.5 D5:1 B4:1 | C5:1.5 E5:0.5 D5:2 | B4:1.5 G4:0.5 A4:1 B4:1 | A4:3 -:1 | ' +
        'D5:1.5 F#5:0.5 A5:1 F#5:1 | E5:1.5 D5:0.5 B4:2 | C5:1 B4:1 A4:1 G4:1 | G4:3 -:1') },
      { wave: 'triangle', vol: 0.10, seq: parseSeq(
        'G2:2 D3:2 | C3:2 G2:2 | E2:2 B2:2 | D3:2 A2:2 | D3:2 A2:2 | E2:2 B2:2 | C3:2 D3:2 | G2:2 D3:2') },
      { wave: 'sine', vol: 0.045, seq: parseSeq(
        'D4:4 | E4:4 | B3:4 | A3:4 | F#4:4 | G4:4 | E4:4 | D4:4') },
    ],
  },
  // 잊혀진 기사 묘지 — 엄숙한 성가 76 BPM
  sanctum: {
    bpm: 76,
    ch: [
      { wave: 'square', vol: 0.06, seq: parseSeq(
        'A4:2 Bb4:1 A4:1 | G4:1.5 F4:0.5 E4:2 | F4:1 G4:1 A4:1 C5:1 | B4:2 A4:2 | ' +
        'D5:2 C5:1 Bb4:1 | A4:1.5 G4:0.5 F4:2 | E4:1 F4:1 G4:1 E4:1 | A4:4') },
      { wave: 'triangle', vol: 0.125, seq: parseSeq(
        'A2:4 | F2:4 | C3:4 | E2:2 A2:2 | D2:4 | F2:4 | E2:4 | A2:4') },
      { wave: 'sine', vol: 0.05, seq: parseSeq(
        'E4:4 | C4:4 | A3:4 | B3:4 | F4:4 | C4:4 | B3:4 | A3:4') },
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
    this.comp = null;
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
    this.volume = 0.95;
    this.onStateChange = null;   // 소리 상태 UI 갱신 콜백(status)
    this._lastState = 'none';
    this._unlocked = false;
    this._resumeAt = 0;
    this._watchTimer = null;
    this._unlockHandlers = null;
    this._resumeHooks = false;
    this._silentBuf = null;
  }

  // iOS 17+/iPadOS Safari: 벨소리·무음 스위치가 켜져 있어도 Web Audio 가 재생되도록 오디오 세션을 'playback' 으로.
  _applyAudioSession() {
    if (this.muted) return;
    try {
      const as = typeof navigator !== 'undefined' ? navigator.audioSession : null;
      if (as && as.type !== 'playback') as.type = 'playback';
    } catch { /* audioSession 미지원 브라우저 */ }
  }

  // 1샘플 무음 버퍼 재생 — iOS Safari 오디오 파이프라인을 확실히 깨운다 (사용자 제스처 안에서 호출)
  _silentPing() {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    try {
      if (!this._silentBuf) this._silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      const src = ctx.createBufferSource();
      src.buffer = this._silentBuf;
      src.connect(ctx.destination);
      src.onended = () => { try { src.disconnect(); } catch { /* ignore */ } };
      src.start(0);
    } catch { /* ignore */ }
  }

  // UI 표시용 현재 소리 상태: 'playing' (재생 가능) | 'muted' (꺼짐) | 'locked' (잠금 대기)
  status() {
    if (this.muted) return 'muted';
    if (this.ctx && this.ctx.state === 'running') return 'playing';
    return 'locked';
  }

  _emitState() {
    if (typeof this.onStateChange === 'function') {
      try { this.onStateChange(this.status()); } catch { /* ignore */ }
    }
  }

  // statechange·폴링에서 상태 전이를 감지해 복구/재생/표시를 갱신한다
  _handleState() {
    const ctx = this.ctx;
    if (!ctx) { this._emitState(); return; }
    const st = ctx.state;
    const changed = st !== this._lastState;
    this._lastState = st;
    if (st === 'running') {
      const was = this._unlocked;
      this._unlocked = true;
      this._applyAudioSession();
      if (!was) this._silentPing();
      this.disarmUnlock();
      if (this.trackId && !this.isPlaying) this._start();
    } else if (st === 'interrupted' || st === 'suspended') {
      // iOS/iPadOS 는 앱 전환·화면 잠금·통화·알림 후 state 가 'interrupted'/'suspended' 로 남는다.
      // 이때 resume() 하지 않으면 영구 무음이므로 스케줄러를 멈추고 제스처 리스너를 다시 붙인다.
      this._unlocked = false;
      if (this.isPlaying) this._stop();
      this.armUnlock();
    }
    if (changed || st === 'running') this._emitState();
  }

  // iOS 는 statechange 이벤트가 누락되는 경우가 있어 주기적으로도 상태를 확인한다
  _watchState() {
    const ctx = this.ctx;
    if (!ctx) return;
    const st = ctx.state;
    if (st !== this._lastState) { this._handleState(); return; }
    if (st === 'interrupted' || st === 'suspended') {
      if (st === 'interrupted') this._applyAudioSession();
      this._tryResume(false);
    }
  }

  _tryResume(force = false) {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (!force && now - this._resumeAt < 500) return;
    this._resumeAt = now;
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (!this.ctx) return;
          this._handleState();
          if (this.ctx.state === 'running' && this.trackId && !this.isPlaying) this._start();
        }).catch(() => { /* 다음 제스처·폴링에서 재시도 */ });
      }
    } catch { /* ignore */ }
  }

  // 첫 사용자 제스처에서 언락 — iOS Safari 일부 버전은 pointerdown 안의 resume() 만으로 잠금이 풀리지 않는다.
  // pointerdown·pointerup·touchend·click·keydown 을 모두 잡고, 언락되면 리스너를 정리한다.
  // (state 가 'running' 이 아니게 되면 _handleState 가 다시 붙인다)
  armUnlock(target) {
    if (!this._resumeHooks && typeof window !== 'undefined') {
      this._resumeHooks = true;
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
      }
      window.addEventListener('pageshow', () => this.wake());
      window.addEventListener('focus', () => this.wake());
    }
    if (this._unlockHandlers || typeof window === 'undefined') return;
    const onGesture = () => {
      this.ensure();
      if (this.ctx && this.ctx.state === 'running') {
        this._unlocked = true;
        this.disarmUnlock();
        this._handleState();
      }
    };
    const evs = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const t = target || window;
    this._unlockHandlers = { onGesture, evs, targets: [t] };
    for (const ev of evs) t.addEventListener(ev, onGesture, { capture: true, passive: true });
    this._armed = true;
  }

  disarmUnlock() {
    const h = this._unlockHandlers;
    if (!h) return;
    this._unlockHandlers = null;
    for (const ev of h.evs) for (const t of h.targets) t.removeEventListener(ev, h.onGesture, { capture: true });
  }

  // 화면·앱으로 돌아왔을 때 (제스처 없이도 허용되는 경우) 재개 시도
  wake() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === 'running') { this._handleState(); return; }
    if (ctx.state === 'closed') return;
    this._applyAudioSession();
    this._tryResume(false);
  }

  ensure() {
    this._applyAudioSession();
    if (!this.ctx) {
      if (typeof window === 'undefined') return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        try { this.ctx = new AC(); } catch { this.ctx = null; return null; }
      }
      try {
        const ctx = this.ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.comp = ctx.createDynamicsCompressor();
        this.comp.threshold.value = -14;
        this.comp.knee.value = 18;
        this.comp.ratio.value = 6;
        this.comp.attack.value = 0.004;
        this.comp.release.value = 0.2;
        this.master.connect(this.comp);
        this.comp.connect(ctx.destination);
        this.musicGain = ctx.createGain();
        this.musicGain.gain.value = 0.7;
        this.musicGain.connect(this.master);
        this.sfxGain = ctx.createGain();
        this.sfxGain.gain.value = 1.0;
        this.sfxGain.connect(this.master);
        this._lastState = ctx.state;
        ctx.addEventListener('statechange', () => this._handleState());
        if (!this._watchTimer) this._watchTimer = setInterval(() => this._watchState(), 700);
      } catch { this.ctx = null; return null; }
    }
    const ctx = this.ctx;
    if (!ctx) return null;
    if (ctx.state !== 'running' && ctx.state !== 'closed') this._tryResume(true);
    this._silentPing();
    this._handleState();
    return ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      try {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
      } catch { this.master.gain.value = this.muted ? 0 : this.volume; }
    }
    if (!this.muted) {
      this._applyAudioSession();
      const c = this.ensure();
      if (c && c.state === 'running' && this.trackId && !this.isPlaying) this._start();
    }
    this._emitState();
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  // 상단 소리 버튼: 잠금 대기 → 한 번 누르면 언락·재생 / 재생 중 → 음소거 / 음소거 → 해제+재생
  userToggleSound() {
    if (this.muted) {
      this.setMuted(false);
      this.unlock();
      return this.status();
    }
    const c = this.ensure();
    if (!c || c.state !== 'running') {
      if (c && c.resume) { try { c.resume(); } catch { /* ignore */ } }
      this._silentPing();
      this._emitState();
      return this.status();
    }
    this.setMuted(true);
    return this.status();
  }

  unlock() {
    const c = this.ensure();
    if (!c) return;
    if (c.state !== 'running' && c.resume) { try { c.resume(); } catch { /* ignore */ } }
    this._silentPing();
    if (this.trackId && !this.isPlaying && c.state === 'running') this._start();
  }

  playBgm(id) {
    if (this.trackId === id && (this.isPlaying || (this.ctx && this.ctx.state !== 'running'))) return;
    this.trackId = id;
    const c = this.ensure();
    if (c && c.state === 'running' && !(this.isPlaying && this.playingTrack === id)) this._start();
    this._emitState();
  }

  stopBgm() {
    this.trackId = null;
    this._stop();
    this._emitState();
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
    if (!c || !tr || c.state !== 'running') return;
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

  // ── 효과음 ─────────────────────────────────────────────────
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
    if (c.state !== 'running') { this._tryResume(false); return; }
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
      // 도전 3단계 보스 전용 등장 효과음
      case 'royal': arp([659, 880, 1175, 1319, 1760], 0.06, 'square', 0.075, 0.13); this._tone(330, t, 0.3, 'triangle', 0.12); this._noise(t, 0.2, 0.06, 4200, 0.6); break;
      case 'thunder': this._noise(t, 0.34, 0.3, 420, 0.7); this._tone(110, t, 0.4, 'sawtooth', 0.16, 42); arp([880, 1175, 1568], 0.05, 'square', 0.065, 0.1); break;
      case 'cosmic': arp([523, 659, 784, 1047, 1568, 2093], 0.055, 'triangle', 0.095, 0.16); this._tone(65, t, 0.45, 'sine', 0.2); this._noise(t, 0.4, 0.06, 6000, 0.4); break;
      case 'champion': arp([523, 659, 784, 1047, 1319, 1568], 0.09, 'square', 0.08, 0.16); arp([262, 392, 523], 0.18, 'triangle', 0.15, 0.24); break;
      default: break;
    }
  }
}
