// 帳號行程摘要比對：開頁自動同步前先比，摘要沒變就不送、不寫 KV、不蓋編輯時間。
// updatedAt 是行程本身的最後編輯時間，不是「打開的時間」。
export interface AccountTripSummary {
  id: string
  editKey?: string
  title: string
  cityId: string
  daysCount: number
  stopsCount: number
  startDate?: string
  updatedAt?: string
  substantive?: boolean
}

export function isSameAccountTripSummary(
  a: AccountTripSummary | undefined | null,
  b: AccountTripSummary | undefined | null,
): boolean {
  if (!a || !b) return false
  return (
    a.id === b.id &&
    (a.editKey || undefined) === (b.editKey || undefined) &&
    a.title === b.title &&
    a.cityId === b.cityId &&
    a.daysCount === b.daysCount &&
    a.stopsCount === b.stopsCount &&
    (a.startDate || undefined) === (b.startDate || undefined) &&
    (a.updatedAt || undefined) === (b.updatedAt || undefined) &&
    (a.substantive || undefined) === (b.substantive || undefined)
  )
}
