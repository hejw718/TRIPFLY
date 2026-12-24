<script setup lang="ts">
// 成員頭像：名字第一個字＋固定配色（同一個人在每個地方顏色都一樣）。白字配深底，對比都 ≥ 4.5:1。
import { computed } from "vue";

const props = defineProps<{ name: string; index: number; size?: "sm" | "md" }>();
const COLORS = ["#4A6B5D", "#A4583E", "#4F6D8F", "#6B5A8E", "#806224", "#2B6E7C", "#8A4B6B", "#55606B"];
const color = computed(() => COLORS[((props.index % COLORS.length) + COLORS.length) % COLORS.length]);
</script>

<template>
  <span
    class="inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white"
    :class="size === 'sm' ? 'h-6 w-6 text-mini' : 'h-9 w-9 text-label'"
    :style="{ backgroundColor: color }"
    aria-hidden="true"
  >{{ name.slice(0, 1) }}</span>
</template>
