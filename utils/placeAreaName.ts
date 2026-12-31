/**
 * 名稱是「一區」而不是「一家店」：街區、市場、公園、圖書館這類。
 * 清單卡點心判定與貼紙配圖共用——這類地點 tags 就算有咖啡／小吃，
 * 也不是一家點心咖啡店（2026-12-27 全站盤點：星空圖書館、益善洞韓屋街、
 * 白色戀人公園都被 tags 誤標）。
 */
export const PLACE_AREA_NAME = /圖書館|韓屋街|中華街|南京町|咖啡街|商店街|市場|商圈|公園|文化村|住宅區|海水浴場/

export function isPlaceAreaName(name: string | undefined | null): boolean {
  if (!name) return false
  // 剝除括號內的位置備註（例如「勳勳糖餅（望遠市場）」主體是糖餅店，不是市場商圈）
  const mainName = name.replace(/[（(][^）)]*[）)]/g, '').trim()
  return PLACE_AREA_NAME.test(mainName)
}
