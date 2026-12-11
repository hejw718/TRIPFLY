<script setup lang="ts">
// 首頁主視覺：依選到的目的地，線條自己畫出該城市的地標天際線。
// 純 SVG + CSS（stroke-dashoffset），切換目的地以 key 重播；
// prefers-reduced-motion 時直接顯示完整靜態線條。未知目的地用通用路線。
const props = withDefaults(defineProps<{ cityId?: string }>(), { cityId: '' })

const SKYLINES: Record<string, string> = {
  // 釜山：釜山塔＋廣安大橋＋海浪
  busan:
    'M70 96 V52 M52 52 H88 L80 38 H60 Z M60 38 V26 H80 M300 96 C360 34 470 34 540 96 M330 74 V96 M420 52 V96 M510 74 V96 M300 82 H540 M40 106 q14 -8 28 0 t28 0 t28 0 M470 106 q14 -8 28 0 t28 0 t28 0',
  // 首爾：景福宮屋簷＋南山首爾塔
  seoul:
    'M60 96 V72 H190 V96 M44 72 Q125 48 206 72 M84 72 V58 H166 V72 M72 58 Q125 42 178 58 M125 96 V82 M430 96 Q480 62 530 96 M480 68 V22 M462 40 H498 M480 22 l-10 18 M480 22 l10 18 M250 96 V78 H290 V96 M310 96 V84 H344 V96',
  // 京阪神：大阪城天守閣＋鳥居
  kansai:
    'M250 96 L266 66 H374 L390 96 M272 66 V52 H368 V66 M258 52 Q320 34 382 52 M292 52 V40 H348 V52 M282 40 Q320 26 358 40 M320 96 V80 M110 96 V56 M160 96 V56 M96 56 H174 M104 70 H166 M470 96 V74 H520 V96 M540 96 V82 H580 V96',
  // 東京：東京鐵塔＋晴空塔
  tokyo:
    'M240 96 L292 22 L344 96 M262 66 H322 M276 44 H308 M292 22 V10 M240 96 L322 66 M344 96 L262 66 M470 96 L486 18 L502 96 M478 58 H494 M486 18 V8 M90 96 V76 H140 V96 M150 96 V84 H190 V96 M540 96 V80 H590 V96',
  // 沖繩：守禮門＋棕櫚＋海浪
  okinawa:
    'M230 96 V58 H410 V96 M214 58 Q320 36 426 58 M262 58 V44 H378 V58 M248 44 Q320 28 392 44 M320 96 V72 M296 96 V72 H344 V96 M110 96 Q104 62 84 48 M110 96 Q118 60 140 46 M84 48 Q64 40 52 50 M84 48 Q88 30 104 24 M140 46 Q158 34 172 42 M140 46 Q134 28 120 22 M430 106 q14 -8 28 0 t28 0 t28 0 M60 106 q14 -8 28 0 t28 0',
  // 四國：山＋五重塔＋橋
  shikoku:
    'M30 96 L130 44 L210 96 M150 96 L240 58 L320 96 M470 96 V78 H530 V96 M462 78 Q500 64 538 78 M478 78 V64 H522 V78 M470 64 Q500 52 530 64 M486 64 V52 H514 V64 M478 52 Q500 42 522 52 M500 52 V34 M360 96 C390 72 420 72 450 96 M405 80 V96'
}

const GENERIC_ROUTE =
  'M24 86 C90 86 110 40 170 40 C230 40 260 78 320 78 C380 78 410 36 470 36 C530 36 560 64 598 64'
</script>

<template>
  <div class="route-line" aria-hidden="true">
    <svg :key="props.cityId || 'generic'" viewBox="0 0 640 116" fill="none" class="block h-auto w-full">
      <!-- 地面淡淡虛線 -->
      <path
        d="M16 96 H624"
        stroke="#D7E1E8"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray="1 7"
      />
      <!-- 自己畫出來的地標線條（切換目的地重播） -->
      <path
        class="route-line__draw"
        :d="SKYLINES[props.cityId] || GENERIC_ROUTE"
        pathLength="100"
        stroke="#4A6B5D"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </div>
</template>

<style scoped>
/* 選到目的地後約 2.8 秒畫完，停留完整線條，不循環搶注意力 */
.route-line__draw {
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: route-draw 2.8s ease-in-out forwards;
}
@keyframes route-draw {
  to { stroke-dashoffset: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .route-line__draw {
    animation: none;
    stroke-dashoffset: 0;
  }
}
</style>
