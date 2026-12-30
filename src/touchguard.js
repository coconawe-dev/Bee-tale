// 투터치(핀치 줌·더블탭 확대) 방지 — 순수 로직 + DOM 설치 함수. Node 테스트에서 mock doc로 검증 가능.

export const DOUBLE_TAP_MS = 350;
export const DOUBLE_TAP_DIST = 46;

export function createTouchGuard(env = {}) {
  const now = env.now || (() => Date.now());
  const doubleTapMs = env.doubleTapMs ?? DOUBLE_TAP_MS;
  const doubleTapDist = env.doubleTapDist ?? DOUBLE_TAP_DIST;
  let lastTapAt = 0;
  let lastTapPos = null;

  function isDoubleTap(x, y, t) {
    if (!lastTapPos) return false;
    return (t - lastTapAt) < doubleTapMs &&
      Math.abs(x - lastTapPos.x) < doubleTapDist &&
      Math.abs(y - lastTapPos.y) < doubleTapDist;
  }

  function recordTap(x, y, t) {
    lastTapAt = t;
    lastTapPos = { x, y };
  }

  function reset() { lastTapAt = 0; lastTapPos = null; }

  function install(doc, win) {
    const target = doc;
    const stop = (e) => { if (!e.cancelable || e.cancelable === true) e.preventDefault(); };
    const handled = [];

    // 1) Safari 핀치(제스처) 이벤트 차단
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) {
      const fn = (e) => { if (e.cancelable !== false) e.preventDefault(); };
      target.addEventListener(t, fn, { passive: false });
      handled.push([t, fn]);
    }
    // 2) 더블클릭 확대 차단
    {
      const fn = (e) => { if (e.cancelable !== false) e.preventDefault(); };
      target.addEventListener('dblclick', fn, { passive: false });
      handled.push(['dblclick', fn]);
    }
    // 3) 두 손가락 이상 터치 시작/이동(핀치) 차단
    {
      const fn = (e) => {
        if (e.touches && e.touches.length >= 2 && e.cancelable !== false) e.preventDefault();
      };
      target.addEventListener('touchstart', fn, { passive: false });
      handled.push(['touchstart', fn]);
    }
    {
      const fn = (e) => {
        if (e.touches && e.touches.length >= 2 && e.cancelable !== false) e.preventDefault();
      };
      target.addEventListener('touchmove', fn, { passive: false });
      handled.push(['touchmove', fn]);
    }
    // 4) 350ms 이내 · 46px 이내 연속 touchend 더블탭 확대 차단
    {
      const fn = (e) => {
        const touch = (e.changedTouches && e.changedTouches[0]) || null;
        if (!touch) return;
        const t = now();
        const dbl = isDoubleTap(touch.clientX, touch.clientY, t);
        recordTap(touch.clientX, touch.clientY, t);
        const fingersLeft = e.touches ? e.touches.length : 0;
        if (dbl && fingersLeft === 0 && e.cancelable !== false) e.preventDefault();
      };
      target.addEventListener('touchend', fn, { passive: false });
      handled.push(['touchend', fn]);
    }
    // 5) 길게 눌러 컨텍스트 메뉴/콜아웃 방지
    {
      const fn = (e) => { if (e.cancelable !== false) e.preventDefault(); };
      target.addEventListener('contextmenu', fn, { passive: false });
      handled.push(['contextmenu', fn]);
    }

    return function uninstall() {
      for (const [t, fn] of handled) target.removeEventListener(t, fn, { passive: false });
    };
  }

  return { isDoubleTap, recordTap, reset, install, doubleTapMs, doubleTapDist };
}
