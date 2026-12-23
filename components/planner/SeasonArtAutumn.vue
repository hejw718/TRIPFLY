<script setup lang="ts">
// 秋季插畫（9–11 月）：外框、飄落葉、動畫 class 在 SeasonDecor
//   cozy    top：搖擺楓葉串＋橡實、右上探頭松鼠貼紙／bottom：楓樹、南瓜、抱橡實的松鼠、小香菇、落葉堆
//   sticker top：秋色彩旗＋飛過的雁群／bottom：小丘、銀杏樹、探頭小狐狸貼紙、枝頭柿子、熱茶
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import SeasonBunting from '~/components/planner/SeasonBunting.vue'

defineProps<{ variant: SeasonCardStyle; part: 'top' | 'bottom' }>()
const INK = '#3A2A1E'
const INK_B = '#3B2F22'
const FLAGS = ['#E2703A', '#E8B83A', '#9C6B3E', '#7FA650']
// 楓葉：中心在 (0,0)，約 24×26
const MAPLE = 'M0 -12 L3 -5 L10 -8 L7 -1 L12 2 L5 3 L6 10 L0 6 L-6 10 L-5 3 L-12 2 L-7 -1 L-10 -8 L-3 -5 Z'
// 銀杏葉：扇形
const GINKGO = 'M0 10 L-10 -6 Q0 -12 10 -6 Z'
</script>

