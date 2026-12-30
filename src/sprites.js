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

    // 7) 화난 눈/눈썹: 굵은 \ / 사선 (안쪽이 아래로 꺾인 화난 눈)
    // 왼쪽 눈썹 '\' + 눈
    px(g, 32, 17, 2, 2, DARK); px(g, 33, 18, 1, 1, DARK); px(g, 34, 19, 1, 1, DARK);
    px(g, 34, 20, 2, 3, DARK); px(g, 34, 21, 1, 1, '#fff');
    // 오른쪽 눈썹 '/' + 눈
    px(g, 43, 17, 2, 2, DARK); px(g, 43, 18, 1, 1, DARK); px(g, 42, 19, 1, 1, DARK);
    px(g, 41, 20, 2, 3, DARK); px(g, 42, 21, 1, 1, '#fff');

    // 8) 큼직하고 진한 꺾인 미소 (V자, 오른쪽으로 치켜올라감)
    for (let i = 0; i <= 6; i++) px(g, 31 + i, 25 + i, 1, 1, DARK);
    px(g, 36, 30, 3, 2, DARK);
    for (let i = 0; i <= 7; i++) px(g, 37 + i, 30 - i, 2, 2, DARK);
  }
}

// ── 몰살모드 최종 보스: 간고등어,대방어 사용자 ─────────────
function drawUser(g, st) {
  const { t, happy, hurt, talk, blink } = st;
  px(g, 12, 43, 24, 2, 'rgba(0,0,0,0.35)');
  ellipse(g, 24, 34, 11, 12, hurt ? '#ffffff' : '#2f3f5c');
  if (!hurt) {
    px(g, 15, 38, 18, 2, '#243350');
    // 머리 + 후드
    ellipse(g, 24, 17, 7, 7, '#f0dcc4');
    px(g, 16, 10, 16, 4, '#243350'); px(g, 16, 12, 3, 8, '#243350'); px(g, 29, 12, 3, 8, '#243350');
    // 지친 눈
    px(g, 18, 14, 4, 1, '#243350'); px(g, 26, 14, 4, 1, '#243350');
    if (blink) { px(g, 19, 17, 3, 1, '#1a1a2a'); px(g, 26, 17, 3, 1, '#1a1a2a'); }
    else { px(g, 19, 16, 3, 2, '#1a1a2a'); px(g, 26, 16, 3, 2, '#1a1a2a'); }
    if (happy) { px(g, 18, 18, 3, 1, '#6a9ab0'); px(g, 27, 18, 3, 1, '#6a9ab0'); }
    if (talk) px(g, 22, 21, 4, 2, '#6a3a3a'); else px(g, 22, 22, 4, 1, '#6a3a3a');
    // 가슴 주머니의 대방어 지느러미
    px(g, 17, 30, 4, 2, '#28487c'); px(g, 18, 28, 2, 3, '#28487c');
    // 팔 + 손에 든 간고등어
    px(g, 33, 29, 5, 2, '#2f3f5c');
    ellipse(g, 39, 26, 6, 3.5, '#93aec0');
    px(g, 44, 24, 3, 2, '#5f7d95'); px(g, 44, 27, 3, 2, '#5f7d95');
    px(g, 35, 25, 2, 2, '#fff'); px(g, 35, 26, 1, 1, '#10202c');
  }
}

const ENEMY_DRAW = { fish: drawFish, frog: drawFrog, fly: drawFly, icegoblin: drawIceGoblin, firegoblin: drawFireGoblin, defender: drawDefender, bee_final: drawBeeFinal, user: drawUser };

let _off = null, _offCtx = null;

export function drawEnemySprite(ctx, spriteId, cx, cy, scale, st) {
  if (typeof document === 'undefined') return;
  if (!_off) {
    _off = document.createElement('canvas');
    _off.width = 48; _off.height = 48;
    _offCtx = _off.getContext('2d');
  }
  _offCtx.clearRect(0, 0, 48, 48);
  const fn = ENEMY_DRAW[spriteId] || drawFish;
  fn(_offCtx, st);
  const w = 48 * scale;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(_off, Math.round(cx - w / 2), Math.round(cy - w / 2), w, w);
  ctx.imageSmoothingEnabled = prev;
}

// ── 오버월드 캐릭터 (1가상px = 1도트) ─────────────────────────
const CHARS = {
  player: { body: '#ffd13b', stripe: '#2a1b0c', skin: '#ffe2c4', hair: '#6b3f1e', hood: '#ffd13b', wing: true, legs: '#2a1b0c' },
  arom: { body: '#7ac74f', stripe: '#2f6b2a', skin: '#ffe2c4', hair: '#ff86b4', wing: true, legs: '#2f6b2a', petals: true },
  jangdol: { body: '#8a5a2b', stripe: '#5f3c1a', skin: '#f0c48a', hair: '#2f8a4a', wing: false, legs: '#3a2410', round: true },
  monggeul: { body: '#f29bb5', stripe: '#d97a99', skin: '#ffe2c4', hair: '#c9c3d9', wing: true, legs: '#8a5a70', towel: true },
  kongi: { body: '#ffd94a', stripe: '#2a1b0c', skin: '#ffe2c4', hair: '#3a2a14', wing: true, legs: '#2a1b0c', scarf: '#4d9be6' },
  wing: { body: '#6f5bd6', stripe: '#4a3aa0', skin: '#ffe2c4', hair: '#9a6ad6', wing: 'butterfly', legs: '#3a2a66', glasses: true },
  guard: { body: '#3d3f78', stripe: '#262850', skin: '#e8c49a', hair: '#4b52a8', wing: false, legs: '#1d1b2c', helmet: true },
  queen: { body: '#ffd24a', stripe: '#c88a1e', skin: '#ffe9c4', hair: '#6a3c12', wing: 'queen', legs: '#8e1f2b', crown: true, cape: true },
};

export const NPC_SCALE = { kongi: 0.82, queen: 1.45, jangdol: 1.12 };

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
  if (pal.cape) px(ctx, px0 - 6, py0 - 12, 12, 11, '#8e1f2b');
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
    if (pal.scarf) px(ctx, px0 - 5, py0 - 10 + bob, 10, 2, pal.scarf);
    if (pal.towel) px(ctx, px0 - 5, py0 - 5 + bob, 10, 3, '#fff7ec');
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

export function drawOverworldChar(ctx, kind, x, y, dir, frame, t) {
  const pal = CHARS[kind] || CHARS.player;
  const sc = NPC_SCALE[kind] || 1;
  if (sc !== 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(sc, sc);
    chibi(ctx, 0, 0, dir, frame, pal, t);
    ctx.restore();
  } else {
    chibi(ctx, x, y, dir, frame, pal, t);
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
