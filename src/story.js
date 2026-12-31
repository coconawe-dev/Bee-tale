// Bee-tale 스토리·대사 데이터 (순수 모듈) — 지우 님이 지정한 공식 스토리 사양 반영

// 게임 시작 오프닝 컷신 (원문 그대로)
export const OPENING_TEXT = '어떤아이가 길을걷다…어떤 포탈이열렸다…아이는 호기심을못참고 포탈로들어갔다…갑자기 아이는 정신을잃었다…그리고 다시 눈을떴다…';
export const OPENING_LINES = OPENING_TEXT.split('…').filter(Boolean).map((s) => s + '…');
export const INTRO_LINES = OPENING_LINES;

// NPC 대화 — talk(flags) 는 { lines, give?, setFlag?, action? } 반환
export const NPCS = {
  arom: {
    name: '꽃지기 아롬', sprite: 'arom',
    talk(flags) {
      if (!flags.arom_gift) {
        return {
          setFlag: 'arom_gift',
          give: { item: 'honeybread', count: 2 },
          lines: [
            '앗, 깨어났구나! 포탈을 타고 떨어진 아이야?',
            '여긴 고대 유적의 정원 입구야. 동쪽으로 쭉 가면 황금빛 심판의 복도가 나와.',
            '앞에서 어떤 물고기 녀석이 널 기다리고 있을 거야.\n그 녀석이 게임 하는 법을 알려 줄 거야!',
            '기억해: 싸우고 싶으면 FIGHT, 살려 주고 싶으면 MERCY!\n어떤 선택이든 네 마음대로야.',
            '자, 따뜻한 빵 두 개 챙겨 가!',
          ],
        };
      }
      if (flags.route === 'pacifist') return { lines: ['불살모드구나… 따뜻한 길을 걷고 있네.', '심판의 복도의 Bee도 분명 마음을 열 거야.'] };
      if (flags.route === 'genocide') return { lines: ['…몰살모드라니. 차가운 길이네.', '그래도 마지막까지 네 선택을 응원할게.'] };
      return { lines: ['빛나는 꽃 앞에서 Z를 누르면 여정을 기록할 수 있어.', '꽃이 가슴을 따뜻하게 채워 줄 거야.'] };
    },
  },

  jangdol: {
    name: '잡화상 장돌', sprite: 'jangdol',
    talk() {
      return {
        action: 'shop',
        lines: ['어서 오세요! 지하 마을의 잡화점, 장돌 상회입니다!', '여행에 필요한 물건들이 잔뜩 들어왔지요!'],
      };
    },
  },

  monggeul: {
    name: '샘터지기 몽글', sprite: 'monggeul',
    talk() {
      return {
        action: 'heal',
        lines: ['어머, 어서 오렴. 회복 샘에 한번 몸을 담갔다 가려무나.', '* 회복 샘에 몸을 담갔어요. 온몸이 따뜻해지고 HP가 가득 찼어요!'],
      };
    },
  },

  kongi: {
    name: '꼬마 주민 콩이', sprite: 'kongi',
    talk(flags) {
      if (flags.final_done && flags.bee_spared) return { lines: ['Bee가 웃었대!! 나도 만나 보고 싶어!', '지우 형 최고!!'] };
      if (flags.final_done && flags.user_killed) return { lines: ['마지막 복도가 조용해졌대…', '무서운 꿈을 꿨어…'] };
      return {
        lines: [
          '너 포탈 타고 온 인간이야?! 신기하다!',
          '마지막 복도 끝에는 무서운 벌이 산대.',
          '근데 그 벌… 사실 아주 많이 외롭다고 해.',
        ],
      };
    },
  },

  wing: {
    name: '기록지기 나래', sprite: 'wing',
    talk(flags) {
      if (flags.final_done && flags.bee_spared) return { lines: ['기록에 새 장이 추가되었어요.', '「불살모드 — 마음을 이긴 자, 봄을 가져오다」'] };
      if (flags.final_done && flags.user_killed) return { lines: ['기록이 무거워졌어요…', '「몰살모드 — 칼로 이긴 자, 겨울을 남기다」'] };
      return {
        lines: [
          '기록지기 나래가 낡은 책장을 넘기며 말했어요.',
          '기록에 이런 말이 있어요.',
          '"마음으로 이기면 봄이 오고, 칼로 이기면 겨울이 온다."',
          '첫 선택이 네 길을 정한대. 불살이냐, 몰살이냐.',
          '푸른 바람의 길 중간에는 대방어가 길을 지키고 있어요.\n말수는 없지만 마음은 따뜻한 친구란다.',
        ],
      };
    },
  },

  guard: {
    name: '길잡이 딱순', sprite: 'guard',
    talk(flags) {
      if (flags.final_done && flags.bee_spared) return { lines: ['저 멀리서 Bee가 웃는 소리가 들려온다… 정말 오랜만이군.'] };
      if (flags.final_done && flags.user_killed) return { lines: ['…마지막 복도에 아무도 남지 않았어. 무슨 일이 있었던 거지?'] };
      return {
        lines: [
          '앞은 푸른 바람의 길로 가는 석조 다리다.',
          '중간에 대방어가 길을 지키고 있지. 녀석은 말이 없어.\n딱 한마디, "뭘봐" 라고 하지. 하하.',
          '살려서 지나갈 수도, 쓰러뜨리고 지나갈 수도 있다.',
        ],
      };
    },
  },
};

