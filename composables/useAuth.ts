export interface AuthUser {
  sub: string
  email: string
  name: string
  picture?: string
}

export interface AccountTripRecord {
  id: string
  editKey?: string
  title: string
  cityId: string
  daysCount: number
  stopsCount: number
  startDate?: string
  updatedAt: string
  substantive?: boolean
}

export interface PublishedRecord {
  slug: string
  title: string
  authorName: string
  sourcePlannerId: string
  publishedAt: string
  updatedAt: string
}

export function useAuth() {
  const user = useState<AuthUser | null>('tripfly_auth_user', () => null)
  const configured = useState<boolean>('tripfly_auth_configured', () => false)
  const loaded = useState<boolean>('tripfly_auth_loaded', () => false)
  const accountTrips = useState<AccountTripRecord[]>('tripfly_account_trips', () => [])
  // 公開分享署名暱稱（存帳號，不用 Google 名字）；我發布過的行程清單
  const nickname = useState<string>('tripfly_auth_nickname', () => '')
  const published = useState<PublishedRecord[]>('tripfly_auth_published', () => [])
  const isAdmin = useState<boolean>('tripfly_auth_is_admin', () => false)

  async function fetchMe(force = false) {
    if (loaded.value && !force) return
    try {
      const res = await $fetch<{
        configured?: boolean
        user?: AuthUser | null
        nickname?: string
        trips?: AccountTripRecord[]
        isAdmin?: boolean
      }>('/api/auth/me')
      configured.value = Boolean(res?.configured)
      user.value = res?.user || null
      nickname.value = typeof res?.nickname === 'string' ? res.nickname : ''
      accountTrips.value = Array.isArray(res?.trips) ? res.trips : []
      isAdmin.value = Boolean(res?.isAdmin)
    } catch {
      user.value = null
      nickname.value = ''
      accountTrips.value = []
      isAdmin.value = false
    } finally {
      loaded.value = true
    }
  }

  function loginWithGoogle(returnTo?: string) {
    if (!import.meta.client) return
    const target = returnTo || `${window.location.pathname}${window.location.search}${window.location.hash}`
    window.location.href = `/api/auth/google?returnTo=${encodeURIComponent(target)}`
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // 略過網路失敗
    } finally {
      user.value = null
      nickname.value = ''
      accountTrips.value = []
      published.value = []
      isAdmin.value = false
    }
  }

  async function fetchPublished() {
    if (!user.value) {
      published.value = []
      return
    }
    try {
      const res = await $fetch<{ published?: PublishedRecord[] }>('/api/auth/published')
      published.value = Array.isArray(res?.published) ? res.published : []
    } catch {
      // 略過，保留舊清單
    }
  }

  async function unpublish(slug: string): Promise<boolean> {
    try {
      await $fetch(`/api/itineraries/${encodeURIComponent(slug)}`, { method: 'DELETE' })
      published.value = published.value.filter((item) => item.slug !== slug)
      return true
    } catch {
      return false
    }
  }

  async function syncTripToAccount(record: Omit<AccountTripRecord, 'updatedAt'>) {
    if (!user.value || !record.id || record.id === 'new') return
    try {
      const res = await $fetch<{ ok?: boolean; trips?: AccountTripRecord[] }>('/api/auth/trips', {
        method: 'POST',
        body: record,
      })
      if (Array.isArray(res?.trips)) {
        accountTrips.value = res.trips
      }
    } catch {
      // 靜默失敗，不影響正常排程
    }
  }

  async function removeTripFromAccount(tripId: string) {
    if (!user.value || !tripId) return
    try {
      const res = await $fetch<{ ok?: boolean; trips?: AccountTripRecord[] }>(
        `/api/auth/trips/${encodeURIComponent(tripId)}`,
        { method: 'DELETE' },
      )
      if (Array.isArray(res?.trips)) {
        accountTrips.value = res.trips
      }
    } catch {
      // 略過刪除失敗
    }
  }

  return {
    user,
    configured,
    loaded,
    accountTrips,
    nickname,
    published,
    isAdmin,
    fetchMe,
    fetchPublished,
    unpublish,
    loginWithGoogle,
    logout,
    syncTripToAccount,
    removeTripFromAccount,
  }
}
