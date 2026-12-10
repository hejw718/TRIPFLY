<script setup lang="ts">
// 手機版底部固定錨點廣告（極簡風格，可手動關閉）
const dismissed = ref(false)
</script>

<template>
  <div
    v-if="!dismissed"
    class="fixed inset-x-0 bottom-0 z-40 md:hidden border-t border-[#E7E2D9] bg-[#FAF8F5]/95 backdrop-blur px-4 py-2.5"
    role="region"
    aria-label="行動版底部廣告"
  >
    <div class="max-w-lg mx-auto flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="font-mono-num shrink-0 border border-[#D6D0C4] px-1.5 py-0.5 text-[10px] tracking-wider text-[#78716C]">
          AD
        </span>
        <p class="text-xs text-[#44403C] truncate">
          行動版底部錨點 320×50 · 旅遊上網與交通票券優惠
        </p>
      </div>
      <button
        type="button"
        class="shrink-0 text-xs text-[#78716C] hover:text-[#1C1917] px-1.5 py-0.5"
        aria-label="關閉底部廣告"
        @click="dismissed = true"
      >
        關閉
      </button>
    </div>
  </div>
</template>
