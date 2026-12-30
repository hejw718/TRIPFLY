<script setup lang="ts">
import AdminConfirmDialog from '~/components/admin/AdminConfirmDialog.vue'
import { ADMIN_LOCALES } from '~/config/adminLocales'
import { getItineraryCover } from '~/utils/itineraryCover'
import type { FaqItem } from '~/types/travel'

definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '行程靈感管理' })

interface AdminItineraryRow {
  slug: string
  title: string
  authorName: string
  cityName: string
  daysCount: number
  travelStyle: string
  publishedAt: string
  updatedAt: string
  hidden: boolean
  hasOwner: boolean
  editorial: boolean
  routeKind: 'pass' | null
  authorBio: string
  faqs: FaqItem[]
  coverImageUrl: string
}

const HOME_DISPLAY_LIMIT = 6
const { showToast } = useAdminAuth()

const loading = ref(true)
const items = ref<AdminItineraryRow[]>([])
const searchQuery = ref('')
const statusFilter = ref<'all' | 'visible' | 'hidden'>('all')
const selectedSlugs = ref<string[]>([])
const expandedSlug = ref('')
const busy = ref(false)
const dragSlug = ref('')

const confirmDelete = ref<{ open: boolean; slugs: string[]; label: string }>({
  open: false,
  slugs: [],
  label: ''
})

const isFiltering = computed(
  () => Boolean(searchQuery.value.trim()) || statusFilter.value !== 'all'
)

const visibleOrderSlugs = computed(() =>
  items.value.filter((i) => !i.hidden).map((i) => i.slug)
)

function isBeyondHomeLimit(item: AdminItineraryRow): boolean {
  if (item.hidden) return false
  const idx = visibleOrderSlugs.value.indexOf(item.slug)
  return idx >= HOME_DISPLAY_LIMIT
}

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return items.value.filter((item) => {
    if (statusFilter.value === 'visible' && item.hidden) return false
    if (statusFilter.value === 'hidden' && !item.hidden) return false
    if (!q) return true
    return (
      item.title.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      item.cityName.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q)
    )
  })
})

const allFilteredSelected = computed(
  () =>
    filteredItems.value.length > 0 &&
    filteredItems.value.every((i) => selectedSlugs.value.includes(i.slug))
)

function toggleSelectAll() {
  if (allFilteredSelected.value) {
    selectedSlugs.value = []
  } else {
    selectedSlugs.value = filteredItems.value.map((i) => i.slug)
  }
}

function toggleSelect(slug: string) {
  if (selectedSlugs.value.includes(slug)) {
    selectedSlugs.value = selectedSlugs.value.filter((s) => s !== slug)
  } else {
    selectedSlugs.value = [...selectedSlugs.value, slug]
  }
}

function coverFor(item: AdminItineraryRow): string {
  return getItineraryCover({
    slug: item.slug,
    cityId: 'tokyo',
    title: item.title,
    cityName: item.cityName,
    coverImageUrl: item.coverImageUrl || undefined
  })
}

async function loadList() {
  loading.value = true
  try {
    const res = await $fetch<{ itineraries: AdminItineraryRow[] }>('/api/admin/itineraries')
    items.value = res.itineraries || []
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    showToast(err?.data?.statusMessage || '讀取行程清單失敗，請重新整理。', 'error')
  } finally {
    loading.value = false
  }
}

