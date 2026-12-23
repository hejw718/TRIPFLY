<script setup lang="ts">
// 季節裝飾（行程圖卡、出門手冊、繪本分頁共用），season × variant（cozy 繪本風／sticker 貼紙手帳風）× part
// 冬（12–2 月，整季都用聖誕這套）：
//   top    A 吊飾球＋探頭聖誕老公公／B 彩旗＋麋鹿拉雪橇，加飄雪
//   bottom A 聖誕樹、禮物、聖誕老公公、紅鼻子麋鹿、雪人／B 雪丘、松樹、探頭麋鹿、手套、熱可可
// 外層加 .is-exporting 時動畫停在靜止姿勢（雪橇居中偏右）；reduced-motion 全部不動。
// 地面另畫一張 preserveAspectRatio="none" 的圖拉滿寬，角色維持比例置中，寬螢幕不會留白邊。
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'

const props = defineProps<{
  season: BookSeason
  variant: SeasonCardStyle
  part: 'top' | 'bottom'
}>()

const isCozy = computed(() => props.variant === 'cozy')
const SNOW = [
  { x: 8, d: 0 }, { x: 22, d: 1.6 }, { x: 37, d: 0.8 }, { x: 55, d: 2.4 }, { x: 71, d: 1.1 }, { x: 88, d: 3 }
]
const FLAGS = ['#E05A5A', '#3B8C6E', '#F7C948', '#4A90C2', '#E05A5A', '#3B8C6E', '#F7C948', '#4A90C2', '#E05A5A', '#3B8C6E', '#F7C948']
</script>

