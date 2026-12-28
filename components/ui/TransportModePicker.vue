<script setup lang="ts">
// 主要移動方式（大眾運輸／自駕／計程車）：建立新行程問答、規劃器第 1 步共用，單選方塊跟目的地同一種。
// illustrated：問答那題一題一畫面，放交通工具 Q 版插畫（public/illustrations/transport/），一看就懂；第 1 步是回頭改，維持小方塊。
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
        illustrated ? 'flex flex-col items-center gap-1 px-2 pb-2.5 pt-2' : 'h-11',
        props.modelValue === mode.id ? 'border-[#4A6B5D] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'border-[#E3DACB] bg-[#FAF8F3] text-[#736862]',
      ]"
      :aria-checked="props.modelValue === mode.id"
      :data-testid="`transport-${mode.id}`"
      @click="emit('update:modelValue', mode.id)"
    >
      <img v-if="illustrated" :src="`/illustrations/transport/${mode.id}.webp`" alt="" width="420" height="315" decoding="async" class="block aspect-[4/3] w-full max-w-[96px] object-contain" />
      <span>{{ mode.label }}</span>
      <span v-if="illustrated" class="text-mini font-normal text-[#736862]">{{ mode.hint }}</span>
    </button>
  </div>
</template>
