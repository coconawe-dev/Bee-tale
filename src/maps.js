// Bee-tale 맵 데이터 — ASCII 타일맵 + 오브젝트. DOM 없이 동작.
// 타일 범례: '#' 벽(고체)  '.' 바닥  ',' 장식 바닥  '*' 조우 바닥  '~' 물/샘 웅덩이(고체)
//            'T' 기둥/수정/등불(고체)  'H' 돌집(고체)  'F' 울타리(고체)
// 가로 1타일 = 16px. row 길이는 모두 같아야 하며 validateMaps()로 검사한다.
// 세계관: 꿀벌·꿀 테마 없이, 언더테일처럼 신비로운 지하 판타지 세계 (고대 유적 · 수정 회랑 · 지하 마을 · 바람의 길 · 심판의 복도)
import { TILE } from './config.js?v=2';

export const SOLID_TILES = new Set(['#', '~', 'T', 'H', 'F']);
export const ENCOUNTER_TILE = '*';

export const ZONES = {
  flower_field: {
    id: 'flower_field',
    spawn: { x: 104, y: 123 },
    name: '고대 유적의 정원',
    theme: 'ruin',
    music: 'overworld',
    rows: [
      '####################',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,.,,,,,,,,,,,,.,#',
      '#,,...,,,,,,,,...,,#',
      '#,,,.....,,,,....,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,..,,,,,,,,,,..,,#',
      '#,,..,,,,,,,,,,..,,.',
      '#,,..,,,,,,,,,,..,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,..,,,,..,,,,,#',
      '#,,,,..,.,,,,.,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '####################',
    ],
    objects: [
      { type: 'deco', kind: 'portal', x: 104, y: 158 },
      { type: 'deco', kind: 'ruin_pillar', x: 60, y: 60 },
      { type: 'deco', kind: 'ruin_pillar', x: 248, y: 60 },
      { type: 'npc', id: 'arom', x: 168, y: 94, dir: 'down' },
      { type: 'sign', x: 136, y: 140, text: '「고대 유적의 정원」\n이끼 낀 석조 바닥 위로 작은 꽃들이 피어 있어요.\n(Z 확인 / X 취소 / C 메뉴)' },
      { type: 'save', x: 56, y: 92 },
      { type: 'trigger', id: 'tutorial', x: 216, y: 16, w: 16, h: 208 },
      { type: 'exit', x: 302, y: 112, w: 18, h: 16, to: 'honey_corridor', tx: 24, ty: 123, dir: 'right' },
    ],
  },

  honey_corridor: {
    id: 'honey_corridor',
    spawn: { x: 24, y: 123 },
    name: '수정빛 회랑',
    theme: 'crystal',
    music: 'overworld',
    rows: [
      '##################################',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,***,,,,,,,,~~~~,,,,,,,,***,,,,#',
      '#,,***,,,,,,,,~~~~,,,,,,,,***,,,,#',
      '#,,**,,,,,,,,,,~~~~,,,,,,,,,**,,,#',
      '#,,,,,,,,,T,,,,,,,,,,,,,,,T,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '.,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,.',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,T,,,,,,,,,,,,,,,T,,,,,,#',
      '#,,***,,,,,,,,~~~~,,,,,,,,***,,,,#',
      '#,,***,,,,,,,,~~~~,,,,,,,,***,,,,#',
      '#,,**,,,,,,,,,,~~~~,,,,,,,,,**,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '##################################',
    ],
    objects: [
      { type: 'deco', kind: 'crystal', x: 112, y: 92 },
      { type: 'deco', kind: 'crystal', x: 432, y: 148 },
      { type: 'sign', x: 70, y: 140, text: '「수정빛 회랑」\n빛나는 수정 기둥이 늘어선 조용한 석조 회랑.\n몹1 4종이 살고 있어요. 자비로 살려 주면 "고마워"라고 한대요.' },
      { type: 'save', x: 280, y: 124 },
      { type: 'exit', x: 0, y: 112, w: 18, h: 16, to: 'flower_field', tx: 296, ty: 123, dir: 'left' },
      { type: 'exit', x: 526, y: 112, w: 18, h: 16, to: 'hive_village', tx: 24, ty: 123, dir: 'right' },
    ],
  },

  hive_village: {
    id: 'hive_village',
    spawn: { x: 24, y: 123 },
    name: '고요한 지하 마을',
    theme: 'underground',
    music: 'village',
    rows: [
      '########################',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,HHHH,,,,,,HHHH,,,,,,#',
      '#,,HHHH,,,,,,HHHH,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,~~~~~,,,,,,,,,#',
      '.,,,,,,,,~~~~~,,,,,,,,,.',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,HHHH,,,,,,,,HHHH,,,,#',
      '#,,HHHH,,,,,,,,HHHH,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,#',
      '########################',
    ],
    objects: [
      { type: 'deco', kind: 'lamp', x: 60, y: 104 },
      { type: 'deco', kind: 'lamp', x: 112, y: 104 },
      { type: 'deco', kind: 'lamp', x: 224, y: 104 },
      { type: 'deco', kind: 'lamp', x: 320, y: 104 },
      { type: 'deco', kind: 'lamp', x: 100, y: 188 },
      { type: 'deco', kind: 'lamp', x: 280, y: 188 },
      { type: 'npc', id: 'jangdol', x: 88, y: 76, dir: 'down' },
      { type: 'npc', id: 'monggeul', x: 200, y: 156, dir: 'down' },
      { type: 'npc', id: 'kongi', x: 264, y: 188, dir: 'left' },
      { type: 'npc', id: 'wing', x: 56, y: 172, dir: 'right' },
      { type: 'npc', id: 'guard', x: 328, y: 140, dir: 'left' },
      { type: 'save', x: 136, y: 204 },
      { type: 'sign', x: 40, y: 140, text: '「고요한 지하 마을」\n따뜻한 등불이 반짝이는 조용한 마을.\n빛나는 꽃에서 저장하고, 회복 샘에서 쉬어 가세요.' },
      { type: 'exit', x: 0, y: 112, w: 18, h: 16, to: 'honey_corridor', tx: 520, ty: 123, dir: 'left' },
      { type: 'exit', x: 366, y: 112, w: 18, h: 16, to: 'vigilance_hall', tx: 24, ty: 123, dir: 'right' },
    ],
  },

  vigilance_hall: {
    id: 'vigilance_hall',
    spawn: { x: 24, y: 123 },
    name: '푸른 바람의 길',
    theme: 'wind',
    music: 'overworld',
    rows: [
      '##################################',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,***,,,,,T,,,,,,,,,,T,,,,,***,,#',
      '#,,***,,,,,,,,~~~~,,,,,,,,***,,,,#',
      '#,,**,,,,,,,,,,~~~~,,,,,,,,,**,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,T,,,,,,,,,,,,,,,,T,,,,,,#',
      '.,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,.',
      '#,,,,,,,,T,,,,,,,,,,,,,,,,T,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '#,,***,,,,,,,,,,,,,,,,,,,,,,***,,#',
      '#,,***,,,,,,,,,,,,,,,,,,,,,,***,,#',
      '#,,**,,,,,,,,,,,,,,,,,,,,,,,**,,,#',
      '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
      '##################################',
    ],
    objects: [
      { type: 'sign', x: 40, y: 140, text: '「푸른 바람의 길」\n푸른 이끼와 등불이 이어지는 석조 다리.\n앞에 대방어가 길을 막고 있다. 녀석의 말버릇은 "뭘봐"' },
      { type: 'statue', x: 152, y: 68, text: '* 푸른 이끼가 덮인 석상이 서 있어요.\n「마음으로 이기면 봄이 오고,\n칼로 이기면 겨울이 온다.」' },
      { type: 'save', x: 280, y: 92 },
      { type: 'trigger', id: 'defender_gate', x: 336, y: 16, w: 28, h: 208 },
      { type: 'exit', x: 0, y: 112, w: 18, h: 16, to: 'hive_village', tx: 360, ty: 123, dir: 'left' },
      { type: 'exit', x: 526, y: 112, w: 18, h: 16, to: 'throne', tx: 24, ty: 123, dir: 'right', need: 'defender_done' },
    ],
  },

  throne: {
    id: 'throne',
    spawn: { x: 24, y: 123 },
    name: '황금빛 심판의 복도',
    theme: 'judgment',
    music: 'overworld',
    rows: [
      '####################',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,T,,,,,,,,,,T,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,T,,,,T,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '.,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,T,,,,T,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,T,,,,,,,,,,T,,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '####################',
    ],
    objects: [
      { type: 'final', x: 216, y: 108 },
      { type: 'exit', x: 0, y: 112, w: 18, h: 16, to: 'vigilance_hall', tx: 520, ty: 123, dir: 'left' },
    ],
  },
};

