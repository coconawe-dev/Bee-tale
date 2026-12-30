// Bee-tale 대사 강조(빨간 글씨) 마크업 파서 — 순수 모듈. [r]...[/r] 안의 글자는 빨간색으로 그린다.

export function stripRich(str) {
  return String(str).replace(/\[r\]/g, '').replace(/\[\/r\]/g, '');
}

export function hasRed(str) { return /\[r\][\s\S]*?\[\/r\]/.test(String(str)); }

// [{ ch, red }] 토큰 배열 (태그는 토큰에서 제외)
export function parseRich(str) {
  const out = [];
  let red = false;
  const parts = String(str).split(/(\[r\]|\[\/r\])/);
  for (const part of parts) {
    if (part === '[r]') { red = true; continue; }
    if (part === '[/r]') { red = false; continue; }
    for (const ch of part) out.push({ ch, red });
  }
  return out;
}

// 빨간 구간 문자열만 추출 (테스트용)
export function redSegments(str) {
  const out = [];
  const re = /\[r\]([\s\S]*?)\[\/r\]/g;
  let m;
  while ((m = re.exec(String(str)))) out.push(m[1]);
  return out;
}
