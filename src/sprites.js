// Bee-tale 픽셀아트 스프라이트 — 절차적 픽셀 드로잉 (외부 이미지 없음)

function px(g, x, y, w, h, c) {
  if (!c) return;
  g.fillStyle = c;
  g.fillRect(x | 0, y | 0, w | 0, h | 0);
}

function ellipse(g, cx, cy, rx, ry, c) {
  g.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const p = 1 - (dy * dy) / (ry * ry);
    if (p < 0) continue;
    const half = Math.round(rx * Math.sqrt(p));
    if (half <= 0) continue;
    g.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
  }
}

// 세로 타원 안쪽의 가로 줄무늬 밴드
function hstripe(g, cx, cy, rx, ry, y0, h, c) {
  g.fillStyle = c;
  for (let yy = y0; yy < y0 + h; yy++) {
    const dy = yy - cy;
    if (Math.abs(dy) >= ry) continue;
    const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    if (half > 0) g.fillRect(Math.round(cx - half), yy, half * 2, 1);
  }
}

// 타원 안쪽의 세로 줄무늬 밴드
function vstripe(g, cx, cy, rx, ry, x0, w, c) {
  g.fillStyle = c;
  for (let xx = x0; xx < x0 + w; xx++) {
    const dx = xx - cx;
    if (Math.abs(dx) >= rx) continue;
    const half = Math.round(ry * Math.sqrt(1 - (dx * dx) / (rx * rx)));
    if (half > 0) g.fillRect(xx, Math.round(cy - half), 1, half * 2);
  }
}

function wing(g, x, y, w, h, alpha = 0.55) {
  ellipse(g, x + w / 2, y + h / 2, w / 2, h / 2, `rgba(255,252,230,${alpha})`);
  ellipse(g, x + w / 2, y + h / 2, w / 4, h / 3, `rgba(255,255,255,${Math.min(0.9, alpha + 0.2)})`);
}

function happyEye(g, x, y, c = '#1a1208') {
  px(g, x, y + 1, 1, 1, c); px(g, x + 1, y, 3, 1, c); px(g, x + 4, y + 1, 1, 1, c);
}

// ── 전투 적 스프라이트 (48×48 오프스크린) ─────────────────────
// [r] 표시는 없음. 모든 적은 지우 님 사양의 캐릭터로 그린다.

// 간고등어 (튜토리얼 몬스터)
function drawFish(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const wig = Math.round(Math.sin(t * 5) * 1.5);
  px(g, 14, 42, 22, 2, 'rgba(0,0,0,0.35)');
  const bodyC = hurt ? '#ffffff' : '#93aec0';
  const backC = hurt ? '#ffffff' : '#5f7d95';
  const bellyC = hurt ? '#ffffff' : '#e6eff5';
  if (!hurt) {
    // 꼬리지느러미 (오른쪽)
    px(g, 36, 21, 5, 4, backC); px(g, 39, 17, 4, 5, backC);
    px(g, 39, 29 + wig, 4, 5, backC); px(g, 36, 29, 5, 4, backC);
    // 등지느러미
    px(g, 20, 16, 7, 3, backC); px(g, 22, 14, 4, 2, backC);
  }
  // 몸통
  ellipse(g, 24, 27, 14, 8, bodyC);
  if (!hurt) {
    // 등 푸른 부분 / 배 은빛
    for (let x = 11; x <= 37; x++) {
      const dx = (x - 24) / 14; if (Math.abs(dx) >= 1) continue;
      const half = Math.round(8 * Math.sqrt(1 - dx * dx));
      px(g, x, 27 - half, 1, Math.max(1, Math.round(half * 0.95)), backC);
      px(g, x, 27 + Math.round(half * 0.4), 1, Math.max(1, half - Math.round(half * 0.4)), bellyC);
    }
    // 고등어 물결 무늬
    for (const sx of [19, 24, 29]) {
      px(g, sx, 21, 2, 2, '#3f5b70'); px(g, sx - 1, 23, 2, 2, '#3f5b70'); px(g, sx, 25, 2, 2, '#3f5b70');
    }
    // 눈 (왼쪽)
    if (happy) happyEye(g, 13, 24, '#10202c');
    else if (blink) px(g, 13, 25, 4, 1, '#10202c');
    else { px(g, 13, 23, 3, 3, '#fff'); px(g, 14, 24, 2, 2, '#10202c'); px(g, 12, 21, 5, 1, '#1c2a34'); }
    // 입
    if (talk) px(g, 9, 28, 4, 2, '#3a4a56'); else px(g, 9, 29, 4, 1, '#3a4a56');
    px(g, 16, 25, 1, 1, '#ffffff');
  }
  if (hurt) { px(g, 12, 22, 6, 2, '#93aec0'); }
}

// 프록 (개구리)
function drawFrog(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 12, 43, 24, 2, 'rgba(0,0,0,0.35)');
  if (!hurt) {
    px(g, 8, 36, 8, 6, '#3f9a34'); px(g, 32, 36, 8, 6, '#3f9a34');
    px(g, 6, 40, 8, 3, '#2f7a28'); px(g, 34, 40, 8, 3, '#2f7a28');
  }
  ellipse(g, 24, 31, 13, 10, hurt ? '#ffffff' : '#5cbf46');
  if (!hurt) {
    ellipse(g, 24, 34, 8, 5, '#c9f09c');
    ellipse(g, 15, 19, 6, 6, '#5cbf46'); ellipse(g, 33, 19, 6, 6, '#5cbf46');
    ellipse(g, 15, 19, 4.5, 4.5, '#ffffff'); ellipse(g, 33, 19, 4.5, 4.5, '#ffffff');
    if (happy) { px(g, 13, 19, 4, 1, '#10200c'); px(g, 13, 18, 1, 1, '#10200c'); px(g, 16, 18, 1, 1, '#10200c'); px(g, 31, 19, 4, 1, '#10200c'); px(g, 31, 18, 1, 1, '#10200c'); px(g, 34, 18, 1, 1, '#10200c'); }
    else if (blink) { px(g, 13, 20, 4, 1, '#10200c'); px(g, 31, 20, 4, 1, '#10200c'); }
    else { px(g, 13, 17, 4, 4, '#10200c'); px(g, 31, 17, 4, 4, '#10200c'); px(g, 13, 17, 1, 1, '#fff'); px(g, 31, 17, 1, 1, '#fff'); }
    if (talk) { px(g, 18, 30, 12, 3, '#1c3a14'); px(g, 20, 33, 8, 2, '#e06a7a'); px(g, 17, 29, 2, 2, '#1c3a14'); px(g, 29, 29, 2, 2, '#1c3a14'); }
    else { px(g, 17, 30, 14, 1, '#1c3a14'); px(g, 15, 29, 2, 2, '#1c3a14'); px(g, 31, 29, 2, 2, '#1c3a14'); }
    if (happy) { px(g, 10, 28, 3, 2, '#ff9aa8'); px(g, 35, 28, 3, 2, '#ff9aa8'); }
    px(g, 15, 38, 5, 4, '#4aa83a'); px(g, 28, 38, 5, 4, '#4aa83a');
  }
}

// 날파리
function drawFly(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const flap = Math.sin(t * 46) * 2;
  px(g, 15, 43, 18, 2, 'rgba(0,0,0,0.35)');
  wing(g, 11, 9 + flap, 11, 13, 0.5); wing(g, 26, 9 - flap, 11, 13, 0.5);
  ellipse(g, 24, 30, 10, 9, hurt ? '#ffffff' : '#66788a');
  if (!hurt) {
    hstripe(g, 24, 30, 10, 9, 28, 2, '#3e4c5c'); hstripe(g, 24, 30, 10, 9, 33, 2, '#3e4c5c');
    px(g, 18, 38, 1, 4, '#2a3440'); px(g, 24, 39, 1, 4, '#2a3440'); px(g, 29, 38, 1, 4, '#2a3440');
    px(g, 21, 17, 1, 4, '#2a3440'); px(g, 27, 17, 1, 4, '#2a3440');
    ellipse(g, 17, 24, 5, 5, '#e04848'); ellipse(g, 31, 24, 5, 5, '#e04848');
    if (happy) { px(g, 15, 24, 4, 1, '#fff'); px(g, 29, 24, 4, 1, '#fff'); }
    else if (blink) { px(g, 15, 25, 4, 1, '#400'); px(g, 29, 25, 4, 1, '#400'); }
    else { px(g, 16, 23, 2, 2, '#2a0808'); px(g, 30, 23, 2, 2, '#2a0808'); px(g, 15, 22, 1, 1, '#ffb3b3'); px(g, 29, 22, 1, 1, '#ffb3b3'); }
    if (talk) px(g, 22, 33, 4, 3, '#1a1014'); else px(g, 21, 33, 6, 1, '#1a1014');
  }
}

// 아이스 고블린
function drawIceGoblin(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 13, 43, 22, 2, 'rgba(0,0,0,0.35)');
  ellipse(g, 24, 31, 11, 11, hurt ? '#ffffff' : '#63c4ee');
  if (!hurt) {
    ellipse(g, 24, 34, 6, 5, '#c8f0ff');
    // 고드름 머리장식
    px(g, 15, 12, 4, 8, '#c8f6ff'); px(g, 15, 10, 2, 3, '#e8fbff');
    px(g, 22, 8, 4, 12, '#c8f6ff'); px(g, 23, 6, 2, 3, '#e8fbff');
    px(g, 29, 12, 4, 8, '#c8f6ff'); px(g, 30, 10, 2, 3, '#e8fbff');
    // 뾰족한 귀
    px(g, 9, 24, 4, 3, '#63c4ee'); px(g, 9, 22, 2, 2, '#8fd8f6'); px(g, 35, 24, 4, 3, '#63c4ee'); px(g, 37, 22, 2, 2, '#8fd8f6');
    if (happy) { happyEye(g, 16, 26, '#103a50'); happyEye(g, 27, 26, '#103a50'); }
    else if (blink) { px(g, 16, 27, 5, 1, '#103a50'); px(g, 27, 27, 5, 1, '#103a50'); }
    else {
      px(g, 16, 25, 5, 4, '#fff'); px(g, 27, 25, 5, 4, '#fff');
      px(g, 18, 26, 2, 2, '#0c3a52'); px(g, 29, 26, 2, 2, '#0c3a52');
      px(g, 15, 23, 6, 1, '#2a7aa0'); px(g, 27, 23, 6, 1, '#2a7aa0');
    }
    if (talk) { px(g, 19, 34, 10, 3, '#0c3a52'); px(g, 21, 34, 2, 1, '#e8fbff'); px(g, 25, 34, 2, 1, '#e8fbff'); }
    else { px(g, 19, 35, 10, 1, '#0c3a52'); px(g, 21, 34, 2, 1, '#e8fbff'); px(g, 25, 34, 2, 1, '#e8fbff'); }
    if (Math.sin(t * 3) > 0) { px(g, 8, 15, 2, 2, '#e8fbff'); px(g, 38, 32, 2, 2, '#e8fbff'); }
  }
}

// 파이어 고블린
function drawFireGoblin(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 13, 43, 22, 2, 'rgba(0,0,0,0.35)');
  ellipse(g, 24, 31, 11, 11, hurt ? '#ffffff' : '#ff7a3a');
  if (!hurt) {
    ellipse(g, 24, 34, 6, 5, '#ffd08a');
    const fl = Math.floor(t * 12) % 2;
    px(g, 20, 10 + fl, 3, 8, '#ffd24a'); px(g, 21, 7 - fl, 2, 4, '#fff07a');
    px(g, 16, 13, 4, 6, '#ff9a2a'); px(g, 15, 11 - fl, 2, 4, '#ffd24a');
    px(g, 28, 13, 4, 6, '#ff9a2a'); px(g, 30, 11 + fl, 2, 4, '#ffd24a');
    px(g, 9, 24, 4, 3, '#ff7a3a'); px(g, 35, 24, 4, 3, '#ff7a3a');
    if (happy) { happyEye(g, 16, 26, '#3a1404'); happyEye(g, 27, 26, '#3a1404'); }
    else if (blink) { px(g, 16, 27, 5, 1, '#3a1404'); px(g, 27, 27, 5, 1, '#3a1404'); }
    else {
      px(g, 16, 25, 5, 4, '#fff6c0'); px(g, 27, 25, 5, 4, '#fff6c0');
      px(g, 18, 26, 2, 2, '#7a1c04'); px(g, 29, 26, 2, 2, '#7a1c04');
      px(g, 15, 23, 6, 1, '#a03010'); px(g, 27, 23, 6, 1, '#a03010');
    }
    if (talk) { px(g, 18, 33, 12, 4, '#5a1404'); px(g, 20, 33, 2, 1, '#fff6c0'); px(g, 24, 33, 2, 1, '#fff6c0'); px(g, 28, 33, 2, 1, '#fff6c0'); }
    else { px(g, 18, 34, 12, 1, '#5a1404'); px(g, 20, 33, 2, 1, '#fff6c0'); px(g, 24, 33, 2, 1, '#fff6c0'); px(g, 28, 33, 2, 1, '#fff6c0'); }
    const e = Math.floor(t * 6) % 3;
    px(g, 8 + e * 4, 14 - e * 2, 1, 1, '#ffd24a'); px(g, 38 - e * 3, 30 - e * 3, 1, 1, '#ffd24a');
  }
}

// 대방어 (중간보스 — 묵직한 참치)
function drawDefender(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const wig = Math.round(Math.sin(t * 4) * 2);
  px(g, 8, 43, 34, 2, 'rgba(0,0,0,0.35)');
  if (!hurt) {
    // 꼬리 (오른쪽, 흔들림)
    px(g, 39, 22 + wig, 5, 4, '#1f3a66'); px(g, 42, 16 + wig, 4, 8, '#1f3a66'); px(g, 42, 27 + wig, 4, 8, '#1f3a66');
    // 노란 지느러미
    px(g, 20, 11, 8, 5, '#ffd24a'); px(g, 22, 8, 4, 4, '#ffd24a');
    px(g, 22, 39, 6, 4, '#ffd24a'); px(g, 34, 38, 5, 4, '#ffd24a');
  }
  ellipse(g, 24, 27, 16, 11, hurt ? '#ffffff' : '#cfe0f0');
  if (!hurt) {
    for (let x = 8; x <= 40; x++) {
      const dx = (x - 24) / 16; if (Math.abs(dx) >= 1) continue;
      const half = Math.round(11 * Math.sqrt(1 - dx * dx));
      px(g, x, 27 - half, 1, Math.max(1, Math.round(half * 1.05)), '#28487c');
    }
    ellipse(g, 24, 34, 11, 4, '#e6f0fa');
    px(g, 12, 28, 24, 1, '#1c3560');
    // "뭘봐" 눈
    if (happy) happyEye(g, 11, 25, '#10203a');
    else if (blink) px(g, 11, 26, 4, 1, '#10203a');
    else { px(g, 11, 24, 4, 4, '#ffffff'); px(g, 12, 25, 2, 2, '#10203a'); px(g, 10, 22, 6, 1, '#12284a'); }
    if (talk) { px(g, 8, 30, 4, 3, '#12284a'); } else { px(g, 8, 31, 5, 1, '#12284a'); px(g, 8, 30, 1, 1, '#12284a'); }
    px(g, 30, 20, 2, 6, '#ffd24a'); px(g, 34, 21, 2, 5, '#ffd24a');
  }
}

