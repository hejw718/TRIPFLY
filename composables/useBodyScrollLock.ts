// Bottom Sheet 開啟時鎖定背景捲動：body overflow hidden 在 iOS Safari 不夠，
// 還要把 body 固定定位並擋 touchmove；抽屜內可捲區標 data-scroll-lock-allow 放行。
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
  savedStyles = {
    overflow: body.style.overflow,
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
    width: body.style.width,
  };
  body.style.overflow = "hidden";
  body.style.position = "fixed";
  body.style.top = `-${savedScrollY}px`;
  body.style.left = "0";
  body.style.right = "0";
  body.style.width = "100%";
  document.documentElement.style.overflow = "hidden";
  document.addEventListener("touchmove", onTouchMove, { passive: false });
}

// 鎖定中 window.scrollY 會是 0（body fixed），需要原本位置時用這個
export function getLockedScrollY(): number | null {
  return lockCount > 0 ? savedScrollY : null;
}

export function unlockBodyScroll() {
  if (!import.meta.client || lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;
  const body = document.body;
  body.style.overflow = savedStyles.overflow || "";
  body.style.position = savedStyles.position || "";
  body.style.top = savedStyles.top || "";
  body.style.left = savedStyles.left || "";
  body.style.right = savedStyles.right || "";
  body.style.width = savedStyles.width || "";
  document.documentElement.style.overflow = "";
  document.removeEventListener("touchmove", onTouchMove);
  window.scrollTo(0, savedScrollY);
}
