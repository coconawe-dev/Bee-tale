// Bee-tale 공용 설정·데이터 — DOM 없이 Node 테스트에서도 import 가능한 순수 모듈.

export const VERSION = 5;
export const SAVE_KEY = 'beetale_save_v1';
export const SAVE_VERSION = 2;

export const VW = 320;
export const VH = 240;
export const TILE = 16;

export const PLAYER_NAME = '지우';
export const PLAYER_SPEED = 82;      // px/s (가상 320x240 기준)
export const HEART_SPEED = 124;      // 전투 하트 이동 속도
export const HEART_R = 4;            // 하트 판정 반지름
export const INVULN_TIME = 1.0;      // 피격 후 무적 시간(초)
export const ITEM_MAX = 8;
export const INTRO_SPEED = 1.6;

// 플레이어 레벨 능력치
export const statsForLv = (lv) => ({ maxHp: 20 + 5 * lv, atk: 4 + lv });

// ── 플레이어 자신의 캐릭터 5종 (인간/아이 주인공 타입) ─────────────────────
// 몹(Bee·프록·간고등어·대방어)이 아니라 플레이어가 고르는 오리지널 주인공들.
// 각자 외형(머리·옷·액세서리) · 하트 색 · 고유 능력치 · 설명이 다르다. 기본값 = '노란 니트 아이'.
export const CHARACTER_KEY = 'beetale_char_v1';
export const CHARACTERS = [
  {
    id: 'knit', name: '노란 니트 아이', short: '니트 아이', tag: '균형형', heart: '#ff2a3a', heartOutline: '#7a0f1a',
    desc: '포근한 노란 니트 모자를 쓴 주인공. 모든 능력치가 고른 기본 밸런스!',
    stats: 'HP·ATK·DEF·속도 기본',
    mods: { hp: 0, atk: 0, def: 0, speed: 1.0, invuln: 1.0, heal: 1.0 },
  },
  {
    id: 'knight', name: '용기 기사', short: '용기 기사', tag: '공격형', heart: '#ff8a2a', heartOutline: '#7a3a06',
    desc: '붉은 망토와 은빛 투구의 기사. 한 방이 묵직하지만 방어는 살짝 약해요.',
    stats: 'ATK +2 · DEF -1',
    mods: { hp: 0, atk: 2, def: -1, speed: 1.0, invuln: 1.0, heal: 1.0 },
  },
  {
    id: 'mage', name: '하늘 마법사', short: '하늘 마법사', tag: '민첩형', heart: '#5ad8ff', heartOutline: '#1a6a9a',
    desc: '파란 모자와 망토의 마법사. 빠르게 날아다니고 피격 후 무적 시간이 길어요.',
    stats: '속도 ×1.15 · 무적 1.3초 · HP -4',
    mods: { hp: -4, atk: 0, def: 0, speed: 1.15, invuln: 1.3, heal: 1.0 },
  },
  {
    id: 'archer', name: '숲속 궁수', short: '숲속 궁수', tag: '생존형', heart: '#5bd66a', heartOutline: '#1e6a2a',
    desc: '초록 후드와 스카프의 궁수. 회복 아이템이 1.5배로 효율이 좋고 방어도 단단해요.',
    stats: '회복 ×1.5 · DEF +1',
    mods: { hp: 0, atk: 0, def: 1, speed: 1.0, invuln: 1.0, heal: 1.5 },
  },
  {
    id: 'star', name: '별빛 탐험가', short: '별빛 탐험가', tag: '탱커형', heart: '#b07aff', heartOutline: '#4a2a8a',
    desc: '보라 조끼와 고글의 탐험가. 최대 HP가 높지만 걸음은 살짝 느려요.',
    stats: 'MAX HP +10 · 이동 ×0.90',
    mods: { hp: 10, atk: 0, def: 0, speed: 0.9, invuln: 1.0, heal: 1.0 },
  },
];
export const CHARACTER_IDS = CHARACTERS.map((c) => c.id);
export function charFor(id) { return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]; }
export function charIndexOf(id) { const i = CHARACTER_IDS.indexOf(charFor(id).id); return i < 0 ? 0 : i; }
export function statsForChar(charId, lv) {
  const c = charFor(charId);
  const base = statsForLv(lv);
  return { maxHp: Math.max(8, base.maxHp + c.mods.hp), atk: Math.max(1, base.atk + c.mods.atk), def: c.mods.def };
}

// 누적 EXP → LV (index 0 = LV1)
export const EXP_TABLE = [0, 10, 30, 70, 130, 220, 350, 550, 800, 1100];

export function levelForExp(exp) {
  let lv = 1;
  for (let i = 1; i < EXP_TABLE.length; i++) if (exp >= EXP_TABLE[i]) lv = i + 1;
  return lv;
}

export function expProgress(exp, lv) {
  const cur = EXP_TABLE[lv - 1] ?? 0;
  const next = EXP_TABLE[lv] ?? null;
  return { cur, next, ratio: next ? Math.max(0, Math.min(1, (exp - cur) / (next - cur))) : 1 };
}