// ── 불살모드 최종 보스: Bee ─────────────────────────────────
// 지우 님 손그림 반영: 오른쪽을 향한 옆모습 · 굵은 \ / 화난 눈/눈썹 ·
// 오른쪽으로 치켜올라간 큼직한 V자 씩 웃는 입 · 동그란 방울 끝 더듬이 2개 ·
// 등 위로 아치형 뾰족 날개 3~4장 · 배 아래 다리 6개 · 왼쪽 위로 휘어 오른 큰 독침
function drawBeeFinal(g, st) {
  const { t, hurt } = st;
  const flap = Math.sin(t * 26) * 1.1;
  const DARK = '#140f06';
  const BODY = hurt ? '#ffffff' : '#ffcc33';
  const HEAD = hurt ? '#ffffff' : '#ffec8a';
  px(g, 12, 45, 24, 2, 'rgba(0,0,0,0.35)');

  // 1) 날개 4장 (등 위로 아치형/뾰족, 살랑살랑)
  for (let k = 0; k < 4; k++) {
    const bx = 10 + k * 5;
    const h = 12 + (k === 2 ? 2 : 0) + Math.round(flap * (k % 2 ? 1 : -1));
    for (let i = 0; i < h; i++) {
      const p = i / h;
      const halfW = Math.max(1, Math.round((1 - p) * 3.0 + 0.5));
      const offX = Math.round(-p * 3 + flap * 0.5 * p);
      px(g, bx + offX - halfW, 20 - i, halfW * 2, 1, i >= h - 1 ? '#ffffff' : (i === h - 2 ? '#eef4ff' : 'rgba(226,238,255,0.80)'));
    }
    // 날개 테두리 (왼쪽 어두운 선)
    for (let i = 0; i < h; i += 2) {
      const p = i / h;
      const halfW = Math.max(1, Math.round((1 - p) * 3.0 + 0.5));
      const offX = Math.round(-p * 3 + flap * 0.5 * p);
      px(g, bx + offX - halfW, 20 - i, 1, 1, 'rgba(110,130,165,0.9)');
    }
  }

  // 2) 독침 (몸통 왼쪽 끝에서 위쪽-왼쪽으로 길게 휘어 오름 — 날렵하고 큰 독침)
  {
    const pts = [[10, 27], [9, 25], [8, 23], [7, 21], [6, 19], [5, 17], [4, 15], [3, 13], [2, 11], [1, 9], [0, 8]];
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const th = i < 3 ? 5 : (i < 6 ? 4 : (i < 8 ? 3 : (i < 10 ? 2 : 1)));
      px(g, x, y, th, th, hurt ? '#ffffff' : '#140f06');
      if (!hurt) {
        if (i < pts.length - 2) px(g, x, y, Math.max(1, th - 1), Math.max(1, th - 1), i < 6 ? '#ffb020' : '#ffd24a');
        else px(g, x, y, 1, 1, '#fff7c0');
      }
    }
  }

  // 3) 몸통 (통통한 가로 타원 + 세로 줄무늬 3줄)
  ellipse(g, 22, 27, 14.5, 11, DARK);
  ellipse(g, 22, 27, 13, 9.5, BODY);
  if (!hurt) {
    vstripe(g, 22, 27, 13, 9.5, 15, 3, '#1a1206');
    vstripe(g, 22, 27, 13, 9.5, 21, 3, '#1a1206');
    vstripe(g, 22, 27, 13, 9.5, 27, 3, '#1a1206');
    // 배 밝은 하이라이트
    px(g, 12, 31, 8, 2, '#ffe680');
  }

  // 4) 꼬리 아래 다리 6개 (3쌍)
  for (let i = 0; i < 6; i++) {
    const lx = 13 + i * 4;
    const w = Math.round(Math.sin(t * 7 + i * 0.9) * 0.6);
    px(g, lx, 35, 1, 5, '#d9a21c');
    px(g, lx + w, 40, 1, 4, '#d9a21c');
  }

  // 5) 머리 (몸통 오른쪽에 붙은 둥근 머리)
  ellipse(g, 38, 22.5, 9.2, 9.2, DARK);
  ellipse(g, 38, 22.5, 8.0, 8.0, HEAD);

  if (!hurt) {
    // 6) 동그란 방울 끝 더듬이 2개 (큰 것 + 작은 것)
    px(g, 39, 13, 1, 2, DARK); px(g, 40, 12, 1, 2, DARK); px(g, 41, 11, 1, 2, DARK);
    ellipse(g, 43.5, 8, 4.0, 4.0, DARK); ellipse(g, 43.5, 8, 2.9, 2.9, '#ffe14a'); px(g, 42, 7, 1, 1, '#fff7c0');
    px(g, 37, 13, 1, 2, DARK); px(g, 36, 11, 1, 2, DARK);
    ellipse(g, 35.5, 8, 2.9, 2.9, DARK); ellipse(g, 35.5, 8, 1.9, 1.9, '#ffcc33');

    // 7) 눈/눈썹 2획: 굵은 45도 직선 \ / — 좌우 완벽 대칭, 가운데에 넉넉한 빈 공간(서로 닿지 않음)
    tline(g, 33, 16, 36, 19, 2, DARK);
    tline(g, 43, 16, 40, 19, 2, DARK);

    // 8) 입 2획: 아래 중앙 꼭짓점에서 깔끔하게 만나는 대칭 V자 미소 (45도 직선 2획)
    tline(g, 32, 24, 38, 30, 2, DARK);
    tline(g, 44, 24, 38, 30, 2, DARK);
  } else {
    // 피격: 같은 4획을 흐린 색으로
    tline(g, 33, 16, 36, 19, 2, '#c88a1e');
    tline(g, 43, 16, 40, 19, 2, '#c88a1e');
    tline(g, 32, 24, 38, 30, 2, '#c88a1e');
    tline(g, 44, 24, 38, 30, 2, '#c88a1e');
  }
}

// ── 몰살모드 최종 보스: 간고등어,대방어 사용자 — 스틱맨 ─────────────────────
// 지우 님 요청("간고등어 대방어사용자는 스틱맨으로 해주고"):
// 흰 테두리 + 검은 몸통의 대비가 뚜렷한 날렵한 막대인간. 빛나는 눈 포인트, 넓게 벌린 런지 자세,
// 한 손에 간고등어를 치켜들고, 옆에는 소환된 대방어 혼이 유영한다. 숨쉬기·시전(talk)·피격(hurt) 애니메이션.
function drawUser(g, st) {
  const { t, hurt, talk, blink } = st;
  const bob = Math.round(Math.sin(t * 2.4) * 0.9);
  const sw = Math.round(Math.sin(t * 3.0) * 1.6);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  const rim = hurt ? '#ffe14a' : '#ffffff';
  const core = hurt ? '#ffffff' : '#121018';
  ellipse(g, 24, 45, 13, 2.2, 'rgba(0,0,0,0.42)');

  // ── 소환된 대방어 혼 (왼쪽 위를 유영) ──
  if (!hurt) {
    const fx = 10, fy = 12 + sw;
    ellipse(g, fx, fy, 8.6, 5.2, 'rgba(120,200,255,0.22)');
    ellipse(g, fx, fy, 6.4, 3.8, '#2f5f9c');
    px(g, fx - 4, fy - 2, 5, 1, '#1f3f6c');
    px(g, fx - 9, fy - 3, 3, 3, '#ffffff'); px(g, fx - 9, fy + 1, 3, 3, '#ffffff');
    px(g, fx - 8, fy - 2, 2, 2, '#2f5f9c'); px(g, fx - 8, fy + 1, 2, 2, '#2f5f9c');
    px(g, fx - 1, fy - 5, 4, 2, '#ffd24a');
    px(g, fx - 9, fy - 5, 2, 5, 'rgba(255,255,255,0.0)');
    px(g, fx - 3, fy - 1, 1, 1, '#0e1a2c');
    px(g, fx + 2, fy - 2, 1, 1, '#cfe0f0');
  }

  // ── 번쩍이는 기운(오라) — 시전 중에는 크게 ──
  if (!hurt) {
    const r = talk ? 20 + pulse * 2 : 15;
    ellipse(g, 25, 28 + bob, r, r, `rgba(120,200,255,${talk ? 0.10 + pulse * 0.10 : 0.05})`);
  }

  // 흰 테두리 + 검은 심지의 막대(seg) 헬퍼
  const seg = (x0, y0, x1, y1, th = 3) => {
    tline(g, x0, y0, x1, y1, th + 2, rim);
    tline(g, x0, y0, x1, y1, th, core);
  };
  const H = [24, 31 + bob];   // 골반
  const S = [25, 19 + bob];   // 어깨(살짝 앞으로 숙인 자세)
  // 다리 — 넓게 버틴 런지 스탠스
  seg(H[0], H[1], 17, 35, 3); seg(17, 35, 12, 44, 3);
  seg(H[0], H[1], 31, 35, 3); seg(31, 35, 37, 44, 3);
  // 척추
  seg(H[0], H[1], S[0], S[1], 3);
  // 팔 — 대기: 간고등어를 높이 치켜들고 반대팔은 뒤로 / 시전(talk): 앞으로 내질러 휘두르고 반대팔은 하늘로
  if (talk) {
    seg(S[0], S[1], 36, 18 + bob, 3); seg(36, 18 + bob, 42, 21 + bob, 3);
    seg(S[0], S[1], 17, 12 + bob, 3); seg(17, 12 + bob, 11, 5 + bob, 3);
  } else {
    seg(S[0], S[1], 35, 13 + bob, 3); seg(35, 13 + bob, 40, 8 + bob, 3);
    seg(S[0], S[1], 16, 21 + bob, 3); seg(16, 21 + bob, 9, 26 + bob, 3);
  }
  // 머리 (흰 테두리 원 + 검은 원)
  const hy = 12 + bob;
  ellipse(g, 27, hy, 6.4, 6.4, rim);
  ellipse(g, 27, hy, 5.4, 5.4, core);
  if (!hurt) {
    // 빛나는 눈 포인트 (청백색 발광) — 시전 중엔 커지고 반짝
    px(g, 21, hy - 3, 6, 6, `rgba(120,220,255,${0.20 + pulse * 0.22})`);
    px(g, 28, hy - 3, 6, 6, `rgba(120,220,255,${0.20 + pulse * 0.22})`);
    if (blink && !talk) { px(g, 23, hy, 3, 1, '#9fe8ff'); px(g, 29, hy, 3, 1, '#9fe8ff'); }
    else if (talk) { px(g, 22, hy - 2, 4, 4, '#ffffff'); px(g, 29, hy - 2, 4, 4, '#ffffff'); px(g, 23, hy - 1, 2, 2, '#5fd0ff'); px(g, 30, hy - 1, 2, 2, '#5fd0ff'); }
    else { px(g, 23, hy - 1, 3, 2, '#ffffff'); px(g, 29, hy - 1, 3, 2, '#ffffff'); px(g, 24, hy - 1, 1, 1, '#5fd0ff'); px(g, 30, hy - 1, 1, 1, '#5fd0ff'); }
  }
  // 손에 든 간고등어 (은빛 몸 + 짙은 등 + 소금 결정)
  const fishAt = (cx, cy) => {
    ellipse(g, cx, cy, 6.6, 3.9, rim);
    ellipse(g, cx, cy, 5.6, 2.9, '#9fb6c6');
    px(g, cx - 3, cy - 2, 5, 1, '#3e5d74');
    px(g, cx - 2, cy + 1, 4, 1, '#d7e6f0');
    px(g, cx - 5, cy - 1, 1, 2, '#16222e');       // 눈
    px(g, cx + 5, cy - 3, 2, 2, '#ffffff'); px(g, cx + 5, cy + 1, 2, 2, '#ffffff');
    px(g, cx + 5, cy - 2, 1, 2, '#7d98aa'); px(g, cx + 5, cy + 1, 1, 2, '#7d98aa');
    px(g, cx + 1, cy - 1, 1, 1, '#ffffff'); px(g, cx + 2, cy + 1, 1, 1, '#ffffff');   // 소금 알갱이
    px(g, cx - 2, cy, 1, 1, '#ffffff');
  };
  if (talk) {
    fishAt(41, 25 + bob);
    // 휘두른 궤적 (흰 잔상)
    px(g, 46, 17 + bob, 1, 4, 'rgba(255,255,255,0.85)');
    px(g, 44, 13 + bob, 1, 3, 'rgba(255,255,255,0.55)');
    px(g, 40, 11 + bob, 1, 2, 'rgba(255,255,255,0.35)');
  } else {
    fishAt(41, 5 + bob);
  }
  // 손 끝 마디 (흰 점)
  if (!hurt) {
    if (talk) { px(g, 42, 21 + bob, 2, 2, '#ffffff'); px(g, 11, 5 + bob, 2, 2, '#ffffff'); }
    else { px(g, 40, 8 + bob, 2, 2, '#ffffff'); px(g, 9, 26 + bob, 2, 2, '#ffffff'); }
  }
}

// ── 도전 단계 (EXTRA) 보스 3종 — 지우 님 손그림 픽셀아트 재현 ─────────────────
// 픽셀 두께 라인 헬퍼 (굵은 선)
function tline(g, x0, y0, x1, y1, th, c) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const o = Math.floor((th - 1) / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    px(g, x - o, y - o, th, th, c);
  }
}

// 1단계 — 여왕 Bee (56×56): 오른쪽 옆모습 · 3개 뾰족한 황금 왕관 · 동그란 방울 더듬이 2개 ·
// 이마 중앙 보석 · \ / 사나운 눈썹 + 오른쪽으로 치켜올라간 V자 미소 · 세로 줄무늬 통통한 몸통 ·
// 왼쪽 뒤쪽의 묵직하고 어두운 독침/꼬리 · 등 위 겹친 둥근 날개 3장 · 배 아래 다리 6개
export function drawQueenBee(g, st) {
  const { t, hurt } = st;
  const D = '#1a1206';
  const BODY = hurt ? '#ffffff' : '#ffcc33';
  const HEAD = hurt ? '#ffffff' : '#ffe27a';
  px(g, 12, 51, 32, 2, 'rgba(0,0,0,0.35)');

  // 1) 배 아래 다리 6개 (살랑살랑)
  for (let i = 0; i < 6; i++) {
    const lx = Math.round(9 + i * 4.6);
    const sw = Math.round(Math.sin(t * 7 + i * 0.8) * 1.2);
    px(g, lx, 36, 1, 6, '#8a6a12');
    px(g, lx + sw, 42, 1, 4, '#8a6a12');
  }

  // 2) 등 위 겹친 큼직한 둥근 날개 3장
  const wings = [
    { cx: 13, cy: 12, rx: 6.4, ry: 8.6 },
    { cx: 21, cy: 9.5, rx: 6.8, ry: 9.6 },
    { cx: 29, cy: 14, rx: 5.8, ry: 7.8 },
  ];
  for (let i = 0; i < wings.length; i++) {
    const w = wings[i];
    const dy = Math.round(Math.sin(t * 24 + i * 0.7) * 1.2);
    ellipse(g, w.cx, w.cy + dy, w.rx + 1.2, w.ry + 1.2, 'rgba(80,92,124,0.9)');
    ellipse(g, w.cx, w.cy + dy, w.rx, w.ry, hurt ? '#ffffff' : 'rgba(236,244,255,0.94)');
    ellipse(g, w.cx - 1, w.cy + dy - 1, Math.max(1, w.rx - 3), Math.max(1, w.ry - 3.5), 'rgba(255,255,255,0.9)');
  }

  // 3) 왼쪽 뒤쪽의 두툼하고 어두운 꼬리 독침 (쐐기형)
  for (let x = 0; x <= 10; x++) {
    const k = x / 10;
    const half = Math.round(2 + k * 9);
    const cy = 30 + (1 - k) * 1;
    px(g, x, cy - half, 1, half * 2, hurt ? '#ffffff' : '#2a2118');
    if (x % 3 === 0) px(g, x, cy - half + 2, 1, Math.max(1, half * 2 - 4), hurt ? '#ffffff' : '#4a3c28');
  }

  // 4) 통통한 가로 타원 몸통 + 세로 줄무늬 + 가운데 가로 결
  ellipse(g, 21, 28, 15.4, 11.6, D);
  ellipse(g, 21, 28, 14, 10.4, BODY);
  if (!hurt) {
    vstripe(g, 21, 28, 14, 10.4, 11, 2, D);
    vstripe(g, 21, 28, 14, 10.4, 16, 2, D);
    vstripe(g, 21, 28, 14, 10.4, 21, 2, D);
    vstripe(g, 21, 28, 14, 10.4, 26, 2, D);
    vstripe(g, 21, 28, 14, 10.4, 30, 2, D);
    // 가운데 가로 결
    for (let x = 8; x <= 34; x++) {
      const dx = (x - 21) / 14; if (Math.abs(dx) >= 1) continue;
      const yy = Math.round(28 + Math.sin((x - 21) * 0.14) * 1.2);
      px(g, x, yy, 1, 1, D);
    }
    // 위쪽 어두운 음영
    for (let x = 10; x <= 22; x++) {
      const dx = (x - 21) / 14; if (Math.abs(dx) >= 1) continue;
      const top = Math.round(28 - 10.4 * Math.sqrt(1 - dx * dx));
      px(g, x, top + 1, 1, 2, '#c88a1e');
    }
  }

  // 5) 머리 (오른쪽에 붙은 둥근 머리)
  ellipse(g, 43, 24.5, 10.6, 10.6, D);
  ellipse(g, 43, 24.5, 9.3, 9.3, HEAD);

  if (!hurt) {
    // 6) 3개 뾰족한 황금 왕관
    const spikes = [[37, 6], [43, 3], [49, 6]];
    for (const [sx, sy] of spikes) {
      for (let y = sy; y <= 14; y++) {
        const k = (y - sy) / Math.max(1, 14 - sy);
        const half = Math.max(0, Math.round(k * 3.2));
        px(g, sx - half, y, half * 2 + 1, 1, D);
      }
      for (let y = sy + 1; y <= 13; y++) {
        const k = (y - sy) / Math.max(1, 14 - sy);
        const half = Math.max(0, Math.round(k * 2.2) - 1);
        px(g, sx - half, y, half * 2 + 1, 1, '#ffd24a');
        px(g, sx - half, y, 1, 1, '#fff2b0');
      }
    }
    px(g, 35, 13, 16, 4, D);
    px(g, 36, 14, 14, 2, '#ffd24a');
    px(g, 36, 14, 14, 1, '#ffe98a');
    px(g, 42, 14, 2, 2, '#e0405a');
    if (Math.sin(t * 5) > 0.55) px(g, 45, 12, 2, 2, '#fffbe6');

    // 7) 동그란 방울 더듬이 2개 (왕관 양옆)
    tline(g, 36, 13, 32, 9, 1, D);
    ellipse(g, 30.5, 7.5, 3.8, 3.8, D);
    ellipse(g, 30.5, 7.5, 2.7, 2.7, '#ffe14a');
    px(g, 29, 6, 1, 1, '#fffbe6');
    tline(g, 50, 13, 53, 10, 1, D);
    ellipse(g, 53.5, 8.5, 3.4, 3.4, D);
    ellipse(g, 53.5, 8.5, 2.3, 2.3, '#ffe14a');
    px(g, 52, 7, 1, 1, '#fffbe6');

    // 8) 이마 중앙의 작은 어두운 보석/문양
    px(g, 41, 16, 4, 4, D);
    px(g, 40, 17, 6, 2, D);
    px(g, 42, 17, 2, 2, '#ff6a5a');
    px(g, 42, 17, 1, 1, '#ffd0c0');

    // 9) 눈/눈썹 2획: 45도 직선 \ / — 좌우 완벽 대칭, 가운데 넉넉한 빈 공간
    tline(g, 37, 18, 41, 22, 2, D);
    tline(g, 49, 18, 45, 22, 2, D);

    // 10) 입 2획: 아래 중앙 꼭짓점에서 만나는 대칭 V자 미소 (45도 직선)
    tline(g, 36, 26, 43, 33, 2, D);
    tline(g, 50, 26, 43, 33, 2, D);
  } else {
    tline(g, 37, 18, 41, 22, 2, '#c88a1e');
    tline(g, 49, 18, 45, 22, 2, '#c88a1e');
    tline(g, 36, 26, 43, 33, 2, '#c88a1e');
    tline(g, 50, 26, 43, 33, 2, '#c88a1e');
  }
}

