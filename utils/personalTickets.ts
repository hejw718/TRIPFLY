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

/** 登入帳號存的個人票券；未登入回 null */
export async function fetchAccountTickets(
  tripId: string,
): Promise<Record<string, PersonalTicket> | null> {
  if (!import.meta.client || !tripId) return null
  try {
    const res = await $fetch<{ tickets: Record<string, PersonalTicket> }>(
      '/api/auth/tickets',
      { query: { tripId } },
    )
    return res.tickets || {}
  } catch {
    return null
  }
}

/** 把個人票券同步到登入帳號；未登入靜默略過（只存本機） */
export function pushAccountTickets(
  tripId: string,
  tickets: Record<string, PersonalTicket>,
): void {
  if (!import.meta.client || !tripId) return
  void $fetch('/api/auth/tickets', {
    method: 'POST',
    body: { tripId, tickets },
  }).catch(() => {})
}

/** 本機與帳號合併：兩邊都有時以本機最新編輯為準，缺的互相補齊 */
export function mergePersonalTickets(
  local: Record<string, PersonalTicket>,
  account: Record<string, PersonalTicket>,
): Record<string, PersonalTicket> {
  const merged: Record<string, PersonalTicket> = { ...account }
  for (const [passId, item] of Object.entries(local)) {
    merged[passId] = {
      source: item.source || merged[passId]?.source,
      link: item.link || merged[passId]?.link,
    }
  }
  return merged
}
