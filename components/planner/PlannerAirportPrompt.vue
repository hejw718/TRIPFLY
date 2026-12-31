<script setup lang="ts">
// 時間軸上「機場還沒排進來」的提示列：抵達日補去程機場、最後一天補回程機場共用
defineProps<{
  text: string;
  buttonLabel: string;
}>();
defineEmits<{ add: [] }>();
</script>

<template>
<div class="text-desc flex items-center justify-between gap-3 border border-dashed border-[#CFC3B1] bg-[#FAF8F3] px-4 py-3">
  <span class="min-w-0 text-[#736862]">{{ text }}</span>
  <button type="button" class="btn-subtle btn-h-sm shrink-0" @click="$emit('add')">{{ buttonLabel }}</button>
</div>
</template>