// 2단계 — BEE game의 신 (56×56): 오른쪽 옆모습 + 신성하면서 무서운 오라 · 기울어진 천사 링(헤일로) ·
// 작은 왕관/뿔 · 새빨간 강조 얼굴(굵은 검은 \ / 눈썹 + 날카로운 V자 미소) · 격렬히 뿜어져 나오는
// 다중 날개/에너지 가시 오라 · 뒤쪽으로 방사형으로 뻗은 꼬리/독침 광선
export function drawBeeGod(g, st) {
  const { t, hurt } = st;
  const D = '#1a0a0a';
  px(g, 14, 51, 30, 2, 'rgba(0,0,0,0.35)');

  // 1) 뒤쪽·아래·위로 방사형으로 뻗은 꼬리/독침 광선 (일렁임)
  for (let i = 0; i < 9; i++) {
    const a = ((112 + i * 16) * Math.PI) / 180;
    const len = 15 + Math.sin(t * 8 + i * 1.1) * 3.5;
    for (let r = 8; r < len; r += 0.5) {
      const rx = Math.round(22 + Math.cos(a) * r);
      const ry = Math.round(27 + Math.sin(a) * r * 0.8);
      const w = r < len * 0.55 ? 2 : 1;
      px(g, rx, ry, w, w, r > len - 3 ? '#ffffff' : (i % 3 === 0 ? '#ff4a4a' : '#ffd24a'));
    }
  }

  // 2) 등 뒤의 큰 둥근 날개 3장 + 덧날개 2장
  const wings = [
    { cx: 12, cy: 16, rx: 6.0, ry: 9.0 },
    { cx: 21, cy: 11, rx: 6.4, ry: 10.5 },
    { cx: 30, cy: 15, rx: 5.4, ry: 8.2 },
    { cx: 8, cy: 25, rx: 4.6, ry: 6.4 },
    { cx: 26, cy: 7, rx: 4.2, ry: 5.5 },
  ];
  for (let i = 0; i < wings.length; i++) {
    const w = wings[i];
    const dy = Math.round(Math.sin(t * 22 + i * 0.6) * 1.3);
    ellipse(g, w.cx, w.cy + dy, w.rx + 1.1, w.ry + 1.1, i < 3 ? 'rgba(120,100,80,0.9)' : 'rgba(230,190,120,0.9)');
    ellipse(g, w.cx, w.cy + dy, w.rx, w.ry, hurt ? '#ffffff' : (i < 3 ? 'rgba(248,244,228,0.94)' : 'rgba(255,232,170,0.92)'));
    ellipse(g, w.cx - 1, w.cy + dy - 1, Math.max(1, w.rx - 2.8), Math.max(1, w.ry - 3.4), 'rgba(255,255,255,0.9)');
  }

  // 3) 몸통 주변에서 이글거리는 에너지 가시/불꽃 오라 (왼쪽 반원을 훑고 돎)
  for (let i = 0; i < 12; i++) {
    const a = ((88 + ((i * 16 + t * 42) % 184)) * Math.PI) / 180;
    const r0 = 20 + Math.sin(t * 9 + i) * 1.5;
    for (let r = r0; r < r0 + 5 + Math.sin(t * 11 + i * 2) * 2; r += 0.7) {
      const sx = Math.round(24 + Math.cos(a) * r);
      const sy = Math.round(26 + Math.sin(a) * r * 0.86);
      px(g, sx, sy, r > r0 + 3 ? 1 : 2, r > r0 + 3 ? 1 : 2, i % 2 ? '#ffd24a' : '#ff5a3a');
    }
  }

  // 4) 황금 빛 몸통 + 어두운 세로 줄무늬
  ellipse(g, 20, 29, 12.6, 10.2, D);
  ellipse(g, 20, 29, 11.2, 8.8, hurt ? '#ffffff' : '#ffcc33');
  if (!hurt) {
    vstripe(g, 20, 29, 11.2, 8.8, 12, 2, D);
    vstripe(g, 20, 29, 11.2, 8.8, 17, 2, D);
    vstripe(g, 20, 29, 11.2, 8.8, 22, 2, D);
    vstripe(g, 20, 29, 11.2, 8.8, 27, 2, D);
  }

  // 5) 작은 왕관/뿔 디테일 (머리 위 오른쪽)
  tline(g, 44, 12, 41, 5, 2, D); tline(g, 44, 12, 44, 3, 2, D); tline(g, 44, 12, 47, 5, 2, D);
  px(g, 40, 5, 2, 2, '#ffd24a'); px(g, 43, 3, 2, 2, '#ffd24a'); px(g, 46, 5, 2, 2, '#ffd24a');
  px(g, 41, 9, 7, 3, D); px(g, 42, 10, 5, 1, '#ffd24a');

  // 6) 새빨간 강조 얼굴 (테두리 + 빛나는 붉은 원)
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  ellipse(g, 40, 22, 13.2 + pulse * 1.2, 13.2 + pulse * 1.2, 'rgba(255,50,40,0.22)');
  ellipse(g, 40, 22, 11.6, 11.6, '#5a0a0a');
  ellipse(g, 40, 22, 10.3, 10.3, hurt ? '#ffffff' : '#ff2e2e');
  ellipse(g, 39, 21, 7.6, 7.6, hurt ? '#ffffff' : '#ff4a3a');
  if (!hurt) ellipse(g, 43, 26, 4, 2.6, 'rgba(255,150,110,0.65)');

  // 7) 굵고 검은 4획 (\ / 눈썹 2획 + 대칭 V자 입 2획) — 좌우 대칭 45도 직선, 가운데 넉넉한 빈 공간
  const K = hurt ? '#7a2a2a' : '#0d0404';
  tline(g, 32, 15, 36, 19, 2, K);
  tline(g, 48, 15, 44, 19, 2, K);
  tline(g, 32, 24, 40, 32, 2, K);
  tline(g, 48, 24, 40, 32, 2, K);

  // 8) 기울어져 떠 있는 천사 링(헤일로) — 위쪽 왼편에서 빙글빙글
  const hcx = 34, hcy = 6.5, hrx = 7.6, hry = 2.7, tilt = -0.42;
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    const ex = Math.cos(a) * hrx, ey = Math.sin(a) * hry;
    const x = hcx + ex * Math.cos(tilt) - ey * Math.sin(tilt);
    const y = hcy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
    px(g, Math.round(x), Math.round(y), 2, 2, '#ffe14a');
    if (k % 4 === 0) px(g, Math.round(x), Math.round(y) - 1, 1, 1, '#fffbe6');
  }
  if (pulse > 0.75) px(g, 34, 5, 2, 2, '#ffffff');
}

// 3단계 — 인피니티 + Bee (64×64): 완전히 새로운 정면 구도 대칭 보스 · 위·바깥쪽으로 거대하게 솟은
// 검은 쌍뿔/날카로운 V자 블레이드 · 이마 중앙의 어두운 아래향 다이아몬드/화살 문양 · 사나운 경사 눈 +
// 씩 웃는 V자 입 · 쌍뿔 뒤 작은 왕관 뾰족이 + 작은 방울 더듬이 2개 · 줄무늬 둥근 타원 몸통 ·
// 좌우 대칭 관절 다리 6개 · 아래쪽 둥근 벌 날개 4장 + 소용돌이/무한 에너지 날개 오라 · 거대한 검은 수직 독침
export function drawInfinityBee(g, st) {
  const { t, hurt } = st;
  const D = '#14101c';
  const HI = '#4a4068';
  const BODY = hurt ? '#ffffff' : '#ffcc33';
  const HEAD = hurt ? '#ffffff' : '#ffe27a';
  px(g, 16, 60, 32, 2, 'rgba(0,0,0,0.35)');

  // 1) 소용돌이/무한(∞) 에너지 날개 오라 — 좌우 두 개의 큰 점선 고리
  const auraCols = ['rgba(154,106,255,0.85)', 'rgba(90,216,255,0.8)'];
  for (let loop = 0; loop < 2; loop++) {
    const acx = loop === 0 ? 17 : 47;
    const acy = 33;
    const arx = 14, ary = 22;
    const rot = t * 1.3 * (loop ? -1 : 1);
    for (let k = 0; k < 30; k++) {
      if (k % 3 === 0) continue;
      const a = rot + (k / 30) * Math.PI * 2;
      const x = Math.round(acx + Math.cos(a) * arx);
      const y = Math.round(acy + Math.sin(a) * ary);
      px(g, x, y, 2, 2, auraCols[loop]);
    }
  }

  // 2) 아래쪽 둥근 벌 날개 4장 (좌 2, 우 2)
  const wings = [
    { cx: 16, cy: 42, rx: 7.6, ry: 4.4 },
    { cx: 17, cy: 50, rx: 8.2, ry: 4.4 },
    { cx: 48, cy: 42, rx: 7.6, ry: 4.4 },
    { cx: 47, cy: 50, rx: 8.2, ry: 4.4 },
  ];
  for (let i = 0; i < wings.length; i++) {
    const w = wings[i];
    const dy = Math.round(Math.sin(t * 22 + i * 0.8) * 1.2);
    ellipse(g, w.cx, w.cy + dy, w.rx + 1.2, w.ry + 1.2, '#8f88d8');
    ellipse(g, w.cx, w.cy + dy, w.rx, w.ry, hurt ? '#ffffff' : 'rgba(230,240,255,0.85)');
    ellipse(g, w.cx - 1, w.cy + dy - 1, Math.max(1, w.rx - 3), Math.max(1, w.ry - 2), 'rgba(255,255,255,0.9)');
  }

  // 3) 좌우 대칭 관절 다리 6개 (왼 3, 오 3)
  const legsL = [
    [[22, 36], [14, 32], [11, 38]],
    [[21, 43], [12, 41], [9, 47]],
    [[23, 50], [16, 52], [13, 58]],
  ];
  const wig = Math.round(Math.sin(t * 6) * 1);
  for (const side of [0, 1]) {
    for (let i = 0; i < 3; i++) {
      const pts = legsL[i].map(([x, y]) => [side === 0 ? x : 64 - x, y + (i === 1 ? wig : 0)]);
      tline(g, pts[0][0], pts[0][1], pts[1][0], pts[1][1], 2, D);
      tline(g, pts[1][0], pts[1][1], pts[2][0], pts[2][1], 2, D);
      px(g, pts[1][0] - 1, pts[1][1] - 1, 2, 2, HI);
    }
  }

  // 4) 거대한 검은 쌍뿔 / V자 블레이드 (머리 양옆에서 위·바깥으로)
  const horn = (bx, by, tx, ty) => {
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const x = bx + (tx - bx) * k;
      const y = by + (ty - by) * k;
      const th = Math.max(1, Math.round(6 * (1 - k) + 1));
      px(g, Math.round(x - th / 2), Math.round(y - th / 2), th, th, hurt ? '#ffffff' : D);
      if (!hurt && th > 2) px(g, Math.round(x - th / 2) + 1, Math.round(y - th / 2) + 1, Math.max(1, th - 2), 1, HI);
    }
  };
  horn(25, 22, 5, 2);
  horn(39, 22, 59, 2);

  // 5) 쌍뿔 뒤로 보이는 작은 왕관 뾰족이 + 작은 방울 더듬이 2개
  for (const [sx, sy] of [[28, 9], [32, 7], [36, 9]]) {
    for (let y = sy; y <= 14; y++) {
      const k = (y - sy) / Math.max(1, 14 - sy);
      const half = Math.max(0, Math.round(k * 2.0));
      px(g, sx - half, y, half * 2 + 1, 1, D);
      if (y > sy) px(g, sx - half + 1, y, Math.max(1, half * 2 - 1), 1, '#ffd24a');
    }
  }
  tline(g, 21, 14, 18, 8, 1, D);
  ellipse(g, 17, 6, 3.4, 3.4, D); ellipse(g, 17, 6, 2.3, 2.3, '#ffe14a'); px(g, 16, 5, 1, 1, '#fffbe6');
  tline(g, 43, 14, 46, 8, 1, D);
  ellipse(g, 47, 6, 3.4, 3.4, D); ellipse(g, 47, 6, 2.3, 2.3, '#ffe14a'); px(g, 46, 5, 1, 1, '#fffbe6');

  // 6) 몸통 아래로 수직으로 내려오는 거대하고 날카로운 검은 원뿔형 독침
  for (let y = 51; y <= 63; y++) {
    const k = (y - 51) / 12;
    const half = Math.round(6 * (1 - k));
    px(g, 32 - half, y, half * 2, 1, hurt ? '#ffffff' : D);
    if (half > 2 && !hurt) px(g, 32 - Math.max(1, half - 2), y, 1, 1, HI);
  }

  // 7) 줄무늬가 있는 둥근 타원 몸통 (위에서 아래로 이어지는 배)
  ellipse(g, 32, 42, 10.8, 11.6, D);
  ellipse(g, 32, 42, 9.4, 10.2, BODY);
  if (!hurt) {
    hstripe(g, 32, 42, 9.4, 10.2, 37, 2, D);
    hstripe(g, 32, 42, 9.4, 10.2, 44, 2, D);
  }

  // 8) 머리 (둥근 얼굴)
  ellipse(g, 32, 23, 10.8, 10.8, D);
  ellipse(g, 32, 23, 9.5, 9.5, HEAD);

  if (!hurt) {
    // 9) 이마 중앙의 어두운 아래향 다이아몬드/화살 문양
    for (let y = 14; y <= 20; y++) {
      const half = y <= 16 ? Math.round((y - 14) * 1.5) : Math.max(0, Math.round(3 * (1 - (y - 16) / 4)));
      px(g, 32 - half, y, half * 2 + 1, 1, D);
    }
    px(g, 31, 16, 2, 2, HI);

    // 10) 눈/눈썹 2획 (\ /) + 입 2획 (대칭 V) — 모두 좌우 대칭 45도 직선, 가운데 여백
    tline(g, 25, 20, 29, 24, 2, D);
    tline(g, 39, 20, 35, 24, 2, D);
    tline(g, 26, 26, 32, 32, 2, D);
    tline(g, 38, 26, 32, 32, 2, D);
  } else {
    tline(g, 25, 20, 29, 24, 2, '#c88a1e'); tline(g, 39, 20, 35, 24, 2, '#c88a1e');
    tline(g, 26, 26, 32, 32, 2, '#c88a1e'); tline(g, 38, 26, 32, 32, 2, '#c88a1e');
  }
}

