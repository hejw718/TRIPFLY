<script setup lang="ts">
// 已購買票券的來源與連結：選購買平台（或自己填），貼上憑證連結，
// 之後在票券列點「開啟票券」直達。
const props = defineProps<{
  source?: string;
  link?: string;
}>();

const emit = defineEmits<{
  "update-source": [value: string];
  "update-link": [value: string];
}>();

const PRESETS = ["Klook", "KKday", "Trip.com", "官網", "車站／現場"];
const isCustom = computed(
  () => Boolean(props.source) && !PRESETS.includes(props.source || ""),
);
const customText = ref(isCustom.value ? props.source || "" : "");
const showCustom = ref(isCustom.value);

function pick(preset: string) {
  if (preset === "其他") {
    showCustom.value = true;
    emit("update-source", customText.value.trim());
    return;
  }
  showCustom.value = false;
  emit("update-source", props.source === preset ? "" : preset);
}

const editing = ref(!props.source && !props.link);
const storageOk = ref(true);
onMounted(async () => {
  const { personalStorageAvailable } = await import("~/utils/personalTickets");
  storageOk.value = personalStorageAvailable();
});

function onCustomInput(value: string) {
  customText.value = value;
  emit("update-source", value.trim());
}
</script>

<template>
  <div v-if="!editing" class="flex items-center gap-2 text-[11px] text-[#5D7485]">
    <span>已購<template v-if="source">・{{ source }}</template><template v-if="link">・已貼憑證連結</template></span>
    <button type="button" class="font-medium text-[#4A6B5D] underline-offset-2 hover:underline" @click="editing = true">編輯</button>
  </div>
  <div v-else class="space-y-1.5 rounded-lg bg-[#F4F7F9] px-3 py-2">
    <p class="text-[11px] text-[#7B91A1]">在哪買的？</p>
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="preset in [...PRESETS, '其他']"
        :key="preset"
        type="button"
        class="rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
        :class="
          (preset === '其他' ? showCustom : source === preset)
            ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]'
            : 'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#4A6B5D]'
        "
        @click="pick(preset)"
      >
        {{ preset }}
      </button>
    </div>
    <input
      v-if="showCustom"
      :value="customText"
      type="text"
      placeholder="自己填購買來源，例如：旅行社、朋友代買"
      aria-label="自己填購買來源"
      class="input input-sm w-full text-[11px]"
      @input="onCustomInput(($event.target as HTMLInputElement).value)"
    />
    <input
      :value="link || ''"
      type="url"
      placeholder="貼上訂單或憑證連結（選填）"
      aria-label="貼上票券連結"
      class="input input-sm w-full text-[11px]"
      @input="emit('update-link', ($event.target as HTMLInputElement).value)"
    />
    <p v-if="!storageOk" class="text-[11px] leading-relaxed text-[#9A3E20]">目前是無痕／私密瀏覽，連結關閉視窗後會消失，建議改用一般視窗貼上。</p>
    <button type="button" class="text-[11px] font-medium text-[#4A6B5D] underline-offset-2 hover:underline" @click="editing = false">完成</button>
  </div>
</template>
