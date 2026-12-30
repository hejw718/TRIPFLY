<script setup lang="ts">
import AdminConfirmDialog from '~/components/admin/AdminConfirmDialog.vue'
import { ADMIN_LOCALES } from '~/config/adminLocales'

definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '景點餐廳管理' })

interface AdminPlaceRow {
  id: string
  citySlug: string
  cityName: string
  name: string
  kind: 'meal' | 'snack' | 'spot'
  station?: string
  mapUrl?: string
  reason: string
  authorName?: string
  photoDataUrl?: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  updatedAt?: string
}

const KIND_LABEL: Record<'meal' | 'snack' | 'spot', string> = {
  meal: '正餐',
  snack: '點心咖啡',
  spot: '景點'
}
const STATUS_LABEL: Record<'pending' | 'approved' | 'rejected', string> = {
  pending: '待審核',
  approved: '已上架',
  rejected: '已下架'
}

const { showToast } = useAdminAuth()
const loading = ref(true)
const items = ref<AdminPlaceRow[]>([])
const searchQuery = ref('')
const statusFilter = ref<'all' | 'pending' | 'approved' | 'rejected'>('all')
const selectedIds = ref<string[]>([])
const expandedId = ref('')
const busy = ref(false)
const dragId = ref('')

const confirmDelete = ref<{ open: boolean; ids: string[]; label: string }>({
  open: false,
  ids: [],
  label: ''
})

const isFiltering = computed(
  () => Boolean(searchQuery.value.trim()) || statusFilter.value !== 'all'
)

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return items.value.filter((item) => {
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) return false
    if (!q) return true
    return (
      item.name.toLowerCase().includes(q) ||
      item.cityName.toLowerCase().includes(q) ||
      (item.station || '').toLowerCase().includes(q) ||
      item.reason.toLowerCase().includes(q) ||
      (item.authorName || '').toLowerCase().includes(q)
    )
  })
})

const allSelected = computed(
  () =>
    filteredItems.value.length > 0 &&
    filteredItems.value.every((i) => selectedIds.value.includes(i.id))
)

function toggleSelectAll() {
  selectedIds.value = allSelected.value ? [] : filteredItems.value.map((i) => i.id)
}

function toggleSelect(id: string) {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id]
}

async function loadList() {
  loading.value = true
  try {
    const res = await $fetch<{ submissions: AdminPlaceRow[] }>('/api/admin/pool-submissions')
    items.value = res.submissions || []
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '讀取景點餐廳清單失敗，請重新整理。', 'error')
  } finally {
    loading.value = false
  }
}