// ── ?v=4 신규 일반 몬스터 8종 (48×48 오프스크린) ───────────────
// ⑤ 수정 달팽이 — 반짝이는 결정 껍데기 + 촉촉한 몸통 + 긴 더듬이 눈
function drawCrystalSnail(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const BODY = hurt ? '#ffffff' : '#9fd8c8';
  const shimmer = Math.sin(t * 5) > 0.4;
  px(g, 8, 43, 32, 2, 'rgba(0,0,0,0.35)');
  // 몸통
  ellipse(g, 22, 36, 17, 6.5, BODY);
  if (!hurt) ellipse(g, 22, 38, 13, 3, '#d6f2e8');
  // 더듬이 2개 + 눈
  px(g, 8, 24, 2, 12, hurt ? '#fff' : '#9fd8c8');
  px(g, 14, 26, 2, 10, hurt ? '#fff' : '#9fd8c8');
  px(g, 7, 22, 4, 4, hurt ? '#fff' : '#7fc8b8');
  px(g, 13, 24, 4, 4, hurt ? '#fff' : '#7fc8b8');
  if (!hurt) {
    if (happy) { happyEye(g, 7, 21, '#123a3a'); happyEye(g, 13, 23, '#123a3a'); }
    else if (blink) { px(g, 8, 23, 2, 1, '#123a3a'); px(g, 14, 25, 2, 1, '#123a3a'); }
    else { px(g, 8, 22, 2, 2, '#fff'); px(g, 8, 23, 1, 1, '#123a3a'); px(g, 14, 24, 2, 2, '#fff'); px(g, 14, 25, 1, 1, '#123a3a'); }
    if (talk) px(g, 6, 35, 4, 3, '#145050'); else px(g, 6, 36, 4, 1, '#145050');
  }
  // 결정 껍데기
  ellipse(g, 30, 25, 12, 11, '#1a2a4a');
  if (!hurt) {
    ellipse(g, 30, 25, 10.5, 9.5, '#5a8af0');
    ellipse(g, 29, 24, 7.5, 7, '#7fb0ff');
    ellipse(g, 28, 22, 4.2, 3.6, '#b8e6ff');
    px(g, 22, 18, 2, 6, '#c9a0ff'); px(g, 33, 15, 2, 8, '#e6fbff'); px(g, 37, 24, 3, 2, '#c9a0ff');
    px(g, 24, 30, 6, 2, '#e6fbff'); px(g, 31, 31, 4, 2, '#c9a0ff'); px(g, 28, 26, 2, 2, '#ffffff');
    if (shimmer) { px(g, 40, 13, 2, 2, '#ffffff'); px(g, 43, 16, 1, 1, '#e6fbff'); px(g, 18, 12, 2, 2, '#e6fbff'); }
  }
}

// ⑥ 버섯 도깨비 — 보라빛 반점 갓 + 장난꾸러기 얼굴 + 톡톡 튀는 포자
function drawMushroomGoblin(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const bob = Math.round(Math.sin(t * 4) * 1);
  px(g, 12, 43, 24, 2, 'rgba(0,0,0,0.35)');
  const CAP = hurt ? '#ffffff' : '#c2549a';
  const CAP_D = hurt ? '#ffffff' : '#3a1230';
  if (!hurt) { px(g, 16, 39, 5, 4, '#7a4a2a'); px(g, 27, 39, 5, 4, '#7a4a2a'); }
  // 몸통(갓 자루)
  ellipse(g, 24, 33, 10, 8, hurt ? '#ffffff' : '#f0dcc0');
  if (!hurt) ellipse(g, 24, 34, 6, 4, '#ffeee0');
  // 갓
  ellipse(g, 24, 20 + bob, 16, 10, CAP_D);
  ellipse(g, 24, 20 + bob, 14.5, 8.5, CAP);
  if (!hurt) {
    ellipse(g, 17, 16 + bob, 3.2, 2.4, '#ffd8f0'); ellipse(g, 28, 14 + bob, 3.6, 2.6, '#ffd8f0');
    ellipse(g, 33, 20 + bob, 2.8, 2.2, '#ffd8f0'); ellipse(g, 15, 22 + bob, 2.4, 1.8, '#ffd8f0');
    px(g, 14, 26 + bob, 20, 1, '#8a2a6a');
    px(g, 9, 30, 4, 7, '#c2549a'); px(g, 35, 30, 4, 7, '#c2549a');
    if (happy) { happyEye(g, 17, 30, '#3a1424'); happyEye(g, 26, 30, '#3a1424'); }
    else if (blink) { px(g, 17, 31, 4, 1, '#3a1424'); px(g, 26, 31, 4, 1, '#3a1424'); }
    else {
      px(g, 17, 29, 4, 4, '#fff'); px(g, 26, 29, 4, 4, '#fff');
      px(g, 18, 30, 2, 2, '#3a1424'); px(g, 27, 30, 2, 2, '#3a1424');
      px(g, 16, 27, 5, 1, '#7a2a5a'); px(g, 26, 27, 5, 1, '#7a2a5a');
    }
    if (talk) { px(g, 21, 34, 6, 3, '#3a1424'); px(g, 22, 34, 2, 1, '#fff'); }
    else px(g, 21, 36, 6, 1, '#3a1424');
    if (talk || Math.sin(t * 9) > 0.5) {
      const k = Math.floor(t * 6) % 3;
      px(g, 8 + k * 2, 22 - k, 2, 2, '#d8a0ff'); px(g, 37 - k, 24 - k, 2, 2, '#d8a0ff');
      px(g, 12 + k, 12 + k, 2, 2, '#b06aff');
    }
  }
}

// ⑦ 바위 골렘 꼬마 — 묵직한 바위 몸 + 이끼 어깨 + 호박색 눈 + 돌주먹
function drawRockGolem(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 8, 43, 32, 2, 'rgba(0,0,0,0.38)');
  const ST = hurt ? '#ffffff' : '#8f8270';
  const ST_L = hurt ? '#ffffff' : '#b3a48c';
  const ST_D = hurt ? '#ffffff' : '#5e5444';
  px(g, 15, 38, 7, 5, ST_D); px(g, 26, 38, 7, 5, ST_D);
  ellipse(g, 10, 32, 5.5, 6.5, ST_D); ellipse(g, 10, 32, 4.2, 5, ST);
  ellipse(g, 38, 32, 5.5, 6.5, ST_D); ellipse(g, 38, 32, 4.2, 5, ST);
  ellipse(g, 24, 31, 12, 11, ST_D);
  ellipse(g, 24, 31, 10.5, 9.5, ST);
  if (!hurt) {
    ellipse(g, 21, 28, 4, 3, ST_L);
    px(g, 28, 33, 4, 1, ST_D); px(g, 29, 34, 2, 2, ST_D);
    ellipse(g, 24, 20, 12, 4.5, '#3f7a3a');
    ellipse(g, 23, 19, 9, 3, '#5aa35a');
    px(g, 17, 19, 3, 2, '#7fd67a'); px(g, 29, 18, 2, 2, '#7fd67a');
    px(g, 16, 13, 16, 12, ST_D); px(g, 17, 14, 14, 10, ST);
    px(g, 18, 14, 5, 2, ST_L);
    if (happy) { px(g, 19, 19, 4, 2, '#ffe14a'); px(g, 25, 19, 4, 2, '#ffe14a'); }
    else if (blink) { px(g, 19, 20, 4, 1, '#ffb020'); px(g, 25, 20, 4, 1, '#ffb020'); }
    else { px(g, 19, 18, 4, 3, '#ffd24a'); px(g, 25, 18, 4, 3, '#ffd24a'); px(g, 20, 19, 2, 1, '#fff7c0'); px(g, 26, 19, 2, 1, '#fff7c0'); }
    if (talk) px(g, 21, 23, 6, 2, '#2a2014'); else px(g, 22, 24, 4, 1, '#2a2014');
    const k = Math.floor(t * 4) % 2;
    px(g, 6, 40 + k, 2, 2, ST_L); px(g, 40, 41 - k, 2, 2, ST_L);
  }
}

// ⑧ 별빛 슬라임 — 말랑 보랏빛 몸속을 도는 별들 + 통통 얼굴
function drawStarSlime(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const sq = Math.sin(t * 5) * 1.2;
  px(g, 10, 43, 28, 2, 'rgba(0,0,0,0.32)');
  const C1 = hurt ? '#ffffff' : '#8a5ae0';
  const C2 = hurt ? '#ffffff' : '#c9a0ff';
  ellipse(g, 24, 34 + sq * 0.4, 15 + sq * 0.6, 10 - sq * 0.4, '#2a1a5a');
  ellipse(g, 24, 34 + sq * 0.4, 13.5 + sq * 0.6, 8.8 - sq * 0.4, C1);
  if (!hurt) {
    ellipse(g, 24, 36 + sq * 0.4, 10, 5.5, C2);
    ellipse(g, 18, 29 + sq * 0.4, 4, 2.6, 'rgba(255,255,255,0.55)');
    const s1 = Math.floor(t * 3) % 4;
    for (let i = 0; i < 4; i++) {
      const a = t * 1.2 + i * Math.PI / 2;
      const sx = 24 + Math.cos(a) * 8, sy = 34 + Math.sin(a) * 4 + sq * 0.4;
      px(g, Math.round(sx) - 1, Math.round(sy) - 3, 2, 6, '#fff7b0'); px(g, Math.round(sx) - 3, Math.round(sy) - 1, 6, 2, '#fff7b0');
      px(g, Math.round(sx) - 1, Math.round(sy) - 1, 2, 2, i % 2 === s1 % 2 ? '#ffe14a' : '#ffffff');
    }
    if (happy) { happyEye(g, 18, 31, '#24124a'); happyEye(g, 26, 31, '#24124a'); }
    else if (blink) { px(g, 18, 33, 5, 1, '#24124a'); px(g, 26, 33, 5, 1, '#24124a'); }
    else { px(g, 18, 31, 4, 5, '#24124a'); px(g, 27, 31, 4, 5, '#24124a'); px(g, 19, 32, 2, 2, '#fff'); px(g, 28, 32, 2, 2, '#fff'); }
    if (talk) { ellipse(g, 24, 38 + sq * 0.4, 3, 2.2, '#24124a'); } else { px(g, 22, 38 + sq * 0.4, 4, 1, '#24124a'); }
    px(g, 38, 22, 2, 2, '#fff7b0'); px(g, 9, 24, 1, 1, '#ffe14a');
  }
}

// ⑨ 유령 등불 — 금등불 틀 안에서 반짝이는 푸른 불꽃 유령
function drawGhostLantern(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const bob = Math.round(Math.sin(t * 3) * 1.5);
  px(g, 17, 43, 14, 2, 'rgba(0,0,0,0.3)');
  px(g, 22, 7 + bob, 4, 2, '#c9a03a'); px(g, 20, 9 + bob, 2, 2, '#c9a03a'); px(g, 26, 9 + bob, 2, 2, '#c9a03a');
  px(g, 16, 12 + bob, 16, 3, '#3a3a6a'); px(g, 15, 15 + bob, 18, 22, '#26264a'); px(g, 14, 36 + bob, 20, 3, '#3a3a6a');
  const c1 = hurt ? '#ffffff' : '#57b8ff';
  const c2 = hurt ? '#ffffff' : '#c8f0ff';
  ellipse(g, 24, 26 + bob, 7, 8, c1);
  if (!hurt) {
    ellipse(g, 24, 27 + bob, 4.5, 5, c2);
    px(g, 23, 13 + bob, 2, 6, c1); px(g, 22, 11 + bob, 2, 3, c2);
    px(g, 19, 19 + bob, 2, 2, c1); px(g, 27, 18 + bob, 2, 2, c1);
    if (happy) { happyEye(g, 20, 24 + bob, '#0c2a4a'); happyEye(g, 26, 24 + bob, '#0c2a4a'); }
    else if (blink) { px(g, 21, 25 + bob, 2, 1, '#0c2a4a'); px(g, 27, 25 + bob, 2, 1, '#0c2a4a'); }
    else { px(g, 20, 24 + bob, 2, 3, '#0c2a4a'); px(g, 26, 24 + bob, 2, 3, '#0c2a4a'); px(g, 20, 24 + bob, 1, 1, '#fff'); }
    if (talk) px(g, 22, 29 + bob, 4, 3, '#0c2a4a'); else px(g, 23, 30 + bob, 2, 1, '#0c2a4a');
    const k = Math.floor(t * 5) % 3;
    px(g, 8 + k, 20 + bob + k, 2, 2, '#8fd8ff'); px(g, 37 - k, 30 + bob - k, 2, 2, '#8fd8ff');
    px(g, 12, 34 + bob - k, 1, 1, '#c8f0ff');
  }
}

// ⑩ 번개 박쥐 — 번쩍이는 지그재그 날개 + 노란 눈 + 스파크
function drawThunderBat(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  const flap = Math.round(Math.sin(t * 16) * 3);
  px(g, 14, 43, 20, 2, 'rgba(0,0,0,0.32)');
  const W = hurt ? '#ffffff' : '#7a5ad8';
  const W_D = hurt ? '#ffffff' : '#3a2a7a';
  if (!hurt) {
    for (let i = 0; i < 5; i++) px(g, 12 - i * 2, 20 - flap + i * 3, 3, 4, W);
    px(g, 3, 16 - flap, 8, 3, '#ffe14a'); px(g, 1, 22 - flap, 6, 3, W);
    for (let i = 0; i < 5; i++) px(g, 33 + i * 2, 20 - flap + i * 3, 3, 4, W);
    px(g, 36, 22 - flap, 6, 3, W); px(g, 40, 16 - flap, 6, 3, '#ffe14a');
  }
  ellipse(g, 24, 29, 8.5, 9, W_D);
  ellipse(g, 24, 29, 7, 7.5, hurt ? '#ffffff' : '#5a3ab8');
  if (!hurt) {
    px(g, 17, 15, 3, 7, W_D); px(g, 18, 14, 2, 4, '#ffe14a'); px(g, 28, 15, 3, 7, W_D); px(g, 28, 14, 2, 4, '#ffe14a');
    if (happy) { happyEye(g, 19, 25, '#ffe14a'); happyEye(g, 25, 25, '#ffe14a'); }
    else if (blink) { px(g, 19, 27, 4, 1, '#ffe14a'); px(g, 25, 27, 4, 1, '#ffe14a'); }
    else { px(g, 19, 25, 4, 4, '#ffe14a'); px(g, 25, 25, 4, 4, '#ffe14a'); px(g, 20, 26, 2, 2, '#2a145a'); px(g, 26, 26, 2, 2, '#2a145a'); px(g, 18, 23, 5, 1, '#2a145a'); px(g, 25, 23, 5, 1, '#2a145a'); }
    if (talk) { px(g, 21, 32, 6, 3, '#1a0a3a'); px(g, 22, 32, 1, 2, '#ffffff'); px(g, 25, 32, 1, 2, '#ffffff'); }
    else { px(g, 22, 33, 4, 1, '#1a0a3a'); }
    px(g, 21, 37, 2, 4, W_D); px(g, 25, 37, 2, 4, W_D);
    const k = Math.floor(t * 10) % 3;
    px(g, 6 + k * 3, 34 - k, 2, 2, '#ffe14a'); px(g, 40 - k * 2, 33 - k, 2, 2, '#fff8c0'); px(g, 24, 10 + (k % 2), 1, 2, '#ffe14a');
  }
}

