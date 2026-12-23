<script setup lang="ts">
// 聖誕版手冊上緣的一串彩燈（繪本封面與手冊頁首共用）；純裝飾，不給讀屏
withDefaults(defineProps<{ outline?: string }>(), { outline: '#3E3A39' })

const BULBS = ['#E7826F', '#F6D27A', '#7FB48A', '#A8D3E6', '#E7826F', '#F6D27A', '#7FB48A']
// 燈泡掛在電線的高低位置，跟下面的弧線對齊
const DROPS = [11, 18, 14, 11, 14, 18, 11]
</script>

<template>
  <div class="pointer-events-none absolute inset-x-0 top-0 h-8" aria-hidden="true" data-testid="xmas-lights">
    <svg viewBox="0 0 320 34" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
      <path d="M0 6 Q40 26 80 10 T160 10 T240 10 T320 6" fill="none" :stroke="outline" stroke-width="2.5" />
    </svg>
    <div class="absolute inset-0 flex justify-around px-4">
      <span
        v-for="(color, i) in BULBS"
        :key="i"
        class="xmas-bulb h-3 w-2.5 rounded-full border-2"
        :style="{ background: color, borderColor: outline, marginTop: `${DROPS[i]}px`, animationDelay: `${i * 0.35}s` }"
      />
    </div>
  </div>
</template>

<style scoped>
/* 彩燈輪流亮暗；系統設定減少動態時不閃 */
.xmas-bulb {
  animation: xmas-twinkle 2.4s ease-in-out infinite;
}
@keyframes xmas-twinkle {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
@media (prefers-reduced-motion: reduce) {
  .xmas-bulb { animation: none; }
}
</style>