async function toggleHidden(item: AdminItineraryRow) {
  if (busy.value) return
  busy.value = true
  try {
    await $fetch(`/api/admin/itineraries/${encodeURIComponent(item.slug)}`, {
      method: 'PATCH',
      body: { hidden: !item.hidden }
    })
    item.hidden = !item.hidden
    showToast(item.hidden ? `已下架「${item.title}」` : `已上架「${item.title}」`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '切換上架狀態失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

async function persistOrder(nextList: AdminItineraryRow[]) {
  busy.value = true
  try {
    await $fetch('/api/admin/itineraries/reorder', {
      method: 'POST',
      body: { slugs: nextList.map((i) => i.slug) }
    })
    items.value = nextList
    showToast('已更新排序並同步至前台。')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '儲存排序失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

async function moveItem(index: number, delta: -1 | 1) {
  if (isFiltering.value || busy.value) return
  const target = index + delta
  if (target < 0 || target >= items.value.length) return
  const next = [...items.value]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved!)
  await persistOrder(next)
}

function onDragStart(slug: string) {
  if (isFiltering.value) return
  dragSlug.value = slug
}

async function onDropRow(targetSlug: string) {
  if (isFiltering.value || !dragSlug.value || dragSlug.value === targetSlug || busy.value) {
    dragSlug.value = ''
    return
  }
  const fromIdx = items.value.findIndex((i) => i.slug === dragSlug.value)
  const toIdx = items.value.findIndex((i) => i.slug === targetSlug)
  dragSlug.value = ''
  if (fromIdx === -1 || toIdx === -1) return
  const next = [...items.value]
  const [moved] = next.splice(fromIdx, 1)
  next.splice(toIdx, 0, moved!)
  await persistOrder(next)
}

async function runBatch(action: 'publish' | 'hide') {
  if (!selectedSlugs.value.length || busy.value) return
  busy.value = true
  try {
    const res = await $fetch<{ ok: boolean; affected: number }>('/api/admin/itineraries/batch', {
      method: 'POST',
      body: { action, slugs: selectedSlugs.value }
    })
    selectedSlugs.value = []
    await loadList()
    showToast(action === 'publish' ? `已批次上架 ${res.affected} 筆行程。` : `已批次下架 ${res.affected} 筆行程。`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '批次操作失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

function requestDelete(slugs: string[], label: string) {
  confirmDelete.value = { open: true, slugs, label }
}

async function executeDelete() {
  if (!confirmDelete.value.slugs.length || busy.value) return
  busy.value = true
  try {
    await $fetch('/api/admin/itineraries/batch', {
      method: 'POST',
      body: { action: 'delete', slugs: confirmDelete.value.slugs }
    })
    selectedSlugs.value = selectedSlugs.value.filter(
      (s) => !confirmDelete.value.slugs.includes(s)
    )
    confirmDelete.value = { open: false, slugs: [], label: '' }
    await loadList()
    showToast('已永久刪除所選行程。')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '刪除失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

onMounted(loadList)
</script>

<template>
  <div class="space-y-5">
    <!-- 頁首：麵包屑、大標題與右側主要按鈕 -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p class="text-mini" style="color: var(--admin-muted);">後台管理 / 行程靈感</p>
        <h1 class="text-page font-bold">行程靈感管理</h1>
      </div>
      <NuxtLink
        to="/planner/new"
        target="_blank"
        class="admin-btn-primary inline-flex h-10 items-center justify-center px-4 text-desc"
      >
        前往規劃器新增行程 ↗
      </NuxtLink>
    </div>

    <!-- 搜尋、篩選與批次操作列 -->
    <div class="admin-card p-4 space-y-3">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜尋行程標題、城市或作者署名…"
          aria-label="搜尋行程"
          class="admin-input sm:max-w-xs"
        >
        <select
          v-model="statusFilter"
          aria-label="依上架狀態篩選"
          class="admin-input sm:w-40"
        >
          <option value="all">全部狀態</option>
          <option value="visible">上架中</option>
          <option value="hidden">已下架</option>
        </select>
        <span v-if="isFiltering" class="text-mini" style="color: var(--admin-muted);">
          篩選或搜尋期間暫停拖曳與上下移排序
        </span>
      </div>

      <div
        v-if="selectedSlugs.length > 0"
        class="flex flex-wrap items-center gap-2 border-t pt-3"
        style="border-color: var(--admin-border);"
      >
        <span class="text-desc font-medium">已勾選 {{ selectedSlugs.length }} 筆：</span>
        <button type="button" class="admin-btn-secondary px-3 py-1.5 text-mini" :disabled="busy" @click="runBatch('publish')">
          批次上架
        </button>
        <button type="button" class="admin-btn-secondary px-3 py-1.5 text-mini" :disabled="busy" @click="runBatch('hide')">
          批次下架
        </button>
        <button
          type="button"
          class="admin-btn-danger px-3 py-1.5 text-mini"
          :disabled="busy"
          @click="requestDelete(selectedSlugs, `已勾選的 ${selectedSlugs.length} 筆行程`)"
        >
          批次刪除
        </button>
      </div>
    </div>

    <!-- 列表表格卡片 -->
    <div class="admin-card overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-desc" style="color: var(--admin-muted);">
        載入行程資料中…
      </div>

      <div v-else-if="items.length === 0" class="p-10 text-center space-y-2">
        <p class="text-body font-semibold">目前尚無任何公開行程資料</p>
        <p class="text-desc" style="color: var(--admin-muted);">
          請先透過前台規劃器建立行程並公開分享，即可於此管理上架狀態與排序。
        </p>
      </div>

      <div v-else-if="filteredItems.length === 0" class="p-10 text-center space-y-2">
        <p class="text-body font-semibold">找不到符合條件的行程</p>
        <p class="text-desc" style="color: var(--admin-muted);">
          請嘗試變更搜尋關鍵字，或將狀態篩選切回「全部狀態」。
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr
              class="border-b text-mini font-semibold"
              style="background-color: var(--admin-surface-muted); border-color: var(--admin-border); color: var(--admin-muted);"
            >
              <th class="w-10 px-3 py-3 text-center">排序</th>
              <th class="w-10 px-2 py-3 text-center">
                <input
                  type="checkbox"
                  :checked="allFilteredSelected"
                  aria-label="全選目前列表"
                  style="accent-color: var(--admin-accent);"
                  @change="toggleSelectAll"
                >
              </th>
              <th class="w-14 px-2 py-3">編號</th>
              <th class="w-24 px-2 py-3">縮圖</th>
              <th class="px-3 py-3">標題與摘要（點標題展開）</th>
              <th class="w-24 px-3 py-3 text-center">上架</th>
              <th class="w-28 px-3 py-3">更新時間</th>
              <th class="w-44 px-3 py-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(item, idx) in filteredItems" :key="item.slug">
              <tr
                class="border-b align-middle transition-colors"
                style="border-color: var(--admin-border);"
                :draggable="!isFiltering"
                @dragstart="onDragStart(item.slug)"
                @dragover.prevent
                @drop.prevent="onDropRow(item.slug)"
              >
                <td class="px-3 py-3 text-center">
                  <span
                    class="inline-block select-none text-body"
                    :class="isFiltering ? 'opacity-30 cursor-not-allowed' : 'cursor-grab'"
                    :title="isFiltering ? '篩選中不可排序' : '拖曳調整順序'"
                  >⋮⋮</span>
                </td>
                <td class="px-2 py-3 text-center">
                  <input
                    type="checkbox"
                    :checked="selectedSlugs.includes(item.slug)"
                    :aria-label="`勾選 ${item.title}`"
                    style="accent-color: var(--admin-accent);"
                    @change="toggleSelect(item.slug)"
                  >
                </td>
                <td class="px-2 py-3 font-mono-num text-mini" style="color: var(--admin-muted);">
                  {{ idx + 1 }}
                </td>
                <td class="px-2 py-3">
                  <div
                    class="h-12 w-20 overflow-hidden rounded-lg border"
                    style="border-color: var(--admin-border); background-color: var(--admin-surface-muted);"
                  >
                    <img :src="coverFor(item)" :alt="item.title" class="h-full w-full object-cover" loading="lazy">
                  </div>
                </td>
                <td class="px-3 py-3">
                  <button
                    type="button"
                    class="text-left group"
                    @click="expandedSlug = expandedSlug === item.slug ? '' : item.slug"
                  >
                    <span class="block text-desc font-semibold group-hover:underline">
                      {{ item.title }}
                    </span>
                    <span class="mt-0.5 flex flex-wrap items-center gap-1.5 text-mini" style="color: var(--admin-muted);">
                      <span>{{ item.cityName }} · {{ item.daysCount }} 天 · {{ item.authorName || '未署名' }}</span>
                      <span v-if="item.editorial" class="admin-badge-accent rounded-full px-2 py-0.5 font-medium">站方整理</span>
                      <span v-if="item.routeKind === 'pass'" class="admin-badge-muted rounded-full px-2 py-0.5 font-medium">Pass</span>
                      <span
                        v-if="isBeyondHomeLimit(item)"
                        class="admin-badge-warning rounded-full px-2 py-0.5 font-medium"
                        title="首頁行程靈感精選區最多顯示前 6 筆，此筆將於列表頁顯示"
                      >
                        未顯示於首頁
                      </span>
                    </span>
                  </button>
                </td>
                <td class="px-3 py-3 text-center">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="!item.hidden"
                    :aria-label="`切換 ${item.title} 上架狀態`"
                    :disabled="busy"
                    class="inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors"
                    :style="!item.hidden ? 'background-color: var(--admin-accent);' : 'background-color: var(--admin-border-strong);'"
                    @click="toggleHidden(item)"
                  >
                    <span
                      class="h-5 w-5 rounded-full bg-white shadow transition-transform"
                      :class="!item.hidden ? 'translate-x-5' : 'translate-x-0'"
                    />
                  </button>
                </td>
                <td class="px-3 py-3 font-mono-num text-mini" style="color: var(--admin-muted);">
                  {{ item.updatedAt || '—' }}
                </td>
                <td class="px-3 py-3 text-right">
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      class="admin-btn-secondary px-2 py-1 text-mini"
                      :disabled="isFiltering || idx === 0 || busy"
                      title="上移"
                      @click="moveItem(idx, -1)"
                    >↑</button>
                    <button
                      type="button"
                      class="admin-btn-secondary px-2 py-1 text-mini"
                      :disabled="isFiltering || idx === filteredItems.length - 1 || busy"
                      title="下移"
                      @click="moveItem(idx, 1)"
                    >↓</button>
                    <NuxtLink
                      :to="`/admin/itineraries/${encodeURIComponent(item.slug)}`"
                      class="admin-btn-secondary px-2.5 py-1 text-mini"
                    >編輯</NuxtLink>
                    <button
                      type="button"
                      class="admin-btn-secondary px-2.5 py-1 text-mini"
                      style="color: var(--admin-danger);"
                      :disabled="busy"
                      @click="requestDelete([item.slug], item.title)"
                    >刪除</button>
                  </div>
                </td>
              </tr>

              <!-- 點擊標題展開檢視各語系與長文內容 -->
              <tr
                v-if="expandedSlug === item.slug"
                class="border-b"
                style="background-color: var(--admin-surface-muted); border-color: var(--admin-border);"
              >
                <td colspan="8" class="px-5 py-4 space-y-3 text-desc">
                  <div v-for="loc in ADMIN_LOCALES" :key="loc.code" class="space-y-1.5">
                    <p class="text-mini font-bold" style="color: var(--admin-accent);">
                      {{ loc.label }}（{{ loc.code }}）
                    </p>
                    <p><strong>作者筆記：</strong>{{ item.authorBio || '尚未填寫' }}</p>
                    <div v-if="item.faqs?.length" class="space-y-1">
                      <p class="font-semibold">常見問題（{{ item.faqs.length }} 題）：</p>
                      <ul class="list-disc pl-5 space-y-1">
                        <li v-for="(faq, fi) in item.faqs" :key="fi">
                          <span class="font-medium">{{ faq.question }}</span> — {{ faq.answer }}
                        </li>
                      </ul>
                    </div>
                  </div>
                  <div class="pt-1">
                    <a
                      :href="`/itinerary/${item.slug}`"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-mini font-semibold underline"
                      style="color: var(--admin-accent);"
                    >
                      開啟前台公開頁檢視 ↗
                    </a>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <AdminConfirmDialog
      :open="confirmDelete.open"
      title="確認刪除行程"
      :item-name="confirmDelete.label"
      consequence="刪除後前台公開連結將立即失效且無法復原。"
      :suggest-unpublish="true"
      :busy="busy"
      @close="confirmDelete.open = false"
      @confirm="executeDelete"
    />
  </div>
</template>