// ⑪ 바람 여우 — 회오리 꼬리 + 하늘빛 털 + 바람결
function drawWindFox(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 10, 43, 28, 2, 'rgba(0,0,0,0.32)');
  const C = hurt ? '#ffffff' : '#e8f6ff';
  const C2 = hurt ? '#ffffff' : '#7fd6e8';
  const D = hurt ? '#ffffff' : '#2a5a7a';
  if (!hurt) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 1.7 + t * 2.2;
      const r = 4 + i * 0.9;
      px(g, Math.round(8 + Math.cos(a) * r * 0.9), Math.round(31 + Math.sin(a) * r * 0.8), 3, 3, i % 3 === 0 ? '#e0fbff' : C2);
    }
    px(g, 2, 24, 3, 3, '#bfeaff');
    px(g, 19, 37, 3, 6, '#5ab6d0'); px(g, 26, 37, 3, 6, '#5ab6d0'); px(g, 31, 36, 3, 5, '#5ab6d0');
  }
  ellipse(g, 24, 32, 10, 7, D);
  ellipse(g, 24, 32, 8.5, 5.5, C);
  if (!hurt) ellipse(g, 27, 30, 4, 3, C2);
  ellipse(g, 33, 23, 7, 6.5, D);
  ellipse(g, 33, 23, 5.8, 5.2, C);
  if (!hurt) {
    px(g, 27, 14, 4, 6, C2); px(g, 34, 13, 4, 6, C2); px(g, 28, 15, 2, 3, '#ffd8e8'); px(g, 35, 14, 2, 3, '#ffd8e8');
    if (happy) { happyEye(g, 30, 22, '#16344a'); happyEye(g, 35, 22, '#16344a'); }
    else if (blink) { px(g, 31, 23, 3, 1, '#16344a'); px(g, 36, 23, 3, 1, '#16344a'); }
    else { px(g, 31, 21, 2, 3, '#16344a'); px(g, 36, 21, 2, 3, '#16344a'); }
    px(g, 39, 24, 2, 2, '#16344a');
    if (talk) px(g, 36, 27, 4, 3, '#16344a'); else px(g, 36, 27, 4, 1, '#16344a');
    const k = Math.floor(t * 5) % 3;
    px(g, 42 - k, 16 + k, 4, 1, '#9fe8ff'); px(g, 40, 36 - k, 5, 1, '#bfeaff');
  }
}

// ⑫ 황금 기사 인형 — 황금 투구·갑옷·방패·창 + 붉은 벼슬 + 푸른 눈
function drawGoldKnight(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 10, 43, 28, 2, 'rgba(0,0,0,0.36)');
  const G = hurt ? '#ffffff' : '#e8b83a';
  const GL = hurt ? '#ffffff' : '#ffd86a';
  const GD = hurt ? '#ffffff' : '#8a6418';
  px(g, 17, 37, 6, 6, GD); px(g, 25, 37, 6, 6, GD);
  px(g, 18, 38, 4, 4, G); px(g, 26, 38, 4, 4, G);
  // 창
  px(g, 38, 8, 2, 34, hurt ? '#fff' : '#c9b48a');
  px(g, 37, 5, 4, 5, hurt ? '#fff' : '#e8e4ff'); px(g, 38, 3, 2, 3, hurt ? '#fff' : '#ffffff');
  // 몸통 갑옷
  ellipse(g, 24, 31, 9.5, 9, GD);
  ellipse(g, 24, 31, 8, 7.5, G);
  if (!hurt) {
    px(g, 23, 27, 3, 3, '#7fe3ff'); px(g, 22, 36, 5, 1, GL);
    px(g, 16, 19, 5, 6, GD); px(g, 28, 19, 5, 6, GD);
    px(g, 17, 20, 3, 4, GL); px(g, 29, 20, 3, 4, GL);
  }
  // 방패 (왼쪽)
  px(g, 7, 25, 10, 15, hurt ? '#fff' : '#3a2a10');
  px(g, 8, 26, 8, 13, GD);
  if (!hurt) { px(g, 9, 27, 6, 2, '#ffd24a'); px(g, 11, 27, 2, 11, '#ffd24a'); px(g, 9, 33, 6, 2, '#ffd24a'); }
  // 투구
  ellipse(g, 24, 20, 8, 8, GD);
  ellipse(g, 24, 20, 6.8, 6.8, hurt ? '#ffffff' : '#ffd24a');
  if (!hurt) {
    px(g, 23, 8, 2, 7, '#e8503a'); px(g, 22, 9, 4, 3, '#ff6a5a');
    px(g, 18, 20, 12, 4, '#2a2010');
    if (happy) { happyEye(g, 19, 20, '#7fe3ff'); happyEye(g, 26, 20, '#7fe3ff'); }
    else if (blink) { px(g, 20, 22, 3, 1, '#7fe3ff'); px(g, 26, 22, 3, 1, '#7fe3ff'); }
    else { px(g, 20, 21, 3, 2, '#7fe3ff'); px(g, 26, 21, 3, 2, '#7fe3ff'); px(g, 20, 21, 1, 1, '#fff'); px(g, 26, 21, 1, 1, '#fff'); }
    if (talk) px(g, 22, 24, 5, 2, '#7fe3ff'); else px(g, 21, 25, 7, 1, '#8a6418');
    const k = Math.floor(t * 4) % 3;
    px(g, 36 - k, 12 + k, 2, 2, '#fff7c0'); px(g, 13 + k, 15 - k, 1, 1, '#fff7c0');
  }
}

const ENEMY_DRAW = {
  fish: drawFish, frog: drawFrog, fly: drawFly, icegoblin: drawIceGoblin, firegoblin: drawFireGoblin,
  crystal_snail: drawCrystalSnail, mushroom_goblin: drawMushroomGoblin, rock_golem: drawRockGolem, star_slime: drawStarSlime,
  ghost_lantern: drawGhostLantern, thunder_bat: drawThunderBat, wind_fox: drawWindFox, gold_knight: drawGoldKnight,
  defender: drawDefender, bee_final: drawBeeFinal, user: drawUser,
  queen_bee: drawQueenBee, bee_god: drawBeeGod, infinity_bee: drawInfinityBee,
};

// 도전 단계 보스는 더 큰 도트 캔버스(56·64)로 그려 디테일을 살린다.
export const SPRITE_SIZE = { queen_bee: 56, bee_god: 56, infinity_bee: 64 };
// 등록된 전투 스프라이트 id 목록 (테스트에서 신규 몬스터 스프라이트 등록 여부 검증)
export const ENEMY_SPRITE_IDS = Object.keys(ENEMY_DRAW);

let _off = null, _offCtx = null;

export function drawEnemySprite(ctx, spriteId, cx, cy, scale, st) {
  if (typeof document === 'undefined') return;
  const S = SPRITE_SIZE[spriteId] || 48;
  if (!_off) {
    _off = document.createElement('canvas');
    _off.width = 48; _off.height = 48;
    _offCtx = _off.getContext('2d');
  }
  if (_off.width !== S) { _off.width = S; _off.height = S; }
  _offCtx.clearRect(0, 0, S, S);
  const fn = ENEMY_DRAW[spriteId] || drawFish;
  fn(_offCtx, st);
  const w = S * scale;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(_off, Math.round(cx - w / 2), Math.round(cy - w / 2), w, w);
  ctx.imageSmoothingEnabled = prev;
}

// ── 오버월드 캐릭터 (1가상px = 1도트) ─────────────────────────
// 플레이어가 고르는 자기 캐릭터 5종 — 언더테일 주인공(Frisk)처럼 머리가 둥글고 머리카락·눈·옷·팔·다리가
// 또렷한 귀여운 도트 아이. 5종마다 머리/모자/망토/후드/고글/조끼/스웨터와 색이 한눈에 다르다.
const CHARS = {
  // 1) 노란 니트 아이 — 기본(균형형): 노란 니트 모자(퐁퐁) + 노란 스웨터 + 갈색 머리
  knit:    { hero: true, body: '#ffd13b', stripe: '#d99a1c', skin: '#ffe2c4', hair: '#6b3f1e', wing: false, legs: '#6b4a1e', beanie: '#ffcf3a', knitRib: true },
  // 2) 용기 기사 — 공격형: 은빛 투구 + 붉은 깃털 + 붉은 망토 + 은빛 갑옷(붉은 문장)
  knight:  { hero: true, body: '#c6cedb', stripe: '#8a93a3', skin: '#ffe2c4', hair: '#8a5a2b', wing: false, legs: '#4a4f5c', cape: '#d83a2a', helmetSilver: true, armor: '#e8503a' },
  // 3) 하늘 마법사 — 민첩형: 파란 뾰족 모자(별 장식) + 파란 망토 + 금색 띠 로브
  mage:    { hero: true, body: '#3a6ad8', stripe: '#ffe14a', skin: '#ffe2c4', hair: '#2a2a4a', wing: false, legs: '#2a3f8a', cape: '#2a4fae', wizHat: true },
  // 4) 숲속 궁수 — 생존형: 초록 후드 + 초록 스카프 + 초록 튜닉 + 등에 든 화살통
  archer:  { hero: true, body: '#3f9a4a', stripe: '#2a6a33', skin: '#ffe2c4', hair: '#7a4a1e', wing: false, legs: '#5a3f1e', scarf: '#7ae07a', hoodGreen: true, quiver: true },
  // 5) 별빛 탐험가 — 탱커형: 보라 고글 모자 + 보라 조끼(별 장식) + 남보라 바지
  star:    { hero: true, body: '#7a4ad8', stripe: '#4a2a9a', skin: '#ffe2c4', hair: '#3a2a4a', wing: false, legs: '#3a2a5a', goggles: true, vest: true },
  player:  { hero: true, body: '#ffd13b', stripe: '#d99a1c', skin: '#ffe2c4', hair: '#6b3f1e', wing: false, legs: '#6b4a1e', beanie: '#ffcf3a', knitRib: true }, // 호환용 (knit 별칭)
  arom: { body: '#7ac74f', stripe: '#2f6b2a', skin: '#ffe2c4', hair: '#ff86b4', wing: true, legs: '#2f6b2a', petals: true },
  jangdol: { body: '#8a5a2b', stripe: '#5f3c1a', skin: '#f0c48a', hair: '#2f8a4a', wing: false, legs: '#3a2410', round: true },
  monggeul: { body: '#f29bb5', stripe: '#d97a99', skin: '#ffe2c4', hair: '#c9c3d9', wing: true, legs: '#8a5a70', towel: true },
  kongi: { body: '#ffd94a', stripe: '#2a1b0c', skin: '#ffe2c4', hair: '#3a2a14', wing: true, legs: '#2a1b0c', scarf: '#4d9be6' },
  wing: { body: '#6f5bd6', stripe: '#4a3aa0', skin: '#ffe2c4', hair: '#9a6ad6', wing: 'butterfly', legs: '#3a2a66', glasses: true },
  guard: { body: '#3d3f78', stripe: '#262850', skin: '#e8c49a', hair: '#4b52a8', wing: false, legs: '#1d1b2c', helmet: true },
  queen: { body: '#ffd24a', stripe: '#c88a1e', skin: '#ffe9c4', hair: '#6a3c12', wing: 'queen', legs: '#8e1f2b', crown: true, cape: true },
};

export const NPC_SCALE = { kongi: 0.82, queen: 1.45, jangdol: 1.12 };

// ── 오버월드 NPC 6종 — 사람 모양 대신 저마다 개성 있는 픽셀아트 몬스터 ──────
// (지우 님 요청: "NPC들도 다 몬스터로 해줘") — 꽃 정령 · 뿔 달린 석조 거북 상인 · 물방울/구름 정령 ·
// 외눈 도깨비 꼬마 · 깃털 부엉이 기록자 · 사슴벌레 길잡이. 이름·대사·상점·회복·충돌은 그대로.

// 1) 꽃지기 아롬 — 꽃과 잎사귀 정령 (분홍 꽃잎 머리 + 노란 꽃술 얼굴 + 초록 잎 몸통)
function drawNpcArom(g, px0, py0, dir, t) {
  const OL = '#1d2a12';
  const bob = Math.round(Math.sin(t * 2.2) * 0.6);
  const sway = Math.round(Math.sin(t * 2.2) * 1.2);
  ellipse(g, px0, py0, 8, 1.8, 'rgba(0,0,0,0.30)');
  // 뿌리 발 2개
  px(g, px0 - 5, py0 - 3, 4, 3, OL); px(g, px0 - 4, py0 - 2, 2, 2, '#7a5630');
  px(g, px0 + 1, py0 - 3, 4, 3, OL); px(g, px0 + 2, py0 - 2, 2, 2, '#7a5630');
  // 잎사귀 몸통 + 잎맥 무늬
  ellipse(g, px0, py0 - 8 + bob, 6.6, 5.6, OL);
  ellipse(g, px0, py0 - 8 + bob, 5.5, 4.5, '#54b944');
  px(g, px0, py0 - 11 + bob, 1, 7, '#2f7a2a');
  px(g, px0 - 4, py0 - 9 + bob, 2, 1, '#3d9a34'); px(g, px0 + 3, py0 - 9 + bob, 2, 1, '#3d9a34');
  px(g, px0 - 4, py0 - 7 + bob, 2, 1, '#3d9a34'); px(g, px0 + 3, py0 - 7 + bob, 2, 1, '#3d9a34');
  // 잎사귀 팔 2개 (살랑살랑)
  ellipse(g, px0 - 9, py0 - 8 + bob + sway, 2.8, 2.0, OL); ellipse(g, px0 - 9, py0 - 8 + bob + sway, 1.9, 1.1, '#6fd65a');
  ellipse(g, px0 + 9, py0 - 8 + bob - sway, 2.8, 2.0, OL); ellipse(g, px0 + 9, py0 - 8 + bob - sway, 1.9, 1.1, '#6fd65a');
  // 꽃 머리: 분홍 꽃잎 7장
  const hx = px0, hy = py0 - 16 + bob;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 7;
    const fx = hx + Math.round(Math.cos(a) * 5.6), fy = hy + Math.round(Math.sin(a) * 5.0);
    ellipse(g, fx, fy, 3.8, 3.8, OL);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 7;
    const fx = hx + Math.round(Math.cos(a) * 5.6), fy = hy + Math.round(Math.sin(a) * 5.0);
    ellipse(g, fx, fy, 2.9, 2.9, i % 2 ? '#ff86b4' : '#ffb0cf');
  }
  // 노란 꽃술 얼굴
  ellipse(g, hx, hy, 5.4, 5.0, OL);
  ellipse(g, hx, hy, 4.4, 4.0, '#ffe27a');
  if (dir !== 'up') {
    const ox = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const ey = hy - 1;
    if ((t % 3.4) < 0.12) { px(g, hx - 3 + ox, ey + 1, 2, 1, OL); px(g, hx + 2 + ox, ey + 1, 2, 1, OL); }
    else {
      px(g, hx - 3 + ox, ey, 2, 2, OL); px(g, hx + 2 + ox, ey, 2, 2, OL);
      px(g, hx - 3 + ox, ey, 1, 1, '#fff'); px(g, hx + 2 + ox, ey, 1, 1, '#fff');
    }
    px(g, hx - 1 + ox, ey + 3, 3, 1, '#b2543a');
    px(g, hx - 5 + ox, ey + 2, 2, 1, '#ff9fc0'); px(g, hx + 4 + ox, ey + 2, 2, 1, '#ff9fc0');
  }
  // 꼭대기 새싹 잎 2장
  px(g, hx, hy - 9, 1, 3, '#2f7a2a');
  ellipse(g, hx - 2, hy - 10, 2.4, 1.6, OL); ellipse(g, hx - 2, hy - 10, 1.6, 0.8, '#7ae06a');
  ellipse(g, hx + 2, hy - 10, 2.4, 1.6, OL); ellipse(g, hx + 2, hy - 10, 1.6, 0.8, '#7ae06a');
}

