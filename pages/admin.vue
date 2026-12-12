<script setup lang="ts">
// 管理後台（最高權限）：下架／隱藏／改暱稱任何旅人投稿、封鎖暱稱。
// 權限由 server 以登入 email 判斷，前端只負責顯示；非管理員 API 會回 403。
useSeoMeta({ title: '管理後台' })
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

interface AdminItinerary {
  slug: string
  title: string
  authorName: string
  cityName: string
  daysCount: number
  publishedAt: string
  updatedAt: string
  hidden: boolean
  hasOwner: boolean
}
interface BlockedNickname {
  nickname: string
  blockedAt: string
  blockedBy: string
}

const { user: authUser, isAdmin, loaded: authLoaded, fetchMe, loginWithGoogle } = useAuth()
const itineraries = ref<AdminItinerary[]>([])
const blocked = ref<BlockedNickname[]>([])
const loading = ref(true)
const errorText = ref('')
const busySlug = ref('')
const renameDrafts = ref<Record<string, string>>({})
const searchQuery = ref('')

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return itineraries.value
  return itineraries.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q),
  )
})

async function load() {
  loading.value = true
  errorText.value = ''
  try {
    const res = await $fetch<{
      itineraries: AdminItinerary[]
      blockedNicknames: BlockedNickname[]
    }>('/api/admin/itineraries')
    itineraries.value = res.itineraries || []
    blocked.value = res.blockedNicknames || []
    renameDrafts.value = Object.fromEntries(
      itineraries.value.map((item) => [item.slug, item.authorName]),
    )
  } catch (err: any) {
    errorText.value =
      err?.data?.statusMessage || err?.statusMessage || '載入失敗，請確認已用管理員帳號登入。'
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await fetchMe(true)
  if (isAdmin.value) await load()
  else loading.value = false
})

async function patchItem(item: AdminItinerary, patch: { authorName?: string; hidden?: boolean }) {
  busySlug.value = item.slug
  try {
    const res = await $fetch<{ authorName: string; hidden: boolean }>(
      `/api/admin/itineraries/${encodeURIComponent(item.slug)}`,
      { method: 'PATCH', body: patch },
    )
    item.authorName = res.authorName
    item.hidden = res.hidden
    renameDrafts.value[item.slug] = res.authorName
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '修改失敗，請稍後再試。')
  } finally {
    busySlug.value = ''
  }
}

async function unpublishItem(item: AdminItinerary) {
  if (!window.confirm(`下架「${item.title}」（${item.authorName}）？下架後公開頁就看不到了。`)) return
  busySlug.value = item.slug
  try {
    await $fetch(`/api/itineraries/${encodeURIComponent(item.slug)}`, { method: 'DELETE' })
    itineraries.value = itineraries.value.filter((i) => i.slug !== item.slug)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '下架失敗，請稍後再試。')
  } finally {
    busySlug.value = ''
  }
}

async function blockAuthor(item: AdminItinerary) {
  if (!item.authorName) return
  if (
    !window.confirm(
      `封鎖暱稱「${item.authorName}」？之後不能再用這個暱稱發布，他已發布的行程也會一併下架。`,
    )
  )
    return
  busySlug.value = item.slug
  try {
    const res = await $fetch<{ removedCount: number; blockedNicknames: BlockedNickname[] }>(
      '/api/admin/block-nickname',
      { method: 'POST', body: { nickname: item.authorName } },
    )
    blocked.value = res.blockedNicknames || []
    await load()
    window.alert(`已封鎖「${item.authorName}」，下架 ${res.removedCount} 篇行程。`)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '封鎖失敗，請稍後再試。')
  } finally {
    busySlug.value = ''
  }
}

async function unblock(entry: BlockedNickname) {
  if (!window.confirm(`解除封鎖暱稱「${entry.nickname}」？`)) return
  try {
    const res = await $fetch<{ blockedNicknames: BlockedNickname[] }>(
      `/api/admin/block-nickname?nickname=${encodeURIComponent(entry.nickname)}`,
      { method: 'DELETE' },
    )
    blocked.value = res.blockedNicknames || []
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '解除封鎖失敗，請稍後再試。')
  }
}

function formatDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('zh-TW')
}
</script>

