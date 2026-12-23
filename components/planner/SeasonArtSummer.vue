<script setup lang="ts">
// 夏季插畫（6–8 月）：外框、飄亮片、動畫 class 在 SeasonDecor
//   cozy    top：搖擺風鈴＋閃爍亮片、右上探頭太陽貼紙／bottom：海浪沙灘、海灘傘、沙堡、螃蟹、西瓜、海星
//   sticker top：海洋色彩旗＋飛過的海鷗／bottom：海浪、椰子樹、探頭小鯨魚貼紙、夾腳拖、刨冰
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import SeasonBunting from '~/components/planner/SeasonBunting.vue'

defineProps<{ variant: SeasonCardStyle; part: 'top' | 'bottom' }>()
const INK = '#2F3A3A'
const INK_B = '#12384A'
const FLAGS = ['#FF8A65', '#26A69A', '#FFD54F', '#4FC3F7']
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315]
</script>

<template>
  <template v-if="part === 'top'">
    <template v-if="variant === 'cozy'">
      <!-- 左上：搖擺風鈴＋短冊 -->
      <svg viewBox="0 0 100 76" class="absolute left-3 top-0 h-[76px] w-[100px]">
        <g class="sd-swing" style="transform-origin: 30px 0">
          <path d="M30 0 V12" :stroke="INK" stroke-width="1.6" />
          <path d="M16 32 Q16 12 30 12 Q44 12 44 32 Z" fill="#CFEFF2" :stroke="INK" stroke-width="2" stroke-linejoin="round" />
          <path d="M20 24 Q24 20 27 24 Q24 28 20 24 Z M33 22 Q37 18 40 22 Q37 26 33 22 Z" fill="#E05A5A" />
          <path d="M30 32 V40" :stroke="INK" stroke-width="1.4" />
          <rect x="24" y="40" width="12" height="26" rx="1.5" fill="#FFF1C9" :stroke="INK" stroke-width="1.6" />
          <path d="M27 46 H33 M27 51 H33 M27 56 H31" stroke="#2BA3A0" stroke-width="1.4" stroke-linecap="round" />
        </g>
        <path class="sd-twinkle" d="M70 14 L72 19 L77 21 L72 23 L70 28 L68 23 L63 21 L68 19 Z" fill="#F5C04A" />
        <path class="sd-twinkle sd-delay" d="M84 40 L85.5 44 L89.5 45.5 L85.5 47 L84 51 L82.5 47 L78.5 45.5 L82.5 44 Z" fill="#F08A3C" />
      </svg>
      <!-- 右上：探頭太陽貼紙 -->
      <svg viewBox="0 0 80 80" class="sd-peek absolute right-3 top-0 h-[78px] w-[78px]" data-testid="summer-sun-peek">
        <circle cx="40" cy="42" r="31" fill="#FFFFFF" stroke="#F5E2B0" stroke-width="2.5" />
        <g class="sd-spin">
          <path v-for="a in RAYS" :key="a" d="M40 16 L43 22 H37 Z" fill="#F08A3C" :transform="`rotate(${a} 40 42)`" />
        </g>
        <circle cx="40" cy="42" r="15" fill="#FFD54F" :stroke="INK" stroke-width="2" />
        <circle cx="35" cy="40" r="1.9" :fill="INK" /><circle cx="45" cy="40" r="1.9" :fill="INK" />
        <circle cx="31" cy="45" r="2.6" fill="#F7A07A" /><circle cx="49" cy="45" r="2.6" fill="#F7A07A" />
        <path d="M35 46 Q40 51 45 46" fill="none" :stroke="INK" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    </template>
    <template v-else>
      <SeasonBunting :colors="FLAGS" :ink="INK_B" />
      <!-- 天空：海鷗飛過（靜止＝居中偏右） -->
      <svg viewBox="0 0 170 58" class="sd-glide absolute top-[38px] h-[58px] w-[170px]" data-testid="summer-gulls">
        <g fill="none" :stroke="INK_B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M96 24 Q106 12 116 24 Q126 12 136 24" />
          <path d="M60 36 Q67 28 74 36 Q81 28 88 36" />
          <path d="M126 44 Q132 37 138 44 Q144 37 150 44" />
        </g>
        <circle cx="116" cy="25" r="2" fill="#FF8A65" />
        <path d="M10 40 Q24 34 40 40" fill="none" stroke="#8ED3DF" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" />
      </svg>
    </template>
  </template>

  <template v-else>
    <svg viewBox="0 0 390 140" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
      <template v-if="variant === 'cozy'">
        <path d="M0 98 Q24 90 48 98 T96 98 T144 98 T192 98 T240 98 T288 98 T336 98 T390 98 V140 H0 Z" fill="#BFE9F0" />
        <path d="M0 114 Q100 104 200 112 T390 110 V140 H0 Z" fill="#FFE9B0" stroke="#F0D48E" stroke-width="2" />
      </template>
      <template v-else>
        <path d="M0 92 Q24 82 48 92 T96 92 T144 92 T192 92 T240 92 T288 92 T336 92 T390 92 V140 H0 Z" fill="#BFE9F0" />
        <path d="M0 110 Q30 102 60 110 T120 110 T180 110 T240 110 T300 110 T360 110 T390 108 V140 H0 Z" fill="#F4FCFD" />
      </template>
    </svg>

    <svg v-if="variant === 'cozy'" viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="summer-cozy-scene">
      <!-- 海灘傘 -->
      <g class="sd-sway" style="transform-origin: 52px 124px">
        <path d="M52 124 L46 52" :stroke="INK" stroke-width="3" stroke-linecap="round" />
        <path d="M10 62 Q44 20 84 48 Q70 50 62 58 Q52 50 40 56 Q30 54 10 62 Z" fill="#F08A3C" :stroke="INK" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M40 56 Q42 38 46 30 Q52 40 62 58" fill="#FFFFFF" :stroke="INK" stroke-width="1.6" stroke-linejoin="round" />
      </g>
      <!-- 沙堡 -->
      <g transform="translate(92 76)">
        <path d="M0 46 V22 H8 V16 H14 V22 H22 V12 H30 V6 H36 V12 H44 V22 H52 V16 H58 V22 H66 V46 Z" fill="#F5D27A" :stroke="INK" stroke-width="2" stroke-linejoin="round" />
        <path d="M28 30 Q33 24 38 30 V46 H28 Z" fill="#D9A84A" :stroke="INK" stroke-width="1.6" />
        <path d="M33 6 V-8" :stroke="INK" stroke-width="1.6" />
        <path class="sd-swing" d="M33 -8 L44 -4 L33 0 Z" fill="#E05A5A" :stroke="INK" stroke-width="1.2" style="transform-origin: 33px -8px" />
      </g>
      <!-- 螃蟹 -->
      <g class="sd-bounce" data-testid="summer-crab">
        <path d="M178 112 L170 120 M184 114 L180 122 M206 114 L210 122 M212 112 L220 120" :stroke="INK" stroke-width="2.4" stroke-linecap="round" />
        <ellipse cx="195" cy="104" rx="22" ry="14" fill="#E85C4A" :stroke="INK" stroke-width="2.2" />
        <path d="M186 92 V82 M204 92 V82" :stroke="INK" stroke-width="2" />
        <circle cx="186" cy="80" r="4" fill="#FFFFFF" :stroke="INK" stroke-width="1.6" /><circle cx="186" cy="80" r="1.6" :fill="INK" />
        <circle cx="204" cy="80" r="4" fill="#FFFFFF" :stroke="INK" stroke-width="1.6" /><circle cx="204" cy="80" r="1.6" :fill="INK" />
        <path d="M188 108 Q195 113 202 108" fill="none" :stroke="INK" stroke-width="1.8" stroke-linecap="round" />
        <g class="sd-wave" style="transform-origin: 172px 100px">
          <path d="M174 100 L164 88" :stroke="INK" stroke-width="2.2" />
          <path d="M156 84 Q160 74 168 80 L162 84 L168 90 Q158 94 156 84 Z" fill="#E85C4A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        </g>
        <path d="M216 100 L226 88" :stroke="INK" stroke-width="2.2" />
        <path d="M234 84 Q230 74 222 80 L228 84 L222 90 Q232 94 234 84 Z" fill="#E85C4A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
      </g>
      <!-- 西瓜 -->
      <g class="sd-wiggle" style="transform-origin: 280px 116px">
        <path d="M252 98 H308 Q306 122 280 124 Q254 122 252 98 Z" fill="#2BA3A0" :stroke="INK" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M256 98 H304 Q302 116 280 118 Q258 116 256 98 Z" fill="#F26B5E" />
        <path d="M268 104 L269 108 M280 106 L281 110 M292 104 L293 108" :stroke="INK" stroke-width="2.4" stroke-linecap="round" />
      </g>
      <!-- 海星、貝殼 -->
      <path class="sd-twinkle" d="M340 104 L344 112 L353 113 L346 119 L348 128 L340 123 L332 128 L334 119 L327 113 L336 112 Z" fill="#F5C04A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M362 124 Q360 110 370 108 Q380 110 378 124 Z M366 124 L368 112 M374 124 L372 112" fill="#FFD9C9" :stroke="INK" stroke-width="1.6" stroke-linejoin="round" />
    </svg>

    <svg v-else viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="summer-sticker-scene">
      <!-- 椰子樹 -->
      <g class="sd-sway" style="transform-origin: 48px 120px">
        <path d="M48 120 Q44 90 54 62" fill="none" stroke="#B07A4E" stroke-width="6" stroke-linecap="round" />
        <g fill="#3B8C6E" :stroke="INK_B" stroke-width="1.8" stroke-linejoin="round">
          <path d="M54 62 Q34 46 14 56 Q34 54 54 64 Z" />
          <path d="M54 62 Q74 44 94 54 Q74 54 54 64 Z" />
          <path d="M54 62 Q44 38 52 26 Q56 44 56 62 Z" />
          <path d="M54 62 Q30 66 24 82 Q38 70 54 64 Z" />
          <path d="M54 62 Q78 64 86 80 Q70 70 54 64 Z" />
        </g>
        <circle cx="50" cy="66" r="4" fill="#8A5A36" /><circle cx="58" cy="67" r="4" fill="#8A5A36" />
      </g>
      <!-- 探頭小鯨魚貼紙 -->
      <g transform="translate(130 48)" data-testid="summer-peek-whale">
        <circle cx="38" cy="40" r="34" fill="#FFFFFF" stroke="#8ED3DF" stroke-width="2.5" stroke-dasharray="5 4" />
        <path class="sd-steam" d="M38 14 Q34 6 30 8 M38 14 Q42 6 46 8 M38 14 V4" fill="none" stroke="#4FC3F7" stroke-width="2" stroke-linecap="round" />
        <path d="M14 44 Q14 22 38 22 Q62 22 62 44 Q62 60 38 60 Q14 60 14 44 Z" fill="#4FC3F7" :stroke="INK_B" stroke-width="2" />
        <path d="M18 50 Q38 62 58 50 Q56 60 38 60 Q20 60 18 50 Z" fill="#E3F7FA" />
        <circle cx="30" cy="40" r="2.2" :fill="INK_B" /><circle cx="46" cy="40" r="2.2" :fill="INK_B" />
        <circle cx="25" cy="46" r="3" fill="#FFB4A2" /><circle cx="51" cy="46" r="3" fill="#FFB4A2" />
        <path d="M34 46 Q38 50 42 46" fill="none" :stroke="INK_B" stroke-width="1.6" stroke-linecap="round" />
        <g class="sd-twitch" style="transform-origin: 62px 44px"><path d="M60 42 Q72 32 74 40 Q70 46 62 48 Z" fill="#4FC3F7" :stroke="INK_B" stroke-width="1.6" /></g>
      </g>
      <!-- 夾腳拖 -->
      <g transform="translate(232 82)">
        <ellipse class="sd-swing" cx="10" cy="20" rx="9" ry="19" fill="#FF8A65" :stroke="INK_B" stroke-width="1.8" style="transform-origin: 10px 20px" />
        <path d="M4 12 L10 6 L16 12" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" />
        <ellipse cx="32" cy="24" rx="9" ry="19" fill="#26A69A" :stroke="INK_B" stroke-width="1.8" transform="rotate(12 32 24)" />
        <path d="M27 16 L33 10 L38 17" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" />
      </g>
      <!-- 刨冰 -->
      <g transform="translate(312 58)">
        <path class="sd-twinkle" d="M44 2 L46 7 L51 9 L46 11 L44 16 L42 11 L37 9 L42 7 Z" fill="#FFD54F" />
        <path d="M4 26 Q6 6 22 6 Q38 6 40 26 Z" fill="#FFFFFF" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <path d="M8 22 Q12 10 22 12 Q30 14 34 24 Z" fill="#FF8A80" />
        <path d="M2 26 H42 L36 52 H8 Z" fill="#9AD9F0" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <path d="M10 34 H34" stroke="#FFFFFF" stroke-width="2.4" />
        <path d="M28 6 L34 -6" :stroke="INK_B" stroke-width="2" stroke-linecap="round" />
      </g>
    </svg>
  </template>
</template>