// 이벤트 대사 (공식 사양 원문 그대로 사용)
export const DEFENDER_INTRO_LINES = ['뭘봐'];
export const BEE_INTRO_LINES = ['왜 인간이 여기에 있지? 인간은 다죽어야해… 이제 마지막이야… [r]인간[/r]!'];
export const BEE_SPARE_TEXT = '인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라';
export const USER_INTRO_LINES = ['…너구나. 간고등어와 대방어를 이긴 게.', '내가 키운 소중한 녀석들이었어. …각오해.'];
export const USER_KILL_TEXT = '헉 이게 무슨 하… 그래 모두 미안해 내가 너무약해서 정말 미안해…';

// 루트 확정 규칙 (순수 함수) — 지우 님 공식 규칙:
// 첫 간고등어 튜토리얼 전투의 "실제 결과"로만 루트를 한 번 확정한다.
//   · FIGHT 로 간고등어를 처치(kill) → 몰살모드('genocide')
//   · MERCY(자비)로 살려 줌(spare) → 불살모드('pacifist')
// 그리고 한 번 확정된 루트는 그 뒤 어떤 전투에서 FIGHT 를 누르거나 처치해도 절대 덮어쓰지 않는다.
// (일반 몹1·대방어·최종 보스 Bee 등은 루트를 바꾸지 못한다)
export function resolveRoute(current, tutorialResult) {
  if (current === 'pacifist' || current === 'genocide') return current;
  if (tutorialResult === 'spare') return 'pacifist';
  if (tutorialResult === 'kill') return 'genocide';
  return null;
}

// 루트 확정 후 안내 대사
export const ROUTE_LOCKED = {
  pacifist: ['* 간고등어를 살려 주었어요!', '* 루트 확정: 💛 불살모드 — 마지막 복도에는 「Bee」가 기다리고 있어요.'],
  genocide: ['* 간고등어를 처치했어요…', '* 루트 확정: 🩸 몰살모드 — 마지막 복도에는 「간고등어,대방어 사용자」가 기다리고 있어요.'],
};

export const DEFENDER_AFTER = {
  spare: ['* 대방어: "…흥. 고마워."', '* 대방어가 묵직하게 물길을 비켜 주었어요. 이제 마지막 복도로 갈 수 있어요.'],
  kill: ['* 대방어가 조용히 가라앉았어요…', '* 이제 마지막 복도로 갈 수 있어요.'],
};