<template>
  <main class="mx-auto w-full min-w-0 max-w-3xl px-4 py-8 sm:px-6">
    <h1 class="text-2xl font-bold text-[#1E3240]">
      管理後台
    </h1>
    <p class="mt-1 text-sm text-[#5B7183]">
      旅人公開投稿管控：下架、隱藏、改暱稱、封鎖暱稱。
    </p>

    <div v-if="!authLoaded || loading" class="mt-8 text-sm text-[#5B7183]">
      載入中…
    </div>

    <div v-else-if="!authUser" class="mt-8 rounded-2xl border border-[#D7E1E8] bg-white p-5">
      <p class="text-sm text-[#3C5464]">
        請先用管理員 Google 帳號登入。
      </p>
      <button
        type="button"
        class="mt-3 inline-flex h-11 items-center rounded-full bg-[#4A6B5D] px-5 text-sm font-semibold text-white"
        @click="loginWithGoogle('/admin')"
      >
        Google 登入
      </button>
    </div>

    <div v-else-if="!isAdmin" class="mt-8 rounded-2xl border border-[#D7E1E8] bg-white p-5 text-sm text-[#3C5464]">
      目前登入的帳號（{{ authUser.email }}）沒有管理權限。
    </div>

    <template v-else>
      <p v-if="errorText" class="mt-6 rounded-xl bg-[#FDF0EC] px-4 py-3 text-sm text-[#9C4221]">
        {{ errorText }}
      </p>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="搜尋標題、暱稱或 slug"
        class="mt-6 h-11 w-full rounded-full border border-[#D7E1E8] bg-white px-4 text-sm text-[#1E3240] outline-none focus:border-[#4A6B5D]"
      >

      <p class="mt-4 text-xs text-[#7B91A1]">
        共 {{ filtered.length }} 篇旅人投稿
      </p>

      <ul class="mt-3 space-y-3">
        <li
          v-for="item in filtered"
          :key="item.slug"
          class="rounded-2xl border border-[#D7E1E8] bg-white p-4"
          :class="item.hidden ? 'opacity-60' : ''"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <NuxtLink
              :to="`/itinerary/${item.slug}`"
              target="_blank"
              class="min-w-0 break-words font-semibold text-[#1E3240] underline-offset-4 hover:underline"
            >
              {{ item.title }}
            </NuxtLink>
            <span v-if="item.hidden" class="rounded-full bg-[#FDF0EC] px-2 py-0.5 text-[11px] font-semibold text-[#9C4221]">
              已隱藏
            </span>
          </div>
          <p class="mt-1 text-xs text-[#7B91A1]">
            {{ item.cityName }}・{{ item.daysCount }} 天・發布 {{ formatDate(item.publishedAt || item.updatedAt) }}・{{ item.hasOwner ? '已綁帳號' : '訪客發布' }}
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <input
              v-model="renameDrafts[item.slug]"
              type="text"
              maxlength="20"
              aria-label="作者暱稱"
              class="h-9 min-w-0 flex-1 rounded-full border border-[#D7E1E8] px-3 text-sm text-[#1E3240] outline-none focus:border-[#4A6B5D]"
            >
            <button
              type="button"
              :disabled="busySlug === item.slug || renameDrafts[item.slug] === item.authorName"
              class="h-9 rounded-full border border-[#4A6B5D] px-3 text-xs font-semibold text-[#4A6B5D] disabled:opacity-40"
              @click="patchItem(item, { authorName: renameDrafts[item.slug] })"
            >
              改暱稱
            </button>
          </div>

          <div class="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              :disabled="busySlug === item.slug"
              class="h-9 rounded-full bg-[#EEF3F1] px-3 text-xs font-semibold text-[#3C5464] disabled:opacity-40"
              @click="patchItem(item, { hidden: !item.hidden })"
            >
              {{ item.hidden ? '顯示回來' : '隱藏' }}
            </button>
            <button
              type="button"
              :disabled="busySlug === item.slug"
              class="h-9 rounded-full bg-[#FDF0EC] px-3 text-xs font-semibold text-[#9C4221] disabled:opacity-40"
              @click="unpublishItem(item)"
            >
              下架
            </button>
            <button
              type="button"
              :disabled="busySlug === item.slug || !item.authorName"
              class="h-9 rounded-full bg-[#9C4221] px-3 text-xs font-semibold text-white disabled:opacity-40"
              @click="blockAuthor(item)"
            >
              封鎖暱稱
            </button>
          </div>
        </li>
      </ul>

      <h2 class="mt-10 text-lg font-bold text-[#1E3240]">
        已封鎖暱稱
      </h2>
      <p v-if="!blocked.length" class="mt-2 text-sm text-[#7B91A1]">
        目前沒有封鎖任何暱稱。
      </p>
      <ul v-else class="mt-3 space-y-2">
        <li
          v-for="entry in blocked"
          :key="entry.nickname"
          class="flex flex-wrap items-center gap-2 rounded-2xl border border-[#D7E1E8] bg-white px-4 py-3"
        >
          <span class="min-w-0 break-words text-sm font-semibold text-[#1E3240]">{{ entry.nickname }}</span>
          <span class="text-xs text-[#7B91A1]">{{ formatDate(entry.blockedAt) }} 封鎖</span>
          <button
            type="button"
            class="ml-auto h-9 rounded-full bg-[#EEF3F1] px-3 text-xs font-semibold text-[#3C5464]"
            @click="unblock(entry)"
          >
            解除封鎖
          </button>
        </li>
      </ul>
    </template>
  </main>
</template>
