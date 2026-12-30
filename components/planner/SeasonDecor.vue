<script setup lang="ts">
// 季節裝飾外框（行程圖卡、出門手冊、繪本分頁共用）：season × variant（cozy 繪本風／sticker 貼紙手帳風）× part
//   top    頂部插畫＋飄落物（冬雪、春櫻花瓣、夏亮片、秋落葉）
//   bottom 底部場景（地面拉滿寬，角色維持比例置中，寬螢幕不留白邊）
// 每季的插畫在 SeasonArt<季節>.vue；共用的動畫 class（sd-*）定義在這裡，namespaced 在 .season-decor 底下。
// 外層 .is-exporting 時動畫停在靜止姿勢（main.css）；減少動態效果時全部不動。
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import { seasonPalette } from '~/utils/seasonPalette'
import SeasonArtWinter from '~/components/planner/SeasonArtWinter.vue'
import SeasonArtSpring from '~/components/planner/SeasonArtSpring.vue'
import SeasonArtSummer from '~/components/planner/SeasonArtSummer.vue'
import SeasonArtAutumn from '~/components/planner/SeasonArtAutumn.vue'

const props = defineProps<{
  season: BookSeason
  variant: SeasonCardStyle
  part: 'top' | 'bottom'
}>()

const ART = { winter: SeasonArtWinter, spring: SeasonArtSpring, summer: SeasonArtSummer, autumn: SeasonArtAutumn }
const art = computed(() => ART[props.season])
const STORYBOOK_ART: Record<string, { hero: string; footer?: string; footerStickers?: string[] }> = {
  'winter-cozy': {
    hero: '/illustrations/season/winter-snow-hero.webp',
    footer: '/illustrations/season/winter-snow-footer.webp',
  },
  'winter-sticker': {
    hero: '/illustrations/season/winter-advent-hero.webp',
    footer: '/illustrations/season/winter-advent-footer.webp',
  },
  'spring-cozy': {
    hero: '/illustrations/season/spring-sakura-hero.webp',
    footer: '/illustrations/season/spring-sakura-footer.webp',
  },
  'spring-sticker': {
    hero: '/illustrations/season/spring-outing-hero.webp',
    footer: '/illustrations/season/spring-outing-footer.webp',
  },
  'summer-cozy': {
    hero: '/illustrations/season/summer-beach-hero.webp',
    footerStickers: [
      '/illustrations/stickers/beach.webp',
      '/illustrations/stickers/ice-cream.webp',
      '/illustrations/stickers/aquarium.webp',
      '/illustrations/stickers/umbrella.webp',
    ],
  },
  'summer-sticker': {
    hero: '/illustrations/season/summer-outing-hero.webp',
    footerStickers: [
      '/illustrations/stickers/bubble-tea.webp',
      '/illustrations/stickers/camera.webp',
      '/illustrations/stickers/theme-park.webp',
      '/illustrations/stickers/market.webp',
    ],
  },
  'autumn-cozy': {
    hero: '/illustrations/season/autumn-maple-hero.webp',
    footerStickers: [
      '/illustrations/stickers/torii.webp',
      '/illustrations/stickers/matcha.webp',
      '/illustrations/stickers/castle.webp',
      '/illustrations/stickers/gift-shop.webp',
    ],
  },
  'autumn-sticker': {
    hero: '/illustrations/season/autumn-stroll-hero.webp',
    footerStickers: [
      '/illustrations/stickers/cable-car.webp',
      '/illustrations/stickers/ramen.webp',
      '/illustrations/stickers/onsen.webp',
      '/illustrations/stickers/hotel.webp',
    ],
  },
}
const storybookArt = computed(() => STORYBOOK_ART[`${props.season}-${props.variant}`] || null)
const particleColor = computed(() => seasonPalette(props.season, props.variant).particle)
const FALL = [
  { x: 8, d: 0 }, { x: 22, d: 1.6 }, { x: 37, d: 0.8 }, { x: 55, d: 2.4 }, { x: 71, d: 1.1 }, { x: 88, d: 3 }
]
</script>