// 2) 잡화상 장돌 — 뿔 달린 석조 거북 상인 (단단한 돔 껍데기 + 금화 문양 + 크림색 뿔)
function drawNpcJangdol(g, px0, py0, dir, t) {
  const OL = '#1a1108';
  const bob = Math.round(Math.sin(t * 1.8) * 0.6);
  const side = dir === 'left' || dir === 'right';
  const sx = dir === 'right' ? 1 : -1;
  ellipse(g, px0, py0, 10, 2, 'rgba(0,0,0,0.30)');
  // 네 다리 (측면은 앞뒤 2개)
  const lxs = side ? [-sx * 5, sx * 5] : [-6, 6];
  for (const lx of lxs) {
    px(g, px0 + lx - 2, py0 - 4, 4, 4, OL);
    px(g, px0 + lx - 1, py0 - 3, 2, 2, '#8a5a2b');
  }
  if (side) { const tx = sx > 0 ? px0 - 10 : px0 + 8; px(g, tx, py0 - 4, 3, 2, OL); px(g, tx, py0 - 4, 2, 1, '#8a5a2b'); }
  if (dir === 'up') { px(g, px0 - 1, py0 - 3, 3, 3, OL); px(g, px0, py0 - 2, 1, 1, '#8a5a2b'); }
  // 단단한 돔 껍데기
  ellipse(g, px0, py0 - 9 + bob, 10.4, 8.6, OL);
  ellipse(g, px0, py0 - 9 + bob, 9.2, 7.4, '#8f5f2e');
  ellipse(g, px0 - 2, py0 - 12 + bob, 5.2, 2.8, '#ad753c');
  // 껍데기 판 무늬 (석조 거북)
  px(g, px0 - 1, py0 - 15 + bob, 2, 11, '#5f3c1a');
  px(g, px0 - 7, py0 - 10 + bob, 14, 1, '#5f3c1a');
  px(g, px0 - 6, py0 - 14 + bob, 1, 3, '#5f3c1a'); px(g, px0 + 5, py0 - 14 + bob, 1, 3, '#5f3c1a');
  px(g, px0 - 6, py0 - 8 + bob, 1, 2, '#5f3c1a'); px(g, px0 + 5, py0 - 8 + bob, 1, 2, '#5f3c1a');
  // 배 갑 띠
  px(g, px0 - 8, py0 - 4 + bob, 16, 3, OL); px(g, px0 - 7, py0 - 3 + bob, 14, 1, '#d9b078');
  // 상인 표식 — 껍데기 가운데 금화(동전) 문양
  ellipse(g, px0, py0 - 8 + bob, 3.2, 3.0, OL);
  ellipse(g, px0, py0 - 8 + bob, 2.2, 2.0, '#ffd24a');
  px(g, px0 - 1, py0 - 9 + bob, 2, 2, '#fff7c0');
  px(g, px0, py0 - 7 + bob, 1, 1, '#b5821a');
  // 머리 (앞쪽으로 쭉 내민 거북 머리)
  const hx = side ? px0 + sx * 6 : px0;
  const hy = py0 - 15 + bob;
  // 뿔 2개 (크림색, 머리 위)
  px(g, hx - 4, hy - 5, 2, 4, OL); px(g, hx - 4, hy - 4, 1, 2, '#ffe9c0');
  px(g, hx + 3, hy - 5, 2, 4, OL); px(g, hx + 3, hy - 4, 1, 2, '#ffe9c0');
  ellipse(g, hx, hy, 5.6, 5.0, OL);
  ellipse(g, hx, hy, 4.6, 4.0, '#c98f4a');
  px(g, hx - 2, hy - 2, 3, 2, '#e0b070'); // 이마 돌기
  if (dir !== 'up') {
    const ox = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
    if ((t % 3.6) < 0.12) { px(g, hx - 3 + ox, hy, 2, 1, OL); px(g, hx + 2 + ox, hy, 2, 1, OL); }
    else { px(g, hx - 3 + ox, hy - 1, 2, 2, OL); px(g, hx + 2 + ox, hy - 1, 2, 2, OL); px(g, hx - 2 + ox, hy - 1, 1, 1, '#fff'); px(g, hx + 2 + ox, hy - 1, 1, 1, '#fff'); }
    px(g, hx - 1 + ox, hy + 2, 3, 1, OL);
  }
}

// 3) 샘터지기 몽글 — 물방울·구름 정령 (뾰족한 물방울 몸 + 머리 위 구름 뭉게 + 동글 눈)
function drawNpcMonggeul(g, px0, py0, dir, t) {
  const OL = '#0f3a55';
  const BODY = '#63cdf2';
  const bob = Math.round(Math.sin(t * 2.6) * 1.0);
  const sid = Math.round(Math.sin(t * 2.6 + 1) * 1.2);
  ellipse(g, px0, py0, 9, 2, 'rgba(40,120,170,0.28)');
  // 발밑 잔물결
  ellipse(g, px0, py0 - 1, 6.5, 1.4, 'rgba(150,225,250,0.6)');
  const cy = py0 - 9 + bob;
  // 꼭대기 뾰족한 물방울 끝 (위로 갈수록 좁아지는 삼각형)
  for (let i = 0; i < 8; i++) {
    const yy = cy - 15 + i;
    const hw = Math.max(1, Math.round(0.5 + i * 0.95));
    px(g, px0 - hw, yy, hw * 2 + 1, 1, OL);
  }
  for (let i = 1; i < 8; i++) {
    const yy = cy - 15 + i;
    const hw = Math.max(0, Math.round(0.5 + i * 0.95) - 1);
    px(g, px0 - hw, yy, hw * 2 + 1, 1, BODY);
  }
  // 둥근 물방울 몸통
  ellipse(g, px0, cy, 8.4, 7.6, OL);
  ellipse(g, px0, cy, 7.4, 6.6, BODY);
  // 물빛 하이라이트 (왼쪽 위 반짝)
  px(g, px0 - 5, cy - 3, 2, 3, 'rgba(255,255,255,0.8)');
  px(g, px0 - 4, cy - 5, 1, 1, 'rgba(255,255,255,0.85)');
  px(g, px0 - 1, cy - 11, 1, 2, 'rgba(255,255,255,0.6)');
  // 옆구리 물방울 팔 2개
  ellipse(g, px0 - 9, cy + 2 + sid, 2.4, 2.8, OL); ellipse(g, px0 - 9, cy + 2 + sid, 1.6, 2.0, BODY);
  ellipse(g, px0 + 9, cy + 2 - sid, 2.4, 2.8, OL); ellipse(g, px0 + 9, cy + 2 - sid, 1.6, 2.0, BODY);
  // 얼굴
  if (dir !== 'up') {
    const ox = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
    for (const ex of [-3, 3]) {
      ellipse(g, px0 + ex + ox, cy - 1, 2.1, 2.6, OL);
      ellipse(g, px0 + ex + ox, cy - 1, 1.5, 2.0, '#ffffff');
      px(g, px0 + ex + ox - 1, cy - 1, 2, 2, '#12324a');
      px(g, px0 + ex + ox - 1, cy - 2, 1, 1, '#ffffff');
    }
    px(g, px0 - 1 + ox, cy + 2, 3, 1, '#1f5b7a');
    px(g, px0 - 2 + ox, cy + 1, 1, 1, '#1f5b7a'); px(g, px0 + 2 + ox, cy + 1, 1, 1, '#1f5b7a');
    px(g, px0 - 6 + ox, cy + 1, 2, 1, 'rgba(255,140,170,0.85)'); px(g, px0 + 5 + ox, cy + 1, 2, 1, 'rgba(255,140,170,0.85)');
  }
  // 머리 위 동동 떠 있는 구름 뭉게
  const ky = cy - 19;
  ellipse(g, px0 - 3 + sid, ky, 2.8, 2.4, 'rgba(230,248,255,0.9)');
  ellipse(g, px0 + sid, ky - 1, 3.4, 2.9, 'rgba(255,255,255,0.95)');
  ellipse(g, px0 + 4 + sid, ky, 2.6, 2.2, 'rgba(230,248,255,0.9)');
}

// 4) 꼬마 주민 콩이 — 외눈 도깨비 꼬마 (동그란 주황 몸 + 큰 외눈 하나 + 작은 뿔 + 파란 두건 띠)
function drawNpcKongi(g, px0, py0, dir, t) {
  const OL = '#2a1408';
  const hop = (Math.sin(t * 3.4) > 0.55) ? -1 : 0;
  ellipse(g, px0, py0, 8.5, 2, 'rgba(0,0,0,0.30)');
  const cy = py0 - 9 + hop;
  // 발 2개
  px(g, px0 - 5, py0 - 3, 4, 3, OL); px(g, px0 - 4, py0 - 2, 2, 2, '#d97a22');
  px(g, px0 + 1, py0 - 3, 4, 3, OL); px(g, px0 + 2, py0 - 2, 2, 2, '#d97a22');
  // 작은 뿔 2개 (크림색)
  px(g, px0 - 6, cy - 8, 2, 4, OL); px(g, px0 - 5, cy - 9, 2, 5, OL); px(g, px0 - 5, cy - 8, 1, 3, '#ffe9c0');
  px(g, px0 + 4, cy - 8, 2, 4, OL); px(g, px0 + 3, cy - 9, 2, 5, OL); px(g, px0 + 4, cy - 8, 1, 3, '#ffe9c0');
  // 동그란 도깨비 몸통
  ellipse(g, px0, cy, 8.4, 8.4, OL);
  ellipse(g, px0, cy, 7.4, 7.4, '#f2903a');
  ellipse(g, px0, cy + 3, 4.8, 3.0, '#ffc070');
  // 파란 두건 띠 + 매듭 꼬리
  px(g, px0 - 7, cy + 4, 14, 2, OL); px(g, px0 - 6, cy + 4, 12, 1, '#4d9be6');
  px(g, px0 + 6, cy + 4, 3, 4, OL); px(g, px0 + 6, cy + 5, 2, 2, '#4d9be6');
  // 옆구리 짧은 팔 2개
  const aw = Math.round(Math.sin(t * 6) * 1);
  ellipse(g, px0 - 9, cy + 1 + aw, 2.5, 2.0, OL); ellipse(g, px0 - 9, cy + 1 + aw, 1.7, 1.2, '#f2903a');
  ellipse(g, px0 + 9, cy + 1 - aw, 2.5, 2.0, OL); ellipse(g, px0 + 9, cy + 1 - aw, 1.7, 1.2, '#f2903a');
  // 얼굴
  if (dir === 'up') {
    // 뒷모습: 등에 돈다발 무늬
    px(g, px0 - 2, cy - 3, 4, 4, '#d97a22'); px(g, px0 - 1, cy - 2, 2, 2, '#ffc070');
  } else {
    const ox = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
    // 큰 외눈 하나
    ellipse(g, px0 + ox, cy - 3, 3.7, 3.7, OL);
    ellipse(g, px0 + ox, cy - 3, 2.9, 2.9, '#ffffff');
    const look = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    px(g, px0 + ox - 1 + look, cy - 4, 2, 3, '#1a1008');
    px(g, px0 + ox - 1 + look, cy - 4, 1, 1, '#ffffff');
    // 장난기 가득한 입 + 뾰족 이
    px(g, px0 + ox - 2, cy + 1, 5, 1, OL);
    px(g, px0 + ox - 1, cy + 2, 3, 1, '#7a2a1a');
    px(g, px0 + ox + 1, cy + 2, 1, 1, '#ffffff');
  }
}

// 5) 기록지기 나래 — 깃털 부엉이 기록자 (보랏빛 부엉이 + 금테 안경 + 깃털 귀뿔 + 두루마리)
function drawNpcWing(g, px0, py0, dir, t) {
  const OL = '#1b1238';
  const bob = Math.round(Math.sin(t * 2.4) * 0.6);
  const flap = Math.round(Math.sin(t * 2.4) * 1.2);
  ellipse(g, px0, py0, 9, 2, 'rgba(0,0,0,0.30)');
  // 발톱 2개
  px(g, px0 - 5, py0 - 3, 3, 3, OL); px(g, px0 - 4, py0 - 2, 1, 2, '#ffa63a');
  px(g, px0 + 2, py0 - 3, 3, 3, OL); px(g, px0 + 3, py0 - 2, 1, 2, '#ffa63a');
  // 꼬리 깃 (아래 뒤)
  px(g, px0 - 2, py0 - 5, 5, 4, OL); px(g, px0 - 1, py0 - 4, 3, 2, '#6f52c8');
  // 둥근 부엉이 몸통
  ellipse(g, px0, py0 - 10 + bob, 8.6, 9.2, OL);
  ellipse(g, px0, py0 - 10 + bob, 7.5, 8.1, '#8a6ad8');
  // 배 깃 (밝은 배 + 깃 무늬)
  ellipse(g, px0, py0 - 6 + bob, 4.8, 4.4, '#c9b6f5');
  px(g, px0 - 3, py0 - 7 + bob, 2, 1, '#8a6ad8'); px(g, px0 + 1, py0 - 7 + bob, 2, 1, '#8a6ad8');
  px(g, px0 - 2, py0 - 4 + bob, 4, 1, '#8a6ad8');
  // 날개 2개 (퍼덕)
  ellipse(g, px0 - 9, py0 - 9 + bob - flap, 2.8, 4.4, OL); ellipse(g, px0 - 9, py0 - 9 + bob - flap, 1.9, 3.4, '#6f52c8');
  ellipse(g, px0 + 9, py0 - 9 + bob + flap, 2.8, 4.4, OL); ellipse(g, px0 + 9, py0 - 9 + bob + flap, 1.9, 3.4, '#6f52c8');
  // 날개에 낀 깃펜 두루마리 (기록자 표식 — 오른쪽 날개 옆에 쥐고 있음)
  px(g, px0 + 10, py0 - 13 + bob, 4, 7, OL); px(g, px0 + 11, py0 - 12 + bob, 2, 5, '#fff2c8');
  px(g, px0 + 11, py0 - 13 + bob, 2, 1, '#e8d49a'); px(g, px0 + 11, py0 - 9 + bob, 2, 1, '#d9b98a');
  px(g, px0 + 12, py0 - 18 + bob, 2, 6, OL); px(g, px0 + 12, py0 - 17 + bob, 1, 4, '#ffffff');
  // 머리 깃털 귀뿔 2개 (짧은 삼각 깃)
  px(g, px0 - 7, py0 - 20 + bob, 3, 3, OL); px(g, px0 - 6, py0 - 19 + bob, 1, 2, '#8a6ad8');
  px(g, px0 + 4, py0 - 20 + bob, 3, 3, OL); px(g, px0 + 5, py0 - 19 + bob, 1, 2, '#8a6ad8');
  // 얼굴 (둥근 눈 + 금테 안경 + 부리)
  if (dir !== 'up') {
    const ox = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
    for (const ex of [-3, 3]) {
      ellipse(g, px0 + ex + ox, py0 - 13 + bob, 3.0, 3.0, '#ffe14a');   // 금테 안경
      ellipse(g, px0 + ex + ox, py0 - 13 + bob, 2.3, 2.3, OL);
      ellipse(g, px0 + ex + ox, py0 - 13 + bob, 1.8, 1.8, '#ffffff');
      if ((t % 3.4) < 0.12) px(g, px0 + ex + ox - 1, py0 - 13 + bob, 2, 1, OL);
      else { px(g, px0 + ex + ox - 1, py0 - 14 + bob, 2, 2, '#1a1030'); px(g, px0 + ex + ox - 1, py0 - 14 + bob, 1, 1, '#ffffff'); }
    }
    px(g, px0 - 1 + ox, py0 - 15 + bob, 2, 1, '#ffe14a');  // 안경 다리
    // 부리
    px(g, px0 - 1 + ox, py0 - 11 + bob, 3, 2, '#ffa63a');
    px(g, px0 + ox, py0 - 9 + bob, 1, 1, '#c9741e');
  } else {
    // 뒷모습: 머리 깃 + 어깨 깃 무늬
    ellipse(g, px0, py0 - 14 + bob, 5.0, 3.2, '#6f52c8');
  }
}

