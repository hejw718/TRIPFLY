<script setup lang="ts">
// 後台自家短網址工具（/admin/links）：
// 建立 /r/短碼（302 跳轉並自動補完整 UTM），方便貼 Threads / IG / LINE 並追蹤點擊數。
import { computed, onMounted, ref } from 'vue'
import { copyText } from '~/utils/clipboard'

definePageMeta({ layout: 'admin' })

interface ShortLinkItem {
  code: string
  targetPath: string
  label: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  clicks: number
  createdAt: string
  lastClickedAt?: string
}

const { showToast } = useAdminAuth()
const loading = ref(false)
const saving = ref(false)
const items = ref<ShortLinkItem[]>([])
const copiedCode = ref('')

const targetPath = ref('/pool/busan')
const code = ref('')
const label = ref('')
const utmSource = ref('threads')
const utmMedium = ref('social')
const utmCampaign = ref('')

const QUICK_PRESETS = [
  { label: '釜山清單', path: '/pool/busan' },
  { label: '首爾清單', path: '/pool/seoul' },
  { label: '東京清單', path: '/pool/tokyo' },
  { label: '京阪神清單', path: '/pool/kansai' },
  { label: '全站餐廳池', path: '/pool' },
  { label: '票券優惠整理', path: '/links' },
  { label: '首頁', path: '/' }
]

const SOURCE_PRESETS = [
  { source: 'threads', medium: 'social', label: 'Threads' },
  { source: 'instagram', medium: 'social', label: 'Instagram' },
  { source: 'line', medium: 'social', label: 'LINE' },
  { source: 'facebook', medium: 'social', label: 'Facebook' },
  { source: 'youtube', medium: 'video', label: 'YouTube' },
  { source: 'dcard', medium: 'social', label: 'Dcard' }
]

const origin = computed(() =>
  import.meta.client ? window.location.origin : 'https://tripfly.pages.dev'
)

function fullShortUrl(c: string): string {
  return `${origin.value}/r/${c}`
}

function selectSource(s: { source: string; medium: string }) {
  utmSource.value = s.source
  utmMedium.value = s.medium
}

async function fetchList() {
  loading.value = true
  try {
    const res = await $fetch<{ items: ShortLinkItem[] }>('/api/admin/short-links')
    items.value = res.items || []
  } catch {
    showToast('載入短網址失敗，請重新整理', 'error')
  } finally {
    loading.value = false
  }
}

async function handleCreate() {
  if (saving.value || !targetPath.value.trim()) return
  saving.value = true
  try {
    const res = await $fetch<{ item: ShortLinkItem }>('/api/admin/short-links', {
      method: 'POST',
      body: {
        code: code.value.trim() || undefined,
        targetPath: targetPath.value.trim(),
        label: label.value.trim(),
        utmSource: utmSource.value.trim(),
        utmMedium: utmMedium.value.trim(),
        utmCampaign: utmCampaign.value.trim()
      }
    })
    const url = fullShortUrl(res.item.code)
    await copyText(url)
    copiedCode.value = res.item.code
    setTimeout(() => {
      if (copiedCode.value === res.item.code) copiedCode.value = ''
    }, 3000)
    showToast(`已建立並複製短網址：${url}`)
    code.value = ''
    label.value = ''
    utmCampaign.value = ''
    await fetchList()
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    showToast(err?.data?.statusMessage || err?.statusMessage || '建立失敗', 'error')
  } finally {
    saving.value = false
  }
}

async function handleCopy(c: string) {
  const ok = await copyText(fullShortUrl(c))
  if (ok) {
    copiedCode.value = c
    showToast('已複製短網址')
    setTimeout(() => {
      if (copiedCode.value === c) copiedCode.value = ''
    }, 2500)
  }
}

async function handleDelete(c: string) {
  if (!window.confirm(`確定要刪除短網址 /r/${c}？刪除後舊連結會改導向首頁。`)) return
  try {
    await $fetch(`/api/admin/short-links/${encodeURIComponent(c)}`, { method: 'DELETE' })
    showToast(`已刪除 /r/${c}`)
    await fetchList()
  } catch {
    showToast('刪除失敗，請稍後再試', 'error')
  }
}

function formatDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

