<script setup lang="ts">
// 全站小圖示（分類、提醒、資訊列）：線條、圓頭、currentColor，跟 PencilIcon／CloseIcon 同一套筆觸。
// 不用 emoji：emoji 由系統字型決定長相，iPhone／Android／Windows 各畫各的，還可能是彩色的，
// 跟其他 SVG 圖示放在一起不像同一套。純文字輸出（複製純文字、Excel）放不了 SVG，那裡才保留 emoji。
// 圖示是自己畫的（24 格），新增時照同樣的線寬與圓角。
import { computed } from "vue";
import { APP_ICON_PATHS, type AppIconName } from "~/utils/appIcons";

const props = withDefaults(defineProps<{ name: AppIconName; size?: 12 | 14 | 16 | 18 | 20 | 24 }>(), { size: 14 });
const paths = computed(() => APP_ICON_PATHS[props.name] || APP_ICON_PATHS.pin);
</script>

<template>
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    class="inline-block shrink-0 align-[-0.125em]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.25"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path v-for="(d, i) in paths" :key="i" :d="d" />
  </svg>
</template>
