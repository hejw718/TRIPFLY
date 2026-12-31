<script setup lang="ts">
// 站間交通方式的小圖示：放在時間軸左側線上的圓圈裡，一眼分得出走路／搭車／開車。
// 純線條 SVG（currentColor），不使用 emoji，顏色由外層文字色決定。
import type { SegmentDisplayMode } from "~/utils/segmentDisplay";

// 計程車與自駕共用車子圖示
defineProps<{
  mode: SegmentDisplayMode;
  /** 路程待確認（有站沒定位）：畫問號，不畫車子／人，免得看起來像已經決定怎麼去 */
  unknown?: boolean;
}>();
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="h-[15px] w-[15px]"
  >
    <!-- 路程待確認 -->
    <template v-if="unknown">
      <path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.3-1.2 1-1.2 1.8v.6" />
      <circle cx="12" cy="17.6" r="1" fill="currentColor" stroke="none" />
    </template>
    <!-- 步行 -->
    <template v-else-if="mode === 'walk'">
      <circle cx="13" cy="4" r="1.8" fill="currentColor" stroke="none" />
      <path d="M12.5 7.5 10 11l2 2.5.8 4.5" />
      <path d="M10 11l-2.2 2.3L6 18" />
      <path d="M12 13.5l2.6 1.6 1 3.4" />
      <path d="M12.5 7.5l2.3 1.8 2 .7" />
      <path d="M12.5 7.5L9.8 9.6 7.5 10" />
    </template>
    <!-- 地鐵／大眾運輸 -->
    <template v-else-if="mode === 'transit'">
      <rect x="6" y="3.5" width="12" height="13" rx="2.5" />
      <path d="M6 10.5h12" />
      <path d="M9 20l1.5-3.5M15 20l-1.5-3.5" />
      <circle cx="9.2" cy="13.8" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="13.8" r="0.6" fill="currentColor" stroke="none" />
    </template>
    <!-- 計程車／自駕 -->
    <template v-else>
      <path d="M4.5 15.5 6 9.8A2 2 0 0 1 7.9 8.3h8.2A2 2 0 0 1 18 9.8l1.5 5.7" />
      <path d="M4 15.5h16v2.8h-2.2M4 18.3h2.2" />
      <path d="M6.2 12.3h11.6" />
      <circle cx="7.2" cy="18.3" r="1.7" />
      <circle cx="16.8" cy="18.3" r="1.7" />
    </template>
  </svg>
</template>
