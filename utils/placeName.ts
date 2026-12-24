/** 顯示用短名：去掉括號補充（英文名、分店、別名），「釜山樂天世界（Lotte World Adventure Busan）」→「釜山樂天世界」；去完是空的就用原名 */
export function shortPlaceName(name: string): string {
  const short = name.replace(/（[^）]*）|\([^)]*\)/g, '').trim()
  return short || name.trim()
}
