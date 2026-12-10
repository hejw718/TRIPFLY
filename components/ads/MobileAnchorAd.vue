<script setup lang="ts">
// 手機版底部固定錨點廣告（設定真實 AdSense ID 後自動顯示，未設定時正式環境自動隱藏）
const runtimeConfig = useRuntimeConfig()
const clientId = computed(() => String(runtimeConfig.public.adsenseClientId || '').trim())
const slotId = computed(() => String(runtimeConfig.public.adsenseSlotMobileAnchor || '').trim())
const hasRealAd = computed(() => Boolean(clientId.value && slotId.value))
const dismissed = ref(false)

onMounted(() => {
  if (!hasRealAd.value) return
  try {
    const win = window as unknown as { adsbygoogle?: unknown[] }
    win.adsbygoogle = win.adsbygoogle || []
    win.adsbygoogle.push({})
  } catch {
    // 略過廣告阻擋器錯誤
  }
})
</script>

<template>
  <div
    v-if="hasRealAd && !dismissed"
    class="fixed inset-x-0 bottom-0 z-40 md:hidden border-t border-[#E7E2D9] bg-[#FAF8F5]/95 backdrop-blur px-3 py-1.5"
    role="region"
    aria-label="行動版底部廣告"
  >
    <div class="max-w-lg mx-auto flex items-center justify-between gap-2">
      <div class="flex-1 min-w-0 min-h-[50px] overflow-hidden">
        <ins
          class="adsbygoogle block"
          style="display: inline-block; width: 320px; height: 50px"
          :data-ad-client="clientId"
          :data-ad-slot="slotId"
        />
      </div>
      <button
        type="button"
        class="shrink-0 text-xs text-[#78716C] hover:text-[#1C1917] px-1.5 py-1"
        aria-label="關閉底部廣告"
        @click="dismissed = true"
      >
        關閉
      </button>
    </div>
  </div>
</template>
