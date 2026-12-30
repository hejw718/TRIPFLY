export interface AdminSessionInfo {
  id: string
  email: string
  name: string
  role: 'admin' | 'editor'
  authSource: 'password' | 'google'
}

export interface AdminToastState {
  id: number
  type: 'success' | 'error'
  message: string
}

export function useAdminAuth() {
  const user = useState<AdminSessionInfo | null>('admin_auth_user', () => null)
  const loaded = useState<boolean>('admin_auth_loaded', () => false)
  const toast = useState<AdminToastState | null>('admin_toast', () => null)

  let toastTimer: ReturnType<typeof setTimeout> | null = null

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast.value = { id: Date.now(), type, message }
    if (import.meta.client) {
      if (toastTimer) clearTimeout(toastTimer)
      toastTimer = setTimeout(() => {
        toast.value = null
      }, 3600)
    }
  }

  async function fetchAdminMe(force = false): Promise<AdminSessionInfo | null> {
    if (loaded.value && !force) return user.value
    try {
      const res = await $fetch<{ user: AdminSessionInfo | null }>('/api/admin/auth/me')
      user.value = res.user
    } catch {
      user.value = null
    } finally {
      loaded.value = true
    }
    return user.value
  }

  async function logoutAdmin(): Promise<void> {
    try {
      await $fetch('/api/admin/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      loaded.value = true
    }
    await navigateTo('/admin/login')
  }

  return {
    user,
    loaded,
    isAdminRole: computed(() => user.value?.role === 'admin'),
    toast,
    showToast,
    fetchAdminMe,
    logoutAdmin
  }
}
