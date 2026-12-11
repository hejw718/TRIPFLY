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
}

export function useAuth() {
  const user = useState<AuthUser | null>('tripfly_auth_user', () => null)
  const configured = useState<boolean>('tripfly_auth_configured', () => false)
  const loaded = useState<boolean>('tripfly_auth_loaded', () => false)
  const accountTrips = useState<AccountTripRecord[]>('tripfly_account_trips', () => [])

  async function fetchMe(force = false) {
    if (loaded.value && !force) return
    try {
      const res = await $fetch<{
        configured?: boolean
        user?: AuthUser | null
        trips?: AccountTripRecord[]
      }>('/api/auth/me')
      configured.value = Boolean(res?.configured)
      user.value = res?.user || null
      accountTrips.value = Array.isArray(res?.trips) ? res.trips : []
    } catch {
      user.value = null
      accountTrips.value = []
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
      accountTrips.value = []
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
    fetchMe,
    loginWithGoogle,
    logout,
    syncTripToAccount,
    removeTripFromAccount,
  }
}
