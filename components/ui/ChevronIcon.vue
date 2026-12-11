<script setup lang="ts">
// 全站唯一展開/下拉圖示：12px、stroke 1.5、currentColor，open 時旋轉 180°
withDefaults(defineProps<{ open?: boolean }>(), { open: false });
</script>

<template>
  <svg
    aria-hidden="true"
    class="inline-block h-3 w-3 shrink-0 align-[-0.1em] opacity-70 transition-transform duration-200"
    :class="open ? 'rotate-180' : ''"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
  </svg>
</template>