// 아이템 — ?v=4: 기존 4종 유지 + 새 아이템 10종 추가 (회복 5종 + 전투 버프 5종)
// buff: 전투 중 N턴(적 탄막 turn) 동안 적용되는 효과 { atk, def, speed(배수), invuln(초), turns }
export const ITEMS = {
  honeybread: { id: 'honeybread', name: '따뜻한 빵', heal: 8, price: 12, desc: '따끈따끈한 빵. HP를 8 회복해요.' },
  royaljelly: { id: 'royaljelly', name: '회복 약초', heal: 20, price: 32, desc: '영양 가득 회복 약초. HP를 20 회복해요.' },
  honeybrew: { id: 'honeybrew', name: '빛나는 영약', heal: 40, price: 58, desc: '진한 빛의 영약. HP를 40 회복해요.' },
  goldhoney: { id: 'goldhoney', name: '전설의 만병초', heal: 9999, price: 120, desc: '전설의 만병초. HP를 모두 회복해요.' },
  // ── ?v=4 새 회복 소모품 5종 ──
  forest_pie: { id: 'forest_pie', name: '숲속 베리 파이', heal: 14, price: 22, desc: '향긋한 베리 파이. HP를 14 회복해요.' },
  dew_tea: { id: 'dew_tea', name: '수정 이슬차', heal: 10, price: 26, buff: { def: 1, turns: 3 }, desc: 'HP 10 회복 + 3턴간 DEF +1.' },
  mushroom_stew: { id: 'mushroom_stew', name: '뜨끈한 버섯 스튜', heal: 30, price: 46, desc: '뜨끈한 스튜. HP를 30 회복해요.' },
  starlight_cake: { id: 'starlight_cake', name: '별빛 케이크', heal: 60, price: 82, desc: '반짝이는 케이크. HP를 60 회복해요.' },
  golden_root: { id: 'golden_root', name: '황금 만병초', heal: 9999, price: 150, buff: { def: 2, turns: 3 }, desc: 'HP 완전 회복 + 3턴간 DEF +2.' },
  // ── ?v=4 새 전투 버프 소모품 5종 ──
  courage_candy: { id: 'courage_candy', name: '용기의 사탕', price: 28, buff: { atk: 3, turns: 3 }, desc: '3턴 동안 ATK +3 (전투 중).' },
  moss_shield: { id: 'moss_shield', name: '이끼 방패약', price: 28, buff: { def: 2, turns: 3 }, desc: '3턴 동안 DEF +2 (전투 중).' },
  wind_feather: { id: 'wind_feather', name: '바람의 깃털', price: 30, buff: { speed: 1.25, turns: 3 }, desc: '3턴 동안 하트 이동 속도 ×1.25.' },
  light_charm: { id: 'light_charm', name: '빛의 부적', price: 32, buff: { invuln: 0.5, turns: 3 }, desc: '3턴 동안 피격 무적 시간 +0.5초.' },
  crystal_bell: { id: 'crystal_bell', name: '수정 방울', price: 40, buff: { atk: 1, def: 1, turns: 3 }, desc: '3턴 동안 ATK +1 · DEF +1.' },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const OLD_ITEM_IDS = ['honeybread', 'royaljelly', 'honeybrew', 'goldhoney'];
export const NEW_ITEM_IDS = ['forest_pie', 'dew_tea', 'mushroom_stew', 'starlight_cake', 'golden_root', 'courage_candy', 'moss_shield', 'wind_feather', 'light_charm', 'crystal_bell'];
export const SHOP_STOCK = [
  'honeybread', 'forest_pie', 'dew_tea', 'royaljelly', 'courage_candy', 'moss_shield',
  'wind_feather', 'light_charm', 'crystal_bell', 'mushroom_stew', 'honeybrew', 'starlight_cake',
  'goldhoney', 'golden_root',
];

// 적 정의 — 전투 로직은 모두 이 데이터를 따른다.
// spareFlags: acts 중 flag 를 모두 만족하면 자비(SPARE) 가능. 빈 배열이면 처음부터 자비 가능.
// unsaveable: ACT 로도 자비 불가. noKill: 어떤 공격도 통하지 않음(죽일 수 없음).
// cycle: patterns 를 턴마다 차례로 사용. final: 3페이즈(HP 비율) 패턴 사용.
export const ENEMIES = {
  // ── 튜토리얼 몬스터: 간고등어 ──────────────────────────────
  tutorial_fish: {
    id: 'tutorial_fish', name: '간고등어', short: '간고등어', sprite: 'fish',
    hp: 28, atk: 2, def: 0, exp: 5, gold: 5, boss: false, bgm: 'tut_fish',
    tutorial: true, noFlee: true, spareFlags: [],
    introLines: [
      '* 간고등어가 길을 막아섰어요!',
      '* [안내] 빨간 하트를 움직여 탄막을 피하세요!',
      '* [안내] FIGHT: 타이밍 게임으로 공격해요.',
      '* [안내] ACT: 말을 걸거나 행동해요. ITEM: 아이템을 써요.',
      '* [안내] MERCY → 자비 주기: 상대를 살려 줄 수 있어요!',
      '* [안내] FIGHT로 처치하면 몰살모드, MERCY로 살려 주면 불살모드가 돼요!',
    ],
    flavor: [
      '* 간고등어가 짭짤한 냄새를 풍기고 있어요.',
      '* 간고등어: "먹지 마라… 나는 간고등어다."',
      '* 노릇노릇하게 구워지고 싶은 건지 눈이 반짝여요.',
    ],
    turnMsg: '* 간고등어가 몸을 흔들며 탄막을 뿌려요! 하트로 피하세요!',
    talk: ['간…', '고…', '등어…'],
    acts: [
      { id: 'talk', name: '대화하기', desc: '간고등어에게 게임 방법을 물어봐요.',
        text: ['* "어떻게 하는 거야?" 하고 물었어요.', '* 간고등어: "FIGHT는 공격, ACT는 행동, ITEM은 아이템, MERCY는 자비다."', '* 간고등어: "MERCY로 살려 주면 불살모드! FIGHT로 처치하면 몰살모드지."'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 간고등어 — ATK 2 / DEF 0', '* 짭조름한 냄새가 나는 튜토리얼 몬스터예요.'] },
      { id: 'snack', name: '간식 주기', desc: '꿀빵을 살짝 나눠 줘요.',
        text: ['* 꿀빵을 살짝 나눠 주자 간고등어가 꼬리를 살랑였어요.'] },
    ],
    spareText: ['* 간고등어가 "고마워! 짭조름하게 잘 살게!" 하며 헤엄쳐 갔어요.', '* 호의의 선물로 G +3 를 받았어요.'],
    killText: ['* 간고등어가 조용히 식어 버렸어요…'],
    patterns: [{ id: 'tutorial', dur: 5.0, box: { w: 170, h: 92 } }],
  },

  // ── 몹1 그룹 (4종) — 자비로 살릴 때 모두 "고마워" ──────────
  frog: {
    id: 'frog', name: '프록', short: '프록', sprite: 'frog',
    hp: 32, atk: 3, def: 1, exp: 10, gold: 8, boss: false, bgm: 'mob_frog',
    intro: '* 프록이 폴짝 튀어나왔어요! "개굴개굴."',
    flavor: [
      '* 프록: "개굴개굴."',
      '* 프록이 볼을 부풀렸다가 내려놓아요.',
      '* 축축한 풀 냄새가 나요.',
    ],
    turnMsg: '* 프록: "개굴개굴!" 하며 물방울을 튀깁니다!',
    talk: ['개굴개굴.', '개굴!', '개굴…'],
    acts: [
      { id: 'greet', name: '인사하기', flag: 'greet', desc: '"안녕, 프록!" 하고 인사해요.',
        text: ['* "안녕, 프록!" 하고 손을 흔들었어요.', '* 프록: "개굴개굴!" 하고 기뻐서 폴짝 뛰어요.'] },
      { id: 'sing', name: '개굴 따라하기', desc: '"개굴개굴" 따라 해 봐요.',
        text: ['* "개굴개굴!" 따라 하자 프록이 신나서 합창해요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 프록 — ATK 3 / DEF 1', '* "개굴개굴." 이게 다예요. 귀여운 개구리 몬스터예요.'] },
    ],
    spareFlags: ['greet'], spareHint: '먼저 인사해 보세요',
    spareText: ['* 프록: "고마워! 개굴개굴!" 하며 연못으로 폴짝 돌아갔어요.', '* 호의의 선물로 G +4 를 받았어요.'],
    killText: ['* 프록이 조용해졌어요… 연못이 한층 더 조용해졌습니다.'],
    patterns: [{ id: 'frog_hop', dur: 6.0, box: { w: 180, h: 96 } }],
  },
  fly: {
    id: 'fly', name: '날파리', short: '날파리', sprite: 'fly',
    hp: 24, atk: 3, def: 0, exp: 8, gold: 6, boss: false, bgm: 'mob_fly',
    intro: '* 날파리가 윙윙거리며 다가와요! "위잉위잉."',
    flavor: [
      '* 날파리: "위잉위잉."',
      '* 날파리가 머리 위를 빙글빙글 돌고 있어요.',
      '* wings… 날개 소리가 시끄러워요.',
    ],
    turnMsg: '* 날파리: "위잉위잉!" 하며 빙글빙글 날아다닙니다!',
    talk: ['위잉위잉.', '위잉!', '위잉~'],
    acts: [
      { id: 'praise', name: '칭찬하기', flag: 'praise', desc: '"날개 소리가 멋져!" 하고 말해요.',
        text: ['* "날개 소리, 리듬감 있어서 멋져!"', '* 날파리: "위잉~" 하고 신나서 한 바퀴 돌아요.'] },
      { id: 'wave', name: '손 흔들기', desc: '날파리를 향해 손을 흔들어요.',
        text: ['* 손을 흔들자 날파리가 살짝 다가왔다가 도망가요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 날파리 — ATK 3 / DEF 0', '* "위잉위잉." 말버릇이 귀여운 날파리예요.'] },
    ],
    spareFlags: ['praise'], spareHint: '칭찬을 좋아해요',
    spareText: ['* 날파리: "고마워! 위잉위잉!" 하고 즐겁게 날아갔어요.', '* 호의의 선물로 G +3 를 받았어요.'],
    killText: ['* 날파리의 날갯소리가 뚝 멎었어요…'],
    patterns: [{ id: 'fly_orbit', dur: 5.5, box: { w: 170, h: 100 } }],
  },
  icegoblin: {
    id: 'icegoblin', name: '아이스 고블린', short: '아이스 고블린', sprite: 'icegoblin',
    hp: 48, atk: 4, def: 2, exp: 18, gold: 14, boss: false, bgm: 'mob_ice',
    intro: '* 아이스 고블린이 서늘한 숨을 내쉬며 나타났어요! "얼려버리기전에 가라…"',
    flavor: [
      '* 아이스 고블린: "얼려버리기전에 가라…"',
      '* 주변 공기가 냉큼 차가워졌어요.',
      '* 아이스 고블린이 고드름을 손톱처럼 갈고 있어요.',
    ],
    turnMsg: '* 아이스 고블린: "얼려버리기전에 가라…" 고드름을 쏟아 냅니다!',
    talk: ['얼려버리기전에 가라…', '…춥겠지.', '흥.'],
    acts: [
      { id: 'warm', name: '따뜻한 말 건네기', flag: 'warm', desc: '"괜찮아, 얼지 않을게." 하고 말해요.',
        text: ['* "괜찮아, 난 얼지 않아. 네 손이 더 차가워 보이는데?"', '* 아이스 고블린: "…그, 그런 말 걸지 마라… 얼려버리기전에 가라…" (볼이 빨개졌어요)'] },
      { id: 'blow', name: '후 불어 주기', desc: '손에 후 하고 따뜻한 숨을 불어 줘요.',
        text: ['* 고블린의 손에 후 하고 불어 주자 고드름이 사르르 녹았어요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 아이스 고블린 — ATK 4 / DEF 2', '* 입버릇은 무섭지만 사실 추위를 많이 타는 고블린이에요.'] },
    ],
    spareFlags: ['warm'], spareHint: '따뜻한 말 한마디면 마음이 녹아요',
    spareText: ['* 아이스 고블린: "…고마워. 얼려버리기전에 가라… 는 농담이야." 하며 가 버렸어요.', '* 호의의 선물로 G +7 를 받았어요.'],
    killText: ['* 아이스 고블린이 사르르 녹아 내렸어요…'],
    patterns: [{ id: 'ice_shard', dur: 6.5, box: { w: 190, h: 100 } }],
  },
  firegoblin: {
    id: 'firegoblin', name: '파이어 고블린', short: '파이어 고블린', sprite: 'firegoblin',
    hp: 48, atk: 4, def: 2, exp: 18, gold: 14, boss: false, bgm: 'mob_fire',
    intro: '* 파이어 고블린이 이글이글 불꽃을 뿜으며 나타났어요! "스테이크가 되고싶어?"',
    flavor: [
      '* 파이어 고블린: "스테이크가 되고싶어?"',
      '* 주변 공기가 뜨끈뜨끈해졌어요.',
      '* 파이어 고블린이 혀를 날름거리며 불씨를 굴려요.',
    ],
    turnMsg: '* 파이어 고블린: "스테이크가 되고싶어?" 하며 불꽃을 쏟아 냅니다!',
    talk: ['스테이크가 되고싶어?', '타닥타닥.', '흥!'],
    acts: [
      { id: 'cook', name: '맛있다고 해 주기', flag: 'cook', desc: '"너 불꽃 요리 솜씨 최고야!"',
        text: ['* "너 불꽃 솜씨, 최고의 요리사 같아!"', '* 파이어 고블린: "스, 스테이크가 되고싶어? …칭찬해 줘도 안 태울 거야." (자랑스러워해요)'] },
      { id: 'fan', name: '부채질해 주기', desc: '불꽃이 더 활활 타게 부채질해요.',
        text: ['* 부채질하자 불꽃이 활활 타올라 고블린이 좋아해요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 파이어 고블린 — ATK 4 / DEF 2', '* "스테이크가 되고싶어?" 가 인사말인 다정한 고블린이에요.'] },
    ],
    spareFlags: ['cook'], spareHint: '요리 솜씨를 칭찬해 주세요',
    spareText: ['* 파이어 고블린: "…고마워. 스테이크가 되고싶어? 는 농담이야." 하며 가 버렸어요.', '* 호의의 선물로 G +7 를 받았어요.'],
    killText: ['* 파이어 고블린의 불꽃이 스르르 꺼졌어요…'],
    patterns: [{ id: 'fire_burst', dur: 6.5, box: { w: 190, h: 100 } }],
  },

  // ── ?v=4 신규 일반 몬스터 8종 (각자 고유 스프라이트·대사·ACT·패턴·BGM·자비) ──
  // ⑤ 수정 달팽이 — 수정빛 회랑. 반짝이는 결정 껍데기 + 나선 결정 탄막
  crystal_snail: {
    id: 'crystal_snail', name: '수정 달팽이', short: '수정 달팽이', sprite: 'crystal_snail',
    hp: 44, atk: 3, def: 3, exp: 16, gold: 12, boss: false, bgm: 'mob_snail',
    intro: '* 수정 달팽이가 반짝반짝 결정 껍데기를 끌며 기어나왔어요! "…반짝, 반짝."',
    flavor: [
      '* 수정 달팽이: "…반짝, 반짝."',
      '* 결정 껍데기 안에서 작은 빛이 일렁여요.',
      '* 지나간 자리에 반짝이는 가루가 남아 있어요.',
    ],
    turnMsg: '* 수정 달팽이: "…반짝." 하며 결정 조각을 소용돌이로 뿜어냅니다!',
    talk: ['…반짝, 반짝.', '조…금…기다려줘.', '껍데기…예뻐?'],
    acts: [
      { id: 'shine', name: '껍데기 칭찬하기', flag: 'shine', desc: '"결정 껍데기가 정말 반짝여요!"',
        text: ['* "결정 껍데기, 무지개처럼 반짝여서 정말 예뻐요!"', '* 수정 달팽이: "…반짝! (껍데기를 살랑이며 기뻐해요)"'] },
      { id: 'polish', name: '껍데기 닦아 주기', flag: 'polish', desc: '부드러운 천으로 결정을 반짝 닦아 줘요.',
        text: ['* 수정 달팽이의 껍데기를 조심조심 닦아 주었어요.', '* 결정이 더 환하게 빛나기 시작했어요!'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 수정 달팽이 — ATK 3 / DEF 3', '* 결정 껍데기를 뒤집어쓴 느긋한 달팽이예요. 칭찬을 좋아해요.'] },
    ],
    spareFlags: ['shine', 'polish'], spareHint: '껍데기 칭찬과 반짝 닦아 주기를 좋아해요',
    spareText: ['* 수정 달팽이: "…고마워. 반짝, 반짝." 하며 결정 회랑 깊은 곳으로 기어갔어요.', '* 호의의 선물로 G +6 를 받았어요.'],
    killText: ['* 수정 달팽이의 껍데기가 조용히 빛을 잃었어요…'],
    patterns: [{ id: 'snail_spiral', dur: 6.5, box: { w: 190, h: 100 } }],
  },
  // ⑥ 버섯 도깨비 — 고대 유적의 정원. 톡톡 튀는 포자 탄막(바닥 표적 → 포자 폭발)
  mushroom_goblin: {
    id: 'mushroom_goblin', name: '버섯 도깨비', short: '버섯 도깨비', sprite: 'mushroom_goblin',
    hp: 36, atk: 3, def: 1, exp: 12, gold: 9, boss: false, bgm: 'mob_shroom',
    intro: '* 버섯 도깨비가 갓을 톡톡 흔들며 튀어나왔어요! "톡톡! 내 포자 맞고 싶어?"',
    flavor: [
      '* 버섯 도깨비: "톡톡! 포자 한 번 맞아 볼래?"',
      '* 갓 아래에서 보라빛 포자가 톡톡 튀고 있어요.',
      '* 버섯 도깨비가 신난 듯 갓을 흔들어요.',
    ],
    turnMsg: '* 버섯 도깨비: "톡톡!" 하고 포자 탄막을 튀깁니다!',
    talk: ['톡톡!', '포자 냄새 솔솔~', '갓이 내 우산이야!'],
    acts: [
      { id: 'sniff', name: '냄새 맡기', flag: 'sniff', desc: '"포자 냄새가 정말 좋아요!"',
        text: ['* "포자 냄새, 숲속 향기가 나서 정말 좋아!"', '* 버섯 도깨비: "톡톡! 그렇지? 내 포자는 향긋하다고!" (갓을 우쭐하게 흔들어요)'] },
      { id: 'water', name: '물방울 뿌려 주기', flag: 'water', desc: '부드러운 물방울을 톡톡 뿌려 줘요.',
        text: ['* 버섯 도깨비의 갓에 물방울을 톡톡 뿌려 주었어요.', '* 촉촉해진 갓이 윤나게 빛나요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 버섯 도깨비 — ATK 3 / DEF 1', '* 갓을 톡톡 흔들며 포자를 뿌리는 장난꾸러기 도깨비예요.'] },
    ],
    spareFlags: ['sniff', 'water'], spareHint: '포자 향을 칭찬하고 물방울을 뿌려 주세요',
    spareText: ['* 버섯 도깨비: "고마워! 톡톡! 좋은 향기 맡아 가!" 하며 폴짝 뛰어갔어요.', '* 호의의 선물로 G +5 를 받았어요.'],
    killText: ['* 버섯 도깨비의 갓이 축 늘어졌어요…'],
    patterns: [{ id: 'shroom_spore', dur: 6.5, box: { w: 190, h: 100 } }],
  },
  // ⑦ 바위 골렘 꼬마 — 고대 유적의 정원. 묵직한 낙석 + 파편
  rock_golem: {
    id: 'rock_golem', name: '바위 골렘 꼬마', short: '바위 골렘', sprite: 'rock_golem',
    hp: 56, atk: 4, def: 3, exp: 20, gold: 16, boss: false, bgm: 'mob_golem',
    intro: '* 바위 골렘 꼬마가 묵직하게 걸어나와요! "…쿵. 쿵."',
    flavor: [
      '* 바위 골렘 꼬마: "…쿵. 쿵."',
      '* 몸에서 돌가루가 사르르 떨어져요.',
      '* 이끼 낀 어깨가 묵직하게 들썩여요.',
    ],
    turnMsg: '* 바위 골렘 꼬마: "…쿵." 하며 돌덩이를 떨어뜨립니다!',
    talk: ['…쿵. 쿵.', '돌…무거워.', '이끼…예뻐.'],
    acts: [
      { id: 'moss', name: '이끼 칭찬하기', flag: 'moss', desc: '"이끼가 정말 싱그러워요!"',
        text: ['* "어깨에 핀 이끼, 초록빛이 정말 싱그럽고 예뻐요!"', '* 바위 골렘 꼬마: "…쿵? (어깨를 살짝 내밀며 자랑스러워해요)"'] },
      { id: 'dust', name: '먼지 털어 주기', flag: 'dust', desc: '어깨의 돌가루를 툭툭 털어 줘요.',
        text: ['* 어깨를 툭툭 털어 주자 돌가루가 사르르 날렸어요.', '* 바위 골렘 꼬마가 편안해 보여요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 바위 골렘 꼬마 — ATK 4 / DEF 3', '* 묵직한 돌덩이를 낙석으로 떨어뜨리는 힘센 꼬마 골렘이에요.'] },
    ],
    spareFlags: ['moss', 'dust'], spareHint: '이끼를 칭찬하고 돌가루를 털어 주세요',
    spareText: ['* 바위 골렘 꼬마: "…고마워. 쿵." 하며 유적 깊은 곳으로 돌아갔어요.', '* 호의의 선물로 G +8 를 받았어요.'],
    killText: ['* 바위 골렘 꼬마가 조용히 돌무더기로 무너졌어요…'],
    patterns: [{ id: 'golem_rocks', dur: 7.0, box: { w: 190, h: 100 } }],
  },
  // ⑧ 별빛 슬라임 — 수정빛 회랑 · 지하 마을 외곽. 통통 튀는 별 탄막
  star_slime: {
    id: 'star_slime', name: '별빛 슬라임', short: '별빛 슬라임', sprite: 'star_slime',
    hp: 28, atk: 3, def: 0, exp: 10, gold: 8, boss: false, bgm: 'mob_slime',
    intro: '* 별빛 슬라임이 통통 튀어나왔어요! "통통! 별 먹고 싶어?"',
    flavor: [
      '* 별빛 슬라임: "통통! 별 먹고 싶어?"',
      '* 몸 안에서 작은 별들이 반짝반짝 돌고 있어요.',
      '* 말랑말랑 몸이 통통 튈 준비를 해요.',
    ],
    turnMsg: '* 별빛 슬라임: "통통!" 하며 별 탄막을 튀깁니다!',
    talk: ['통통!', '별…반짝.', '말랑말랑~'],
    acts: [
      { id: 'star', name: '별 칭찬하기', flag: 'star', desc: '"몸속 별이 정말 예뻐!"',
        text: ['* "몸 안에서 반짝이는 별들, 정말 예뻐!"', '* 별빛 슬라임: "통통! 그렇지? 내가 별을 삼켰거든!" (신나서 통통 튀어요)'] },
      { id: 'boing', name: '같이 통통 튀기', flag: 'boing', desc: '슬라임과 함께 통통 튀어 봐요.',
        text: ['* 슬라임과 함께 통통통! 하고 튀어 보았어요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 별빛 슬라임 — ATK 3 / DEF 0', '* 별을 삼킨 말랑말랑 슬라임이에요. 통통 튀는 별 탄막을 쏴요.'] },
    ],
    spareFlags: ['star', 'boing'], spareHint: '별을 칭찬하고 같이 통통 튀어 주세요',
    spareText: ['* 별빛 슬라임: "고마워! 통통!" 하고 반짝이며 튀어갔어요.', '* 호의의 선물로 G +4 를 받았어요.'],
    killText: ['* 별빛 슬라임이 말랑하게 흩어졌어요…'],
    patterns: [{ id: 'slime_star', dur: 6.0, box: { w: 190, h: 100 } }],
  },
  // ⑨ 유령 등불 — 고요한 지하 마을 외곽. 떠오르는 푸른 불꽃 + 코너 도깨비불
  ghost_lantern: {
    id: 'ghost_lantern', name: '유령 등불', short: '유령 등불', sprite: 'ghost_lantern',
    hp: 30, atk: 4, def: 0, exp: 12, gold: 10, boss: false, bgm: 'mob_lantern',
    intro: '* 유령 등불이 푸른 불꽃을 깜빡이며 떠다녀요! "…불 좀 꺼 주실래요?"',
    flavor: [
      '* 유령 등불: "…불 좀 꺼 주실래요?"',
      '* 푸른 불꽃이 바람에 살랑거려요.',
      '* 등불 안에서 작은 유령이 하품을 하고 있어요.',
    ],
    turnMsg: '* 유령 등불이 푸른 도깨비불을 사방으로 흩뿌립니다!',
    talk: ['…불 좀 꺼 주실래요?', '푸르스름…', '어둠이…좋아.'],
    acts: [
      { id: 'warm', name: '따뜻한 말 건네기', flag: 'warm', desc: '"당신 불꽃은 정말 포근해요."',
        text: ['* "당신의 푸른 불꽃, 어둠 속에서 정말 포근해 보여요."', '* 유령 등불: "…포근하다고? 그런 말, 오랜만에 듣네요." (불꽃이 반짝여요)'] },
      { id: 'fan', name: '바람 불어 주기', flag: 'fan', desc: '불꽃이 춤추도록 살랑 바람을 불어 줘요.',
        text: ['* 등불에 살랑 바람을 불어 주자 푸른 불꽃이 신나게 춤을 춰요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 유령 등불 — ATK 4 / DEF 0', '* 길 잃은 영혼을 비춰 주는 착한 등불 유령이에요.'] },
    ],
    spareFlags: ['warm', 'fan'], spareHint: '불꽃을 칭찬하고 살랑 바람을 불어 주세요',
    spareText: ['* 유령 등불: "…고마워요. 덕분에 마음이 환해졌어요." 하며 푸른 빛으로 사그라들었어요.', '* 호의의 선물로 G +5 를 받았어요.'],
    killText: ['* 유령 등불의 불꽃이 사르르 꺼져 버렸어요…'],
    patterns: [{ id: 'lantern_wisp', dur: 6.5, box: { w: 190, h: 100 } }],
  },
  // ⑩ 번개 박쥐 — 푸른 바람의 길. 지그재그 스파크
  thunder_bat: {
    id: 'thunder_bat', name: '번개 박쥐', short: '번개 박쥐', sprite: 'thunder_bat',
    hp: 34, atk: 4, def: 1, exp: 14, gold: 11, boss: false, bgm: 'mob_bat',
    intro: '* 번개 박쥐가 파직파직 스파크를 흩날리며 나타났어요! "찌릿찌릿!"',
    flavor: [
      '* 번개 박쥐: "찌릿찌릿!"',
      '* 날개 끝에서 작은 스파크가 튀고 있어요.',
      '* 번개 박쥐가 천장을 거꾸로 매달렸다가 뒤집혀 내려와요.',
    ],
    turnMsg: '* 번개 박쥐: "찌릿!" 하며 지그재그 스파크를 쏩니다!',
    talk: ['찌릿찌릿!', '지그재그…', '날개…파직.'],
    acts: [
      { id: 'pet', name: '머리 쓰다듬기', flag: 'pet', desc: '정전기 조심하며 머리를 살살 쓰다듬어요.',
        text: ['* 살살 머리를 쓰다듬자 파직! 하고 작은 스파크가 튀었어요.', '* 번개 박쥐: "찌릿… (기분 좋아서 눈을 감았어요)"'] },
      { id: 'cheer', name: '번개 칭찬하기', flag: 'cheer', desc: '"날갯짝 스파크가 멋져!"',
        text: ['* "지그재그로 번쩍이는 날개, 정말 멋져!"', '* 번개 박쥐가 신나서 빙글빙글 날아요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 번개 박쥐 — ATK 4 / DEF 1', '* 지그재그 번개를 쏘며 날아다니는 장난꾸러기 박쥐예요.'] },
    ],
    spareFlags: ['pet', 'cheer'], spareHint: '살살 쓰다듬고 번개 날개를 칭찬해 주세요',
    spareText: ['* 번개 박쥐: "고마워! 찌릿찌릿!" 하며 반짝이며 날아갔어요.', '* 호의의 선물로 G +6 를 받았어요.'],
    killText: ['* 번개 박쥐의 스파크가 톡 꺼졌어요…'],
    patterns: [{ id: 'bat_zigzag', dur: 6.5, box: { w: 200, h: 100 } }],
  },
  // ⑪ 바람 여우 — 푸른 바람의 길. 회오리 바람결 + 돌풍 벽
  wind_fox: {
    id: 'wind_fox', name: '바람 여우', short: '바람 여우', sprite: 'wind_fox',
    hp: 40, atk: 4, def: 1, exp: 16, gold: 12, boss: false, bgm: 'mob_fox',
    intro: '* 바람 여우가 회오리 꼬리를 휘날리며 뛰어나왔어요! "휘이잉—"',
    flavor: [
      '* 바람 여우: "휘이잉—"',
      '* 꼬리 끝에서 작은 회오리가 소용돌이쳐요.',
      '* 바람 여우가 귀를 쫑긋 세우고 바람을 읽어요.',
    ],
    turnMsg: '* 바람 여우가 회오리 바람결을 일으킵니다!',
    talk: ['휘이잉—', '바람…부는군.', '꼬리…빙글.'],
    acts: [
      { id: 'brush', name: '꼬리 빗겨 주기', flag: 'brush', desc: '바람처럼 부드러운 꼬리를 살살 빗겨 줘요.',
        text: ['* 바람 여우의 회오리 꼬리를 살살 빗겨 주었어요.', '* 꼬리가 바람을 타고 기분 좋게 흩날려요.'] },
      { id: 'run', name: '함께 달리기', flag: 'run', desc: '바람처럼 잠깐 나란히 달려 봐요.',
        text: ['* 바람 여우와 나란히 잠깐 달렸어요. 발밑이 가벼워졌어요!', '* 바람 여우: "휘이잉~ (꼬리를 살랑이며 좋아해요)"'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 바람 여우 — ATK 4 / DEF 1', '* 바람을 타고 달리는 날렵한 여우 몬스터예요.'] },
    ],
    spareFlags: ['brush', 'run'], spareHint: '꼬리를 빗겨 주고 함께 달려 주세요',
    spareText: ['* 바람 여우: "고마워! 휘이잉—" 하며 바람 속으로 사라졌어요.', '* 호의의 선물로 G +6 를 받았어요.'],
    killText: ['* 바람 여우의 회오리가 조용히 멎었어요…'],
    patterns: [{ id: 'fox_cyclone', dur: 6.5, box: { w: 200, h: 100 } }],
  },
  // ⑫ 황금 기사 인형 — 황금빛 심판의 복도. 창 연타 + 방패 벽
  gold_knight: {
    id: 'gold_knight', name: '황금 기사 인형', short: '황금 기사', sprite: 'gold_knight',
    hp: 64, atk: 5, def: 3, exp: 24, gold: 20, boss: false, bgm: 'mob_knight',
    intro: '* 황금 기사 인형이 창을 세우며 길을 막아섰어요! "…심판의 복도에 들어온 자여."',
    flavor: [
      '* 황금 기사 인형: "…심판의 복도에 들어온 자여."',
      '* 황금 갑옷에서 묵직한 빛이 흘러나와요.',
      '* 창끝이 조용히 반짝입니다.',
    ],
    turnMsg: '* 황금 기사 인형이 창과 방패로 길을 밀어냅니다!',
    talk: ['…심판의 복도에 들어온 자여.', '방패는…무적.', '창은…묵직.'],
    acts: [
      { id: 'bow', name: '예의 갖춰 인사하기', flag: 'bow', desc: '정중하게 허리를 숙여 인사해요.',
        text: ['* 정중하게 허리를 숙여 인사했어요.', '* 황금 기사 인형: "…예를 갖췄군. (창을 살짝 내렸어요)"'] },
      { id: 'polish', name: '갑옷 닦아 주기', flag: 'polish', desc: '황금 갑옷을 반짝반짝 닦아 줘요.',
        text: ['* 황금 기사 인형의 갑옷을 반짝반짝 닦아 주었어요.', '* 갑옷이 눈부시게 빛나자 기사 인형이 뿌듯해해요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 황금 기사 인형 — ATK 5 / DEF 3', '* 심판의 복도를 지키는 황금 기사 인형. 예의를 갖추면 마음을 열어요.'] },
    ],
    spareFlags: ['bow', 'polish'], spareHint: '예의를 갖춰 인사하고 갑옷을 닦아 주세요',
    spareText: ['* 황금 기사 인형: "…고마워. 심판의 복도는 그대의 것이다." 하며 창을 비켰어요.', '* 호의의 선물로 G +10 를 받았어요.'],
    killText: ['* 황금 기사 인형이 조용히 부서져 금빛 가루가 흩날렸어요…'],
    patterns: [{ id: 'knight_spear', dur: 7.0, box: { w: 200, h: 100 } }],
  },

  // ── 중간보스: 대방어 ───────────────────────────────────────
  defender: {
    id: 'defender', name: '대방어', short: '대방어', sprite: 'defender',
    hp: 140, atk: 6, def: 3, exp: 80, gold: 55, boss: true, bgm: 'boss_defender',
    intro: '* 대방어가 묵직한 몸집으로 길을 막아섰어요!',
    flavor: [
      '* 대방어: "뭘봐."',
      '* 대방어가 지느러미를 천천히 흔들어요.',
      '* 대방어: "뭘봐." (2번째)',
    ],
    turnMsg: '* 대방어: "뭘봐." 하며 꼬리를 힘껏 휘두릅니다!',
    talk: ['뭘봐.', '뭘봐?', '…뭘봐.'],
    acts: [
      { id: 'greet', name: '인사하기', flag: 'greet', desc: '"안녕, 대방어!" 하고 인사해요.',
        text: ['* "안녕, 대방어!" 하고 인사했어요.', '* 대방어: "…뭘봐." (꼬리가 살짝 흔들렸어요)'] },
      { id: 'admire', name: '비늘 칭찬하기', flag: 'admire', desc: '"비늘이 정말 멋져요!"',
        text: ['* "비늘이 은빛으로 반짝반짝, 정말 멋져요!"', '* 대방어: "뭘봐… (헤헷)" 하고 콧등을 긁적여요.'] },
      { id: 'song', name: '노래 부르기', flag: 'song', desc: '바다 노래를 불러 줘요.',
        text: ['* 잔잔한 바다 노래를 불러 주었어요.', '* 대방어가 눈을 감고 꼬리를 박자에 맞춰 흔들어요.'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 대방어 — ATK 6 / DEF 3', '* 말수는 적지만("뭘봐") 사실 이야기를 좋아하는 중간보스예요.'] },
    ],
    spareFlags: ['greet', 'admire', 'song'], spareHint: '인사·칭찬·노래로 마음을 열어요',
    spareText: ['* 대방어: "…흥. 고마워." 하고 묵직하게 비켜섰어요.', '* 호의의 선물로 G +28 를 받았어요.'],
    killText: ['* 대방어가 조용히 가라앉았어요…'],
    patterns: [
      { id: 'dfish', dur: 7.0, box: { w: 200, h: 104 } },
      { id: 'dtail', dur: 7.0, box: { w: 200, h: 100 } },
    ],
  },

  // ── 불살모드 최종 보스: Bee (죽일 수 없음, 자비로만 살려 줄 수 있음) ──
  bee_final: {
    id: 'bee_final', name: 'Bee', short: 'Bee', sprite: 'bee_final',
    hp: 999, atk: 6, def: 4, exp: 0, gold: 0, boss: true, final: true, noKill: true, cycle: true, bgm: 'boss_bee',
    // ?v=4 — 자비를 쉽게 열어 주지 않는다: 대화·진정·존중·칭찬 4단계 ACT 를 모두 해 보고
    // 누적 ACT 6회 이상 + 4종 스킬을 2바퀴(8턴 이상) 버텨야 비로소 MERCY → 자비 주기가 열린다.
    spareFlags: ['talk', 'calm', 'respect', 'praise'], spareActs: 6, spareMinTurns: 8,
    intro: '* 왜 인간이 여기에 있지? 인간은 다죽어야해… 이제 마지막이야… [r]인간[/r]!',
    flavor: [
      '* Bee: "인간은 다죽어야해… 이제 마지막이야… [r]인간[/r]!"',
      '* Bee의 날개가 거세게 버둥거리고 있어요.',
      '* Bee: "왜 인간이 여기에 있지?"',
      '* Bee가 가느다란 다리로 바닥을 톡톡 긁고 있어요.',
    ],
    turnMsg: '* Bee가 꼬리 독침을 번쩍이며 달려듭니다!',
    talk: ['인간은 다죽어야해…', '이제 마지막이야…', '인간!', '왜 인간이 여기에 있지?'],
    acts: [
      { id: 'talk', name: '대화하기', flag: 'talk', desc: '"왜 그렇게 화가 났어요?" 하고 물어요.',
        text: ['* "왜 그렇게 화가 났어요? 무슨 일이 있었어요?"', '* Bee: "…인간이 우리 집을 다 망가뜨렸어. 난… 마지막이라고 생각했어."'] },
      { id: 'calm', name: '진정시키기', flag: 'calm', desc: '"일단 숨을 고르세요." 하고 차분히 말해요.',
        text: ['* "일단 숨을 고르세요. 이야기는 그다음에 들어 줄게요."', '* Bee: "…숨을… 고르라고? 흥, 쉽게 달래려 하지 마." (날갯짓이 조금 느려졌어요)'] },
      { id: 'respect', name: '존중 보여주기', flag: 'respect', desc: 'Bee의 집과 마음을 존중한다고 말해요.',
        text: ['* "Bee의 집과 마음을 존중해요. 당신이 지켜 온 곳이니까요."', '* Bee: "…우리 집을… 지켜 온 곳이라고? 그렇게 말해 주는 인간은 처음이야."'] },
      { id: 'praise', name: '칭찬하기', flag: 'praise', desc: 'Bee의 날개와 독침을 칭찬해요.',
        text: ['* "독침도 선명하고, 날개도 정말 멋져요. 굉장한 벌이네요."', '* Bee: "…칭찬해도 안 속아! 근데… 조금 기분은 나아졌어."'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* Bee — ATK 6 / DEF 4', '* 어떤 공격도 통하지 않아요. 4종 스킬을 버티며 대화·진정·존중·칭찬을 쌓고(ACT 6회 이상 · 8턴 이상 버티기) 자비(MERCY)로만 살려 줄 수 있어요!'] },
    ],
    // 단계별 반응 대사 — 누적 ACT 와 버틴 턴이 쌓일수록 Bee 의 태도가 조금씩 바뀐다
    mercyStages: [
      { acts: 1, turns: 0, line: '* Bee: "…시끄러워. 인간은 다 죽어야 해."' },
      { acts: 2, turns: 1, line: '* Bee의 날개가 잠깐 멈칫했어요. "…뭐, 뭐라고?"' },
      { acts: 3, turns: 2, line: '* Bee: "…인간이 우리 집을 망가뜨렸어. 근데 너는… 조금 다르구나?"' },
      { acts: 4, turns: 3, line: '* Bee: "…아직 믿지 않아. 네가 버틸 수 있는지 지켜보겠어."' },
      { acts: 5, turns: 5, line: '* Bee의 독침 끝이 가늘게 떨리고 있어요. "…정말… 다를 수 있어?"' },
      { acts: 6, turns: 7, line: '* Bee의 분노가 눈 녹듯 풀려 가고 있어요… "…조금만… 더 들려줘."' },
    ],
    spareText: ['인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라'],
    killText: ['* Bee는 쓰러지지 않아요…'],
    patterns: [
      { id: 'bee_updown', dur: 8.0, box: { w: 200, h: 104 } },
      { id: 'bee_storm', dur: 8.0, box: { w: 210, h: 104 } },
      { id: 'bee_bigsting', dur: 8.0, box: { w: 210, h: 104 } },
      { id: 'bee_beam', dur: 9.0, box: { w: 210, h: 104 } },
    ],
  },

  // ── 몰살모드 최종 보스: 간고등어,대방어 사용자 ─────────────
  user: {
    id: 'user', name: '간고등어,대방어 사용자', short: '사용자', sprite: 'user',
    hp: 260, atk: 7, def: 4, exp: 250, gold: 200, boss: true, final: true, unsaveable: true, cycle: true, bgm: 'boss_user',
    spareFlags: [],
    intro: '* 간고등어,대방어 사용자가 천천히 걸어나섰어요!',
    flavor: [
      '* 간고등어,대방어 사용자가 깊게 숨을 쉬고 있어요.',
      '* 사용자: "…내가 키운 녀석들이었어."',
      '* 사용자의 주머니에서 간고등어 꼬리가 살짝 보여요.',
    ],
    turnMsg: '* 간고등어,대방어 사용자가 온 힘을 다해 공격합니다!',
    talk: ['갈게…', '미안해…', '내 친구들이야.'],
    acts: [
      { id: 'talk', name: '대화하기', desc: '"…미안해요." 하고 말을 건네요.',
        text: ['* "…미안해요. 정말 미안해요."', '* 사용자: "…지금 와서 그런 말을 해도, 돌아오진 않아."'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 간고등어,대방어 사용자 — ATK 7 / DEF 4', '* 간고등어와 대방어의 주인이에요. 자비는 통하지 않아요.'] },
    ],
    spareFlags: [], spareHint: '자비가 통하지 않는 상대예요',
    spareText: ['…'],
    killText: ['* 헉 이게 무슨 하… 그래 모두 미안해 내가 너무약해서 정말 미안해…'],
    patterns: [
      { id: 'fish_fan', dur: 8.5, box: { w: 210, h: 104 } },
      { id: 'defender_clock', dur: 8.5, box: { w: 200, h: 104 } },
      { id: 'fish_rain', dur: 9.0, box: { w: 210, h: 104 } },
      { id: 'fish_duel', dur: 8.0, box: { w: 150, h: 92 } },
      { id: 'defender_tail', dur: 8.5, box: { w: 210, h: 104 } },
      { id: 'fish_missile', dur: 9.5, box: { w: 210, h: 104 } },
    ],
  },
  // ══ 도전 단계 (EXTRA) — 본편 엔딩 클리어 후 해금되는 3단계 보스 러시 ══
  // 1단계: 여왕 Bee — 지우 님 손그림(IMG_0493) 반영: 오른쪽 옆모습 · 3개 뾰족한 황금 왕관 ·
  // 동그란 방울 더듬이 2개 · 이마 보석 · \ / 눈썹 + V자 미소 · 왼쪽 뒤쪽의 묵직한 어두운 꼬리독침 ·
  // 겹친 둥근 날개 · 세로 줄무늬 몸통 · 다리 6개
  queen_bee: {
    id: 'queen_bee', name: '여왕 Bee', short: '여왕 Bee', sprite: 'queen_bee',
    // ?v=5 체력 상향: 130 → 340 (약 2.6배, 일반 보스 사용자 260 · 대방어 140 보다 높고 1→2→3단계로 웅장하게)
    hp: 340, atk: 4, def: 1, exp: 120, gold: 100, boss: true, cycle: true, extra: 1, bgm: 'extra_boss',
    spareFlags: ['crown', 'honey'], spareActs: 4, spareMinTurns: 5,
    intro: '* 여왕 Bee: "건방진 인간… 감히 내 벌레 왕국 앞에 서다니. 내 왕관 앞에 무릎을 꿇어라!"',
    introLines: [
      '* 여왕 Bee: "건방진 인간… 감히 내 벌레 왕국 앞에 서다니. 내 왕관 앞에 무릎을 꿇어라!"',
      '* 여왕 Bee가 황금 왕관을 번쩍이며 겹겹이 날개를 펼칩니다!',
    ],
    flavor: [
      '* 여왕 Bee: "흥, 내 황금 왕관이 눈부시지?"',
      '* 여왕 Bee가 묵직한 꼬리 독침으로 바닥을 톡톡 긁고 있어요.',
      '* 왕관의 보석이 촛불처럼 반짝여요.',
      '* 여왕 Bee: "네가 그 소문의 인간이구나."',
    ],
    turnMsg: '* 여왕 Bee가 황금 왕관을 흔들며 로열 독침을 퍼붓습니다!',
    talk: ['흥, 건방지게…', '내 왕관을 올려다보거라.', '독침 맛을 보여 주마!', '아직도 버티다니…'],
    acts: [
      { id: 'crown', name: '왕관 칭찬하기', flag: 'crown', desc: '"왕관이 정말 눈부셔요, 여왕님!"',
        text: ['* "여왕님의 황금 왕관, 정말 눈부시고 위엄 있어요!"', '* 여왕 Bee: "흥… 당연하지. 내 왕관은 벌레 왕국 제일이란다." (콧대가 살짝 올라갔어요)'] },
      { id: 'honey', name: '꿀 바치기', flag: 'honey', desc: '품에서 달콤한 꿀 한 조각을 바칩니다.',
        text: ['* 품에서 꿀 한 조각을 꺼내 정중히 바쳤어요.', '* 여왕 Bee: "…음? 이 향기는… 로열급 꿀이잖아!" (더듬이가 살랑살랑 움직여요)'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* 여왕 Bee — ATK 4 / DEF 1', '* 도전 1단계 보스. 왕관 칭찬과 꿀 바치기로 마음을 열 수도, 격파할 수도 있어요.'] },
    ],
    spareHint: '왕관 칭찬 + 꿀 바치기로 마음을 열어요',
    spareText: ['* 여왕 Bee: "…흥. 보는 눈이 있구나. 이번 한 번만 통과시켜 주마."', '* 호의의 선물로 G +50 를 받았어요.'],
    killText: ['* 여왕 Bee가 쓰러지며 황금 왕관이 데굴데굴 굴렀어요… "…훌륭한 도전이었어…"'],
    patterns: [
      { id: 'queen_cross', dur: 9.0, box: { w: 210, h: 104 } },
      { id: 'queen_ring', dur: 9.0, box: { w: 210, h: 104 } },
      { id: 'queen_slam', dur: 9.0, box: { w: 210, h: 104 } },
      { id: 'queen_beam', dur: 9.5, box: { w: 216, h: 104 } },
      { id: 'queen_fan', dur: 9.0, box: { w: 210, h: 104 } },
    ],
  },

  // 2단계: BEE game의 신 — 지우 님 손그림(IMG_0494) 반영: 새빨간 강조 얼굴 · 굵은 검은 \ / 눈썹과
  // 날카로운 V자 미소 · 기울어져 떠 있는 천사 링(헤일로) + 작은 왕관/뿔 · 격렬히 뿜어져 나오는
  // 다중 날개·불꽃/에너지 가시 오라 · 뒤쪽으로 방사형으로 뻗는 꼬리/독침 광선
  bee_god: {
    id: 'bee_god', name: 'BEE game의 신', short: 'BEE game의 신', sprite: 'bee_god',
    // ?v=5 체력 상향: 190 → 500 (약 2.6배)
    hp: 500, atk: 5, def: 2, exp: 200, gold: 160, boss: true, cycle: true, extra: 2, bgm: 'boss_god',
    spareFlags: ['pray', 'awe'], spareActs: 5, spareMinTurns: 5,
    intro: '* BEE game의 신: "잘 왔다, 도전자여. …하지만 나는 BEE game의 신. 내 심판은 자비롭지 않다."',
    introLines: [
      '* BEE game의 신: "잘 왔다, 도전자여. …하지만 나는 BEE game의 신. 내 심판은 자비롭지 않다."',
      '* 새빨간 얼굴이 번쩍이며, 사방으로 날개와 심판의 광선이 터져 나옵니다!',
    ],
    flavor: [
      '* BEE game의 신의 새빨간 얼굴이 이글거립니다.',
      '* 머리 위의 헤일로가 천천히 기울며 회전해요.',
      '* BEE game의 신: "게임의 규칙은 내가 정한다."',
      '* 등 뒤의 광선들이 파직파직 튀고 있어요.',
    ],
    turnMsg: '* BEE game의 신이 회전하는 헤일로에서 심판의 빛을 쏟아 냅니다!',
    talk: ['게임의 규칙은 내가 정한다.', '겨우 여기까지인가, 도전자여.', '내 빨간 얼굴이 무섭지 않나?', '…흥미로운 아이로군.'],
    acts: [
      { id: 'pray', name: '기도하기', flag: 'pray', desc: '두 손을 모아 게임의 신께 기도해요.',
        text: ['* 두 손을 모아 정성껏 기도했어요.', '* BEE game의 신: "…기도라. 오랜만에 들어 보는군. 헤일로가 잠시 고요해졌어요."'] },
      { id: 'awe', name: '경외 보여주기', flag: 'awe', desc: '"정말 대단한 게임의 신이에요!"',
        text: ['* "이 게임의 세계, 정말 대단해요. 신이 만든 게임답네요!"', '* BEE game의 신: "…후후. 그렇지? 내 게임은 최고다." (붉은 얼굴이 살짝 부드러워졌어요)'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.', text: ['* BEE game의 신 — ATK 5 / DEF 2', '* 도전 2단계 보스. 기도와 경외로 마음을 열 수도, 격파할 수도 있어요.'] },
    ],
    spareHint: '기도 + 경외를 보여 주세요',
    spareText: ['* BEE game의 신: "…훌륭하다. 네 용기를 인정하지. 게임의 신이 네 이름을 기억하마."', '* 호의의 선물로 G +80 를 받았어요.'],
    killText: ['* BEE game의 신의 붉은 얼굴이 서서히 깜빡이다 꺼졌어요… "…이 게임… 정말… 재밌었…다…"'],
    patterns: [
      { id: 'god_beam', dur: 9.0, box: { w: 212, h: 104 } },
      { id: 'god_halo', dur: 9.0, box: { w: 212, h: 104 } },
      { id: 'god_storm', dur: 9.0, box: { w: 212, h: 104 } },
      { id: 'god_sting', dur: 9.0, box: { w: 212, h: 104 } },
      { id: 'god_homing', dur: 9.5, box: { w: 212, h: 104 } },
    ],
  },

  // 3단계: 인피니티 + Bee — 지우 님 손그림(IMG_0495) 반영: 정면 대칭 · 거대한 검은 쌍뿔/블레이드 ·
  // 이마 아래향 다이아몬드 문양 · 쌍뿔 뒤 작은 왕관과 방울 더듬이 2개 · 둥근 타원 몸통 ·
  // 좌우 대칭 관절 다리 6개 · 둥근 날개 4장 · 소용돌이/무한 에너지 날개 오라 · 거대한 수직 독침
  infinity_bee: {
    id: 'infinity_bee', name: '인피니티 + Bee', short: '인피니티 + Bee', sprite: 'infinity_bee',
    // ?v=5 체력 상향: 250 → 680 (약 2.7배) — 도전 3단계 최종 보스
    hp: 680, atk: 6, def: 3, exp: 300, gold: 250, boss: true, cycle: true, extra: 3, bgm: 'infinity',
    spareFlags: ['talk', 'infinity'], spareActs: 6, spareMinTurns: 6,
    intro: '* 인피니티 + Bee: "∞ …무한히, 영원히, 끝없이. 네 도전은 여기서 끝이다."',
    introLines: [
      '* 인피니티 + Bee: "∞ …무한히, 영원히, 끝없이. 네 도전은 여기서 끝이다."',
      '* 거대한 쌍뿔과 검은 독침이 무한의 날개 오라를 두르고 내려옵니다!',
    ],
    flavor: [
      '* 인피니티 + Bee: "∞ 무한은 끝이 없다."',
      '* 쌍뿔 사이로 보랏빛 에너지가 일렁입니다.',
      '* 거대한 독침이 수직으로 천천히 내려와 있어요.',
      '* 등 뒤로 ∞ 모양의 날개 오라가 소용돌이쳐요.',
    ],
    turnMsg: '* 인피니티 + Bee가 무한의 날개 오라를 활짝 펼칩니다!',
    talk: ['∞ 무한은 끝이 없다.', '여기까지 오다니… 재미있군.', '쌍뿔이 울부짖는다.', '…영원히, 계속하자꾸나.'],
    acts: [
      { id: 'talk', name: '대화하기', flag: 'talk', desc: '"당신의 무한함이 정말 아름다워요."',
        text: ['* "무한이 아름답다고 생각해요. 당신의 오라는 별처럼 빛나요."', '* 인피니티 + Bee: "∞ …아름답다라. 그런 말은 오랜만에 듣는군."'] },
      { id: 'infinity', name: '∞ 그리기', flag: 'infinity', desc: '공중에 ∞ 모양을 그려 보여요.',
        text: ['* 손가락으로 하늘에 ∞ 모양을 그렸어요.', '* 인피니티 + Bee: "∞… 내 문양과 같군. 너도 무한을 이해하는구나." (쌍뿔이 부드럽게 빛나요)'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.', text: ['* 인피니티 + Bee — ATK 6 / DEF 3', '* 도전 3단계 최종 보스. 대화와 ∞ 그리기로 마음을 열 수도, 격파할 수도 있어요.'] },
    ],
    spareHint: '대화 + ∞ 그리기로 마음을 열어요',
    spareText: ['* 인피니티 + Bee: "∞ …무한의 끝에 네가 서 있구나. 이 게임의 진짜 주인은… 너였어."', '* 호의의 선물로 G +125 를 받았어요.'],
    killText: ['* 인피니티 + Bee의 거대한 쌍뿔이 스르르 빛으로 흩어졌어요… "∞…수고했다… 도전자여…"'],
    patterns: [
      { id: 'inf_figure8', dur: 9.5, box: { w: 216, h: 104 } },
      { id: 'inf_lightning', dur: 9.0, box: { w: 216, h: 104 } },
      { id: 'inf_spiral', dur: 9.5, box: { w: 216, h: 104 } },
      { id: 'inf_grand', dur: 9.0, box: { w: 216, h: 104 } },
      { id: 'inf_swarm', dur: 9.0, box: { w: 216, h: 104 } },
      { id: 'inf_bigbang', dur: 9.5, box: { w: 216, h: 104 } },
    ],
  },
};
export const ENEMY_IDS = Object.keys(ENEMIES);
export const MOB1_IDS = ['frog', 'fly', 'icegoblin', 'firegoblin'];
// ?v=4 신규 일반 몬스터 8종 (총 일반 몬스터 12종)
export const NEW_MOB_IDS = ['crystal_snail', 'mushroom_goblin', 'rock_golem', 'star_slime', 'ghost_lantern', 'thunder_bat', 'wind_fox', 'gold_knight'];
export const ALL_MOB_IDS = [...MOB1_IDS, ...NEW_MOB_IDS];

// 도전 단계 (EXTRA) 3단계 — 본편 엔딩을 클리어하면 1단계부터 차례로 해금된다.
export const EXTRA_STAGES = [
  { stage: 1, enemyId: 'queen_bee', name: '여왕 Bee', title: '1단계 · 여왕 Bee', sub: '황금 왕관의 로열 독침', flag: 'extra1_cleared', color: '#ffd24a' },
  { stage: 2, enemyId: 'bee_god', name: 'BEE game의 신', title: '2단계 · BEE game의 신', sub: '새빨간 심판의 헤일로', flag: 'extra2_cleared', color: '#ff6a5a' },
  { stage: 3, enemyId: 'infinity_bee', name: '인피니티 + Bee', title: '3단계 · 인피니티 + Bee', sub: '∞ 무한의 쌍뿔과 독침', flag: 'extra3_cleared', color: '#c09aff' },
];
export const EXTRA_UNLOCK_FLAG = 'extra_unlocked';
export const EXTRA_CHAMPION_FLAG = 'extra_champion';

// 구역별 랜덤 조우 풀 (가중치)
export const ZONE_ENCOUNTERS = {
  flower_field: [{ id: 'frog', w: 4 }, { id: 'rock_golem', w: 3 }, { id: 'mushroom_goblin', w: 3 }],
  honey_corridor: [{ id: 'frog', w: 4 }, { id: 'fly', w: 4 }, { id: 'crystal_snail', w: 3 }, { id: 'star_slime', w: 3 }, { id: 'ghost_lantern', w: 2 }],
  vigilance_hall: [{ id: 'icegoblin', w: 3 }, { id: 'firegoblin', w: 3 }, { id: 'thunder_bat', w: 3 }, { id: 'wind_fox', w: 3 }, { id: 'frog', w: 2 }, { id: 'fly', w: 2 }],
  throne: [{ id: 'gold_knight', w: 4 }],
  // ?v=5 새 테마 맵 5곳 — 기존 일반 몬스터 12종을 새 맵 분위기에 맞게 재배치
  misty_marsh: [{ id: 'mushroom_goblin', w: 4 }, { id: 'frog', w: 4 }, { id: 'crystal_snail', w: 3 }, { id: 'ghost_lantern', w: 2 }],
  frost_cavern: [{ id: 'icegoblin', w: 4 }, { id: 'crystal_snail', w: 3 }, { id: 'star_slime', w: 3 }, { id: 'ghost_lantern', w: 2 }],
  ember_rift: [{ id: 'firegoblin', w: 4 }, { id: 'rock_golem', w: 3 }, { id: 'thunder_bat', w: 4 }],
  star_observatory: [{ id: 'star_slime', w: 4 }, { id: 'ghost_lantern', w: 3 }, { id: 'wind_fox', w: 3 }],
  knight_sanctum: [{ id: 'gold_knight', w: 4 }, { id: 'ghost_lantern', w: 3 }, { id: 'rock_golem', w: 3 }],
};

// ?v=4 — 맵 위를 돌아다니는 몬스터 심볼 수 (고요한 지하 마을은 안전 구역 → 0)
// ?v=5 — 새 테마 맵 5곳에도 로머 심볼 배치 (각 7~9마리)
export const ROAMER_COUNTS = { flower_field: 5, honey_corridor: 9, hive_village: 0, vigilance_hall: 9, throne: 5, misty_marsh: 8, frost_cavern: 8, ember_rift: 9, star_observatory: 8, knight_sanctum: 7 };
export const SAFE_ZONES = ['hive_village'];

// 전투 화면 레이아웃 (가상 320x240)
export const BOX = { x: 20, y: 114, w: 280, h: 88 };
export const DODGE_CY = 166;
export const CMD_Y = 208;
export const CMD_H = 26;

// 조우 연출 상수 — ?v=4: 넓어진 맵에서도 걸어 다니면 금방 몬스터를 만나도록 주기를 대폭 단축
// (v3: 190px마다 16% → ‘*’ 타일 위에서만 기대 1188px ≈ 14.5초, 실질적으로 거의 안 나옴)
// (v4: 72px마다 34% → ‘*’ 서식지 위에서 기대 약 212px ≈ 2.6초 + 서식지 횡단 배치 + 맵 위 로머 심볼)
export const ENC_MIN_DIST = 48;      // 전투 후 최소 이동 거리(px)
export const ENC_STEP = 72;          // 이 거리를 지날 때마다 조우 확률 판정(px)
export const ENC_CHANCE = 0.34;

// 루트 표기 (HUD/메뉴 공용)
export const ROUTE_LABEL = {
  pacifist: { name: '불살모드', en: 'PACIFIST', icon: '💛', color: '#ffe14a' },
  genocide: { name: '몰살모드', en: 'GENOCIDE', icon: '🩸', color: '#ff5a4a' },
};
