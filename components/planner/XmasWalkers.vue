<script setup lang="ts">
// 聖誕版手冊：聖誕老公公牽著麋鹿，從左走到右（腳一前一後擺動）。純裝飾，不給讀屏
withDefaults(defineProps<{ outline?: string }>(), { outline: '#3E3A39' })
</script>

<template>
  <div class="pointer-events-none absolute inset-x-0 bottom-1 h-14 overflow-hidden print:hidden" aria-hidden="true" data-testid="xmas-walkers">
    <svg viewBox="0 0 120 56" class="xmas-walk absolute bottom-0 h-14 w-[120px]" :stroke="outline" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
      <!-- 麋鹿（走在前面） -->
      <g class="xmas-bob">
        <!-- 後腳、前腳：兩組交替擺動 -->
        <g class="xmas-leg-a"><path d="M70 40 L68 52" fill="none" /><path d="M90 40 L92 52" fill="none" /></g>
        <g class="xmas-leg-b"><path d="M75 40 L77 52" fill="none" /><path d="M95 40 L93 52" fill="none" /></g>
        <ellipse cx="82" cy="35" rx="17" ry="9" fill="#C98F5A" />
        <path d="M66 33 L62 30" fill="none" />
        <path d="M96 30 L102 20" fill="none" />
        <ellipse cx="106" cy="18" rx="7" ry="5.5" fill="#C98F5A" />
        <!-- 鹿角 -->
        <path d="M103 13 L100 5 M101 8 L97 6 M107 13 L109 5 M108.5 8 L113 6" fill="none" />
        <circle cx="105" cy="17" r="1" :fill="outline" stroke="none" />
        <!-- 紅鼻子 -->
        <circle cx="113" cy="19" r="2.6" fill="#E7826F" />
      </g>
      <!-- 牽繩 -->
      <path d="M36 28 Q52 36 66 32" fill="none" stroke-width="1.6" />
      <!-- 聖誕老公公 -->
      <g class="xmas-bob xmas-bob-late">
        <g class="xmas-leg-b"><path d="M20 42 L18 52" fill="none" /></g>
        <g class="xmas-leg-a"><path d="M28 42 L30 52" fill="none" /></g>
        <!-- 身體＋白邊 -->
        <path d="M12 44 Q14 26 24 24 Q34 26 36 44 Z" fill="#E7826F" />
        <path d="M12 44 H36" fill="none" />
        <!-- 臉、鬍子 -->
        <circle cx="24" cy="17" r="6.5" fill="#F7DCC4" />
        <path d="M17 18 Q18 28 24 29 Q30 28 31 18 Q27 22 24 21 Q21 22 17 18 Z" fill="#FFFCF6" />
        <!-- 帽子 -->
        <path d="M17 13 Q22 2 33 6 L35 11 Q28 9 31 13 Z" fill="#E7826F" />
        <path d="M16 13 H31" fill="none" stroke-width="3.2" stroke="#FFFCF6" />
        <path d="M16 13 H31" fill="none" stroke-width="1" />
        <circle cx="35.5" cy="11.5" r="2.4" fill="#FFFCF6" />
        <!-- 腰帶 -->
        <path d="M13.5 37 H34.5" fill="none" stroke-width="2.6" />
        <!-- 背的禮物袋 -->
        <path d="M5 30 Q2 40 8 42 Q14 42 13 31 Q10 26 5 30 Z" fill="#F6D27A" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* 從左走到右，走出去再從左邊進來 */
.xmas-walk {
  left: 0;
  animation: xmas-walk 16s linear infinite;
}
@keyframes xmas-walk {
  from { transform: translateX(-130px); }
  to { transform: translateX(min(100vw, 640px)); }
}
/* 走路時身體上下晃 */
.xmas-bob {
  animation: xmas-bob 0.6s ease-in-out infinite;
}
.xmas-bob-late {
  animation-delay: 0.3s;
}
@keyframes xmas-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-1.5px); }
}
/* 腳一前一後 */
.xmas-leg-a,
.xmas-leg-b {
  transform-box: fill-box;
  transform-origin: top center;
  animation: xmas-step 0.6s ease-in-out infinite alternate;
}
.xmas-leg-b {
  animation-direction: alternate-reverse;
}
@keyframes xmas-step {
  from { transform: rotate(14deg); }
  to { transform: rotate(-14deg); }
}
@media (prefers-reduced-motion: reduce) {
  .xmas-walk { animation: none; transform: translateX(12px); }
  .xmas-bob, .xmas-leg-a, .xmas-leg-b { animation: none; }
}
</style>
