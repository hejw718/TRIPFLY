<script setup lang="ts">
// 主要移動方式（大眾運輸／自駕／計程車）：建立新行程表單、規劃器第 1 步共用，單選方塊跟目的地同一種
const props = defineProps<{ modelValue: string; disabled?: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: "transit" | "car" | "taxi"] }>();

const MODES = [
  { id: "transit", label: "大眾運輸" },
  { id: "car", label: "自駕" },
  { id: "taxi", label: "計程車" },
] as const;
</script>

<template>
  <div class="grid grid-cols-3 gap-1.5 sm:max-w-md" role="radiogroup" aria-label="主要移動方式">
    <button
      v-for="mode in MODES"
      :key="mode.id"
      type="button"
      role="radio"
      :disabled="disabled"
      class="text-desc h-11 rounded-xl border transition-colors"
      :class="
        props.modelValue === mode.id
          ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
          : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'
      "
      :aria-checked="props.modelValue === mode.id"
      :data-testid="`transport-${mode.id}`"
      @click="emit('update:modelValue', mode.id)"
    >
      {{ mode.label }}
    </button>
  </div>
</template>
