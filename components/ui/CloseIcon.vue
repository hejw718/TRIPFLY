<script setup lang="ts">
// 全站唯一關閉／移除圖示：線條粗 2、currentColor。
// 不用「×」「✕」字元：在中文字型裡又小又細、各處大小不一。
// 按鈕外框用 .btn-close（關面板，44px 圓框）或 .btn-remove（刪一項／關提示，36px 無框）。
withDefaults(defineProps<{ size?: 14 | 16 | 18 }>(), { size: 16 });
</script>

<template>
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    class="shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
  >
    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
  </svg>
</template>
