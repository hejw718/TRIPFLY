// Bottom Sheet 開啟時鎖定背景捲動。
// 不用 body position:fixed（開／關瞬間背景會閃一下、還原時捲動位置跳動）：
// 改以 html/body overflow hidden + overscroll-behavior + 擋 touchmove，
// 背景位置完全不動，關閉時也不需要 scrollTo 還原，不閃、不跳。
// 桌機捲軸消失會讓版面橫移，補上等寬 padding-right 抵銷。
// 抽屜內可捲區標 data-scroll-lock-allow 放行。
let lockCount = 0;
let savedScrollY = 0;
let savedStyles: Record<string, string> = {};

function onTouchMove(event: TouchEvent) {
  const target = event.target as HTMLElement | null;
  if (target?.closest("[data-scroll-lock-allow]")) return;
  event.preventDefault();
}

export function lockBodyScroll() {
  if (!import.meta.client) return;
  lockCount += 1;
  if (lockCount > 1) return;
  savedScrollY = window.scrollY;
  const body = document.body;
  const html = document.documentElement;
  const scrollbarWidth = window.innerWidth - html.clientWidth;
  savedStyles = {
    bodyOverflow: body.style.overflow,
    bodyPaddingRight: body.style.paddingRight,
    bodyOverscroll: body.style.overscrollBehavior,
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
  };
  if (scrollbarWidth > 0) {
    const currentPadding = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
  }
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
  html.style.overflow = "hidden";
  html.style.overscrollBehavior = "none";
  document.addEventListener("touchmove", onTouchMove, { passive: false });
}

// 鎖定前的捲動位置（確認窗流程需要知道原本位置時用）
export function getLockedScrollY(): number | null {
  return lockCount > 0 ? savedScrollY : null;
}

export function unlockBodyScroll() {
  if (!import.meta.client || lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;
  const body = document.body;
  const html = document.documentElement;
  body.style.overflow = savedStyles.bodyOverflow || "";
  body.style.paddingRight = savedStyles.bodyPaddingRight || "";
  body.style.overscrollBehavior = savedStyles.bodyOverscroll || "";
  html.style.overflow = savedStyles.htmlOverflow || "";
  html.style.overscrollBehavior = savedStyles.htmlOverscroll || "";
  document.removeEventListener("touchmove", onTouchMove);
  // 背景位置從未被移動，不 scrollTo，避免關閉瞬間跳動
}
