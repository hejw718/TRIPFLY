<script setup lang="ts">
// 24 小時制時間輸入：不用原生 type="time"（iOS 會依地區顯示「下午 5:40」），
// 全站統一顯示 HH:MM。接受 1740 / 17:40 / 7:05，離開欄位時正規化；
// 格式錯誤還原原值，留空代表未填。
const props = withDefaults(
  defineProps<{
    modelValue?: string;
    disabled?: boolean;
    placeholder?: string;
  }>(),
  { modelValue: "", disabled: false, placeholder: "17:40" },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

function normalize(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  const m = v.match(/^(\d{1,2}):?(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h >= 24 || min >= 60) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

function onInput(event: Event) {
  // 打滿完整時間（1740 / 17:40）就即時送出，不等失焦，
  // 避免填完直接點移除／下一步時值還沒進資料。
  const input = event.target as HTMLInputElement;
  const normalized = normalize(input.value);
  if (normalized && normalized !== props.modelValue) {
    emit("update:modelValue", normalized);
  }
}

function onChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const normalized = normalize(input.value);
  if (normalized === null) {
    input.value = props.modelValue || "";
    return;
  }
  input.value = normalized;
  emit("update:modelValue", normalized);
}
</script>

<template>
  <input
    :value="modelValue || ''"
    :disabled="disabled"
    type="text"
    inputmode="numeric"
    pattern="[0-2][0-9]:[0-5][0-9]"
    maxlength="5"
    :placeholder="placeholder"
    autocomplete="off"
    @input="onInput"
    @change="onChange"
  />
</template>