<template>
  <div v-if="part === 'top'" class="season-decor pointer-events-none absolute inset-x-0 top-0 h-[150px] print:hidden" aria-hidden="true" :data-season-decor="`${season}-${variant}-top`">
    <template v-if="isCozy">
      <!-- 左上：搖擺吊飾球＋閃爍小金星 -->
      <svg viewBox="0 0 90 70" class="absolute left-3 top-0 h-[70px] w-[90px]" aria-hidden="true">
        <g class="xc-swing" style="transform-origin: 26px 0">
          <path d="M26 0 V22" stroke="#3B2F2F" stroke-width="1.6" />
          <rect x="21" y="20" width="10" height="6" rx="1.5" fill="#E8A838" stroke="#3B2F2F" stroke-width="1.6" />
          <circle cx="26" cy="38" r="13" fill="#D94E41" stroke="#3B2F2F" stroke-width="2" />
          <path d="M15 36 Q26 30 37 36" fill="none" stroke="#FFF9EE" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="21" cy="42" r="1.6" fill="#FFF9EE" /><circle cx="31" cy="42" r="1.6" fill="#FFF9EE" />
        </g>
        <g class="xc-swing xc-delay" style="transform-origin: 56px 0">
          <path d="M56 0 V12" stroke="#3B2F2F" stroke-width="1.6" />
          <circle cx="56" cy="21" r="8.5" fill="#2E6F4E" stroke="#3B2F2F" stroke-width="2" />
          <path d="M50 20 H62" stroke="#E8A838" stroke-width="2" stroke-linecap="round" />
        </g>
        <path class="xc-twinkle" d="M78 14 L80 19 L85 21 L80 23 L78 28 L76 23 L71 21 L76 19 Z" fill="#E8A838" />
        <path class="xc-twinkle xc-delay" d="M70 44 L71 47 L74 48 L71 49 L70 52 L69 49 L66 48 L69 47 Z" fill="#E8A838" />
      </svg>
      <!-- 右上：探頭微笑的聖誕老公公貼紙 -->
      <svg viewBox="0 0 80 74" class="xc-peek absolute right-3 top-1 h-[74px] w-[80px]" aria-hidden="true" data-testid="xmas-santa-peek">
        <circle cx="40" cy="40" r="31" fill="#FFFFFF" stroke="#F0DFC8" stroke-width="2.5" />
        <circle cx="40" cy="42" r="16" fill="#F8D9C2" stroke="#3B2F2F" stroke-width="2" />
        <path d="M25 44 Q26 64 40 66 Q54 64 55 44 Q48 52 40 50 Q32 52 25 44 Z" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" stroke-linejoin="round" />
        <path d="M34 52 Q40 56 46 52" fill="none" stroke="#3B2F2F" stroke-width="1.8" stroke-linecap="round" />
        <circle cx="34" cy="40" r="2" fill="#3B2F2F" /><circle cx="46" cy="40" r="2" fill="#3B2F2F" />
        <circle cx="29" cy="46" r="3" fill="#F2A497" /><circle cx="51" cy="46" r="3" fill="#F2A497" />
        <circle cx="40" cy="45" r="3" fill="#E9967A" stroke="#3B2F2F" stroke-width="1.4" />
        <path d="M23 32 Q30 10 50 12 Q62 14 64 26 L57 30 Q52 22 46 22 Q34 22 23 32 Z" fill="#D94E41" stroke="#3B2F2F" stroke-width="2" stroke-linejoin="round" />
        <rect x="21" y="28" width="38" height="8" rx="4" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" />
        <circle cx="64" cy="26" r="5" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" />
      </svg>
    </template>
    <template v-else>
      <!-- 滿版聖誕彩旗 -->
      <svg viewBox="0 0 390 40" class="absolute inset-x-0 top-0 h-[40px] w-full" aria-hidden="true">
        <path d="M0 6 Q195 30 390 6" fill="none" stroke="#243B53" stroke-width="1.6" />
        <g v-for="(c, i) in FLAGS" :key="i" class="xs-flag" :style="{ animationDelay: `${i * 0.25}s`, transformOrigin: `${18 + i * 35}px ${8 + 10 * Math.sin((Math.PI * (18 + i * 35)) / 390)}px` }">
          <path :d="`M${8 + i * 35} ${8 + 10 * Math.sin((Math.PI * (8 + i * 35)) / 390)} L${28 + i * 35} ${8 + 10 * Math.sin((Math.PI * (28 + i * 35)) / 390)} L${18 + i * 35} ${30 + 10 * Math.sin((Math.PI * (18 + i * 35)) / 390)} Z`" :fill="c" stroke="#243B53" stroke-width="1.3" stroke-linejoin="round" />
        </g>
      </svg>
      <!-- 天空：麋鹿拉雪橇載聖誕老公公＋星塵軌跡（靜止＝居中偏右） -->
      <svg viewBox="0 0 170 58" class="xs-sleigh absolute top-[38px] h-[58px] w-[170px]" aria-hidden="true" data-testid="xmas-sleigh">
        <path d="M2 40 Q20 30 36 36" fill="none" stroke="#F7C948" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" />
        <circle cx="8" cy="33" r="1.6" fill="#F7C948" /><circle cx="20" cy="44" r="1.3" fill="#F7C948" />
        <!-- 雪橇＋聖誕老公公 -->
        <path d="M38 30 H82 Q86 30 86 36 Q86 44 76 44 H44 Q38 44 38 36 Z" fill="#E05A5A" stroke="#243B53" stroke-width="2" stroke-linejoin="round" />
        <path d="M36 50 H84 Q90 50 92 44" fill="none" stroke="#243B53" stroke-width="2" stroke-linecap="round" />
        <path d="M46 44 V50 M76 44 V50" stroke="#243B53" stroke-width="2" />
        <path d="M40 30 Q38 20 46 20 Q52 20 52 30 Z" fill="#B07A4E" stroke="#243B53" stroke-width="1.8" />
        <circle cx="64" cy="18" r="7" fill="#F8D9C2" stroke="#243B53" stroke-width="1.8" />
        <path d="M57 19 Q58 30 64 30 Q70 30 71 19 Q67 23 64 22 Q61 23 57 19 Z" fill="#FFFFFF" stroke="#243B53" stroke-width="1.6" />
        <path d="M57 15 Q61 4 72 7 L74 12 Q68 10 70 14 Z" fill="#E05A5A" stroke="#243B53" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="75" cy="12" r="2.4" fill="#FFFFFF" stroke="#243B53" stroke-width="1.2" />
        <g class="xs-wave" style="transform-origin: 70px 26px">
          <path d="M70 26 L78 18" stroke="#E05A5A" stroke-width="4" stroke-linecap="round" />
          <circle cx="79" cy="17" r="2.6" fill="#FFFFFF" stroke="#243B53" stroke-width="1.2" />
        </g>
        <!-- 繩子＋紅鼻子麋鹿領頭 -->
        <path d="M86 34 Q104 40 118 34" fill="none" stroke="#243B53" stroke-width="1.4" />
        <ellipse cx="132" cy="36" rx="15" ry="8" fill="#B07A4E" stroke="#243B53" stroke-width="2" />
        <path d="M122 42 L120 52 M128 43 L128 53 M138 43 L140 52 M144 41 L147 50" stroke="#243B53" stroke-width="2" stroke-linecap="round" />
        <path d="M144 31 L150 22" stroke="#243B53" stroke-width="2" stroke-linecap="round" />
        <ellipse cx="154" cy="19" rx="7" ry="6" fill="#B07A4E" stroke="#243B53" stroke-width="2" />
        <path d="M151 13 L148 5 M149 9 L145 7 M156 13 L158 5 M157.5 9 L162 7" stroke="#243B53" stroke-width="1.8" stroke-linecap="round" />
        <circle cx="153" cy="18" r="1.1" fill="#243B53" />
        <circle class="xmas-nose" cx="161" cy="20" r="3" fill="#E05A5A" stroke="#243B53" stroke-width="1.2" />
      </svg>
    </template>
    <!-- 飄落雪花（兩款共用） -->
    <div class="pointer-events-none absolute inset-x-0 top-0 h-[150px]" aria-hidden="true">
      <span
        v-for="(s, i) in SNOW"
        :key="i"
        class="xmas-snow absolute top-[60px] text-[13px] leading-none"
        :class="isCozy ? 'text-[#E3C297]' : 'text-[#A8CDE8]'"
        :style="{ left: `${s.x}%`, animationDelay: `${s.d}s` }"
      >❄</span>
    </div>
  </div>

  <div v-else class="season-decor pointer-events-none relative h-[140px] w-full print:hidden" aria-hidden="true" :data-season-decor="`${season}-${variant}-bottom`">
    <svg viewBox="0 0 390 140" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
      <template v-if="isCozy">
        <path d="M0 112 Q100 96 200 108 T390 104 V140 H0 Z" fill="#FFFFFF" stroke="#F0DFC8" stroke-width="2" />
      </template>
      <template v-else>
        <path d="M0 96 Q90 70 190 92 T390 84 V140 H0 Z" fill="#D8ECFA" />
        <path d="M0 116 Q110 96 220 114 T390 106 V140 H0 Z" fill="#FFFFFF" />
      </template>
    </svg>
    <svg v-if="isCozy" viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="xmas-cozy-scene">
      <!-- 發亮小聖誕樹 -->
      <g transform="translate(18 28)">
        <path d="M30 6 L52 46 H42 L58 74 H2 L18 46 H8 Z" fill="#2E6F4E" stroke="#3B2F2F" stroke-width="2.2" stroke-linejoin="round" />
        <rect x="25" y="74" width="10" height="10" fill="#B07A4E" stroke="#3B2F2F" stroke-width="2" />
        <path class="xc-twinkle" d="M30 -4 L32.5 2 L39 2.5 L34 6.5 L35.5 13 L30 9.5 L24.5 13 L26 6.5 L21 2.5 L27.5 2 Z" fill="#E8A838" stroke="#3B2F2F" stroke-width="1.4" stroke-linejoin="round" />
        <circle class="xc-light" cx="22" cy="40" r="3" fill="#E8A838" />
        <circle class="xc-light xc-delay" cx="38" cy="54" r="3" fill="#D94E41" />
        <circle class="xc-light" cx="18" cy="64" r="3" fill="#FFF1DC" />
        <circle class="xc-light xc-delay" cx="44" cy="68" r="3" fill="#E8A838" />
      </g>
      <!-- 微抖禮物盒 -->
      <g class="xc-gift" style="transform-origin: 98px 112px">
        <rect x="84" y="90" width="28" height="22" rx="3" fill="#D94E41" stroke="#3B2F2F" stroke-width="2" />
        <path d="M98 90 V112 M84 100 H112" stroke="#E8A838" stroke-width="3.5" />
        <path d="M98 90 C90 80 86 88 98 90 C110 88 106 80 98 90 Z" fill="#E8A838" stroke="#3B2F2F" stroke-width="1.8" stroke-linejoin="round" />
      </g>
      <!-- Q 版聖誕老公公：彈跳＋揮手 -->
      <g class="xc-santa" data-testid="xmas-santa">
        <path d="M132 86 Q124 74 134 70 Q144 68 146 80 Z" fill="#B07A4E" stroke="#3B2F2F" stroke-width="2" stroke-linejoin="round" />
        <ellipse cx="162" cy="96" rx="22" ry="20" fill="#D94E41" stroke="#3B2F2F" stroke-width="2.2" />
        <path d="M141 100 H183" stroke="#3B2F2F" stroke-width="3.2" />
        <rect x="157" y="96" width="10" height="8" rx="1.5" fill="#E8A838" stroke="#3B2F2F" stroke-width="1.6" />
        <path d="M150 114 V122 M174 114 V122" stroke="#3B2F2F" stroke-width="5" stroke-linecap="round" />
        <circle cx="162" cy="64" r="15" fill="#F8D9C2" stroke="#3B2F2F" stroke-width="2.2" />
        <path d="M148 66 Q149 86 162 88 Q175 86 176 66 Q170 74 162 72 Q154 74 148 66 Z" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" stroke-linejoin="round" />
        <circle cx="156" cy="62" r="1.8" fill="#3B2F2F" /><circle cx="168" cy="62" r="1.8" fill="#3B2F2F" />
        <circle cx="152" cy="68" r="2.6" fill="#F2A497" /><circle cx="172" cy="68" r="2.6" fill="#F2A497" />
        <path d="M147 56 Q152 36 170 38 Q180 40 182 50 L176 54 Q172 46 166 46 Q156 46 147 56 Z" fill="#D94E41" stroke="#3B2F2F" stroke-width="2" stroke-linejoin="round" />
        <rect x="145" y="52" width="34" height="7" rx="3.5" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" />
        <circle cx="183" cy="50" r="4.5" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2" />
        <g class="xc-wave" style="transform-origin: 182px 92px">
          <path d="M182 92 L194 76" stroke="#D94E41" stroke-width="7" stroke-linecap="round" />
          <circle cx="195" cy="74" r="4.5" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="1.8" />
        </g>
      </g>
      <!-- Q 版紅鼻子麋鹿：歪頭＋鼻子發光 -->
      <g class="xc-reindeer" style="transform-origin: 252px 110px" data-testid="xmas-reindeer">
        <ellipse cx="252" cy="104" rx="20" ry="14" fill="#B07A4E" stroke="#3B2F2F" stroke-width="2.2" />
        <path d="M240 116 V124 M264 116 V124" stroke="#3B2F2F" stroke-width="5" stroke-linecap="round" />
        <path d="M238 88 L232 64 M234 74 L226 70 M266 88 L272 64 M270 74 L278 70" stroke="#8A5A36" stroke-width="3.2" stroke-linecap="round" />
        <circle cx="252" cy="82" r="16" fill="#C98F5A" stroke="#3B2F2F" stroke-width="2.2" />
        <ellipse cx="252" cy="90" rx="9" ry="6.5" fill="#F1D3B3" stroke="#3B2F2F" stroke-width="1.6" />
        <circle cx="246" cy="78" r="1.9" fill="#3B2F2F" /><circle cx="258" cy="78" r="1.9" fill="#3B2F2F" />
        <path d="M232 96 Q252 106 272 96 L270 102 Q252 110 234 102 Z" fill="#D94E41" stroke="#3B2F2F" stroke-width="1.8" stroke-linejoin="round" />
        <circle class="xmas-nose-halo" cx="252" cy="88" r="8" fill="#D94E41" opacity="0.25" />
        <circle class="xmas-nose" cx="252" cy="88" r="4.5" fill="#D94E41" stroke="#3B2F2F" stroke-width="1.6" />
      </g>
      <!-- 微笑小雪人 -->
      <g class="xc-snowman" style="transform-origin: 338px 122px">
        <circle cx="338" cy="104" r="17" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2.2" />
        <circle cx="338" cy="78" r="12" fill="#FFFFFF" stroke="#3B2F2F" stroke-width="2.2" />
        <circle cx="334" cy="76" r="1.5" fill="#3B2F2F" /><circle cx="342" cy="76" r="1.5" fill="#3B2F2F" />
        <path d="M334 82 Q338 85 342 82" fill="none" stroke="#3B2F2F" stroke-width="1.5" stroke-linecap="round" />
        <path d="M338 79 L346 80 L338 81 Z" fill="#E8A838" />
        <path d="M326 88 Q338 94 350 88 L350 93 Q338 98 326 93 Z" fill="#2E6F4E" stroke="#3B2F2F" stroke-width="1.6" />
        <circle cx="338" cy="100" r="1.8" fill="#3B2F2F" /><circle cx="338" cy="108" r="1.8" fill="#3B2F2F" />
      </g>
    </svg>
    <svg v-else viewBox="0 0 390 140" class="absolute inset-0 h-full w-full" data-testid="xmas-sticker-scene">
      <!-- 粉彩小松樹 -->
      <g class="xs-tree" style="transform-origin: 40px 104px">
        <path d="M40 54 L60 88 H50 L64 106 H16 L30 88 H20 Z" fill="#3B8C6E" stroke="#243B53" stroke-width="2" stroke-linejoin="round" />
      </g>
      <g class="xs-tree xs-delay" style="transform-origin: 82px 100px">
        <path d="M82 66 L96 90 H89 L99 102 H65 L75 90 H68 Z" fill="#7FC3A6" stroke="#243B53" stroke-width="2" stroke-linejoin="round" />
      </g>
      <!-- 探頭麋鹿小貼紙（條紋圍巾） -->
      <g transform="translate(132 50)" data-testid="xmas-peek-reindeer">
        <circle cx="38" cy="40" r="34" fill="#FFFFFF" stroke="#A8CDE8" stroke-width="2.5" stroke-dasharray="5 4" />
        <path d="M24 22 L18 4 M20 12 L12 10 M52 22 L58 4 M56 12 L64 10" stroke="#8A5A36" stroke-width="3" stroke-linecap="round" />
        <g class="xs-ear" style="transform-origin: 22px 30px"><ellipse cx="14" cy="30" rx="8" ry="4.5" fill="#C98F5A" stroke="#243B53" stroke-width="1.8" /></g>
        <ellipse cx="62" cy="30" rx="8" ry="4.5" fill="#C98F5A" stroke="#243B53" stroke-width="1.8" />
        <circle cx="38" cy="40" r="18" fill="#C98F5A" stroke="#243B53" stroke-width="2" />
        <ellipse cx="38" cy="49" rx="10" ry="7" fill="#F1D3B3" stroke="#243B53" stroke-width="1.6" />
        <circle cx="31" cy="36" r="2" fill="#243B53" /><circle cx="45" cy="36" r="2" fill="#243B53" />
        <circle class="xmas-nose-halo" cx="38" cy="46" r="8" fill="#E05A5A" opacity="0.25" />
        <circle class="xmas-nose" cx="38" cy="46" r="4.5" fill="#E05A5A" stroke="#243B53" stroke-width="1.4" />
        <path d="M18 58 Q38 68 58 58 L58 66 Q38 76 18 66 Z" fill="#E05A5A" stroke="#243B53" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M26 61 L24 70 M38 64 L36 73 M50 61 L48 70" stroke="#3B8C6E" stroke-width="3" />
      </g>
      <!-- 一對紅毛線手套 -->
      <path d="M232 40 Q252 54 272 40" fill="none" stroke="#243B53" stroke-width="1.4" />
      <g class="xs-swing" style="transform-origin: 240px 44px">
        <path d="M232 48 H248 V66 Q248 76 240 76 Q230 76 230 66 V58 Q226 56 228 52 Z" fill="#E05A5A" stroke="#243B53" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M232 48 H248" stroke="#FFFFFF" stroke-width="4" />
      </g>
      <g class="xs-swing xs-delay" style="transform-origin: 264px 44px">
        <path d="M256 48 H272 Q274 52 270 58 V66 Q270 76 262 76 Q254 76 254 66 V48 Z" fill="#E05A5A" stroke="#243B53" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M256 48 H272" stroke="#FFFFFF" stroke-width="4" />
      </g>
      <!-- 熱可可馬克杯＋熱氣 -->
      <g transform="translate(312 74)">
        <path class="xs-steam" d="M10 0 Q4 -8 10 -16 Q16 -24 10 -32" fill="none" stroke="#A8CDE8" stroke-width="2.2" stroke-linecap="round" />
        <path class="xs-steam xs-delay" d="M22 2 Q16 -6 22 -14 Q28 -22 22 -30" fill="none" stroke="#A8CDE8" stroke-width="2.2" stroke-linecap="round" />
        <path d="M0 6 H32 V30 Q32 40 22 40 H10 Q0 40 0 30 Z" fill="#F7C948" stroke="#243B53" stroke-width="2" stroke-linejoin="round" />
        <path d="M32 12 Q42 12 42 21 Q42 30 32 30" fill="none" stroke="#243B53" stroke-width="2" />
        <ellipse cx="16" cy="7" rx="15" ry="3" fill="#8A5A36" stroke="#243B53" stroke-width="1.6" />
        <path d="M8 20 H24" stroke="#E05A5A" stroke-width="3" stroke-linecap="round" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.xs-sleigh {
  /* 靜止姿勢＝居中偏右（匯出構圖） */
  left: 46%;
  animation: sleighGlide 14s ease-in-out infinite;
}

