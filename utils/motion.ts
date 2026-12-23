/** 使用者有開「減少動態效果」：捲動不做平滑動畫 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

/** scrollIntoView／scrollTo 的 behavior：尊重減少動態效果 */
export function preferredScrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}
