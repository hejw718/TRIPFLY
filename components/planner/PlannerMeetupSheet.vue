<script setup lang="ts">
// 每日出發與集合：出發時間＝時間軸從幾點開始；集合地點＋出發時間會顯示在手冊當天最上面給旅伴看
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import type { DayMeetup } from "~/types/travel";
import { MEETUP_PLACE_MAX_CHARS, sanitizeMeetup } from "~/utils/dayMeetup";

const props = defineProps<{
  open: boolean;
  dayNumber: number;
  meetup?: DayMeetup;
  suggestions: string[];
  /** 這天幾點出發（時間軸起點） */
  startTime: string;
}>();
const emit = defineEmits<{
  close: [];
  save: [meetup: DayMeetup | undefined, startTime: string];
}>();

const start = ref("");
const place = ref("");

// 每次打開都從目前存的值重來，取消不會留下半套草稿
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    start.value = props.startTime || "";
    place.value = props.meetup?.place || "";
  },
  { immediate: true },
);

// 不另外問集合時間（跟出發時間分不清）：只存地點，手冊用出發時間當集合時間
const draft = computed(() => sanitizeMeetup({ place: place.value }));
const hasSaved = computed(() => !!sanitizeMeetup(props.meetup));

function save() {
  emit("save", draft.value, start.value);
}
</script>

<template>
<BottomSheet :open="open" :label="`D${dayNumber} 出發與集合`" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="meetup-sheet">
    <div>
      <h3 class="text-card font-bold text-[#1E3240]">D{{ dayNumber }} 出發與集合</h3>
      <p class="text-desc mt-0.5 text-[#566C7C]">出發時間是這天時間軸的起點；填了集合地點，出門手冊最上面會寫「幾點在哪出發」給旅伴看。</p>
    </div>

    <label class="block space-y-1">
      <span class="text-label block font-medium text-[#1E3240]">幾點出發</span>
      <Time24Input
        v-model="start"
        aria-label="出發時間（24 小時制）"
        placeholder="09:30"
        class="text-body input w-32 font-mono-num"
        data-testid="depart-time-input"
      />
    </label>

    <div class="space-y-1.5">
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">在哪集合<span class="font-normal text-[#566C7C]">（選填）</span></span>
        <input
          v-model="place"
          type="text"
          class="text-body input w-full"
          :maxlength="MEETUP_PLACE_MAX_CHARS"
          aria-label="集合地點"
          placeholder="例如：飯店大廳、難波站南口"
        />
      </label>
      <div v-if="suggestions.length" class="flex flex-wrap gap-1.5">
        <button
          v-for="s in suggestions"
          :key="s"
          type="button"
          class="text-desc max-w-full truncate rounded-full border px-3 py-1.5 transition-colors"
          :class="place.trim() === s
            ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]'
            : 'border-[#D7E1E8] text-[#566C7C] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'"
          @click="place = s"
        >
          {{ s }}
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2 border-t border-[#E6EEF3] pt-3">
      <button
        v-if="hasSaved"
        type="button"
        class="text-desc rounded-full px-1 py-1.5 text-[#566C7C] underline-offset-2 hover:text-[#B5483B] hover:underline"
        @click="emit('save', undefined, start)"
      >
        清除集合地點
      </button>
      <span class="flex-1"></span>
      <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
      <button type="button" class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"  @click="save">儲存</button>
    </div>
  </div>
</BottomSheet>
</template>