export const ZONE_IDS = Object.keys(ZONES);

export function mapWidth(zone) { return zone.rows[0].length * TILE; }
export function mapHeight(zone) { return zone.rows.length * TILE; }

export function tileAt(zone, tx, ty) {
  if (ty < 0 || ty >= zone.rows.length) return '#';
  if (tx < 0 || tx >= zone.rows[0].length) return '#';
  return zone.rows[ty][tx];
}

export function isSolidTile(ch) { return SOLID_TILES.has(ch); }

// 모든 맵 row 길이·오브젝트 좌표 검증 (테스트용)
export function validateMaps() {
  const errors = [];
  for (const id of ZONE_IDS) {
    const z = ZONES[id];
    const w = z.rows[0].length;
    z.rows.forEach((r, i) => { if (r.length !== w) errors.push(`${id} row ${i} length ${r.length} != ${w}`); });
    for (const o of z.objects) {
      if (o.type === 'exit') {
        if (!ZONES[o.to]) errors.push(`${id} exit to unknown zone ${o.to}`);
        else {
          const tz = ZONES[o.to];
          const tx = Math.floor(o.tx / TILE), ty = Math.floor(o.ty / TILE);
          const ch = tileAt(tz, tx, ty);
          if (isSolidTile(ch)) errors.push(`${id} exit target ${o.to} (${tx},${ty}) is solid '${ch}'`);
        }
      }
    }
  }
  return errors;
}