async function toggleApproved(item: AdminPlaceRow) {
  if (busy.value) return
  busy.value = true
  const nextStatus = item.status === 'approved' ? 'rejected' : 'approved'
  try {
    await $fetch(`/api/admin/places/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      body: { status: nextStatus }
    })
    item.status = nextStatus
    showToast(nextStatus === 'approved' ? `已上架「${item.name}」` : `已下架「${item.name}」`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '切換上架狀態失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

async function persistOrder(nextList: AdminPlaceRow[]) {
  busy.value = true
  try {
    await $fetch('/api/admin/places/reorder', {
      method: 'POST',
      body: { ids: nextList.map((i) => i.id) }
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

async function onDropRow(targetId: string) {
  if (isFiltering.value || !dragId.value || dragId.value === targetId || busy.value) {
    dragId.value = ''
    return
  }
  const fromIdx = items.value.findIndex((i) => i.id === dragId.value)
  const toIdx = items.value.findIndex((i) => i.id === targetId)
  dragId.value = ''
  if (fromIdx === -1 || toIdx === -1) return
  const next = [...items.value]
  const [moved] = next.splice(fromIdx, 1)
  next.splice(toIdx, 0, moved!)
  await persistOrder(next)
}

async function runBatch(action: 'approve' | 'reject') {
  if (!selectedIds.value.length || busy.value) return
  busy.value = true
  try {
    const res = await $fetch<{ ok: boolean; affected: number }>('/api/admin/places/batch', {
      method: 'POST',
      body: { action, ids: selectedIds.value }
    })
    selectedIds.value = []
    await loadList()
    showToast(action === 'approve' ? `已批次上架 ${res.affected} 筆地點。` : `已批次下架 ${res.affected} 筆地點。`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '批次操作失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

function requestDelete(ids: string[], label: string) {
  confirmDelete.value = { open: true, ids, label }
}

async function executeDelete() {
  if (!confirmDelete.value.ids.length || busy.value) return
  busy.value = true
  try {
    await $fetch('/api/admin/places/batch', {
      method: 'POST',
      body: { action: 'delete', ids: confirmDelete.value.ids }
    })
    selectedIds.value = selectedIds.value.filter((id) => !confirmDelete.value.ids.includes(id))
    confirmDelete.value = { open: false, ids: [], label: '' }
    await loadList()
    showToast('已永久刪除所選地點。')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '刪除失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—'
  return iso.slice(0, 10)
}

onMounted(loadList)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p class="text-mini" style="color: var(--admin-muted);">後台管理 / 景點餐廳</p>
        <h1 class="text-page font-bold">景點餐廳管理</h1>
      </div>
      <NuxtLink
        to="/admin/places/new"
        class="admin-btn-primary inline-flex h-10 items-center justify-center px-4 text-desc"
      >
        新增景點或餐廳
      </NuxtLink>
    </div>

    <div class="admin-card p-4 space-y-3">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜尋店名、城市、車站或推薦人…"
          aria-label="搜尋景點餐廳"
          class="admin-input sm:max-w-xs"
        >
        <select v-model="statusFilter" aria-label="依狀態篩選" class="admin-input sm:w-40">
          <option value="all">全部狀態</option>
          <option value="pending">待審核</option>
          <option value="approved">已上架</option>
          <option value="rejected">已下架</option>
        </select>
        <span v-if="isFiltering" class="text-mini" style="color: var(--admin-muted);">
          篩選或搜尋期間暫停拖曳與上下移排序
        </span>
      </div>

      <div
        v-if="selectedIds.length > 0"
        class="flex flex-wrap items-center gap-2 border-t pt-3"
        style="border-color: var(--admin-border);"
      >
        <span class="text-desc font-medium">已勾選 {{ selectedIds.length }} 筆：</span>
        <button type="button" class="admin-btn-secondary px-3 py-1.5 text-mini" :disabled="busy" @click="runBatch('approve')">
          批次上架
        </button>
        <button type="button" class="admin-btn-secondary px-3 py-1.5 text-mini" :disabled="busy" @click="runBatch('reject')">
          批次下架
        </button>
        <button
          type="button"
          class="admin-btn-danger px-3 py-1.5 text-mini"
          :disabled="busy"
          @click="requestDelete(selectedIds, `已勾選的 ${selectedIds.length} 筆地點`)"
        >
          批次刪除
        </button>
      </div>
    </div>

    <div class="admin-card overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-desc" style="color: var(--admin-muted);">
        載入地點資料中…
      </div>

      <div v-else-if="items.length === 0" class="p-10 text-center space-y-2">
        <p class="text-body font-semibold">目前尚無任何景點或餐廳投稿資料</p>
        <p class="text-desc" style="color: var(--admin-muted);">
          您可以點擊右上方「新增景點或餐廳」立即建立，或等待旅人自前台投稿。
        </p>
      </div>

      <div v-else-if="filteredItems.length === 0" class="p-10 text-center space-y-2">
        <p class="text-body font-semibold">找不到符合條件的地點</p>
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
                <input type="checkbox" :checked="allSelected" aria-label="全選目前列表" style="accent-color: var(--admin-accent);" @change="toggleSelectAll">
              </th>
              <th class="w-14 px-2 py-3">編號</th>
              <th class="w-20 px-2 py-3">縮圖</th>
              <th class="px-3 py-3">名稱與地區（點名稱展開）</th>
              <th class="w-24 px-3 py-3 text-center">上架</th>
              <th class="w-28 px-3 py-3">更新時間</th>
              <th class="w-44 px-3 py-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(item, idx) in filteredItems" :key="item.id">
              <tr
                class="border-b align-middle"
                style="border-color: var(--admin-border);"
                :draggable="!isFiltering"
                @dragstart="dragId = item.id"
                @dragover.prevent
                @drop.prevent="onDropRow(item.id)"
              >
                <td class="px-3 py-3 text-center">
                  <span
                    class="inline-block select-none text-body"
                    :class="isFiltering ? 'opacity-30 cursor-not-allowed' : 'cursor-grab'"
                  >⋮⋮</span>
                </td>
                <td class="px-2 py-3 text-center">
                  <input
                    type="checkbox"
                    :checked="selectedIds.includes(item.id)"
                    :aria-label="`勾選 ${item.name}`"
                    style="accent-color: var(--admin-accent);"
                    @change="toggleSelect(item.id)"
                  >
                </td>
                <td class="px-2 py-3 font-mono-num text-mini" style="color: var(--admin-muted);">
                  {{ idx + 1 }}
                </td>
                <td class="px-2 py-3">
                  <div
                    class="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border text-mini"
                    style="border-color: var(--admin-border); background-color: var(--admin-surface-muted); color: var(--admin-muted);"
                  >
                    <img v-if="item.photoDataUrl" :src="item.photoDataUrl" :alt="item.name" class="h-full w-full object-cover" loading="lazy">
                    <span v-else>無圖</span>
                  </div>
                </td>
                <td class="px-3 py-3">
                  <button
                    type="button"
                    class="text-left group"
                    @click="expandedId = expandedId === item.id ? '' : item.id"
                  >
                    <span class="block text-desc font-semibold group-hover:underline">{{ item.name }}</span>
                    <span class="mt-0.5 flex flex-wrap items-center gap-1.5 text-mini" style="color: var(--admin-muted);">
                      <span>{{ item.cityName }} · {{ KIND_LABEL[item.kind] }}</span>
                      <span v-if="item.station">· {{ item.station }}</span>
                      <span
                        class="rounded-full px-2 py-0.5 font-medium"
                        :class="item.status === 'approved' ? 'admin-badge-accent' : item.status === 'pending' ? 'admin-badge-warning' : 'admin-badge-muted'"
                      >
                        {{ STATUS_LABEL[item.status] }}
                      </span>
                    </span>
                  </button>
                </td>
                <td class="px-3 py-3 text-center">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="item.status === 'approved'"
                    :aria-label="`切換 ${item.name} 上架狀態`"
                    :disabled="busy"
                    class="inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors"
                    :style="item.status === 'approved' ? 'background-color: var(--admin-accent);' : 'background-color: var(--admin-border-strong);'"
                    @click="toggleApproved(item)"
                  >
                    <span
                      class="h-5 w-5 rounded-full bg-white shadow transition-transform"
                      :class="item.status === 'approved' ? 'translate-x-5' : 'translate-x-0'"
                    />
                  </button>
                </td>
                <td class="px-3 py-3 font-mono-num text-mini" style="color: var(--admin-muted);">
                  {{ formatShortDate(item.updatedAt || item.createdAt) }}
                </td>
                <td class="px-3 py-3 text-right">
                  <div class="inline-flex items-center gap-1">
                    <button type="button" class="admin-btn-secondary px-2 py-1 text-mini" :disabled="isFiltering || idx === 0 || busy" title="上移" @click="moveItem(idx, -1)">↑</button>
                    <button type="button" class="admin-btn-secondary px-2 py-1 text-mini" :disabled="isFiltering || idx === filteredItems.length - 1 || busy" title="下移" @click="moveItem(idx, 1)">↓</button>
                    <NuxtLink :to="`/admin/places/${encodeURIComponent(item.id)}`" class="admin-btn-secondary px-2.5 py-1 text-mini">編輯</NuxtLink>
                    <button type="button" class="admin-btn-secondary px-2.5 py-1 text-mini" style="color: var(--admin-danger);" :disabled="busy" @click="requestDelete([item.id], item.name)">刪除</button>
                  </div>
                </td>
              </tr>

              <tr
                v-if="expandedId === item.id"
                class="border-b"
                style="background-color: var(--admin-surface-muted); border-color: var(--admin-border);"
              >
                <td colspan="8" class="px-5 py-4 space-y-2 text-desc">
                  <div v-for="loc in ADMIN_LOCALES" :key="loc.code" class="space-y-1">
                    <p class="text-mini font-bold" style="color: var(--admin-accent);">{{ loc.label }}（{{ loc.code }}）</p>
                    <p><strong>推薦理由：</strong>{{ item.reason }}</p>
                  </div>
                  <p v-if="item.authorName" class="text-mini" style="color: var(--admin-muted);">推薦人：{{ item.authorName }}</p>
                  <a
                    v-if="item.mapUrl"
                    :href="item.mapUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-block text-mini font-semibold underline"
                    style="color: var(--admin-accent);"
                  >
                    在 Google Maps 開啟 ↗
                  </a>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <AdminConfirmDialog
      :open="confirmDelete.open"
      title="確認刪除地點"
      :item-name="confirmDelete.label"
      consequence="刪除後此筆地點資料將永久移除且無法復原。"
      :suggest-unpublish="true"
      :busy="busy"
      @close="confirmDelete.open = false"
      @confirm="executeDelete"
    />
  </div>
</template>
