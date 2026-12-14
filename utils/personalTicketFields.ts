import type { PlannerState } from '~/types/travel'

/**
 * 個人票券資訊（每站的憑證連結、訂單編號，套票的購買來源與憑證連結）只存在作者自己的裝置；
 * 雲端行程不保存這些欄位（見 server/utils/tripStore.ts 的 stripPersonalTicketFields）。
 *
 * 規劃器載入雲端版時會整份覆蓋本機副本，所以覆蓋前先用這個函式把本機副本的個人欄位補回雲端版：
 * - 套票：雲端版沒有的購買來源／憑證連結，從本機帶回。
 * - 每站票券：依「同一天、同一景點、第幾次出現」對應（站點順序可能被共編者改過，不能用 index），
 *   只補進雲端版仍存在的票券紀錄；共編者已經取消的票券不會被加回來。
 *
 * 會直接修改並回傳 cloudPlan。
 */
export function restorePersonalTicketFields(
  cloudPlan: PlannerState,
  localPlan: PlannerState | null | undefined,
): PlannerState {
  if (!localPlan || !Array.isArray(localPlan.days)) return cloudPlan

  if (localPlan.ownedPassLinks && Object.keys(localPlan.ownedPassLinks).length) {
    cloudPlan.ownedPassLinks = { ...localPlan.ownedPassLinks, ...(cloudPlan.ownedPassLinks || {}) }
  }
  if (localPlan.ownedPassSources && Object.keys(localPlan.ownedPassSources).length) {
    cloudPlan.ownedPassSources = { ...localPlan.ownedPassSources, ...(cloudPlan.ownedPassSources || {}) }
  }

  for (const localDay of localPlan.days) {
    if (!localDay.tickets) continue
    const cloudDay = cloudPlan.days.find((d) => d.dayNumber === localDay.dayNumber)
    if (!cloudDay?.tickets) continue

    for (const [key, localTicket] of Object.entries(localDay.tickets)) {
      if (!localTicket || (!localTicket.ticketUrl && !localTicket.note)) continue
      const localIdx = Number(key)
      const placeId = localDay.placeIds[localIdx]
      if (!placeId) continue
      const occurrence = localDay.placeIds.slice(0, localIdx).filter((id) => id === placeId).length
      const cloudIdx = nthIndexOf(cloudDay.placeIds, placeId, occurrence)
      const cloudTicket = cloudIdx >= 0 ? cloudDay.tickets[cloudIdx] : undefined
      if (!cloudTicket) continue
      if (!cloudTicket.ticketUrl && localTicket.ticketUrl) cloudTicket.ticketUrl = localTicket.ticketUrl
      if (!cloudTicket.note && localTicket.note) cloudTicket.note = localTicket.note
    }
  }
  return cloudPlan
}

function nthIndexOf(list: string[], value: string, n: number): number {
  let seen = 0
  for (let i = 0; i < list.length; i++) {
    if (list[i] !== value) continue
    if (seen === n) return i
    seen++
  }
  return -1
}
