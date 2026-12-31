<script setup lang="ts">
// 規劃器 Step 4「分享複製連結」獨立元件：
// 產生 30 天有效唯讀快照短網址（/s/8碼），對方複製後成為獨立副本，不影響原稿也不公開上首頁。
import { computed, ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import { copyText } from '~/utils/clipboard'

const props = defineProps<{
  state: PlannerState
  disabled?: boolean
}>()

const { trackEvent } = useAnalytics()
const creating = ref(false)
const shareUrl = ref('')
const copied = ref(false)
const errorText = ref('')

const totalStops = computed(() =>
  (props.state.days || []).reduce((sum, d) => sum + (d.placeIds?.length || 0), 0)
)

async function createAndCopyLink() {
  if (creating.value || props.disabled || totalStops.value === 0) return
  creating.value = true
  errorText.value = ''
  copied.value = false
  try {
    const res = await $fetch<{ id: string; path: string; expiresAt: string }>('/api/share-copy', {
      method: 'POST',
      body: { plan: props.state }
    })
    const origin = import.meta.client ? window.location.origin : 'https://tripfly.pages.dev'
    const fullUrl = `${origin}${res.path}`
    shareUrl.value = fullUrl
    const ok = await copyText(fullUrl)
    copied.value = ok
    trackEvent('share_copy_link_create', {
      share_id: res.id,
      city: props.state.cityId,
      days: props.state.days.length,
      stops: totalStops.value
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
  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#D9CFC0] py-3.5">
    <div class="min-w-0 flex-1">
      <p class="text-card font-bold text-[#3D2C24]">分享複製連結</p>
      <p class="mt-0.5 text-desc text-[#736862]">
        產生 30 天有效短網址給對方複製成自己的行程，不影響這份原稿、也不會公開到首頁。
      </p>
      <p v-if="shareUrl" class="mt-1.5 flex flex-wrap items-center gap-2 text-mini">
        <a
          :href="shareUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="font-mono-num font-semibold text-[#4A6B5D] underline underline-offset-2"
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
      <p v-if="errorText" class="mt-1 text-mini text-[#B84A27]">{{ errorText }}</p>
    </div>
    <button
      type="button"
      class="text-desc h-9 shrink-0 rounded-full border border-[#3D2C24]/25 bg-white px-4 font-bold text-[#3D2C24] transition-colors hover:border-[#3D2C24] disabled:cursor-not-allowed disabled:opacity-50"
      :disabled="creating || disabled || totalStops === 0"
      @click="createAndCopyLink"
    >
      {{ creating ? '產生中…' : copied ? '✓ 已複製短網址' : '產生複製連結' }}
    </button>
  </div>
</template>