// 6) 길잡이 딱순 — 사슴벌레 길잡이 (파란 딱정벌레 껍데기 + 은빛 집게뿔 + 손전등 같은 등불 안테나)
function drawNpcGuard(g, px0, py0, dir, t) {
  const OL = '#0d1024';
  const bob = Math.round(Math.sin(t * 3.0) * 0.6);
  const side = dir === 'left' || dir === 'right';
  const sx = dir === 'right' ? 1 : -1;
  ellipse(g, px0, py0, 10, 2, 'rgba(0,0,0,0.30)');
  // 다리 6개 (양옆 3쌍)
  for (let i = 0; i < 3; i++) {
    const ly = py0 - 9 + i * 3;
    px(g, px0 - 11, ly, 4, 2, OL); px(g, px0 - 10, ly, 2, 1, '#3d5fd8');
    px(g, px0 + 7, ly, 4, 2, OL); px(g, px0 + 8, ly, 2, 1, '#3d5fd8');
  }
  // 파란 딱정벌레 껍데기 (돔 + 가운데 날개선 + 밝은 무늬)
  ellipse(g, px0, py0 - 8 + bob, 9.6, 8.8, OL);
  ellipse(g, px0, py0 - 8 + bob, 8.4, 7.6, '#3d5fd8');
  ellipse(g, px0 - 2, py0 - 11 + bob, 4.4, 2.8, '#6b8cf0');
  px(g, px0 - 1, py0 - 15 + bob, 2, 13, OL);
  px(g, px0 - 5, py0 - 9 + bob, 3, 1, OL); px(g, px0 + 3, py0 - 9 + bob, 3, 1, OL);
  px(g, px0 - 5, py0 - 6 + bob, 3, 1, OL); px(g, px0 + 3, py0 - 6 + bob, 3, 1, OL);
  // 머리
  const hx = side ? px0 + sx * 4 : px0;
  const hy = py0 - 15 + bob;
  ellipse(g, hx, hy, 5.6, 4.8, OL);
  ellipse(g, hx, hy, 4.6, 3.8, '#262850');
  // 은빛 집게뿔 2개
  tline(g, hx - 3, hy - 4, hx - 6, hy - 9, 3, OL); tline(g, hx - 3, hy - 4, hx - 6, hy - 9, 1, '#c6cedb');
  tline(g, hx + 3, hy - 4, hx + 6, hy - 9, 3, OL); tline(g, hx + 3, hy - 4, hx + 6, hy - 9, 1, '#c6cedb');
  // 눈
  if (dir !== 'up') {
    const ox = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    if ((t % 3.2) < 0.12) { px(g, hx - 3 + ox, hy, 2, 1, '#ffe14a'); px(g, hx + 2 + ox, hy, 2, 1, '#ffe14a'); }
    else {
      px(g, hx - 3 + ox, hy - 1, 2, 2, '#ffe14a'); px(g, hx + 2 + ox, hy - 1, 2, 2, '#ffe14a');
      px(g, hx - 3 + ox, hy - 1, 1, 1, '#ffffff'); px(g, hx + 2 + ox, hy - 1, 1, 1, '#ffffff');
    }
    px(g, hx - 1 + ox, hy + 2, 3, 1, OL);
  }
  // 길잡이 등불 안테나 (초록빛 나뭇가지 + 노란 등불)
  const ax = hx + (side ? sx * 2 : 5), ay = hy - 3;
  tline(g, ax, ay, ax + 4, ay - 4, 1, OL);
  const lx = ax + 4, ly = ay - 5;
  ellipse(g, lx, ly, 4.6, 4.6, 'rgba(255,220,110,0.22)');
  ellipse(g, lx, ly, 2.4, 2.4, OL);
  ellipse(g, lx, ly, 1.5, 1.5, '#ffd24a');
  px(g, lx - 1, ly - 1, 1, 1, '#fff7c0');
}

const NPC_MONSTER = {
  arom: drawNpcArom, jangdol: drawNpcJangdol, monggeul: drawNpcMonggeul,
  kongi: drawNpcKongi, wing: drawNpcWing, guard: drawNpcGuard,
};

function chibi(ctx, x, y, dir, frame, pal, t) {
  const bob = (frame === 1 || frame === 3) ? -1 : 0;
  const px0 = Math.round(x), py0 = Math.round(y);
  // 그림자
  px(ctx, px0 - 7, py0, 14, 2, 'rgba(0,0,0,0.28)');
  // 날개 (뒤)
  if (pal.wing === true) {
    const fl = Math.sin(t * 18) * 1;
    px(ctx, px0 - 9, py0 - 15 + Math.round(fl), 4, 6, 'rgba(255,255,235,0.62)');
    px(ctx, px0 + 5, py0 - 15 - Math.round(fl), 4, 6, 'rgba(255,255,235,0.62)');
  } else if (pal.wing === 'butterfly') {
    const fl = Math.sin(t * 10) * 1;
    px(ctx, px0 - 10, py0 - 16 + Math.round(fl), 6, 9, 'rgba(120,220,210,0.85)');
    px(ctx, px0 + 4, py0 - 16 - Math.round(fl), 6, 9, 'rgba(120,220,210,0.85)');
    px(ctx, px0 - 9, py0 - 14 + Math.round(fl), 2, 3, 'rgba(255,255,255,0.8)');
  } else if (pal.wing === 'queen') {
    const fl = Math.sin(t * 5) * 1;
    px(ctx, px0 - 12, py0 - 20 + Math.round(fl), 7, 10, 'rgba(255,236,170,0.7)');
    px(ctx, px0 + 5, py0 - 20 - Math.round(fl), 7, 10, 'rgba(255,236,170,0.7)');
  }
  if (pal.quiver) {
    // 등 뒤 화살통(궁수)
    px(ctx, px0 + 4, py0 - 19 + bob, 3, 10, '#8a5a2b');
    px(ctx, px0 + 4, py0 - 17 + bob, 3, 1, '#5f3c1a');
    px(ctx, px0 + 4, py0 - 22 + bob, 1, 3, '#efe6c8'); px(ctx, px0 + 6, py0 - 22 + bob, 1, 3, '#efe6c8'); px(ctx, px0 + 5, py0 - 21 + bob, 1, 3, '#d8c89a');
  }
  if (pal.cape) px(ctx, px0 - 6, py0 - 12, 12, 11, typeof pal.cape === 'string' ? pal.cape : '#8e1f2b');
  // 다리
  const l1 = frame === 1 ? -1 : 0, l2 = frame === 3 ? -1 : 0;
  px(ctx, px0 - 4, py0 - 3 + l1, 3, 3 - l1, pal.legs);
  px(ctx, px0 + 1, py0 - 3 + l2, 3, 3 - l2, pal.legs);
  // 몸통
  if (pal.round) {
    px(ctx, px0 - 7, py0 - 10 + bob, 14, 8, pal.body);
    px(ctx, px0 - 6, py0 - 9 + bob, 12, 2, pal.stripe);
    px(ctx, px0 - 7, py0 - 6 + bob, 14, 1, pal.stripe);
  } else {
    px(ctx, px0 - 5, py0 - 10 + bob, 10, 8, pal.body);
    if (pal.cape) { px(ctx, px0 - 5, py0 - 10 + bob, 10, 2, pal.stripe); px(ctx, px0 - 5, py0 - 6 + bob, 10, 1, pal.stripe); }
    else { px(ctx, px0 - 5, py0 - 8 + bob, 10, 2, pal.stripe); px(ctx, px0 - 5, py0 - 4 + bob, 10, 1, pal.stripe); }
    if (pal.scarf) { px(ctx, px0 - 5, py0 - 10 + bob, 10, 2, pal.scarf); px(ctx, px0 + 3, py0 - 9 + bob, 3, 4, pal.scarf); }
    if (pal.towel) px(ctx, px0 - 5, py0 - 5 + bob, 10, 3, '#fff7ec');
    if (pal.knitRib) { px(ctx, px0 - 4, py0 - 7 + bob, 1, 4, 'rgba(170,110,20,0.55)'); px(ctx, px0 - 1, py0 - 7 + bob, 1, 4, 'rgba(170,110,20,0.55)'); px(ctx, px0 + 2, py0 - 7 + bob, 1, 4, 'rgba(170,110,20,0.55)'); }
    if (pal.armor) { px(ctx, px0 - 5, py0 - 10 + bob, 10, 4, pal.armor); px(ctx, px0 - 1, py0 - 10 + bob, 2, 4, '#f2f5fa'); px(ctx, px0 - 5, py0 - 6 + bob, 10, 1, '#ffe14a'); }
    if (pal.vest) { px(ctx, px0 - 5, py0 - 9 + bob, 10, 2, '#ffe14a'); px(ctx, px0 - 3, py0 - 8 + bob, 1, 1, '#fff7c0'); px(ctx, px0 + 2, py0 - 8 + bob, 1, 1, '#fff7c0'); px(ctx, px0 - 1, py0 - 6 + bob, 2, 2, '#ffd24a'); }
  }
  // 팔
  px(ctx, px0 - 7, py0 - 8 + bob, 2, 4, pal.body);
  px(ctx, px0 + 5, py0 - 8 + bob, 2, 4, pal.body);
  // 머리
  px(ctx, px0 - 5, py0 - 18 + bob, 10, 8, pal.skin);
  px(ctx, px0 - 5, py0 - 19 + bob, 10, 4, pal.hair);
  if (pal.hood) { px(ctx, px0 - 6, py0 - 17 + bob, 2, 5, pal.hood); px(ctx, px0 + 4, py0 - 17 + bob, 2, 5, pal.hood); }
  if (pal.petals) {
    // 꽃잎 모자
    px(ctx, px0 - 6, py0 - 20 + bob, 3, 3, '#ff86b4'); px(ctx, px0 - 1, py0 - 22 + bob, 3, 3, '#ffb3d0'); px(ctx, px0 + 4, py0 - 20 + bob, 3, 3, '#ff86b4');
    px(ctx, px0 - 2, py0 - 19 + bob, 4, 2, '#ffe14a');
  }
  if (pal.crown) {
    px(ctx, px0 - 5, py0 - 22 + bob, 10, 3, '#ffd24a'); px(ctx, px0 - 5, py0 - 24 + bob, 2, 3, '#ffd24a'); px(ctx, px0 - 1, py0 - 25 + bob, 2, 4, '#ffd24a'); px(ctx, px0 + 3, py0 - 24 + bob, 2, 3, '#ffd24a');
    px(ctx, px0 - 1, py0 - 21 + bob, 2, 1, '#e0405a');
  }
  if (pal.helmet) { px(ctx, px0 - 6, py0 - 20 + bob, 12, 4, pal.hair); px(ctx, px0 - 2, py0 - 23 + bob, 2, 4, '#8f95d8'); }
  if (pal.beanie) {
    // 노란 니트 모자 + 퐁퐁
    px(ctx, px0 - 6, py0 - 22 + bob, 12, 5, pal.beanie);
    px(ctx, px0 - 6, py0 - 18 + bob, 12, 1, '#d99a1c');
    px(ctx, px0 - 6, py0 - 17 + bob, 1, 4, pal.beanie); px(ctx, px0 + 5, py0 - 17 + bob, 1, 4, pal.beanie);
    px(ctx, px0 - 4, py0 - 21 + bob, 2, 1, '#fff0a8');
    px(ctx, px0 - 2, py0 - 26 + bob, 4, 2, '#fff3b0'); px(ctx, px0 - 1, py0 - 27 + bob, 2, 1, '#fff3b0');
  }
  if (pal.helmetSilver) {
    // 은빛 투구 + 붉은 깃털 장식
    px(ctx, px0 - 6, py0 - 22 + bob, 12, 6, '#cfd6e0');
    px(ctx, px0 - 6, py0 - 17 + bob, 12, 1, '#8a93a3');
    px(ctx, px0 - 4, py0 - 21 + bob, 2, 2, '#f2f5fa');
    px(ctx, px0 - 1, py0 - 23 + bob, 2, 2, '#8a93a3');
    px(ctx, px0 - 1, py0 - 27 + bob, 2, 5, '#e8503a'); px(ctx, px0 - 5, py0 - 26 + bob, 4, 3, '#e8503a');
  }
  if (pal.wizHat) {
    // 파란 뾰족 마법사 모자 + 별 + 금색 띠
    px(ctx, px0 - 8, py0 - 20 + bob, 16, 2, '#2a4fae');
    px(ctx, px0 - 4, py0 - 24 + bob, 8, 4, '#3a6ad8');
    px(ctx, px0 - 2, py0 - 28 + bob, 4, 4, '#3a6ad8');
    px(ctx, px0, py0 - 31 + bob, 2, 3, '#2a4fae');
    px(ctx, px0 - 4, py0 - 20 + bob, 8, 1, '#ffe14a');
    px(ctx, px0 - 1, py0 - 23 + bob, 2, 2, '#ffe14a');
  }
  if (pal.hoodGreen) {
    // 초록 후드
    px(ctx, px0 - 6, py0 - 22 + bob, 12, 6, '#2f8a3a');
    px(ctx, px0 - 7, py0 - 20 + bob, 2, 8, '#2f8a3a');
    px(ctx, px0 + 5, py0 - 20 + bob, 2, 8, '#2f8a3a');
    px(ctx, px0 - 6, py0 - 17 + bob, 12, 1, '#1f6a2a');
    px(ctx, px0 - 3, py0 - 21 + bob, 2, 1, '#4ab05a');
  }
  if (pal.goggles) {
    // 보라 탐험 모자 + 고글
    px(ctx, px0 - 6, py0 - 22 + bob, 12, 5, '#5a3aa8');
    px(ctx, px0 - 6, py0 - 18 + bob, 12, 1, '#3a2a7a');
    px(ctx, px0 - 5, py0 - 20 + bob, 4, 2, '#d8f0ff'); px(ctx, px0 + 1, py0 - 20 + bob, 4, 2, '#d8f0ff');
    px(ctx, px0 - 5, py0 - 20 + bob, 1, 2, '#ffe14a'); px(ctx, px0 + 4, py0 - 20 + bob, 1, 2, '#ffe14a');
    px(ctx, px0 - 4, py0 - 21 + bob, 2, 1, '#fff7c0');
  }
  if (pal.towel) { px(ctx, px0 - 6, py0 - 21 + bob, 12, 3, '#fff7ec'); }
  // 얼굴
  if (dir !== 'up') {
    const ey = py0 - 15 + bob;
    const skinEye = '#2a1a0e';
    let ex1, ex2;
    if (dir === 'left') { ex1 = px0 - 4; ex2 = px0 - 1; }
    else if (dir === 'right') { ex1 = px0 + 1; ex2 = px0 + 4; }
    else { ex1 = px0 - 3; ex2 = px0 + 2; }
    px(ctx, ex1, ey, 1, 2, skinEye); px(ctx, ex2, ey, 1, 2, skinEye);
    if (pal.glasses) { px(ctx, ex1 - 1, ey - 1, 3, 3, 'rgba(255,255,255,0.35)'); px(ctx, ex2 - 1, ey - 1, 3, 3, 'rgba(255,255,255,0.35)'); px(ctx, ex1, ey, 1, 2, '#fff'); px(ctx, ex2, ey, 1, 2, '#fff'); }
    if (pal.round) px(ctx, px0 - 4, py0 - 14 + bob, 8, 1, '#3a2410'); // 수염
  }
  // 꿀벌 더듬이
  if (pal.wing === true) {
    px(ctx, px0 - 3, py0 - 22 + bob, 1, 3, '#3a2a14'); px(ctx, px0 - 4, py0 - 23 + bob, 2, 2, '#ffcc33');
    px(ctx, px0 + 2, py0 - 22 + bob, 1, 3, '#3a2a14'); px(ctx, px0 + 2, py0 - 23 + bob, 2, 2, '#ffcc33');
  }
}