<template>
  <template v-if="part === 'top'">
    <template v-if="variant === 'cozy'">
      <!-- 左上：搖擺楓葉串＋橡實 -->
      <svg viewBox="0 0 120 72" class="absolute left-2 top-0 h-[72px] w-[120px]">
        <path d="M0 6 Q60 22 120 6" fill="none" :stroke="INK" stroke-width="1.6" />
        <g v-for="(l, li) in [[22, 12, '#C8502A'], [52, 17, '#E8A838'], [84, 15, '#D9783A']]" :key="li" class="sd-swing" :class="li % 2 ? 'sd-delay' : ''" :style="{ transformOrigin: `${l[0]}px ${l[1]}px` }">
          <path :d="`M${l[0]} ${l[1]} V${Number(l[1]) + 8}`" :stroke="INK" stroke-width="1.4" />
          <g :transform="`translate(${l[0]} ${Number(l[1]) + 22})`">
            <path :d="MAPLE" :fill="String(l[2])" :stroke="INK" stroke-width="1.6" stroke-linejoin="round" />
            <path d="M0 6 V12" :stroke="INK" stroke-width="1.6" />
          </g>
        </g>
        <g class="sd-swing" style="transform-origin: 108px 10px">
          <path d="M108 10 V24" :stroke="INK" stroke-width="1.4" />
          <ellipse cx="108" cy="34" rx="6" ry="8" fill="#B9862A" :stroke="INK" stroke-width="1.6" />
          <path d="M101 29 Q108 22 115 29 Z" fill="#8A5A36" :stroke="INK" stroke-width="1.6" />
        </g>
      </svg>
      <!-- 右上：探頭松鼠貼紙 -->
      <svg viewBox="0 0 80 80" class="sd-peek absolute right-3 top-0 h-[78px] w-[78px]" data-testid="autumn-squirrel-peek">
        <circle cx="40" cy="44" r="31" fill="#FFFFFF" stroke="#EED8BC" stroke-width="2.5" />
        <path d="M27 30 L24 16 L34 26 Z M53 30 L56 16 L46 26 Z" fill="#C98F5A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        <ellipse cx="40" cy="46" rx="17" ry="16" fill="#C98F5A" :stroke="INK" stroke-width="2" />
        <ellipse cx="40" cy="53" rx="9" ry="7" fill="#F1D3B3" />
        <circle cx="33" cy="43" r="2.2" :fill="INK" /><circle cx="47" cy="43" r="2.2" :fill="INK" />
        <circle cx="28" cy="50" r="3" fill="#F2A497" /><circle cx="52" cy="50" r="3" fill="#F2A497" />
        <ellipse cx="40" cy="50" rx="2.6" ry="2" :fill="INK" />
        <path d="M37 55 Q40 57 43 55" fill="none" :stroke="INK" stroke-width="1.5" stroke-linecap="round" />
      </svg>
    </template>
    <template v-else>
      <SeasonBunting :colors="FLAGS" :ink="INK_B" />
      <!-- 天空：雁群飛過（靜止＝居中偏右） -->
      <svg viewBox="0 0 170 58" class="sd-glide absolute top-[38px] h-[58px] w-[170px]" data-testid="autumn-geese">
        <g fill="none" :stroke="INK_B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M130 18 Q138 10 146 18 Q154 10 162 18" />
          <path d="M108 30 Q115 23 122 30 Q129 23 136 30" />
          <path d="M108 8 Q115 1 122 8 Q129 1 136 8" />
          <path d="M84 42 Q91 35 98 42 Q105 35 112 42" />
        </g>
        <g :transform="`translate(30 40) rotate(-20)`"><path :d="GINKGO" fill="#E8B83A" :stroke="INK_B" stroke-width="1.4" stroke-linejoin="round" /></g>
      </svg>
    </template>
  </template>

  <template v-else>
    <svg viewBox="0 0 390 140" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
      <path v-if="variant === 'cozy'" d="M0 112 Q100 96 200 108 T390 104 V140 H0 Z" fill="#F5E3C6" stroke="#E6C9A3" stroke-width="2" />
      <template v-else>
        <path d="M0 96 Q90 70 190 92 T390 84 V140 H0 Z" fill="#F3DDB5" />
        <path d="M0 116 Q110 96 220 114 T390 106 V140 H0 Z" fill="#FFFAF2" />
      </template>
    </svg>

    <svg v-if="variant === 'cozy'" viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="autumn-cozy-scene">
      <!-- 楓樹 -->
      <g transform="translate(14 16)">
        <path d="M36 94 Q38 72 32 58 M36 76 Q46 68 54 62" fill="none" stroke="#8A5A36" stroke-width="6" stroke-linecap="round" />
        <g :stroke="INK" stroke-width="2">
          <circle cx="20" cy="46" r="16" fill="#E8A838" /><circle cx="42" cy="32" r="19" fill="#C8502A" /><circle cx="62" cy="46" r="15" fill="#D9783A" /><circle cx="38" cy="54" r="14" fill="#C8502A" />
        </g>
        <g class="sd-glow"><path :d="MAPLE" fill="#FFF1C9" transform="translate(28 34) scale(0.35)" /></g>
        <g class="sd-glow sd-delay"><path :d="MAPLE" fill="#FFF1C9" transform="translate(54 46) scale(0.35)" /></g>
      </g>
      <!-- 南瓜 -->
      <g class="sd-wiggle" style="transform-origin: 112px 118px">
        <ellipse cx="112" cy="104" rx="22" ry="16" fill="#F08A3C" :stroke="INK" stroke-width="2.2" />
        <path d="M104 90 Q100 104 104 119 M120 90 Q124 104 120 119 M112 88 V120" fill="none" :stroke="INK" stroke-width="1.6" />
        <path d="M112 88 Q112 80 118 78" fill="none" stroke="#6E8B3D" stroke-width="3" stroke-linecap="round" />
      </g>
      <!-- 抱橡實的松鼠 -->
      <g class="sd-bounce" data-testid="autumn-squirrel">
        <path d="M208 116 Q236 112 230 84 Q226 62 210 66 Q222 74 218 88 Q214 102 200 104 Z" fill="#B87A45" :stroke="INK" stroke-width="2.2" stroke-linejoin="round" />
        <ellipse cx="184" cy="104" rx="18" ry="17" fill="#C98F5A" :stroke="INK" stroke-width="2.2" />
        <ellipse cx="184" cy="108" rx="10" ry="10" fill="#F1D3B3" />
        <path d="M176 122 V124 M192 122 V124" :stroke="INK" stroke-width="5" stroke-linecap="round" />
        <circle cx="184" cy="76" r="14" fill="#C98F5A" :stroke="INK" stroke-width="2.2" />
        <path d="M173 66 L170 54 L180 63 Z M195 66 L198 54 L188 63 Z" fill="#C98F5A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        <circle cx="179" cy="74" r="1.9" :fill="INK" /><circle cx="189" cy="74" r="1.9" :fill="INK" />
        <circle cx="174" cy="80" r="2.6" fill="#F2A497" /><circle cx="194" cy="80" r="2.6" fill="#F2A497" />
        <ellipse cx="184" cy="79" rx="2" ry="1.5" :fill="INK" />
        <g class="sd-wave" style="transform-origin: 184px 100px">
          <ellipse cx="184" cy="98" rx="6" ry="7.5" fill="#B9862A" :stroke="INK" stroke-width="1.6" />
          <path d="M177 94 Q184 87 191 94 Z" fill="#8A5A36" :stroke="INK" stroke-width="1.6" />
        </g>
      </g>
      <!-- 小香菇 -->
      <g class="sd-hop" style="transform-origin: 278px 124px">
        <path d="M268 124 V108 H280 V124 Z" fill="#FFF7EC" :stroke="INK" stroke-width="2" />
        <path d="M258 110 Q274 84 290 110 Z" fill="#D94E41" :stroke="INK" stroke-width="2.2" stroke-linejoin="round" />
        <circle cx="268" cy="102" r="2.6" fill="#FFFFFF" /><circle cx="280" cy="98" r="2.2" fill="#FFFFFF" />
        <path d="M296 124 V114 H304 V124 Z" fill="#FFF7EC" :stroke="INK" stroke-width="1.8" />
        <path d="M290 115 Q300 100 310 115 Z" fill="#E8A838" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
      </g>
      <!-- 落葉堆 -->
      <g v-for="(l, li) in [[338, 118, '#C8502A', -20], [356, 112, '#E8A838', 30], [372, 120, '#D9783A', 70]]" :key="li" :transform="`translate(${l[0]} ${l[1]}) rotate(${l[3]}) scale(0.8)`">
        <path :d="MAPLE" :fill="String(l[2])" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
      </g>
    </svg>

    <svg v-else viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="autumn-sticker-scene">
      <!-- 銀杏樹 -->
      <g class="sd-sway" style="transform-origin: 40px 120px">
        <path d="M40 120 V80" stroke="#8A5A36" stroke-width="5" stroke-linecap="round" />
        <path d="M40 34 L66 84 H14 Z" fill="#E8B83A" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
      </g>
      <g class="sd-sway sd-delay" style="transform-origin: 84px 120px">
        <path d="M84 120 V92" stroke="#8A5A36" stroke-width="4" stroke-linecap="round" />
        <path d="M84 56 L102 96 H66 Z" fill="#F2CE5A" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
      </g>
      <!-- 探頭小狐狸貼紙 -->
      <g transform="translate(132 48)" data-testid="autumn-peek-fox">
        <circle cx="38" cy="40" r="34" fill="#FFFFFF" stroke="#E4BE82" stroke-width="2.5" stroke-dasharray="5 4" />
        <g class="sd-twitch" style="transform-origin: 24px 26px"><path d="M24 30 L16 8 L32 22 Z" fill="#E2703A" :stroke="INK_B" stroke-width="1.8" stroke-linejoin="round" /></g>
        <path d="M52 30 L60 8 L44 22 Z" fill="#E2703A" :stroke="INK_B" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M16 36 Q38 18 60 36 Q58 54 38 62 Q18 54 16 36 Z" fill="#E2703A" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <path d="M22 42 Q30 46 38 62 Q46 46 54 42 Q46 50 38 52 Q30 50 22 42 Z" fill="#FFFFFF" />
        <circle cx="30" cy="38" r="2.2" :fill="INK_B" /><circle cx="46" cy="38" r="2.2" :fill="INK_B" />
        <ellipse cx="38" cy="54" rx="2.8" ry="2.2" :fill="INK_B" />
      </g>
      <!-- 枝頭柿子 -->
      <path d="M222 44 Q252 36 284 46" fill="none" stroke="#8A5A36" stroke-width="3" stroke-linecap="round" />
      <g v-for="(p, pi) in [[236, 44], [266, 44]]" :key="pi" class="sd-swing" :class="pi ? 'sd-delay' : ''" :style="{ transformOrigin: `${p[0]}px ${p[1]}px` }">
        <path :d="`M${p[0]} ${p[1]} V${p[1] + 8}`" stroke="#8A5A36" stroke-width="1.6" />
        <circle :cx="p[0]" :cy="p[1] + 18" r="11" fill="#F08A3C" :stroke="INK_B" stroke-width="1.8" />
        <path :d="`M${p[0] - 7} ${p[1] + 9} L${p[0]} ${p[1] + 12} L${p[0] + 7} ${p[1] + 9} L${p[0]} ${p[1] + 6} Z`" fill="#7FA650" :stroke="INK_B" stroke-width="1.2" stroke-linejoin="round" />
      </g>
      <!-- 熱茶＋熱氣 -->
      <g transform="translate(316 76)">
        <path class="sd-steam" d="M12 0 Q6 -8 12 -16 Q18 -24 12 -32" fill="none" stroke="#E4BE82" stroke-width="2.2" stroke-linecap="round" />
        <path class="sd-steam sd-delay" d="M24 2 Q18 -6 24 -14 Q30 -22 24 -30" fill="none" stroke="#E4BE82" stroke-width="2.2" stroke-linecap="round" />
        <path d="M0 8 H36 V30 Q36 40 26 40 H10 Q0 40 0 30 Z" fill="#9C6B3E" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <path d="M36 14 Q46 14 46 22 Q46 30 36 30" fill="none" :stroke="INK_B" stroke-width="2" />
        <ellipse cx="18" cy="9" rx="17" ry="3" fill="#A9B860" :stroke="INK_B" stroke-width="1.4" />
        <g transform="translate(18 26) scale(0.5)"><path :d="MAPLE" fill="#FFF4E2" /></g>
      </g>
    </svg>
  </template>
</template>