onMounted(() => {
  void fetchList()
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-page font-bold" style="color: var(--admin-text);">自家短網址工具</h1>
      <p class="mt-1 text-desc" style="color: var(--admin-muted);">
        把帶 UTM 的站內連結縮成 <code class="font-mono-num">/r/短碼</code>（約 35 字），貼在 Threads／IG 乾淨不折行，並自動統計點擊數。
      </p>
    </div>

    <!-- 建立表單 -->
    <section class="admin-card space-y-4 p-5">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-mini font-semibold" style="color: var(--admin-muted);">常用目標：</span>
        <button
          v-for="p in QUICK_PRESETS"
          :key="p.path"
          type="button"
          class="rounded-full border px-2.5 py-1 text-mini font-medium transition-colors"
          :style="
            targetPath === p.path
              ? 'background-color: var(--admin-accent-soft); border-color: var(--admin-accent); color: var(--admin-accent);'
              : 'border-color: var(--admin-border); color: var(--admin-text);'
          "
          @click="targetPath = p.path"
        >
          {{ p.label }}
        </button>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label class="block text-mini font-semibold" style="color: var(--admin-text);">
            站內目標網址（必填）
          </label>
          <input
            v-model="targetPath"
            type="text"
            placeholder="/pool/busan?kind=meal 或貼完整 tripfly.pages.dev 網址"
            class="mt-1 w-full rounded-xl border px-3 py-2 text-[16px] sm:text-desc"
            style="border-color: var(--admin-border); background-color: var(--admin-surface);"
          />
        </div>

        <div>
          <label class="block text-mini font-semibold" style="color: var(--admin-text);">
            自訂短碼（選填，留空自動產 5 碼）
          </label>
          <div class="mt-1 flex items-center rounded-xl border px-3" style="border-color: var(--admin-border); background-color: var(--admin-surface);">
            <span class="font-mono-num text-mini" style="color: var(--admin-muted);">/r/</span>
            <input
              v-model="code"
              type="text"
              placeholder="例如 busan-bbq"
              class="w-full bg-transparent py-2 pl-1 text-[16px] focus:outline-none sm:text-desc"
            />
          </div>
        </div>

        <div>
          <label class="block text-mini font-semibold" style="color: var(--admin-text);">
            備註（選填，只顯示在後台）
          </label>
          <input
            v-model="label"
            type="text"
            placeholder="例如：釜山烤肉 Threads 置頂文"
            class="mt-1 w-full rounded-xl border px-3 py-2 text-[16px] sm:text-desc"
            style="border-color: var(--admin-border); background-color: var(--admin-surface);"
          />
        </div>

        <div class="sm:col-span-2">
          <label class="block text-mini font-semibold" style="color: var(--admin-text);">
            流量來源（utm_source / utm_medium）
          </label>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            <button
              v-for="s in SOURCE_PRESETS"
              :key="s.source"
              type="button"
              class="rounded-full border px-3 py-1 text-mini font-semibold transition-colors"
              :style="
                utmSource === s.source
                  ? 'background-color: var(--admin-accent-soft); border-color: var(--admin-accent); color: var(--admin-accent);'
                  : 'border-color: var(--admin-border); color: var(--admin-text);'
              "
              @click="selectSource(s)"
            >
              {{ s.label }}
            </button>
          </div>
        </div>

        <div>
          <label class="block text-mini font-semibold" style="color: var(--admin-text);">
            活動代號 utm_campaign（選填，限英數與連字號）
          </label>
          <input
            v-model="utmCampaign"
            type="text"
            placeholder="例如：busan-bbq-1231"
            class="mt-1 w-full rounded-xl border px-3 py-2 text-[16px] sm:text-desc"
            style="border-color: var(--admin-border); background-color: var(--admin-surface);"
          />
        </div>

        <div class="flex items-end">
          <button
            type="button"
            class="admin-btn-primary h-10 w-full rounded-full px-5 text-desc font-bold disabled:opacity-50"
            :disabled="saving || !targetPath.trim()"
            @click="handleCreate"
          >
            {{ saving ? '建立中…' : '建立並複製短網址' }}
          </button>
        </div>
      </div>
    </section>

    <!-- 列表 -->
    <section class="admin-card overflow-hidden">
      <div class="flex items-center justify-between border-b px-5 py-3.5" style="border-color: var(--admin-border);">
        <h2 class="text-card font-bold" style="color: var(--admin-text);">
          已建立的短網址（{{ items.length }}）
        </h2>
        <button
          type="button"
          class="admin-btn-secondary h-8 rounded-full px-3 text-mini font-semibold"
          :disabled="loading"
          @click="fetchList"
        >
          {{ loading ? '更新中…' : '重新整理' }}
        </button>
      </div>

      <div v-if="loading && !items.length" class="p-8 text-center text-desc" style="color: var(--admin-muted);">
        載入中…
      </div>
      <div v-else-if="!items.length" class="p-8 text-center text-desc" style="color: var(--admin-muted);">
        還沒有建立任何短網址，從上方表單建第一條吧。
      </div>
      <div v-else class="divide-y" style="border-color: var(--admin-border);">
        <div
          v-for="item in items"
          :key="item.code"
          class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
        >
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <a
                :href="fullShortUrl(item.code)"
                target="_blank"
                rel="noopener noreferrer"
                class="font-mono-num text-body font-bold underline underline-offset-2"
                style="color: var(--admin-accent);"
              >
                /r/{{ item.code }}
              </a>
              <span v-if="item.label" class="text-desc font-semibold" style="color: var(--admin-text);">
                {{ item.label }}
              </span>
              <span class="rounded-full px-2 py-0.5 font-mono-num text-mini font-semibold admin-badge-muted">
                {{ item.utmSource }}{{ item.utmCampaign ? ` / ${item.utmCampaign}` : '' }}
              </span>
            </div>
            <p class="mt-1 truncate font-mono-num text-mini" style="color: var(--admin-muted);">
              → {{ item.targetPath }}・建於 {{ formatDate(item.createdAt) }}
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-2.5">
            <div class="text-right">
              <p class="font-mono-num text-card font-bold" style="color: var(--admin-text);">
                {{ item.clicks }}
              </p>
              <p class="text-mini" style="color: var(--admin-muted);">點擊</p>
            </div>
            <button
              type="button"
              class="admin-btn-secondary h-8 rounded-full px-3 text-mini font-semibold"
              @click="handleCopy(item.code)"
            >
              {{ copiedCode === item.code ? '✓ 已複製' : '複製' }}
            </button>
            <button
              type="button"
              class="h-8 rounded-full border px-3 text-mini font-semibold"
              style="border-color: var(--admin-border); color: var(--admin-danger);"
              @click="handleDelete(item.code)"
            >
              刪除
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