// ── 플레이어 캐릭터 5종 전용 도트 사람 그리기 ──────────────────────────────
// 지우 님 손그림(camera-9c54…): 둥근/타원형 머리 + 반듯한 직사각형 몸통 + 곧은 네모 팔 2개 + 곧은 네모 다리 2개,
// 선명한 검은 외곽선의 클래식 블록 인형 비율.
//   1) 대기(옆모습): 팔 1개 옆으로, 다리 2개 나란히   2) 앞 대기: 양팔 가지런히, 다리 나란히
//   3) 움직일 때 1(옆모습): 양팔 앞뒤 사선으로 쫙, 두 다리 V자로 크게 벌려 걷기
//   4) 움직일 때 2(앞/뒷모습): 한쪽 팔 올리고 반대쪽 내리고, 다리 교차 오르내림
function heroHat(ctx, px0, py0, view, sx, pal, OL) {
  const xoff = view === 'side' ? sx : 0;
  const R = (rx, ry, w, h, fill, ol = OL) => {
    rx = Math.round(rx + xoff); ry = Math.round(ry); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = ol; ctx.fillRect(px0 + rx, py0 + ry, w, h);
    if (w > 2 && h > 2) { ctx.fillStyle = fill; ctx.fillRect(px0 + rx + 1, py0 + ry + 1, w - 2, h - 2); }
  };
  if (pal.beanie) {
    // 노란 니트 모자 + 퐁퐁
    R(-6, -28, 13, 6, pal.beanie);
    ctx.fillStyle = '#d99a1c'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 24, 11, 1);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(px0 + Math.round(-1 + xoff), py0 - 32, 3, 2); ctx.fillRect(px0 + Math.round(0 + xoff), py0 - 33, 2, 1);
    ctx.fillStyle = pal.beanie; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 27, 2, 2);
  }
  if (pal.helmetSilver) {
    // 은빛 투구 + 붉은 깃털
    R(-6, -28, 13, 7, '#cfd6e0');
    ctx.fillStyle = '#8a93a3'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 22, 11, 1);
    ctx.fillStyle = '#f2f5fa'; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 27, 2, 3);
    R(-1, -34, 3, 7, '#e8503a'); ctx.fillStyle = '#c03020'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 32, 4, 2);
  }
  if (pal.wizHat) {
    // 파란 뾰족 마법사 모자 + 금색 띠 + 별
    R(-9, -24, 19, 3, '#2a4fae');
    R(-4, -28, 9, 4, '#3a6ad8');
    R(-2, -32, 5, 4, '#3a6ad8');
    R(0, -35, 2, 3, '#2a4fae');
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 25, 9, 1); ctx.fillRect(px0 + Math.round(-1 + xoff), py0 - 28, 2, 2);
  }
  if (pal.hoodGreen) {
    if (view === 'down') {
      R(-6, -29, 13, 6, '#2f8a3a');
      R(-8, -25, 2, 9, '#2f8a3a'); R(6, -25, 2, 9, '#2f8a3a');
      ctx.fillStyle = '#4ab05a'; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 28, 3, 1);
    } else {
      R(-6, -29, 13, 8, '#2f8a3a');
      ctx.fillStyle = '#1f6a2a'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 22, 11, 1);
      ctx.fillStyle = '#4ab05a'; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 28, 4, 1);
    }
  }
  if (pal.goggles) {
    // 보라 탐험 모자 + 고글
    R(-6, -28, 13, 5, '#5a3aa8');
    ctx.fillStyle = '#3a2a7a'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 24, 11, 1);
    ctx.fillStyle = '#121018'; ctx.fillRect(px0 + Math.round(-5 + xoff), py0 - 24, 5, 3); ctx.fillRect(px0 + Math.round(1 + xoff), py0 - 24, 5, 3);
    ctx.fillStyle = '#d8f0ff'; ctx.fillRect(px0 + Math.round(-4 + xoff), py0 - 23, 3, 1); ctx.fillRect(px0 + Math.round(2 + xoff), py0 - 23, 3, 1);
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 + Math.round(0 + xoff), py0 - 23, 1, 1);
  }
}

function heroChibi(ctx, x, y, dir, frame, pal, t) {
  const px0 = Math.round(x), py0 = Math.round(y);
  const OL = '#121018';
  const sx = dir === 'right' ? 1 : -1;
  const side = dir === 'left' || dir === 'right';
  const walking = frame === 1 || frame === 3;
  const alt = frame === 3;
  const R = (rx, ry, w, h, fill, ol = OL) => {
    rx = Math.round(rx); ry = Math.round(ry); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = ol; ctx.fillRect(px0 + rx, py0 + ry, w, h);
    if (w > 2 && h > 2) { ctx.fillStyle = fill; ctx.fillRect(px0 + rx + 1, py0 + ry + 1, w - 2, h - 2); }
  };
  // 옆모습 좌우 반전(거울) 헬퍼 — sx=1 이면 그대로, sx=-1 이면 x 를 뒤집는다
  const MR = (rx, ry, w, h, fill, ol = OL) => R(sx > 0 ? rx : -(rx + w - 1), ry, w, h, fill, ol);
  const mx = (v) => (sx > 0 ? v : -v);
  // ?v=4 슬림 네모 팔·다리 — 4px 두께 외곽선 + 2px 두께 색 채움 (?v=4보다 한 단계 가늘고 짧게, ?v=2보다는 도톰)
  const limb = (x1, y1, x2, y2, fill) => {
    tline(ctx, px0 + Math.round(x1), py0 + Math.round(y1), px0 + Math.round(x2), py0 + Math.round(y2), 4, OL);
    tline(ctx, px0 + Math.round(x1), py0 + Math.round(y1), px0 + Math.round(x2), py0 + Math.round(y2), 2, fill);
  };
  const bodyC = pal.body, legC = pal.legs, armC = pal.sleeve || pal.body, hairC = pal.hair;

  // 그림자 (?v=4 슬림한 다리 폭에 맞춰 16px)
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(px0 - 8, py0 - 1, 16, 2);

  // 몸통 공통 치수: x -5..5 (11px) · y -17..-8 (10px)
  // ?v=4 팔 공통 치수: 폭 4px · 길이 10px (y -16..-7) — 몸통 안쪽에 1px 겹쳐 그려 틈 없이 딱 붙는다
  // ?v=4 다리 공통 치수: 폭 4px · 길이 8px (y -8..-1) — 몸통 아래에 1px 겹쳐 그려 허리에서 이어진다

  if (side) {
    // ── 옆모습 (오른쪽: sx=1 / 왼쪽: sx=-1) ──
    if (pal.cape) MR(-9, -16, 4, 13, pal.cape);
    if (walking) {
      // 3) 움직일 때 1(옆모습): 두 다리 V자로 벌리고, 두 팔 앞뒤로 사선 스윙 (?v=4 슬림)
      limb(mx(-2), -9, mx(alt ? -4 : -6), -2, legC);
      limb(mx(2), -9, mx(alt ? 4 : 6), -2, legC);
      limb(mx(-2), -15, mx(-6), alt ? -10 : -12, armC);
      limb(mx(2), -15, mx(6), alt ? -12 : -10, armC);
    } else {
      // 1) 대기(옆모습): 다리 2개 나란히 (?v=4 폭 4·길이 8)
      MR(-4, -8, 4, 8, legC); MR(1, -8, 4, 8, legC);
    }
    // 반듯한 직사각형 몸통
    R(-5, -17, 11, 10, bodyC);
    if (pal.knitRib) { ctx.fillStyle = '#d99a1c'; ctx.fillRect(px0 - 4, py0 - 13, 9, 1); ctx.fillRect(px0 - 4, py0 - 10, 9, 1); }
    if (pal.armor) { R(-1, -15, 3, 5, '#e8503a'); ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 - 4, py0 - 10, 9, 1); }
    if (pal.vest) { ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 - 4, py0 - 14, 9, 2); ctx.fillStyle = '#fff7c0'; ctx.fillRect(px0 - 2, py0 - 13, 1, 1); }
    if (!walking) MR(3, -16, 4, 10, armC);  // 대기: 슬림한 팔 하나를 몸통 앞쪽에 1px 겹쳐 붙여 내림
    // 머리 (둥근 타원)
    ellipse(ctx, px0 + sx, py0 - 22, 6.2, 6.2, OL);
    ellipse(ctx, px0 + sx, py0 - 22, 5.2, 5.2, pal.skin);
    // 머리카락 (뒤통수 + 윗머리)
    ellipse(ctx, px0 - sx * 1.2, py0 - 24, 4.6, 3.2, hairC);
    ellipse(ctx, px0 - sx * 3.0, py0 - 22, 2.6, 4.0, hairC);
    // 눈 (옆모습 한쪽) + 입
    ctx.fillStyle = OL; ctx.fillRect(px0 + sx * 3, py0 - 23, 1, 2);
    ctx.fillStyle = '#a05a4a'; ctx.fillRect(px0 + sx * 2, py0 - 19, 2, 1);
    heroHat(ctx, px0, py0, 'side', sx, pal, OL);
    return;
  }

  // ── 앞/뒷모습 ──
  if (pal.cape) R(-7, -16, 15, 14, pal.cape);
  if (pal.quiver) { R(5, -20, 4, 10, '#8a5a2b'); ctx.fillStyle = '#efe6c8'; ctx.fillRect(px0 + 6, py0 - 23, 1, 3); ctx.fillRect(px0 + 8, py0 - 23, 1, 3); }
  if (walking) {
    // 4) 움직일 때 2: 한쪽 팔 위로 치켜들고 반대쪽 팔 아래로, 한쪽 다리 들고 반대쪽 다리로 디디기 (?v=4 슬림)
    if (!alt) {
      limb(-2, -9, -4, -4, legC); limb(2, -9, 3, -2, legC);
      limb(-3, -15, -6, -7, armC); limb(3, -15, 7, -19, armC);
    } else {
      limb(-2, -9, -3, -2, legC); limb(2, -9, 4, -4, legC);
      limb(-3, -15, -7, -19, armC); limb(3, -15, 6, -7, armC);
    }
  } else {
    // 2) 앞 대기: 슬림한 양팔 가지런히 옆으로(몸통에 1px 겹쳐 틈 없음), 다리 나란히 (?v=4 폭 4·길이 10/8)
    R(-8, -16, 4, 10, armC); R(5, -16, 4, 10, armC);
    R(-4, -8, 4, 8, legC); R(1, -8, 4, 8, legC);
  }
  // 반듯한 직사각형 몸통
  R(-5, -17, 11, 10, bodyC);
  if (pal.knitRib) { ctx.fillStyle = '#d99a1c'; ctx.fillRect(px0 - 4, py0 - 13, 9, 1); ctx.fillRect(px0 - 4, py0 - 10, 9, 1); }
  if (pal.armor) { R(-1, -15, 3, 5, '#e8503a'); ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 - 4, py0 - 10, 9, 1); }
  if (pal.vest) { ctx.fillStyle = '#ffe14a'; ctx.fillRect(px0 - 4, py0 - 14, 9, 2); ctx.fillStyle = '#fff7c0'; ctx.fillRect(px0 - 2, py0 - 13, 1, 1); ctx.fillRect(px0 + 2, py0 - 13, 1, 1); ctx.fillStyle = '#ffd24a'; ctx.fillRect(px0 - 1, py0 - 11, 2, 2); }
  if (pal.scarf) { R(-6, -18, 13, 3, pal.scarf); R(4, -16, 3, 6, pal.scarf); }
  if (pal.cape && dir === 'up') R(-6, -16, 13, 12, pal.cape);  // 뒷모습: 망토가 등을 덮는다
  // 머리 (둥근 타원)
  ellipse(ctx, px0, py0 - 22, 6.2, 6.2, OL);
  if (dir === 'up') {
    // 뒷모습: 머리카락이 머리 전체를 덮는다
    ellipse(ctx, px0, py0 - 22, 5.2, 5.2, hairC);
    ellipse(ctx, px0, py0 - 24, 3.2, 2.2, 'rgba(255,255,255,0.14)');
  } else {
    ellipse(ctx, px0, py0 - 22, 5.2, 5.2, pal.skin);
    ellipse(ctx, px0, py0 - 25, 5.2, 2.4, hairC);   // 앞머리
    ctx.fillStyle = OL; ctx.fillRect(px0 - 3, py0 - 23, 2, 2); ctx.fillRect(px0 + 2, py0 - 23, 2, 2);  // 눈
    ctx.fillStyle = '#a05a4a'; ctx.fillRect(px0 - 1, py0 - 19, 2, 1);  // 입
  }
  heroHat(ctx, px0, py0, dir === 'up' ? 'up' : 'down', 1, pal, OL);
}

// 타이틀/캐릭터 선택 미리보기용 — 선택한 자기 캐릭터를 원하는 배율로 그린다.
export function drawHeroSprite(ctx, kind, x, y, dir, frame, t, scale = 1) {
  if (scale === 1) { drawOverworldChar(ctx, kind, x, y, dir, frame, t); return; }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  const pal = CHARS[kind] || CHARS.knit;
  if (pal.hero) heroChibi(ctx, 0, 0, dir, frame, pal, t); else chibi(ctx, 0, 0, dir, frame, pal, t);
  ctx.restore();
}

export const HERO_IDS = ['knit', 'knight', 'mage', 'archer', 'star'];

export function drawOverworldChar(ctx, kind, x, y, dir, frame, t) {
  const sc = NPC_SCALE[kind] || 1;
  const monster = NPC_MONSTER[kind];
  if (monster) {
    if (sc !== 1) {
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(sc, sc);
      monster(ctx, 0, 0, dir, t); ctx.restore();
    } else monster(ctx, Math.round(x), Math.round(y), dir, t);
    return;
  }
  const pal = CHARS[kind] || CHARS.player;
  const fn = pal.hero ? heroChibi : chibi;
  if (sc !== 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(sc, sc);
    fn(ctx, 0, 0, dir, frame, pal, t);
    ctx.restore();
  } else {
    fn(ctx, x, y, dir, frame, pal, t);
  }
}

// ── 오버월드 오브젝트 ─────────────────────────────────────────
export function drawSaveFlower(ctx, x, y, t) {
  const px0 = Math.round(x), py0 = Math.round(y);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  // 빛무리
  ctx.fillStyle = `rgba(255,220,90,${0.10 + pulse * 0.12})`;
  ctx.beginPath(); ctx.arc(px0, py0 - 8, 12 + pulse * 3, 0, Math.PI * 2); ctx.fill();
  px(ctx, px0 - 7, py0 - 1, 14, 2, 'rgba(0,0,0,0.28)');
  // 줄기
  px(ctx, px0 - 1, py0 - 9, 2, 9, '#3d8a35');
  px(ctx, px0 - 4, py0 - 5, 3, 2, '#4fa844'); px(ctx, px0 + 1, py0 - 6, 3, 2, '#4fa844');
  // 황금 꽃잎 6장
  const cx = px0, cy = py0 - 12;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + pulse * 0.15;
    px(ctx, cx + Math.round(Math.cos(a) * 4) - 1, cy + Math.round(Math.sin(a) * 4) - 1, 3, 3, i % 2 ? '#ffe14a' : '#ffd12e');
  }
  px(ctx, cx - 2, cy - 2, 4, 4, '#ff9d2e');
  px(ctx, cx - 1, cy - 1, 2, 2, '#fff3b0');
  // 반짝이
  const sp = (Math.sin(t * 4) + 1) / 2;
  px(ctx, cx + 7, cy - 8 - Math.round(sp * 2), 1, 1, '#fff7c0');
  px(ctx, cx - 9, cy - 2 + Math.round(sp * 2), 1, 1, '#fff7c0');
}

export function drawSign(ctx, x, y) {
  const px0 = Math.round(x), py0 = Math.round(y);
  px(ctx, px0 - 7, py0 - 1, 14, 2, 'rgba(0,0,0,0.28)');
  px(ctx, px0 - 1, py0 - 8, 2, 8, '#7a4a1a');
  px(ctx, px0 - 7, py0 - 15, 14, 8, '#b5742a');
  px(ctx, px0 - 7, py0 - 15, 14, 1, '#d9a050'); px(ctx, px0 - 7, py0 - 8, 14, 1, '#7a4a1a');
  px(ctx, px0 - 5, py0 - 13, 6, 1, '#5a3410'); px(ctx, px0 - 5, py0 - 11, 9, 1, '#5a3410');
}

export function drawStatue(ctx, x, y, t) {
  const px0 = Math.round(x), py0 = Math.round(y);
  px(ctx, px0 - 9, py0 - 1, 18, 2, 'rgba(0,0,0,0.3)');
  px(ctx, px0 - 8, py0 - 6, 16, 5, '#8a6a2a');
  px(ctx, px0 - 6, py0 - 14, 12, 8, '#c9962e');
  px(ctx, px0 - 4, py0 - 11, 8, 5, '#8a6a2a');
  px(ctx, px0 - 3, py0 - 17, 6, 4, '#ffd24a');
  px(ctx, px0 - 1, py0 - 21, 2, 4, '#ffe98a');
  const g = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,220,100,${0.08 + g * 0.08})`;
  ctx.beginPath(); ctx.arc(px0, py0 - 10, 14, 0, Math.PI * 2); ctx.fill();
}
