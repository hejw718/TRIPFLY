<script setup lang="ts">
// 規劃器 Step 4「送一份讓他自己改」獨立元件：
// 產生 30 天有效唯讀快照短網址（/s/8碼），可自動附帶「原本 vs 調順後」差異對照與整理者一句話。
import { computed, onMounted, ref, watch } from 'vue'
import type { PlannerState } from '~/types/travel'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import { copyText } from '~/utils/clipboard'
import { formatDurationZh } from '~/utils/routeMath'
import {
  computeShareCopyDiff,
  ensureShareBaseline,
  readShareBaseline
} from '~/utils/shareCopyDiff'

const props = defineProps<{
  state: PlannerState
  disabled?: boolean
}>()

const { trackEvent } = useAnalytics()
// Threads 來源標記是站方追 GA 用的，一般使用者看不懂，只給管理員
const { isAdmin } = useAuth()
const expanded = ref(false)
const includeDiff = ref(true)
const appendThreadsRef = ref(false)
const shareNote = ref('')
const creating = ref(false)
const shareUrl = ref('')
const copied = ref(false)
const errorText = ref('')
const baselineVersion = ref(0)

const totalStops = computed(() =>
  (props.state.days || []).reduce((sum, d) => sum + (d.placeIds?.length || 0), 0)
)

const autoDiff = computed(() => {
  // 觸發基線更新時重新計算
  void baselineVersion.value
  if (!import.meta.client || !props.state?.id) return null
  const baseline = readShareBaseline(props.state.id)
  if (!baseline) return null
  return computeShareCopyDiff(baseline, props.state)
})

const diffSummaryText = computed(() => {
  const d = autoDiff.value
  if (!d) return ''
  const parts: string[] = []
  if (d.savedKm >= 0.5) parts.push(`少走 ${d.savedKm} km`)
  if (d.savedMinutes >= 5) parts.push(`省約 ${formatDurationZh(d.savedMinutes)}`)
  parts.push(`調順 ${d.changedDaysCount} 天`)
  return parts.join('・')
})

onMounted(() => {
  ensureShareBaseline(props.state)
  baselineVersion.value++
})

watch(
  () => props.state.id,
  () => {
    ensureShareBaseline(props.state)
    baselineVersion.value++
    shareUrl.value = ''
  }
)

function buildFinalUrl(path: string): string {
  const origin = import.meta.client ? window.location.origin : 'https://tripfly.pages.dev'
  const base = `${origin}${path}`
  return appendThreadsRef.value ? `${base}?r=th` : base
}

async function createAndCopyLink() {
  if (creating.value || props.disabled || totalStops.value === 0) return
  creating.value = true
  errorText.value = ''
  copied.value = false
  try {
    const trimmedNote = shareNote.value.trim().slice(0, 200)
    const payloadDiff = includeDiff.value && autoDiff.value ? autoDiff.value : undefined
    const res = await $fetch<{ id: string; path: string; expiresAt: string }>('/api/share-copy', {
      method: 'POST',
      body: {
        plan: props.state,
        ...(trimmedNote ? { note: trimmedNote } : {}),
        ...(payloadDiff ? { diff: payloadDiff } : {})
      }
    })
    const fullUrl = buildFinalUrl(res.path)
    shareUrl.value = fullUrl
    const ok = await copyText(fullUrl)
    copied.value = ok
    trackEvent('share_copy_link_create', {
      share_id: res.id,
      city: props.state.cityId,
      days: props.state.days.length,
      stops: totalStops.value,
      has_diff: Boolean(payloadDiff),
      has_note: Boolean(trimmedNote)
    })
    if (ok) {
      setTimeout(() => {
        copied.value = false
      }, 3000)
    }
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    errorText.value = err?.data?.statusMessage || err?.statusMessage || '產生連結失敗，請稍後再試。'
  } finally {
    creating.value = false
  }
}

async function copyExisting() {
  if (!shareUrl.value) return
  const ok = await copyText(shareUrl.value)
  if (ok) {
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 3000)
  }
}
</script>

<template>
  <div class="border-b border-dashed border-[#D9CFC0] py-3.5">
    <!-- 手機說明在上、按鈕在下，不把說明擠成窄窄一欄 -->
    <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div class="min-w-0 flex-1">
        <p class="text-card font-bold text-[#3D2C24]">送一份讓他自己改</p>
        <p class="mt-0.5 text-desc text-[#736862]">
          對方拿到自己的一份，怎麼改都不會動到你的行程。連結 30 天有效，不會公開。
        </p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn-subtle btn-h-sm"
          :disabled="creating || disabled || totalStops === 0"
          @click="createAndCopyLink"
        >
          {{ creating ? '產生中…' : copied ? '✓ 已複製' : '複製副本連結' }}
        </button>
        <button
          type="button"
          class="btn-h-sm px-2 font-semibold text-[#4A6B5D] hover:underline underline-offset-2 disabled:opacity-50"
          :aria-expanded="expanded"
          :disabled="disabled || totalStops === 0"
          @click="expanded = !expanded"
        >
          附上一句話<ChevronIcon :open="expanded" />
        </button>
      </div>
    </div>

    <!-- 展開：給對方的一句話、改了哪裡的對照（有調過才出現）；Threads 標記只給管理員 -->
    <div
      v-if="expanded"
      class="mt-3 space-y-2.5 rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-3.5"
    >
      <div>
        <label for="share-copy-note" class="block text-desc font-semibold text-[#3D2C24]">
          給對方的一句話（選填）
        </label>
        <textarea
          id="share-copy-note"
          v-model="shareNote"
          rows="2"
          maxlength="200"
          placeholder="例如：我把第 2 天改順路了，你再看看。"
          class="mt-1 w-full rounded-xl border border-[#D9CFC0] bg-white px-3 py-2 text-[16px] leading-snug text-[#3D2C24] placeholder:text-[#9A8F86] focus:border-[#4A6B5D] focus:outline-none sm:text-desc"
        />
      </div>

      <label
        v-if="autoDiff"
        class="flex cursor-pointer items-start gap-2.5 text-desc text-[#3D2C24]"
      >
        <input
          v-model="includeDiff"
          type="checkbox"
          class="mt-1 h-4 w-4 shrink-0 accent-[#4A6B5D]"
        />
        <span>
          附上改了哪裡
          <span class="ml-1.5 inline-block rounded-full bg-[#DCEFE0] px-2 py-px font-mono-num text-mini font-semibold text-[#3D2C24]">
            {{ diffSummaryText }}
          </span>
        </span>
      </label>

      <label v-if="isAdmin" class="flex cursor-pointer items-center gap-2 text-desc text-[#736862]">
        <input
          v-model="appendThreadsRef"
          type="checkbox"
          class="h-4 w-4 shrink-0 accent-[#4A6B5D]"
        />
        <span>管理員：網址加 Threads 來源標記（<code class="font-mono-num">?r=th</code>）</span>
      </label>
    </div>

    <p v-if="shareUrl" class="mt-2 flex flex-wrap items-center gap-2 text-desc">
      <a
        :href="shareUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="min-w-0 break-all font-mono-num font-semibold text-[#4A6B5D] underline underline-offset-2"
      >
        {{ shareUrl }}
      </a>
      <button
        type="button"
        class="font-semibold text-[#3D2C24] hover:underline"
        @click="copyExisting"
      >
        {{ copied ? '✓ 已複製' : '再複製一次' }}
      </button>
    </p>
    <p v-if="errorText" class="mt-1.5 text-desc text-[#B84A27]">{{ errorText }}</p>
  </div>
</template>
