<script setup lang="ts">
// 極簡克制型展示廣告版位：預留標準高度避免畫面位移（CLS）
const props = defineProps<{
  variant: 'hero-below' | 'in-article' | 'sticky-sidebar'
  slotLabel?: string
}>()

const config = computed(() => {
  switch (props.variant) {
    case 'hero-below':
      return {
        heightClass: 'min-h-[96px]',
        code: '728 × 90 · RESPONSIVE',
        caption: props.slotLabel || '橫幅廣告版位'
      }
    case 'in-article':
      return {
        heightClass: 'min-h-[112px]',
        code: 'IN-ARTICLE · FLUID',
        caption: props.slotLabel || '段落原生廣告版位'
      }
    case 'sticky-sidebar':
      return {
        heightClass: 'min-h-[250px]',
        code: '300 × 250 · STICKY',
        caption: props.slotLabel || '側邊欄固定廣告版位'
      }
  }
})
</script>

<template>
  <aside
    aria-label="贊助廣告區塊"
    class="bg-[#F4F0E8] border border-[#E7E2D9] px-4 py-3 flex flex-col items-center justify-center text-center"
    :class="config.heightClass"
  >
    <span class="font-mono-num text-[10px] tracking-[0.18em] text-[#A8A29E] uppercase">
      ADVERTISEMENT · {{ config.code }}
    </span>
    <p class="text-xs text-[#78716C] mt-1">
      {{ config.caption }}
    </p>
  </aside>
</template>
