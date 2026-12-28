<script setup lang="ts">
// 主要移動方式（大眾運輸／自駕／計程車）：建立新行程問答、規劃器第 1 步共用，單選方塊跟目的地同一種。
// illustrated：問答那題一題一畫面，放交通工具線條圖，一看就懂；第 1 步是回頭改，維持小方塊。
const props = defineProps<{ modelValue: string; disabled?: boolean; illustrated?: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: "transit" | "car" | "taxi"] }>();

const MODES = [
  { id: "transit", label: "大眾運輸", hint: "地鐵、公車" },
  { id: "car", label: "自駕", hint: "租車自己開" },
  { id: "taxi", label: "計程車", hint: "點對點叫車" },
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
      class="text-desc rounded-xl border transition-colors"
      :class="[
        illustrated ? 'flex flex-col items-center gap-1 px-2 pb-2.5 pt-3' : 'h-11',
        props.modelValue === mode.id ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]',
      ]"
      :aria-checked="props.modelValue === mode.id"
      :data-testid="`transport-${mode.id}`"
      @click="emit('update:modelValue', mode.id)"
    >
      <svg v-if="illustrated" class="h-12 w-12 text-[#1E3240]" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <template v-if="mode.id === 'transit'">
          <rect x="12" y="7" width="24" height="28" rx="6" fill="#DCE6EC" />
          <path d="M12 22H36M18 13H30" />
          <circle cx="18" cy="28.5" r="1.6" fill="currentColor" />
          <circle cx="30" cy="28.5" r="1.6" fill="currentColor" />
          <path d="M17 35 13 41M31 35l4 6M15 39H33" />
        </template>
        <template v-else-if="mode.id === 'car'">
          <path d="M8 31V25L12.5 16.5C13.2 15.3 14.4 14.5 15.8 14.5H32.2C33.6 14.5 34.8 15.3 35.5 16.5L40 25V31C40 32.1 39.1 33 38 33H10C8.9 33 8 32.1 8 31Z" fill="#E3ECE6" />
          <path d="M12 25H36M17 15V25M31 15V25" />
          <circle cx="15" cy="33" r="3.5" fill="#FFFFFF" />
          <circle cx="33" cy="33" r="3.5" fill="#FFFFFF" />
        </template>
        <template v-else>
          <path d="M20 10H28V14.5H20Z" fill="#EADFB8" />
          <path d="M8 31V25L12.5 16.5C13.2 15.3 14.4 14.5 15.8 14.5H32.2C33.6 14.5 34.8 15.3 35.5 16.5L40 25V31C40 32.1 39.1 33 38 33H10C8.9 33 8 32.1 8 31Z" fill="#EADFB8" fill-opacity="0.6" />
          <path d="M12 25H36M24 15V25" />
          <circle cx="15" cy="33" r="3.5" fill="#FFFFFF" />
          <circle cx="33" cy="33" r="3.5" fill="#FFFFFF" />
        </template>
      </svg>
      <span>{{ mode.label }}</span>
      <span v-if="illustrated" class="text-mini font-normal text-[#566C7C]">{{ mode.hint }}</span>
    </button>
  </div>
</template>