export const ENDINGS = {
  pacifist: {
    title: '불살모드 엔딩 — 마음을 이긴 자',
    lines: [
      'Bee는 헉헉 숨을 몰아쉬며 길을 비켜 주었어요.',
      '"인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라"',
      '아이는 그런 Bee에게 작별 인사를 하고 마지막 복도를 걸어 나왔어요.',
      '벌레 왕국에는 다시 따뜻한 봄바람이 불어왔습니다.',
      '그리고 그날 밤, 아이의 꿈속에서 작은 꿀벌 한 마리가\n고맙다는 듯 빙글빙글 춤을 추었답니다.',
    ],
  },
  genocide: {
    title: '몰살모드 엔딩 — 칼로 이긴 자',
    lines: [
      '"헉 이게 무슨 하… 그래 모두 미안해 내가 너무약해서 정말 미안해…"',
      '사용자는 간고등어와 대방어 곁에 쓰러졌어요.',
      '마지막 복도는 고요해졌지만… 돌아온 마음은 아무것도 없었어요.',
      '칼로 이긴 왕국에는 차가운 겨울바람만 불었습니다.',
      '…아이의 손은 아직도 차갑게 떨리고 있었어요.',
    ],
  },
};

export const CREDITS = [
  '🐝 BEE-TALE 💛',
  '만든 이 : 지우 & 피클',
  '꽃지기 아롬 · 잡화상 장돌 · 샘터지기 몽글',
  '꼬마 주민 콩이 · 기록지기 나래 · 길잡이 딱순',
  '몹1 : 프록 · 날파리 · 아이스 고블린 · 파이어 고블린',
  '중간보스 : 대방어',
  '불살모드 최종보스 : Bee',
  '몰살모드 최종보스 : 간고등어,대방어 사용자',
  '그리고 — 이 이야기를 함께 걸어 준 당신에게 💛',
];

// ── 도전 단계 (EXTRA) — 본편 엔딩 클리어 후 열리는 3단계 보스 러시 ─────────
export const EXTRA_UNLOCK_NOTICE = {
  title: '👑 도전 단계 (EXTRA) 해금!',
  lines: [
    '본편 엔딩을 클리어했어요!',
    '타이틀과 메뉴의 「도전 단계 (EXTRA)」가 열렸습니다!',
  ],
  hint: '여왕 Bee → BEE game의 신 → 인피니티 + Bee 에 차례로 도전해 보세요!',
};

export const EXTRA_CLEAR_LINES = {
  1: ['* 1단계 「여왕 Bee」 클리어!', '* 황금 왕관이 길을 비켜 주며 2단계 「BEE game의 신」이 열렸어요!'],
  2: ['* 2단계 「BEE game의 신」 클리어!', '* 붉은 헤일로가 빛나며 최종 3단계 「인피니티 + Bee」가 열렸어요!'],
};

// 3단계까지 모두 클리어했을 때의 완전 정복 축하 엔딩 + 칭호/배지
export const CHAMPION_ENDING = {
  title: '완전 정복 — 인피니티 ++ 마스터',
  badge: '🏆 인피니티 ++ 마스터',
  lines: [
    '인피니티 + Bee의 거대한 쌍뿔이 스르르 빛으로 흩어졌어요.',
    '"∞ …무한의 끝에 네가 서 있구나. 이 게임의 진짜 주인은… 너였어."',
    '여왕 Bee · BEE game의 신 · 인피니티 + Bee — 세 도전을 모두 정복했어요!',
    '이제 황금 꽃밭부터 마지막 복도, 그리고 무한의 너머까지\n모든 길이 지우 님의 발자국으로 빛나고 있답니다.',
    '👑 칭호 획득: 「인피니티 ++ 마스터」 — Bee-tale 완전 정복! 🐝✨',
  ],
  credits: [
    '🐝 BEE-TALE 💛 — 완전 정복 기념 크레딧',
    '본편 : 불살모드 Bee · 몰살모드 간고등어,대방어 사용자',
    '도전 1단계 : 여왕 Bee 👑',
    '도전 2단계 : BEE game의 신 ⚡',
    '도전 3단계 : 인피니티 + Bee ∞',
    '세 도전을 모두 정복한 진정한 마스터 : 지우 & 피클',
    '그리고 — 이 무한한 여정을 끝까지 함께 걸어 준 당신에게 💛',
  ],
};
