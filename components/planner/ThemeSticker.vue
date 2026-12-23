<script setup lang="ts">
// 常駐四款共用的小插圖（行程圖卡、出門手冊標題區）。純 inline SVG，64×64 設計格。
//   小物標本：bowl 麵碗、ticket 票卡、car 車、landmark 景點、camera 拍立得
//   軟糖貼紙：star 微笑星、heartcam 愛心相機、cloud 小雲朵、stub 票根徽章（厚白邊）
//   蠟筆手帳：sun 微笑太陽（光芒會轉）、flower 小花、kidcar 手繪小車
// anim：float 上下浮、rock 左右搖、pop 軟糖彈跳、wiggle 蠟筆晃；.is-exporting／減少動態效果時不動。
export type StickerName =
  | 'bowl' | 'ticket' | 'car' | 'landmark' | 'camera'
  | 'star' | 'heartcam' | 'cloud' | 'stub'
  | 'sun' | 'flower' | 'kidcar'

withDefaults(
  defineProps<{
    name: StickerName
    anim?: 'float' | 'rock' | 'pop' | 'wiggle' | 'none'
    /** 動畫錯開秒數 */
    delay?: number
  }>(),
  { anim: 'none', delay: 0 }
)

const INK = '#23201C'
const SQ = '#1E1B18'
const CR = '#3A3226'
</script>

