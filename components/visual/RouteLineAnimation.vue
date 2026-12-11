<script setup lang="ts">
// 首頁主視覺：路線線條自己畫出來，經過地點圓點，最後停在目的地圖釘。
// 純 SVG + CSS（stroke-dashoffset），無 JS、無版面位移；
// prefers-reduced-motion 時直接顯示完整靜態路線。
</script>

<template>
  <div class="route-line" aria-hidden="true">
    <svg viewBox="0 0 640 116" fill="none" class="block h-auto w-full">
      <!-- 淡淡的底線：還沒畫到的路段 -->
      <path
        d="M24 86 C90 86 110 40 170 40 C230 40 260 78 320 78 C380 78 410 36 470 36 C530 36 560 64 598 64"
        stroke="#D7E1E8"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray="1 7"
      />
      <!-- 自己畫出來的路線 -->
      <path
        class="route-line__draw"
        d="M24 86 C90 86 110 40 170 40 C230 40 260 78 320 78 C380 78 410 36 470 36 C530 36 560 64 598 64"
        pathLength="100"
        stroke="#4A6B5D"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <!-- 地點圓點：線畫到才亮起 -->
      <circle class="route-line__dot route-line__dot--1" cx="24" cy="86" r="5" fill="#fff" stroke="#4A6B5D" stroke-width="2.5" />
      <circle class="route-line__dot route-line__dot--2" cx="170" cy="40" r="5" fill="#fff" stroke="#4A6B5D" stroke-width="2.5" />
      <circle class="route-line__dot route-line__dot--3" cx="320" cy="78" r="5" fill="#fff" stroke="#4A6B5D" stroke-width="2.5" />
      <circle class="route-line__dot route-line__dot--4" cx="470" cy="36" r="5" fill="#fff" stroke="#4A6B5D" stroke-width="2.5" />
      <!-- 目的地圖釘 -->
      <g class="route-line__pin">
        <path
          d="M598 38c-8.3 0-15 6.6-15 14.8C583 63.6 598 78 598 78s15-14.4 15-25.2C613 44.6 606.3 38 598 38Z"
          fill="#1E3240"
        />
        <circle cx="598" cy="53" r="5.5" fill="#fff" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* 一輪 10 秒：3.6 秒畫完 → 停留 → 淡出重畫，不搶注意力 */
.route-line__draw {
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: route-draw 10s ease-in-out infinite;
}
@keyframes route-draw {
  0% { stroke-dashoffset: 100; opacity: 1; }
  36% { stroke-dashoffset: 0; opacity: 1; }
  88% { stroke-dashoffset: 0; opacity: 1; }
  96% { stroke-dashoffset: 0; opacity: 0; }
  100% { stroke-dashoffset: 100; opacity: 0; }
}

.route-line__dot,
.route-line__pin {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: route-pop 10s ease-in-out infinite;
}
.route-line__dot--1 { animation-name: route-pop-1; }
.route-line__dot--2 { animation-name: route-pop-2; }
.route-line__dot--3 { animation-name: route-pop-3; }
.route-line__dot--4 { animation-name: route-pop-4; }
.route-line__pin { animation-name: route-pop-pin; }

/* 圓點在線畫到的時間點亮起（對應路線長度比例） */
@keyframes route-pop-1 {
  0%, 1% { opacity: 0; transform: scale(0.4); }
  4%, 88% { opacity: 1; transform: scale(1); }
  96%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes route-pop-2 {
  0%, 9% { opacity: 0; transform: scale(0.4); }
  12%, 88% { opacity: 1; transform: scale(1); }
  96%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes route-pop-3 {
  0%, 17% { opacity: 0; transform: scale(0.4); }
  20%, 88% { opacity: 1; transform: scale(1); }
  96%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes route-pop-4 {
  0%, 25% { opacity: 0; transform: scale(0.4); }
  28%, 88% { opacity: 1; transform: scale(1); }
  96%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes route-pop-pin {
  0%, 34% { opacity: 0; transform: translateY(-8px) scale(0.7); }
  39%, 88% { opacity: 1; transform: translateY(0) scale(1); }
  96%, 100% { opacity: 0; transform: translateY(0) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .route-line__draw {
    animation: none;
    stroke-dashoffset: 0;
  }
  .route-line__dot,
  .route-line__pin {
    animation: none;
    opacity: 1;
    transform: none;
  }
}
</style>
