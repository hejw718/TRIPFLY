<script setup lang="ts">
// 規劃器「切換行程」彈窗：以全站統一的 BottomSheet 取代舊浮動下拉，
// 行程多時附即時搜尋框，底部雙按鈕並排，讓清單一次能看更多筆且不遮擋頁面。
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import type { SavedTripSummary } from "~/utils/savedTrips";

const props = defineProps<{
  open: boolean;
  trips: SavedTripSummary[];
  currentTripId: string;
}>();

const emit = defineEmits<{
  close: [];
  select: [tripId: string];
  delete: [tripId: string];
  create: [];
}>();

const search = ref("");
const openMenuId = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      search.value = "";
      openMenuId.value = "";
    }
  },
);

const filteredTrips = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return props.trips;
  return props.trips.filter((t) => {
    const hay = `${t.title || ""} ${t.cityId || ""} ${t.startDate || ""}`.toLowerCase();
    return hay.includes(q);
  });
});

function toggleMenu(id: string) {
  openMenuId.value = openMenuId.value === id ? "" : id;
}

function handleDelete(id: string) {
  openMenuId.value = "";
  emit("delete", id);
}
</script>

<template>
  <BottomSheet
    :open="open"
    label="切換行程"
    panel-class="sm:max-w-lg"
    @close="emit('close')"
  >
    <!-- 頂部標題＋關閉 -->
    <div class="flex items-center justify-between gap-3 border-b border-[#EDE6DA] px-5 pt-2 pb-3">
      <div class="flex items-baseline gap-2">
        <h2 class="text-card font-bold text-[#3D2C24]">切換行程</h2>
        <span class="font-mono-num text-mini text-[#736862]">{{ trips.length }} 份</span>
      </div>
      <button
        type="button"
        aria-label="關閉行程切換"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D9CFC0] bg-white text-label font-bold text-[#3D2C24] hover:border-[#3D2C24]"
        @click="emit('close')"
      >
        ✕
      </button>
    </div>

    <!-- 行程 5 份以上時顯示即時搜尋框 -->
    <div v-if="trips.length >= 5" class="border-b border-[#EDE6DA] bg-[#FAF8F3] px-5 py-2.5">
      <label class="sr-only" for="trip-switcher-search">搜尋我的行程</label>
      <input
        id="trip-switcher-search"
        v-model="search"
        type="search"
        placeholder="搜行程名稱、城市或出發日期…"
        class="h-10 w-full rounded-full border-[1.5px] border-[#DDD3C4] bg-white px-4 text-base text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
      >
    </div>

    <!-- 行程清單（可捲動區加 data-scroll-lock-allow 與 overscroll-contain） -->
    <ul
      v-if="filteredTrips.length"
      data-scroll-lock-allow
      class="max-h-[55vh] divide-y divide-[#F2ECE2] overflow-y-auto overscroll-contain px-2 py-1.5"
    >
      <li
        v-for="trip in filteredTrips"
        :key="`saved-trip-${trip.id}`"
        class="rounded-xl px-3 py-2.5 transition-colors"
        :class="
          trip.id === currentTripId
            ? 'bg-[#DCEFE0]/55'
            : 'hover:bg-[#FAF8F3]'
        "
      >
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            class="min-w-0 flex-1 text-left"
            @click="emit('select', trip.id)"
          >
            <div class="flex items-center gap-1.5">
              <p class="min-w-0 truncate text-label font-bold text-[#3D2C24]">
                {{ trip.title }}
              </p>
              <span
                v-if="trip.id === currentTripId"
                class="shrink-0 rounded-full bg-[#233034] px-2 py-0.5 text-mini font-semibold text-[#FAF8F3]"
              >
                目前
              </span>
            </div>
            <p class="mt-0.5 font-mono-num text-mini text-[#736862]">
              {{ trip.daysCount }} 天 · {{ trip.stopsCount }} 站
              <span v-if="trip.startDate"> · {{ trip.startDate }}</span>
              <span v-if="trip.isCloud" class="ml-1 font-sans text-[#4A6B5D]">· 已同步</span>
            </p>
          </button>

          <!-- 移除收進 ⋯，避免切換時誤觸 -->
          <button
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base leading-none text-[#736862] transition-colors hover:bg-[#EDE6DA] hover:text-[#3D2C24]"
            :aria-label="`「${trip.title}」的更多操作`"
            aria-haspopup="menu"
            :aria-expanded="openMenuId === trip.id"
            @click.stop="toggleMenu(trip.id)"
            @keydown.escape="openMenuId = ''"
          >
            ⋯
          </button>
        </div>

        <div
          v-if="openMenuId === trip.id"
          role="menu"
          class="mt-2 overflow-hidden rounded-xl border border-[#DDD3C4] bg-white"
        >
          <button
            type="button"
            role="menuitem"
            class="flex min-h-[40px] w-full items-center px-3 text-left text-desc font-medium text-[#B84A27] transition-colors hover:bg-[#FBF1ED]"
            :aria-label="`從我的行程移除「${trip.title}」`"
            @click.stop="handleDelete(trip.id)"
            @keydown.escape="openMenuId = ''"
          >
            從我的行程移除
          </button>
        </div>
      </li>
    </ul>

    <p v-else class="px-5 py-8 text-center text-desc text-[#736862]">
      找不到符合「{{ search.trim() }}」的行程。
    </p>

    <!-- 底部雙按鈕並排，精簡不佔高度 -->
    <div class="grid grid-cols-2 gap-2.5 border-t border-[#EDE6DA] bg-[#FAF8F3] px-5 py-3">
      <NuxtLink
        to="/my-trips"
        class="btn-line doodle-press inline-flex h-10 items-center justify-center gap-1 px-3 text-label font-semibold"
        @click="emit('close')"
      >
        <span>全部我的行程</span>
        <ArrowRightIcon />
      </NuxtLink>
      <button
        type="button"
        class="btn-ink doodle-press inline-flex h-10 items-center justify-center px-3 text-label"
        @click="emit('create')"
      >
        ＋ 新增空白行程
      </button>
    </div>
  </BottomSheet>
</template>
