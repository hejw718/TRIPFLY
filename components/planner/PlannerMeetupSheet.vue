<script setup lang="ts">
// 每日集合時間＋地點：手冊當天最上面會顯示給旅伴看
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import type { DayMeetup } from "~/types/travel";
import { MEETUP_PLACE_MAX_CHARS, meetupTimeWarning, sanitizeMeetup } from "~/utils/dayMeetup";

const props = defineProps<{
  open: boolean;
  dayNumber: number;
  meetup?: DayMeetup;
  suggestions: string[];
  /** 第一站實際開始時間（HH:MM），用來提醒集合比第一站還晚 */
  firstStopStart?: string;
}>();
const emit = defineEmits<{
  close: [];
  save: [meetup: DayMeetup | undefined];
}>();

const time = ref("");
const place = ref("");

// 每次打開都從目前存的值重來，取消不會留下半套草稿
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    time.value = props.meetup?.time || "";
    place.value = props.meetup?.place || "";
  },
  { immediate: true },
);

const draft = computed(() => sanitizeMeetup({ time: time.value, place: place.value }));
const hasSaved = computed(() => !!sanitizeMeetup(props.meetup));
const warning = computed(() => meetupTimeWarning(draft.value, props.firstStopStart));

function save() {
  emit("save", draft.value);
}
</script>

<template>
<BottomSheet :open="open" :label="`D${dayNumber} 集合時間與地點`" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="meetup-sheet">
    <div>
      <h3 class="text-card font-bold text-[#1E3240]">D{{ dayNumber }} 集合時間與地點</h3>
      <p class="text-desc mt-0.5 text-[#5D7485]">會顯示在出門手冊當天最上面，旅伴一打開就知道幾點在哪集合。</p>
    </div>

    <label class="block space-y-1">
      <span class="text-label block font-medium text-[#1E3240]">集合時間</span>
      <Time24Input
        v-model="time"
        aria-label="集合時間（24 小時制）"
        placeholder="例如 08:30"
        class="text-body input w-32 font-mono-num"
      />
    </label>

    <div class="space-y-1.5">
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">集合地點</span>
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
            : 'border-[#D7E1E8] text-[#5D7485] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'"
          @click="place = s"
        >
          {{ s }}
        </button>
      </div>
    </div>

    <p v-if="warning" role="status" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
      ⚠️ {{ warning }}
    </p>

    <div class="flex flex-wrap items-center gap-2 border-t border-[#E6EEF3] pt-3">
      <button
        v-if="hasSaved"
        type="button"
        class="text-desc rounded-full px-1 py-1.5 text-[#7B91A1] underline-offset-2 hover:text-[#B5483B] hover:underline"
        @click="emit('save', undefined)"
      >
        清除這天的集合資訊
      </button>
      <span class="flex-1"></span>
      <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
      <button type="button" class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm" :disabled="!draft && !hasSaved" @click="save">儲存</button>
    </div>
  </div>
</BottomSheet>
</template>
