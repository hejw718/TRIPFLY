<script setup lang="ts">
// 新建行程「看全部地點」：搜尋框要先知道搜什麼，這裡是用看的。
//
// 為什麼需要它：自動生成用不到池子裡大部分的地點。實測 4／5／6／7 天各 5 次，
// 東京 82 個景點只用到 36 個、京阪神 59 個只用到 19 個；而且「換一組」補不了，
// 同一趟連按 20 次，東京只換出 1 種組合。勾選清單每城只有 5–9 項，剩下的地點
// 既不會自動排到、清單裡也沒有，等於產品上碰不到。
//
// 勾選寫進必去口袋，而必去是確定會排進去的（實測 12/12）。
import { computed, ref } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import type { CityId, Place } from "~/types/travel";
import {
  wishBrowseCounts,
  wishBrowseFilter,
  wishBrowseGroups,
  wishBrowsePlaces,
  type WishBrowseKind,
} from "~/utils/wishBrowse";

const props = defineProps<{
  open: boolean;
  cityId: CityId;
  cityLabel: string;
  /** 已經在必去口袋裡的地點 id */
  selectedIds: string[];
}>();
const emit = defineEmits<{ close: []; toggle: [place: Place] }>();

const keyword = ref("");
const kind = ref<WishBrowseKind>("all");

const places = computed(() => wishBrowsePlaces(props.cityId));
const counts = computed(() => wishBrowseCounts(places.value));
const shown = computed(() => wishBrowseFilter(places.value, { kind: kind.value, keyword: keyword.value }));
const groups = computed(() => wishBrowseGroups(shown.value));

const isOn = (p: Place) => props.selectedIds.includes(p.id);
const shortName = (name: string) => name.replace(/（.*?）/g, "");
const KINDS = [
  { id: "all", label: "全部" },
  { id: "sight", label: "景點" },
  { id: "food", label: "吃的" },
] as const;
</script>

<template>
  <BottomSheet
    :open="props.open"
    :label="`${props.cityLabel}全部地點`"
    panel-class="max-w-lg"
    @close="emit('close')"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1">
      <div class="shrink-0">
        <h2 class="text-card font-bold text-[#1E3240]">
          {{ props.cityLabel }}全部地點
          <span class="text-label font-mono-num font-normal text-[#8FA4B3]">{{ counts.all }}</span>
        </h2>
        <p class="mt-0.5 text-desc text-[#566C7C]">勾起來的一定會排進去，其他天自動排。</p>
      </div>

      <div class="shrink-0 space-y-2">
        <input
          v-model="keyword"
          type="search"
          class="h-11 w-full rounded-2xl border border-[#D7E1E8] bg-white px-4 text-label text-[#1E3240] placeholder:text-[#8FA4B3] focus:border-[#7B91A1] focus:outline-none"
          :placeholder="`在 ${counts.all} 個地點裡找…`"
          :aria-label="`搜尋${props.cityLabel}地點`"
        />
        <div class="flex gap-1.5">
          <button
            v-for="k in KINDS"
            :key="k.id"
            type="button"
            class="h-9 rounded-full border px-3.5 text-label transition-colors"
            :class="kind === k.id
              ? 'border-[#1E3240] bg-[#1E3240] text-white'
              : 'border-[#D7E1E8] bg-white text-[#566C7C] hover:border-[#7B91A1]'"
            :aria-pressed="kind === k.id"
            @click="kind = k.id"
          >
            {{ k.label }}
            <span class="font-mono-num ml-1 opacity-70">{{ counts[k.id] }}</span>
          </button>
        </div>
      </div>

      <div
        class="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2"
        data-scroll-lock-allow
      >
        <p v-if="!shown.length" class="py-8 text-center text-desc text-[#8FA4B3]">
          沒有符合的地點，換個字看看
        </p>
        <div v-for="[category, items] in groups" :key="category" class="pt-3 first:pt-0">
          <p class="px-1 pb-1.5 text-mini font-semibold text-[#8FA4B3]">
            {{ category }}
            <span class="font-mono-num font-normal">{{ items.length }}</span>
          </p>
          <ul class="space-y-1.5">
            <li v-for="p in items" :key="p.id">
              <button
                type="button"
                class="flex w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left transition-colors"
                :class="isOn(p)
                  ? 'border-[#1E3240] bg-[#F2F6F4]'
                  : 'border-[#D7E1E8] bg-white hover:border-[#7B91A1]'"
                :aria-pressed="isOn(p)"
                @click="emit('toggle', p)"
              >
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-label text-[#1E3240]">{{ shortName(p.name) }}</span>
                  <span class="block truncate text-mini text-[#8FA4B3]">
                    停留約 {{ p.stayMinutes }} 分
                    <template v-if="(p.tags || []).length">・{{ (p.tags || []).slice(0, 2).join("・") }}</template>
                  </span>
                </span>
                <span
                  class="grid h-6 w-6 shrink-0 place-items-center rounded-full border text-white"
                  :class="isOn(p) ? 'border-[#1E3240] bg-[#1E3240]' : 'border-[#D7E1E8] bg-white'"
                  aria-hidden="true"
                >
                  <svg v-if="isOn(p)" viewBox="0 0 20 20" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="3">
                    <path d="M4 10.5l4 4 8-9" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="shrink-0 pb-1">
        <button
          type="button"
          class="h-12 w-full rounded-2xl bg-[#1E3240] text-label font-semibold text-white transition-colors hover:bg-[#2A4454]"
          @click="emit('close')"
        >
          完成<template v-if="props.selectedIds.length">（已選 {{ props.selectedIds.length }} 處）</template>
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
