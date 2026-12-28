<script setup lang="ts">
// 行程類型：一般旅程，或只排當地（一日遊、Pass 路線，不排航班住宿）。建立新行程表單、規劃器第 2 步共用
defineProps<{ local: boolean; disabled?: boolean }>();
const emit = defineEmits<{ "update:local": [value: boolean] }>();

const KINDS = [
  { local: false, label: "一般旅程", hint: "含航班、住宿" },
  { local: true, label: "只排當地", hint: "一日遊、Pass 路線" },
] as const;
</script>

<template>
  <div class="grid grid-cols-2 gap-1.5 sm:max-w-md" role="radiogroup" aria-label="行程類型">
    <button
      v-for="kind in KINDS"
      :key="kind.label"
      type="button"
      role="radio"
      :aria-checked="local === kind.local"
      :disabled="disabled"
      class="text-desc min-h-11 rounded-xl border px-3 py-2 text-left transition-colors"
      :class="local === kind.local ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'"
      :data-testid="kind.local ? 'trip-kind-local' : 'trip-kind-normal'"
      @click="emit('update:local', kind.local)"
    >
      <span class="block">{{ kind.label }}</span>
      <span class="text-mini block font-normal text-[#566C7C]">{{ kind.hint }}</span>
    </button>
  </div>
</template>