/* ---------- 動畫 ---------- */
.xc-swing, .xs-swing { animation: gentleSwing 3s ease-in-out infinite; }
.xc-twinkle { animation: twinkle 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.xc-light { animation: lightGlow 1.6s ease-in-out infinite; }
.xc-peek { animation: santaPeek 4s ease-in-out infinite; transform-origin: 50% 90%; }
.xc-santa { animation: santaBounce 1.4s ease-in-out infinite; }
.xc-wave, .xs-wave { animation: waveHand 1s ease-in-out infinite alternate; }
.xc-reindeer { animation: reindeerTilt 3.2s ease-in-out infinite; }
.xc-snowman { animation: snowmanBounce 2.2s ease-in-out infinite; }
.xc-gift { animation: giftWiggle 2.6s ease-in-out infinite; }
.xmas-nose { animation: noseGlow 1.6s ease-in-out infinite; }
.xmas-nose-halo { animation: noseHalo 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.xmas-snow { animation: snowDrift 6s linear infinite; }
.xs-flag { animation: flagSway 2.4s ease-in-out infinite; }
.xs-tree { animation: treeSway 3.6s ease-in-out infinite; }
.xs-ear { animation: earTwitch 3s ease-in-out infinite; }
.xs-steam { animation: steamRise 2.6s ease-in-out infinite; }
.xc-delay, .xs-delay { animation-delay: 0.8s; }

@keyframes gentleSwing { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes twinkle { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.8); } }
@keyframes lightGlow { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes santaPeek { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-7deg); } 75% { transform: rotate(7deg); } }
@keyframes santaBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@keyframes waveHand { from { transform: rotate(-12deg); } to { transform: rotate(18deg); } }
@keyframes reindeerTilt { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-4deg); } 70% { transform: rotate(4deg); } }
@keyframes snowmanBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes giftWiggle { 0%, 80%, 100% { transform: rotate(0); } 85% { transform: rotate(-6deg); } 90% { transform: rotate(6deg); } 95% { transform: rotate(-3deg); } }
@keyframes noseGlow { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
@keyframes noseHalo { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.1; transform: scale(1.4); } }
/* 靜止＝在畫面裡看得到的位置；動態時從上往下飄 */
@keyframes snowDrift { 0% { transform: translate(0, -50px); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(14px, 70px); opacity: 0; } }
@keyframes flagSway { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes sleighGlide {
  0%, 100% { transform: translate(-150px, 8px); }
  50% { transform: translate(30px, -6px); }
}
@keyframes treeSway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes earTwitch { 0%, 88%, 100% { transform: rotate(0); } 92% { transform: rotate(-14deg); } 96% { transform: rotate(6deg); } }
@keyframes steamRise { 0% { transform: translateY(4px); opacity: 0; } 40% { opacity: 0.9; } 100% { transform: translateY(-8px); opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .season-decor * { animation: none !important; transition: none !important; }
}
</style>
