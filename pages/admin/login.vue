<script setup lang="ts">
import '~/assets/css/admin.css'

definePageMeta({ layout: false })
useSeoMeta({ title: '後台登入' })
useHead({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] })

const route = useRoute()
const { fetchAdminMe } = useAdminAuth()
const { loginWithGoogle } = useAuth()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const rememberMe = ref(false)
const submitting = ref(false)
const errorMessage = ref('')

const nextPath = computed(() => {
  const raw = typeof route.query.next === 'string' ? route.query.next : ''
  return raw.startsWith('/admin') && raw !== '/admin/login' ? raw : '/admin/itineraries'
})

onMounted(async () => {
  const me = await fetchAdminMe(true)
  if (me) {
    await navigateTo(nextPath.value)
  }
})

async function handlePasswordLogin() {
  if (submitting.value) return
  errorMessage.value = ''
  if (!email.value.trim() || !password.value) {
    errorMessage.value = '請輸入電子信箱與密碼。'
    return
  }
  submitting.value = true
  try {
    await $fetch('/api/admin/auth/login', {
      method: 'POST',
      body: {
        email: email.value.trim(),
        password: password.value,
        rememberMe: rememberMe.value
      }
    })
    await fetchAdminMe(true)
    await navigateTo(nextPath.value)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    errorMessage.value =
      err?.data?.statusMessage ||
      err?.statusMessage ||
      '登入失敗，請確認電子信箱與密碼是否正確。'
  } finally {
    submitting.value = false
  }
}

function handleGoogleLogin() {
  loginWithGoogle(nextPath.value)
}
</script>

<template>
  <div class="admin-shell flex min-h-screen items-center justify-center px-4 py-10">
    <div class="admin-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div class="space-y-1">
        <p class="text-mini font-semibold tracking-wider" style="color: var(--admin-accent);">
          直直走 SMOOTHWAY
        </p>
        <h1 class="text-page font-bold">內容管理後台</h1>
        <p class="text-desc" style="color: var(--admin-muted);">
          請登入管理員或編輯人員帳號以管理網站內容。
        </p>
      </div>

      <!-- 維持既有 Google 管理員一鍵登入 -->
      <button
        type="button"
        class="admin-btn-primary flex h-11 w-full items-center justify-center gap-2 text-body"
        @click="handleGoogleLogin"
      >
        使用 Google 管理員帳號登入
      </button>

      <div class="relative flex items-center py-1">
        <div class="flex-1 border-t" style="border-color: var(--admin-border);" />
        <span class="px-3 text-mini" style="color: var(--admin-muted);">或使用電子信箱與密碼</span>
        <div class="flex-1 border-t" style="border-color: var(--admin-border);" />
      </div>

      <form class="space-y-4" @submit.prevent="handlePasswordLogin">
        <div class="space-y-1.5">
          <label for="admin-login-email" class="block text-label font-semibold">電子信箱</label>
          <input
            id="admin-login-email"
            v-model="email"
            type="email"
            autocomplete="username"
            required
            placeholder="請輸入電子信箱"
            class="admin-input"
          >
        </div>

        <div class="space-y-1.5">
          <label for="admin-login-password" class="block text-label font-semibold">密碼</label>
          <div class="relative">
            <input
              id="admin-login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
              placeholder="請輸入密碼"
              class="admin-input pr-16"
            >
            <button
              type="button"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-mini font-medium"
              style="color: var(--admin-muted);"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? '隱藏' : '顯示' }}
            </button>
          </div>
        </div>

        <label class="flex cursor-pointer items-start gap-2.5 text-desc">
          <input
            v-model="rememberMe"
            type="checkbox"
            class="mt-0.5 h-4 w-4 shrink-0"
            style="accent-color: var(--admin-accent);"
          >
          <span>
            保持登入 30 天
            <span class="block text-mini" style="color: var(--admin-muted);">
              未勾選時，關閉瀏覽器即自動登出，最長 12 小時。
            </span>
          </span>
        </label>

        <p
          v-if="errorMessage"
          role="alert"
          class="rounded-xl px-3.5 py-2.5 text-desc font-medium"
          style="background-color: var(--admin-danger-soft); color: var(--admin-danger);"
        >
          {{ errorMessage }}
        </p>

        <button
          type="submit"
          class="admin-btn-secondary h-11 w-full text-body font-semibold"
          :disabled="submitting"
        >
          {{ submitting ? '登入驗證中…' : '以信箱與密碼登入' }}
        </button>
      </form>

      <div class="pt-1 text-center">
        <a href="/" class="text-desc hover:underline" style="color: var(--admin-muted);">
          返回直直走官網
        </a>
      </div>
    </div>
  </div>
</template>
