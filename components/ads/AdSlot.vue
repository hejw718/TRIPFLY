<script setup lang="ts">
// Google AdSense 展示廣告版位：設定真實 Client ID 與 Slot ID 時自動渲染真實廣告，未設定時於正式環境自動隱藏避免空佔位影響審核
const props = defineProps<{
  variant: 'hero-below' | 'in-article' | 'sticky-sidebar'
  slotLabel?: string
}>()

const runtimeConfig = useRuntimeConfig()
const clientId = computed(() => String(runtimeConfig.public.adsenseClientId || '').trim())

const slotId = computed(() => {
  switch (props.variant) {
    case 'hero-below':
      return String(runtimeConfig.public.adsenseSlotHero || '').trim()
    case 'in-article':
      return String(runtimeConfig.public.adsenseSlotInArticle || '').trim()
    case 'sticky-sidebar':
      return String(runtimeConfig.public.adsenseSlotSidebar || '').trim()
  }
})

const hasRealAd = computed(() => Boolean(clientId.value && slotId.value))
const isDevPreview = import.meta.dev

const config = computed(() => {
  switch (props.variant) {
    case 'hero-below':
      return {
        heightClass: 'min-h-[96px]',
        code: '728 × 90 · RESPONSIVE',
        caption: props.slotLabel || '橫幅廣告版位',
        format: 'auto',
        layout: undefined as string | undefined
      }
    case 'in-article':
      return {
        heightClass: 'min-h-[112px]',
        code: 'IN-ARTICLE · FLUID',
        caption: props.slotLabel || '段落原生廣告版位',
        format: 'fluid',
        layout: 'in-article'
      }
    case 'sticky-sidebar':
      return {
        heightClass: 'min-h-[250px]',
        code: '300 × 250 · STICKY',
        caption: props.slotLabel || '側邊欄固定廣告版位',
        format: 'rectangle',
        layout: undefined as string | undefined
      }
  }
})

onMounted(() => {
  if (!hasRealAd.value) return
  try {
    const win = window as unknown as { adsbygoogle?: unknown[] }
    win.adsbygoogle = win.adsbygoogle || []
    win.adsbygoogle.push({})
  } catch {
    // 略過廣告阻擋器或重複推入錯誤
  }
})
</script>

<template>
  <!-- 正式 Google AdSense 廣告單元 -->
  <aside
    v-if="hasRealAd"
    aria-label="贊助廣告區塊"
    class="overflow-hidden text-center"
    :class="config.heightClass"
  >
    <ins
      class="adsbygoogle block"
      :data-ad-client="clientId"
      :data-ad-slot="slotId"
      :data-ad-format="config.format"
      :data-ad-layout="config.layout"
      data-full-width-responsive="true"
    />
  </aside>

  <!-- 僅本機開發預覽時顯示版位示意框，正式環境未填 ID 時自動隱藏以利審核 -->
  <aside
    v-else-if="isDevPreview"
    aria-label="廣告版位開發預覽"
    class="bg-[#F4F0E8] border border-[#E7E2D9] px-4 py-3 flex flex-col items-center justify-center text-center"
    :class="config.heightClass"
  >
    <span class="font-mono-num text-[10px] tracking-[0.18em] text-[#A8A29E] uppercase">
      AD SLOT PREVIEW · {{ config.code }}
    </span>
    <p class="text-xs text-[#78716C] mt-1">
      {{ config.caption }}（設定 AdSense ID 後自動顯示真實廣告）
    </p>
  </aside>
</template>
