// 個人票券資訊（購買來源／憑證連結）只存這台裝置，不進雲端行程：
// 同行的人各自在自己手機貼自己的憑證，手冊傳出去不會帶到作者的票。
export interface PersonalTicket {
  source?: string
  link?: string
}

function storageKey(tripId: string): string {
  return `smoothway:personal-tickets:${tripId}`
}

export function loadPersonalTickets(tripId: string): Record<string, PersonalTicket> {
  if (!import.meta.client || !tripId) return {}
  try {
    const raw = window.localStorage.getItem(storageKey(tripId))
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePersonalTickets(
  tripId: string,
  tickets: Record<string, PersonalTicket>,
): void {
  if (!import.meta.client || !tripId) return
  try {
    window.localStorage.setItem(storageKey(tripId), JSON.stringify(tickets))
  } catch {
    // 私密瀏覽等情況存不進去就略過，不擋編輯
  }
}

/** 本機儲存是否可用（無痕模式常存不進去或關閉即清除） */
export function personalStorageAvailable(): boolean {
  if (!import.meta.client) return false
  try {
    const probe = 'smoothway:storage-probe'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}
