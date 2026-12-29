// Bottom Sheet 開啟時鎖定背景捲動。
// 不用 body position:fixed（開／關瞬間背景會閃一下、還原時捲動位置跳動）：
// 改以 body overflow hidden + overscroll-behavior + 擋 touchmove（html 不動，避免 iOS 第二層捲動容器），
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
    htmlOverscroll: html.style.overscrollBehavior,
  };
  // 若 html 已啟用 scrollbar-gutter: stable，瀏覽器會固定保留捲軸寬度，
  // 不需再補 body padding-right（否則開關彈窗時會反而往左多跳一次）
  const hasStableGutter = getComputedStyle(html).scrollbarGutter?.includes("stable");
  if (scrollbarWidth > 0 && !hasStableGutter) {
    const currentPadding = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
  }
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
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
  html.style.overscrollBehavior = savedStyles.htmlOverscroll || "";
  document.removeEventListener("touchmove", onTouchMove);
  // iOS Safari 切換 overflow 時偶爾把 scrollY 漂移／重置；只在真的漂移時
  // 瞬間校正回鎖定前位置（behavior auto，不觸發平滑捲動動畫）。
  if (Math.abs(window.scrollY - savedScrollY) > 2) {
    window.scrollTo({ top: savedScrollY, behavior: "auto" });
  }
}
