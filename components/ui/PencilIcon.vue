<script setup lang="ts">
// 全站唯一「編輯／調整」圖示：線條粗 2、圓頭、currentColor，跟 ChevronIcon／CloseIcon 同一套筆觸。
// 不用「✎」字元：它由系統字型決定長相，iPhone／Android／Windows 粗細角度都不一樣，
// 跟其他 SVG 圖示放在一起看得出不是同一套。按鈕本身要寫 aria-label。
withDefaults(defineProps<{ size?: 12 | 14 | 16 | 18 }>(), { size: 14 });
</script>

<template>
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    class="inline-block shrink-0 align-[-0.125em]"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M11 2.75 13.25 5 5.5 12.75l-3 .75.75-3z" />
    <path d="m9.5 4.25 2.25 2.25" />
  </svg>
</template>
