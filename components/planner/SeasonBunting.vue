<script setup lang="ts">
// 貼紙手帳風頂部的滿版三角彩旗（四季共用，只換顏色）；擺動動畫 class sd-flag 在 SeasonDecor
const props = defineProps<{
  /** 依序循環的旗子顏色 */
  colors: string[]
  /** 繩子與框線色 */
  ink: string
}>()

const COUNT = 11
const sag = (x: number) => 8 + 10 * Math.sin((Math.PI * x) / 390)
const flags = computed(() =>
  Array.from({ length: COUNT }, (_, i) => {
    const l = 8 + i * 35
    const c = 18 + i * 35
    const r = 28 + i * 35
    return {
      fill: props.colors[i % props.colors.length],
      d: `M${l} ${sag(l)} L${r} ${sag(r)} L${c} ${sag(c) + 22} Z`,
      origin: `${c}px ${sag(c)}px`,
      delay: `${i * 0.25}s`
    }
  })
)
</script>

<template>
  <svg viewBox="0 0 390 40" class="absolute inset-x-0 top-0 h-[40px] w-full" aria-hidden="true">
    <path d="M0 6 Q195 30 390 6" fill="none" :stroke="ink" stroke-width="1.6" />
    <g v-for="(f, i) in flags" :key="i" class="sd-flag" :style="{ animationDelay: f.delay, transformOrigin: f.origin }">
      <path :d="f.d" :fill="f.fill" :stroke="ink" stroke-width="1.3" stroke-linejoin="round" />
    </g>
  </svg>
</template>
