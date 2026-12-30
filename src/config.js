// Bee-tale 공용 설정·데이터 — DOM 없이 Node 테스트에서도 import 가능한 순수 모듈.

export const VERSION = 1;
export const SAVE_KEY = 'beetale_save_v1';
export const SAVE_VERSION = 1;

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

// 아이템
export const ITEMS = {
  honeybread: { id: 'honeybread', name: '꿀빵', heal: 8, price: 12, desc: '따끈따끈한 꿀빵. HP를 8 회복해요.' },
  royaljelly: { id: 'royaljelly', name: '로열젤리', heal: 20, price: 32, desc: '영양 가득 로열젤리. HP를 20 회복해요.' },
  honeybrew: { id: 'honeybrew', name: '벌꿀 약병', heal: 40, price: 58, desc: '진한 벌꿀 약. HP를 40 회복해요.' },
  goldhoney: { id: 'goldhoney', name: '황금꿀', heal: 9999, price: 120, desc: '전설의 황금꿀. HP를 모두 회복해요.' },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const SHOP_STOCK = ['honeybread', 'royaljelly', 'honeybrew', 'goldhoney'];

// 적 정의 — 전투 로직은 모두 이 데이터를 따른다.
// spareFlags: acts 중 flag 를 모두 만족하면 자비(SPARE) 가능. 빈 배열이면 처음부터 자비 가능.
// unsaveable: ACT 로도 자비 불가. noKill: 어떤 공격도 통하지 않음(죽일 수 없음).
// cycle: patterns 를 턴마다 차례로 사용. final: 3페이즈(HP 비율) 패턴 사용.
export const ENEMIES = {
  // ── 튜토리얼 몬스터: 간고등어 ──────────────────────────────
  tutorial_fish: {
    id: 'tutorial_fish', name: '간고등어', short: '간고등어', sprite: 'fish',
    hp: 28, atk: 2, def: 0, exp: 5, gold: 5, boss: false,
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
    hp: 32, atk: 3, def: 1, exp: 10, gold: 8, boss: false,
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
    hp: 24, atk: 3, def: 0, exp: 8, gold: 6, boss: false,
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
    hp: 48, atk: 4, def: 2, exp: 18, gold: 14, boss: false,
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
    hp: 48, atk: 4, def: 2, exp: 18, gold: 14, boss: false,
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

  // ── 중간보스: 대방어 ───────────────────────────────────────
  defender: {
    id: 'defender', name: '대방어', short: '대방어', sprite: 'defender',
    hp: 140, atk: 6, def: 3, exp: 80, gold: 55, boss: true,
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
    hp: 999, atk: 6, def: 4, exp: 0, gold: 0, boss: true, final: true, noKill: true, cycle: true,
    spareFlags: [],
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
      { id: 'talk', name: '대화하기', desc: '"왜 그렇게 화가 났어요?" 하고 물어요.',
        text: ['* "왜 그렇게 화가 났어요? 무슨 일이 있었어요?"', '* Bee: "…인간이 우리 집을 다 망가뜨렸어. 난… 마지막이라고 생각했어."'] },
      { id: 'praise', name: '칭찬하기', desc: 'Bee의 날개와 독침을 칭찬해요.',
        text: ['* "독침도 선명하고, 날개도 정말 멋져요. 굉장한 벌이네요."', '* Bee: "…칭찬해도 안 속아! 근데… 조금 기분은 나아졌어."'] },
      { id: 'check', name: '조사하기', desc: '적의 능력치를 살펴봐요.',
        text: ['* Bee — ATK 6 / DEF 4', '* 어떤 공격도 통하지 않아요. 자비(MERCY)로만 살려 줄 수 있어요!'] },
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
    hp: 260, atk: 7, def: 4, exp: 250, gold: 200, boss: true, final: true, unsaveable: true, cycle: true,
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
};
export const ENEMY_IDS = Object.keys(ENEMIES);
export const MOB1_IDS = ['frog', 'fly', 'icegoblin', 'firegoblin'];

// 구역별 랜덤 조우 풀 (가중치)
export const ZONE_ENCOUNTERS = {
  honey_corridor: [{ id: 'frog', w: 5 }, { id: 'fly', w: 5 }],
  vigilance_hall: [{ id: 'icegoblin', w: 4 }, { id: 'firegoblin', w: 4 }, { id: 'frog', w: 2 }, { id: 'fly', w: 2 }],
};

// 전투 화면 레이아웃 (가상 320x240)
export const BOX = { x: 20, y: 114, w: 280, h: 88 };
export const DODGE_CY = 166;
export const CMD_Y = 208;
export const CMD_H = 26;

// 조우 연출 상수
export const ENC_MIN_DIST = 110;      // 전투 후 최소 이동 거리
export const ENC_STEP = 190;          // 이 거리를 지날 때마다 조우 확률 판정
export const ENC_CHANCE = 0.16;

// 루트 표기 (HUD/메뉴 공용)
export const ROUTE_LABEL = {
  pacifist: { name: '불살모드', en: 'PACIFIST', icon: '💛', color: '#ffe14a' },
  genocide: { name: '몰살모드', en: 'GENOCIDE', icon: '🩸', color: '#ff5a4a' },
};
