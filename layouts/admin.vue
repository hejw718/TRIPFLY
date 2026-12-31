<script setup lang="ts">
import '~/assets/css/admin.css'
import BottomSheet from '~/components/ui/BottomSheet.vue'

const route = useRoute()
const { user, loaded, isAdminRole, toast, fetchAdminMe, logoutAdmin } = useAdminAuth()
const drawerOpen = ref(false)
const accountMenuOpen = ref(false)

useHead({
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

const navItems = computed(() => {
  const items = [
    { to: '/admin/settings', label: '網站設定', match: '/admin/settings' },
    { to: '/admin/itineraries', label: '行程靈感', match: '/admin/itineraries' },
    { to: '/admin/places', label: '景點餐廳', match: '/admin/places' },
    { to: '/admin/links', label: '短網址工具', match: '/admin/links' },
    { to: '/admin/blocked', label: '封鎖名單', match: '/admin/blocked' }
  ]
  if (isAdminRole.value) {
    items.push({ to: '/admin/users', label: '帳號管理', match: '/admin/users' })
  }
  return items
})

function isActiveNav(match: string): boolean {
  return route.path === match || route.path.startsWith(`${match}/`)
}

watch(
  () => route.path,
  () => {
    drawerOpen.value = false
    accountMenuOpen.value = false
  }
)

onMounted(async () => {
  const me = await fetchAdminMe(true)
  if (!me && route.path !== '/admin/login') {
    await navigateTo(`/admin/login?next=${encodeURIComponent(route.fullPath)}`)
  }
})
</script>

<template>
  <div class="admin-shell flex min-h-screen flex-col">
    <!-- 上方標題列 -->
    <header
      class="sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 sm:px-6"
      style="background-color: var(--admin-surface); border-color: var(--admin-border);"
    >
      <div class="flex items-center gap-3 min-w-0">
        <button
          type="button"
          class="admin-btn-secondary flex h-9 w-9 items-center justify-center lg:hidden"
          aria-label="開啟功能選單"
          @click="drawerOpen = !drawerOpen"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <NuxtLink to="/admin/itineraries" class="flex items-center gap-2 min-w-0">
          <span class="truncate text-card font-bold" style="color: var(--admin-text);">直直走管理後台</span>
        </NuxtLink>
      </div>

      <div class="flex items-center gap-2 sm:gap-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          class="admin-btn-secondary inline-flex h-9 items-center gap-1 px-3 text-desc"
        >
          查看官網
          <span aria-hidden="true">↗</span>
        </a>

        <div v-if="user" class="relative">
          <button
            type="button"
            class="admin-btn-secondary inline-flex h-9 items-center gap-2 px-3 text-desc"
            :aria-expanded="accountMenuOpen"
            @click="accountMenuOpen = !accountMenuOpen"
          >
            <span class="max-w-[110px] truncate font-medium">{{ user.name }}</span>
            <span
              class="hidden sm:inline-block rounded-full px-2 py-0.5 text-mini font-medium"
              :class="user.role === 'admin' ? 'admin-badge-accent' : 'admin-badge-muted'"
            >
              {{ user.role === 'admin' ? '管理員' : '編輯人員' }}
            </span>
          </button>

          <div
            v-if="accountMenuOpen"
            class="admin-card absolute right-0 mt-1.5 w-56 p-2 shadow-lg z-40"
          >
            <div class="border-b px-2.5 py-2 mb-1" style="border-color: var(--admin-border);">
              <p class="truncate text-desc font-semibold">{{ user.name }}</p>
              <p class="truncate text-mini" style="color: var(--admin-muted);">{{ user.email }}</p>
            </div>
            <button
              type="button"
              class="w-full rounded-lg px-2.5 py-2 text-left text-desc font-medium hover:opacity-80"
              style="color: var(--admin-danger);"
              @click="logoutAdmin"
            >
              登出後台
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 手機版選單抽屜（使用共用 BottomSheet，避免 iOS 捲動穿透） -->
    <BottomSheet
      :open="drawerOpen"
      label="後台導覽選單"
      panel-class="sm:max-w-sm"
      @close="drawerOpen = false"
    >
      <div data-scroll-lock-allow class="space-y-3 px-4 py-2 overscroll-contain">
        <div class="flex items-center justify-between">
          <span class="text-card font-bold">功能選單</span>
          <button
            type="button"
            class="admin-btn-secondary flex h-8 w-8 items-center justify-center text-body"
            aria-label="關閉選單"
            @click="drawerOpen = false"
          >
            ×
          </button>
        </div>
        <nav class="space-y-1">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center rounded-xl px-3 py-2.5 text-body font-medium transition-colors"
            :style="
              isActiveNav(item.match)
                ? 'background-color: var(--admin-accent-soft); color: var(--admin-accent); font-weight: 700;'
                : 'color: var(--admin-text);'
            "
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
      </div>
    </BottomSheet>

    <!-- 主體區：桌機左側選單＋右側內容 -->
    <div class="flex flex-1 min-h-0">
      <aside
        class="hidden w-56 shrink-0 border-r p-4 lg:block"
        style="background-color: var(--admin-surface); border-color: var(--admin-border);"
      >
        <nav class="space-y-1" aria-label="後台側邊選單">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center rounded-xl px-3 py-2.5 text-desc font-medium transition-colors"
            :style="
              isActiveNav(item.match)
                ? 'background-color: var(--admin-accent-soft); color: var(--admin-accent); font-weight: 700;'
                : 'color: var(--admin-text);'
            "
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
      </aside>

      <main class="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-7">
        <div v-if="!loaded" class="py-16 text-center text-desc" style="color: var(--admin-muted);">
          正在確認登入狀態…
        </div>
        <div v-else-if="user" class="mx-auto max-w-5xl">
          <slot />
        </div>
      </main>
    </div>

    <!-- 全站操作結果提示條 -->
    <div
      v-if="toast"
      role="status"
      aria-live="polite"
      class="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-desc font-medium shadow-lg"
      :style="
        toast.type === 'error'
          ? 'background-color: var(--admin-danger-soft); border-color: var(--admin-danger); color: var(--admin-danger);'
          : 'background-color: var(--admin-accent-soft); border-color: var(--admin-accent); color: var(--admin-accent);'
      "
    >
      {{ toast.message }}
    </div>
  </div>
</template>