<template>
  <div
    v-if="part === 'top' && storybookArt"
    class="season-decor pointer-events-none relative w-full overflow-hidden print:hidden"
    aria-hidden="true"
    :data-season-decor="`${season}-${variant}-top`"
  >
    <img
      :src="storybookArt.hero"
      alt=""
      class="mx-auto block w-full max-w-[520px] h-auto"
    />
    <div class="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#F9F6EF] to-transparent" />
  </div>

  <div
    v-else-if="part === 'bottom' && storybookArt"
    class="season-decor pointer-events-none relative w-full overflow-hidden bg-[#F9F6EF] print:hidden"
    aria-hidden="true"
    :data-season-decor="`${season}-${variant}-bottom`"
  >
    <img
      v-if="storybookArt.footer"
      :src="storybookArt.footer"
      alt=""
      class="mx-auto block w-full max-w-[520px] h-auto"
    />
    <div
      v-else-if="storybookArt.footerStickers"
      class="mx-auto flex max-w-[420px] items-end justify-around px-6 pt-2 pb-5"
    >
      <img
        v-for="(src, i) in storybookArt.footerStickers"
        :key="`sb-f-${i}`"
        :src="src"
        alt=""
        class="h-12 w-12 object-contain"
        :class="i % 2 === 0 ? '-rotate-3' : 'rotate-3'"
      />
    </div>
  </div>

  <div
    v-else-if="part === 'top'"
    class="season-decor pointer-events-none absolute inset-x-0 top-0 h-[150px] print:hidden"
    aria-hidden="true"
    :data-season-decor="`${season}-${variant}-top`"
  >
    <component :is="art" :variant="variant" part="top" />
    <!-- 飄落物 -->
    <div class="absolute inset-x-0 top-0 h-[150px]">
      <svg
        v-for="(s, i) in FALL"
        :key="i"
        viewBox="0 0 16 16"
        class="sd-fall absolute top-[60px] h-[13px] w-[13px]"
        :style="{ left: `${s.x}%`, animationDelay: `${s.d}s` }"
      >
        <!-- 冬：雪花 -->
        <g v-if="season === 'winter'" :stroke="particleColor" stroke-width="1.6" stroke-linecap="round">
          <path d="M8 1 V15 M2 4.5 L14 11.5 M2 11.5 L14 4.5" />
        </g>
        <!-- 春：櫻花瓣 -->
        <path v-else-if="season === 'spring'" d="M8 15 C3 11 2 6 5 2.5 C6.3 4 7.2 4.3 8 3 C8.8 4.3 9.7 4 11 2.5 C14 6 13 11 8 15 Z" :fill="particleColor" :transform="`rotate(${i * 40} 8 8)`" />
        <!-- 夏：亮片 -->
        <path v-else-if="season === 'summer'" d="M8 0.5 L9.6 6.4 L15.5 8 L9.6 9.6 L8 15.5 L6.4 9.6 L0.5 8 L6.4 6.4 Z" :fill="particleColor" />
        <!-- 秋：落葉 -->
        <g v-else :transform="`rotate(${i * 50} 8 8)`">
          <path d="M8 1 C12 4 14 8 8 15 C2 8 4 4 8 1 Z" :fill="particleColor" />
          <path d="M8 3 V14" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1" />
        </g>
      </svg>
    </div>
  </div>

  <div
    v-else
    class="season-decor pointer-events-none relative h-[140px] w-full print:hidden"
    aria-hidden="true"
    :data-season-decor="`${season}-${variant}-bottom`"
  >
    <component :is="art" :variant="variant" part="bottom" />
  </div>
</template>

<style>
/* 季節插畫共用動畫（各季 SeasonArt*.vue 用 sd-* class）；全域但限定在 .season-decor 底下 */
.season-decor .sd-glide {
  /* 靜止姿勢＝居中偏右（匯出構圖） */
  left: 46%;
  animation: sd-glide 14s ease-in-out infinite;
}
.season-decor .sd-swing { animation: sd-swing 3s ease-in-out infinite; }
.season-decor .sd-twinkle { animation: sd-twinkle 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.season-decor .sd-glow { animation: sd-glow 1.6s ease-in-out infinite; }
.season-decor .sd-peek { animation: sd-peek 4s ease-in-out infinite; transform-origin: 50% 90%; }
.season-decor .sd-bounce { animation: sd-bounce 1.4s ease-in-out infinite; }
.season-decor .sd-wave { animation: sd-wave 1s ease-in-out infinite alternate; }
.season-decor .sd-tilt { animation: sd-tilt 3.2s ease-in-out infinite; }
.season-decor .sd-hop { animation: sd-hop 2.2s ease-in-out infinite; }
.season-decor .sd-wiggle { animation: sd-wiggle 2.6s ease-in-out infinite; }
.season-decor .sd-nose { animation: sd-nose 1.6s ease-in-out infinite; }
.season-decor .sd-halo { animation: sd-halo 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.season-decor .sd-fall { animation: sd-fall 6s linear infinite; }
.season-decor .sd-flag { animation: sd-flag 2.4s ease-in-out infinite; }
.season-decor .sd-sway { animation: sd-sway 3.6s ease-in-out infinite; }
.season-decor .sd-twitch { animation: sd-twitch 3s ease-in-out infinite; }
.season-decor .sd-steam { animation: sd-steam 2.6s ease-in-out infinite; }
.season-decor .sd-spin { animation: sd-spin 10s linear infinite; transform-box: fill-box; transform-origin: center; }
.season-decor .sd-delay { animation-delay: 0.8s; }

@keyframes sd-swing { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes sd-twinkle { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.8); } }
@keyframes sd-glow { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes sd-peek { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-7deg); } 75% { transform: rotate(7deg); } }
@keyframes sd-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@keyframes sd-wave { from { transform: rotate(-12deg); } to { transform: rotate(18deg); } }
@keyframes sd-tilt { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-4deg); } 70% { transform: rotate(4deg); } }
@keyframes sd-hop { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes sd-wiggle { 0%, 80%, 100% { transform: rotate(0); } 85% { transform: rotate(-6deg); } 90% { transform: rotate(6deg); } 95% { transform: rotate(-3deg); } }
@keyframes sd-nose { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
@keyframes sd-halo { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.1; transform: scale(1.4); } }
/* 靜止＝在畫面裡看得到的位置；動態時從上往下飄 */
@keyframes sd-fall { 0% { transform: translate(0, -50px); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(14px, 70px); opacity: 0; } }
@keyframes sd-flag { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes sd-glide { 0%, 100% { transform: translate(-150px, 8px); } 50% { transform: translate(30px, -6px); } }
@keyframes sd-sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes sd-twitch { 0%, 88%, 100% { transform: rotate(0); } 92% { transform: rotate(-14deg); } 96% { transform: rotate(6deg); } }
@keyframes sd-steam { 0% { transform: translateY(4px); opacity: 0; } 40% { opacity: 0.9; } 100% { transform: translateY(-8px); opacity: 0; } }
@keyframes sd-spin { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .season-decor * { animation: none !important; transition: none !important; }
}
</style>
