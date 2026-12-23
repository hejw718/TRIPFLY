<script setup lang="ts">
// 春季插畫（3–5 月）：外框、飄花瓣、動畫 class 在 SeasonDecor
//   cozy    top：搖擺櫻花枝＋閃爍小星、右上探頭小兔貼紙／bottom：櫻花樹、野餐籃、拿紅蘿蔔的小兔、鬱金香、小蜜蜂
//   sticker top：粉彩彩旗＋飛過的風箏／bottom：草丘、小花、探頭小雞貼紙、一對蝴蝶、櫻花茶
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import SeasonBunting from '~/components/planner/SeasonBunting.vue'

defineProps<{ variant: SeasonCardStyle; part: 'top' | 'bottom' }>()
const INK = '#3D2B2E'
const INK_B = '#23433A'
const PETALS = [0, 72, 144, 216, 288]
const FLAGS = ['#F28AA5', '#7CC59A', '#FFD66B', '#9AD0F5']
</script>

<template>
  <template v-if="part === 'top'">
    <template v-if="variant === 'cozy'">
      <!-- 左上：搖擺櫻花枝 -->
      <svg viewBox="0 0 120 72" class="absolute left-2 top-0 h-[72px] w-[120px]">
        <g class="sd-swing" style="transform-origin: 8px 0">
          <path d="M8 0 Q20 22 46 28 Q70 33 92 22" fill="none" :stroke="INK" stroke-width="3" stroke-linecap="round" />
          <path d="M46 28 Q50 42 44 54" fill="none" :stroke="INK" stroke-width="2.2" stroke-linecap="round" />
          <g v-for="(b, bi) in [[30, 22, 1], [62, 30, 1.1], [92, 22, 0.9], [44, 54, 0.85]]" :key="bi" :transform="`translate(${b[0]} ${b[1]}) scale(${b[2]})`">
            <ellipse v-for="a in PETALS" :key="a" cx="0" cy="-5.5" rx="4.2" ry="6" fill="#F7C1CF" :stroke="INK" stroke-width="1.3" :transform="`rotate(${a})`" />
            <circle r="2.6" fill="#E8A838" />
          </g>
          <path d="M70 31 Q76 36 74 42 Q68 38 70 31 Z" fill="#7FB46A" :stroke="INK" stroke-width="1.2" />
        </g>
        <path class="sd-twinkle" d="M108 44 L110 49 L115 51 L110 53 L108 58 L106 53 L101 51 L106 49 Z" fill="#E8A838" />
      </svg>
      <!-- 右上：探頭小兔貼紙 -->
      <svg viewBox="0 0 80 80" class="sd-peek absolute right-3 top-0 h-[78px] w-[78px]" data-testid="spring-bunny-peek">
        <circle cx="40" cy="44" r="31" fill="#FFFFFF" stroke="#F4D6DC" stroke-width="2.5" />
        <path d="M30 34 Q24 6 31 4 Q38 4 37 33 Z" fill="#FFFFFF" :stroke="INK" stroke-width="2" />
        <path d="M31 30 Q28 12 31 9 Q34 12 34 30 Z" fill="#F7C1CF" />
        <path d="M44 33 Q44 5 51 5 Q58 7 50 35 Z" fill="#FFFFFF" :stroke="INK" stroke-width="2" />
        <path d="M47 30 Q48 12 51 10 Q53 13 49 31 Z" fill="#F7C1CF" />
        <ellipse cx="40" cy="48" rx="17" ry="15" fill="#FFFFFF" :stroke="INK" stroke-width="2" />
        <circle cx="34" cy="46" r="2" :fill="INK" /><circle cx="46" cy="46" r="2" :fill="INK" />
        <circle cx="29" cy="52" r="3" fill="#F7C1CF" /><circle cx="51" cy="52" r="3" fill="#F7C1CF" />
        <path d="M38 51 L42 51 L40 53.5 Z" fill="#E07A93" />
        <path d="M37 56 Q40 58 43 56" fill="none" :stroke="INK" stroke-width="1.5" stroke-linecap="round" />
      </svg>
    </template>
    <template v-else>
      <SeasonBunting :colors="FLAGS" :ink="INK_B" />
      <!-- 天空：風箏飛過（靜止＝居中偏右） -->
      <svg viewBox="0 0 170 58" class="sd-glide absolute top-[38px] h-[58px] w-[170px]" data-testid="spring-kite">
        <path d="M20 50 Q50 44 70 52 Q90 58 110 46" fill="none" :stroke="INK_B" stroke-width="1.2" stroke-dasharray="2 3" />
        <path d="M110 46 Q120 40 128 30" fill="none" :stroke="INK_B" stroke-width="1.2" />
        <path d="M128 4 L146 22 L128 40 L110 22 Z" fill="#F28AA5" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <path d="M128 4 V40 M110 22 H146" :stroke="INK_B" stroke-width="1.4" />
        <path d="M128 4 L146 22 L128 22 Z" fill="#FFD66B" :stroke="INK_B" stroke-width="1.4" stroke-linejoin="round" />
        <g fill="#7CC59A" :stroke="INK_B" stroke-width="1.2">
          <path d="M60 46 L66 50 L60 54 Z M72 54 L66 50 L72 46 Z" />
          <path d="M88 49 L94 53 L88 57 Z M100 57 L94 53 L100 49 Z" />
        </g>
      </svg>
    </template>
  </template>

  <template v-else>
    <svg viewBox="0 0 390 140" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
      <path v-if="variant === 'cozy'" d="M0 112 Q100 96 200 108 T390 104 V140 H0 Z" fill="#EAF5E1" stroke="#CFE6C0" stroke-width="2" />
      <template v-else>
        <path d="M0 96 Q90 70 190 92 T390 84 V140 H0 Z" fill="#D5F0DC" />
        <path d="M0 116 Q110 96 220 114 T390 106 V140 H0 Z" fill="#F8FDF9" />
      </template>
    </svg>

    <svg v-if="variant === 'cozy'" viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="spring-cozy-scene">
      <!-- 櫻花樹 -->
      <g transform="translate(14 18)">
        <path d="M34 92 Q36 70 30 56 M34 74 Q44 66 52 60" fill="none" stroke="#8A5A36" stroke-width="6" stroke-linecap="round" />
        <g fill="#F7C1CF" :stroke="INK" stroke-width="2">
          <circle cx="18" cy="44" r="16" /><circle cx="40" cy="32" r="19" /><circle cx="60" cy="46" r="15" /><circle cx="36" cy="54" r="14" />
        </g>
        <circle class="sd-glow" cx="24" cy="38" r="2.6" fill="#FFFFFF" />
        <circle class="sd-glow sd-delay" cx="46" cy="28" r="2.6" fill="#FFFFFF" />
        <circle class="sd-glow" cx="58" cy="48" r="2.6" fill="#E07A93" />
        <circle class="sd-glow sd-delay" cx="34" cy="52" r="2.6" fill="#E07A93" />
      </g>
      <!-- 野餐籃 -->
      <g class="sd-wiggle" style="transform-origin: 108px 114px">
        <path d="M92 96 Q108 76 124 96" fill="none" :stroke="INK" stroke-width="2.4" />
        <path d="M88 96 H128 L124 114 H92 Z" fill="#E8B87A" :stroke="INK" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M94 102 H122 M96 108 H120" stroke="#B07A4E" stroke-width="1.6" />
        <path d="M86 94 H130 L128 100 H88 Z" fill="#E07A93" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M94 94 V100 M102 94 V100 M110 94 V100 M118 94 V100" stroke="#FFFFFF" stroke-width="2.4" />
      </g>
      <!-- 拿紅蘿蔔的小兔 -->
      <g class="sd-bounce" data-testid="spring-bunny">
        <path d="M168 66 Q160 34 168 32 Q176 32 176 64 Z" fill="#FFFFFF" :stroke="INK" stroke-width="2.2" />
        <path d="M169 62 Q166 42 169 38 Q172 42 173 62 Z" fill="#F7C1CF" />
        <path d="M184 64 Q186 32 194 34 Q200 38 190 66 Z" fill="#FFFFFF" :stroke="INK" stroke-width="2.2" />
        <ellipse cx="180" cy="104" rx="20" ry="17" fill="#FFFFFF" :stroke="INK" stroke-width="2.2" />
        <path d="M168 120 V124 M192 120 V124" :stroke="INK" stroke-width="5" stroke-linecap="round" />
        <circle cx="180" cy="78" r="15" fill="#FFFFFF" :stroke="INK" stroke-width="2.2" />
        <circle cx="174" cy="76" r="1.9" :fill="INK" /><circle cx="186" cy="76" r="1.9" :fill="INK" />
        <circle cx="169" cy="82" r="2.8" fill="#F7C1CF" /><circle cx="191" cy="82" r="2.8" fill="#F7C1CF" />
        <path d="M178 81 H182 L180 83.5 Z" fill="#E07A93" />
        <g class="sd-wave" style="transform-origin: 196px 100px">
          <path d="M196 100 L206 88" :stroke="INK" stroke-width="2" stroke-linecap="round" />
          <path d="M204 92 L214 74 L218 78 Z" fill="#F08A3C" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M214 74 L212 66 M214 74 L220 68" stroke="#6A9A5B" stroke-width="2.4" stroke-linecap="round" />
        </g>
      </g>
      <!-- 鬱金香 -->
      <g class="sd-sway" style="transform-origin: 262px 124px">
        <path d="M250 124 V96 M264 124 V88 M278 124 V98" stroke="#6A9A5B" stroke-width="3" stroke-linecap="round" />
        <path d="M258 108 Q250 102 252 96 Q258 100 264 110" fill="#7FB46A" :stroke="INK" stroke-width="1.4" />
        <path d="M242 96 Q242 84 250 84 Q258 84 258 96 Q250 100 242 96 Z M246 86 L250 92 L254 86" fill="#E05A5A" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M256 88 Q256 76 264 76 Q272 76 272 88 Q264 92 256 88 Z M260 78 L264 84 L268 78" fill="#FFD66B" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M270 98 Q270 86 278 86 Q286 86 286 98 Q278 102 270 98 Z M274 88 L278 94 L282 88" fill="#F28AA5" :stroke="INK" stroke-width="1.8" stroke-linejoin="round" />
      </g>
      <!-- 小蜜蜂 -->
      <g class="sd-hop" transform="translate(320 66)">
        <ellipse cx="10" cy="4" rx="7" ry="9" fill="#FFFFFF" :stroke="INK" stroke-width="1.6" opacity="0.9" />
        <ellipse cx="22" cy="4" rx="7" ry="9" fill="#FFFFFF" :stroke="INK" stroke-width="1.6" opacity="0.9" />
        <ellipse cx="16" cy="18" rx="15" ry="11" fill="#FFD66B" :stroke="INK" stroke-width="2" />
        <path d="M12 8 V28 M20 8 V28" :stroke="INK" stroke-width="3" />
        <circle cx="27" cy="16" r="1.6" :fill="INK" />
        <path d="M1 18 L-5 18" :stroke="INK" stroke-width="2" stroke-linecap="round" />
      </g>
      <path d="M340 104 Q352 96 360 104" fill="none" stroke="#CFE6C0" stroke-width="2" stroke-dasharray="2 4" />
    </svg>

    <svg v-else viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="spring-sticker-scene">
      <!-- 小花 -->
      <g v-for="(f, fi) in [[34, 92, '#F28AA5'], [70, 100, '#FFD66B'], [100, 94, '#9AD0F5']]" :key="fi" class="sd-sway" :class="fi % 2 ? 'sd-delay' : ''" :style="{ transformOrigin: `${f[0]}px 124px` }">
        <path :d="`M${f[0]} 124 V${Number(f[1]) + 8}`" stroke="#3B8C6E" stroke-width="2.6" stroke-linecap="round" />
        <g :transform="`translate(${f[0]} ${f[1]})`">
          <ellipse v-for="a in PETALS" :key="a" cx="0" cy="-6" rx="4.5" ry="6.5" :fill="String(f[2])" :stroke="INK_B" stroke-width="1.4" :transform="`rotate(${a})`" />
          <circle r="3.4" fill="#FFFFFF" :stroke="INK_B" stroke-width="1.4" />
        </g>
      </g>
      <!-- 探頭小雞貼紙 -->
      <g transform="translate(140 48)" data-testid="spring-peek-chick">
        <circle cx="38" cy="40" r="34" fill="#FFFFFF" stroke="#A6DBB8" stroke-width="2.5" stroke-dasharray="5 4" />
        <path d="M34 10 Q38 2 40 10 Q44 4 44 12" fill="none" :stroke="INK_B" stroke-width="2" stroke-linecap="round" />
        <circle cx="38" cy="42" r="22" fill="#FFE08A" :stroke="INK_B" stroke-width="2" />
        <circle cx="30" cy="38" r="2.2" :fill="INK_B" /><circle cx="46" cy="38" r="2.2" :fill="INK_B" />
        <path d="M33 45 L38 52 L43 45 Z" fill="#F08A3C" :stroke="INK_B" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="25" cy="46" r="3" fill="#F7B6C6" /><circle cx="51" cy="46" r="3" fill="#F7B6C6" />
        <g class="sd-twitch" style="transform-origin: 58px 50px"><path d="M58 46 Q70 44 66 56 Q60 58 58 52 Z" fill="#FFD66B" :stroke="INK_B" stroke-width="1.6" /></g>
      </g>
      <!-- 一對蝴蝶 -->
      <g class="sd-swing" style="transform-origin: 252px 60px">
        <path d="M252 60 Q240 44 234 54 Q232 64 252 62 Q240 72 246 78 Q252 76 252 62 Z" fill="#F28AA5" :stroke="INK_B" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M252 60 Q264 44 270 54 Q272 64 252 62 Q264 72 258 78 Q252 76 252 62 Z" fill="#F28AA5" :stroke="INK_B" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M252 56 V76 M252 56 L248 50 M252 56 L256 50" :stroke="INK_B" stroke-width="1.6" stroke-linecap="round" />
      </g>
      <g class="sd-swing sd-delay" style="transform-origin: 286px 82px">
        <path d="M286 82 Q278 72 274 78 Q273 84 286 84 Q278 90 282 94 Q286 92 286 84 Z" fill="#9AD0F5" :stroke="INK_B" stroke-width="1.4" stroke-linejoin="round" />
        <path d="M286 82 Q294 72 298 78 Q299 84 286 84 Q294 90 290 94 Q286 92 286 84 Z" fill="#9AD0F5" :stroke="INK_B" stroke-width="1.4" stroke-linejoin="round" />
        <path d="M286 80 V92" :stroke="INK_B" stroke-width="1.4" stroke-linecap="round" />
      </g>
      <!-- 櫻花茶＋熱氣 -->
      <g transform="translate(318 78)">
        <path class="sd-steam" d="M12 0 Q6 -8 12 -16 Q18 -24 12 -32" fill="none" stroke="#F7B6C6" stroke-width="2.2" stroke-linecap="round" />
        <path class="sd-steam sd-delay" d="M24 2 Q18 -6 24 -14 Q30 -22 24 -30" fill="none" stroke="#F7B6C6" stroke-width="2.2" stroke-linecap="round" />
        <path d="M0 8 H36 Q36 34 18 36 Q0 34 0 8 Z" fill="#FFFFFF" :stroke="INK_B" stroke-width="2" stroke-linejoin="round" />
        <ellipse cx="18" cy="9" rx="17" ry="3" fill="#F7C1CF" :stroke="INK_B" stroke-width="1.4" />
        <g transform="translate(18 22) scale(0.7)">
          <ellipse v-for="a in PETALS" :key="a" cx="0" cy="-5" rx="3.6" ry="5" fill="#F28AA5" :transform="`rotate(${a})`" />
          <circle r="2" fill="#FFD66B" />
        </g>
        <path d="M-6 38 H42" :stroke="INK_B" stroke-width="2" stroke-linecap="round" />
      </g>
    </svg>
  </template>
</template>