<template>
  <svg
    viewBox="0 0 64 64"
    class="theme-sticker block overflow-visible"
    :class="anim !== 'none' ? `ts-${anim}` : ''"
    :style="delay ? { animationDelay: `${delay}s` } : undefined"
    aria-hidden="true"
  >
    <!-- ===== 小物標本 ===== -->
    <g v-if="name === 'bowl'" :stroke="INK" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M44 6 L30 30 M52 9 L35 30" fill="none" />
      <path d="M14 30 Q20 22 26 30 Q32 22 38 30 Q44 22 50 30" fill="#F6D27A" />
      <path d="M7 30 H57 Q55 51 32 55 Q9 51 7 30 Z" fill="#FF6B4A" />
      <path d="M13 39 H51" stroke="#FAF6EE" stroke-width="2.5" />
      <path d="M24 60 H40" />
    </g>
    <g v-else-if="name === 'ticket'" :stroke="INK" stroke-width="2.5" stroke-linejoin="round">
      <path d="M6 18 H58 V27 Q53 27 53 32 Q53 37 58 37 V46 H6 V37 Q11 37 11 32 Q11 27 6 27 Z" fill="#10B981" />
      <path d="M42 20 V44" stroke="#FAF6EE" stroke-dasharray="3 3" />
      <path d="M16 27 H34 M16 33 H30 M16 39 H26" stroke="#FAF6EE" stroke-linecap="round" />
    </g>
    <g v-else-if="name === 'car'" :stroke="INK" stroke-width="2.5" stroke-linejoin="round">
      <path d="M8 40 L12 26 Q14 20 20 20 H42 Q48 20 51 26 L56 40 Z" fill="#10B981" />
      <path d="M18 25 H30 V34 H15 Z M34 25 H43 L47 34 H34 Z" fill="#FAF6EE" />
      <rect x="6" y="38" width="52" height="9" rx="4" fill="#FF6B4A" />
      <circle cx="18" cy="48" r="6" fill="#FAF6EE" /><circle cx="46" cy="48" r="6" fill="#FAF6EE" />
    </g>
    <g v-else-if="name === 'landmark'" :stroke="INK" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M32 4 V12" /><path d="M32 4 L42 7 L32 10" fill="#FF6B4A" />
      <path d="M22 26 L32 12 L42 26 Z" fill="#FF6B4A" />
      <rect x="24" y="26" width="16" height="22" fill="#FAF6EE" />
      <rect x="29" y="34" width="6" height="14" fill="#10B981" />
      <path d="M12 56 H52 M16 48 H48" />
      <path d="M16 48 V56 M48 48 V56" />
    </g>
    <g v-else-if="name === 'camera'" :stroke="INK" stroke-width="2.5" stroke-linejoin="round">
      <rect x="8" y="16" width="48" height="38" rx="6" fill="#FAF6EE" />
      <path d="M8 26 H56" />
      <rect x="40" y="10" width="10" height="6" rx="1.5" fill="#FF6B4A" />
      <circle cx="32" cy="38" r="10" fill="#23201C" /><circle cx="32" cy="38" r="5" fill="#10B981" />
      <circle cx="16" cy="21" r="2" fill="#FF6B4A" stroke="none" />
    </g>

    <!-- ===== 軟糖貼紙（先畫粗白邊再畫本體） ===== -->
    <g v-else-if="name === 'star'" stroke-linejoin="round">
      <path d="M32 5 L39.5 22 L58 24 L44 36.5 L48 55 L32 45.5 L16 55 L20 36.5 L6 24 L24.5 22 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="9" />
      <path d="M32 5 L39.5 22 L58 24 L44 36.5 L48 55 L32 45.5 L16 55 L20 36.5 L6 24 L24.5 22 Z" fill="#FFD43B" :stroke="SQ" stroke-width="2.5" />
      <circle cx="27" cy="31" r="2.2" :fill="SQ" /><circle cx="37" cy="31" r="2.2" :fill="SQ" />
      <path d="M27 37 Q32 41 37 37" fill="none" :stroke="SQ" stroke-width="2.2" stroke-linecap="round" />
      <path d="M22 22 L24 18" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
    </g>
    <g v-else-if="name === 'heartcam'" stroke-linejoin="round">
      <path d="M32 56 C10 42 4 30 10 19 C16 9 28 11 32 20 C36 11 48 9 54 19 C60 30 54 42 32 56 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="9" />
      <path d="M32 56 C10 42 4 30 10 19 C16 9 28 11 32 20 C36 11 48 9 54 19 C60 30 54 42 32 56 Z" fill="#FF85A1" :stroke="SQ" stroke-width="2.5" />
      <rect x="20" y="25" width="24" height="16" rx="4" fill="#FFFFFF" :stroke="SQ" stroke-width="2.2" />
      <circle cx="32" cy="33" r="5" fill="#7CE2C3" :stroke="SQ" stroke-width="2" />
      <path d="M14 20 Q16 16 20 15" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
    </g>
    <g v-else-if="name === 'cloud'" stroke-linejoin="round">
      <path d="M16 48 H48 C56 48 60 42 58 36 C56 30 50 28 46 30 C45 20 37 14 29 16 C22 18 18 24 19 30 C12 29 6 34 7 40 C8 45 12 48 16 48 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="9" />
      <path d="M16 48 H48 C56 48 60 42 58 36 C56 30 50 28 46 30 C45 20 37 14 29 16 C22 18 18 24 19 30 C12 29 6 34 7 40 C8 45 12 48 16 48 Z" fill="#BFE6FF" :stroke="SQ" stroke-width="2.5" />
      <circle cx="26" cy="36" r="1.8" :fill="SQ" /><circle cx="36" cy="36" r="1.8" :fill="SQ" />
      <ellipse cx="22" cy="40" rx="2.6" ry="1.6" fill="#FF85A1" /><ellipse cx="40" cy="40" rx="2.6" ry="1.6" fill="#FF85A1" />
    </g>
    <g v-else-if="name === 'stub'" stroke-linejoin="round">
      <circle cx="32" cy="32" r="25" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="9" />
      <circle cx="32" cy="32" r="25" fill="#7CE2C3" :stroke="SQ" stroke-width="2.5" />
      <circle cx="32" cy="32" r="18" fill="none" :stroke="SQ" stroke-width="1.6" stroke-dasharray="3 3" />
      <text x="32" y="37" text-anchor="middle" font-size="15" font-weight="900" :fill="SQ" font-family="system-ui, sans-serif">GO!</text>
    </g>

    <!-- ===== 蠟筆手帳 ===== -->
    <g v-else-if="name === 'sun'" stroke-linecap="round" stroke-linejoin="round">
      <g class="ts-sun-rays" :stroke="'#FFC107'" stroke-width="4">
        <path d="M32 3 L33 11 M32 53 L31 61 M3 31 L11 32 M53 32 L61 31 M11 10 L17 16 M47 48 L53 54 M53 10 L47 16 M11 54 L17 48" />
      </g>
      <path d="M32 15 C42 14 49 22 48 32 C48 42 41 49 31 48 C22 48 15 41 16 31 C16 22 23 15 32 15 Z" fill="#FFC107" :stroke="CR" stroke-width="2.5" />
      <circle cx="26" cy="29" r="2" :fill="CR" /><circle cx="38" cy="28" r="2" :fill="CR" />
      <path d="M25 36 Q32 42 39 35" fill="none" :stroke="CR" stroke-width="2.4" />
      <ellipse cx="22" cy="35" rx="2.6" ry="1.6" fill="#EF5350" opacity="0.7" /><ellipse cx="42" cy="34" rx="2.6" ry="1.6" fill="#EF5350" opacity="0.7" />
    </g>
    <g v-else-if="name === 'flower'" stroke-linejoin="round" stroke-linecap="round">
      <path d="M32 34 Q30 46 33 60" fill="none" stroke="#4CAF50" stroke-width="3.5" />
      <path d="M32 50 Q22 44 18 50 Q26 56 32 52" fill="#4CAF50" :stroke="CR" stroke-width="2" />
      <g :stroke="CR" stroke-width="2.2" fill="#EF5350">
        <circle cx="32" cy="13" r="8" /><circle cx="44" cy="23" r="8" /><circle cx="39" cy="37" r="8" />
        <circle cx="25" cy="37" r="8" /><circle cx="20" cy="23" r="8" />
      </g>
      <circle cx="32" cy="26" r="7" fill="#FFC107" :stroke="CR" stroke-width="2.2" />
    </g>
    <g v-else-if="name === 'kidcar'" stroke-linejoin="round" stroke-linecap="round">
      <path d="M7 42 Q6 33 13 31 L19 21 Q21 17 27 17 H41 Q46 17 49 22 L54 31 Q59 32 58 41 Q58 45 54 45 H11 Q7 45 7 42 Z" fill="#29B6F6" :stroke="CR" stroke-width="2.6" />
      <path d="M22 23 H31 V31 H18 Z M35 23 H42 L46 31 H35 Z" fill="#FFFDF7" :stroke="CR" stroke-width="2.2" />
      <circle cx="19" cy="46" r="6.5" fill="#FFC107" :stroke="CR" stroke-width="2.6" />
      <circle cx="46" cy="46" r="6.5" fill="#FFC107" :stroke="CR" stroke-width="2.6" />
      <path d="M2 54 Q12 50 22 54 T42 54 T62 54" fill="none" stroke="#4CAF50" stroke-width="3" />
    </g>
  </svg>
</template>

<style scoped>
.ts-float { animation: trinketFloat 3.2s ease-in-out infinite; }
.ts-rock { animation: trinketRock 2.8s ease-in-out infinite; transform-origin: 50% 90%; }
.ts-pop { animation: squishyPop 1.8s ease-in-out infinite; transform-origin: 50% 100%; }
.ts-wiggle { animation: crayonWiggle 2.4s ease-in-out infinite; }
.ts-sun-rays { animation: sunSpin 12s linear infinite; transform-origin: 32px 32px; }

@keyframes trinketFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@keyframes trinketRock { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes squishyPop {
  0%, 100% { transform: scale(1, 1) translateY(0); }
  30% { transform: scale(1.06, 0.92) translateY(0); }
  55% { transform: scale(0.96, 1.06) translateY(-5px); }
  75% { transform: scale(1.02, 0.98) translateY(0); }
}
@keyframes crayonWiggle { 0%, 100% { transform: rotate(-3deg) translateX(0); } 50% { transform: rotate(3deg) translateX(2px); } }
@keyframes sunSpin { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .theme-sticker, .theme-sticker * { animation: none !important; }
}
</style>
