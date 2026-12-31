<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
import { reactive } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import type { CityId, Place, TripWish } from "~/types/travel";
import { WISH_BY_MAX } from "~/utils/tripWishes";

// 許願池：旅伴用共編連結打開就能丟想去的地方、按 +1；
// 排程的人一鍵排進建議的那天（離那天已排景點最近），走一般加站流程。
const props = defineProps<{
  open: boolean;
  /** 已是雲端共編行程（有金鑰）才能用 */
  available: boolean;
  creatingCloud: boolean;
  wishes: TripWish[];
  loading: boolean;
  busy: boolean;
  error: string;
  notice: string;
  hasVoted: (wish: TripWish) => boolean;
  /** 已排進第幾天（1 起算），照目前行程即時算 */
  scheduledDays: Record<string, number[]>;
  /** 建議排哪天（0 起算） */
  suggestions: Record<string, { dayIndex: number; nearestName: string; km: number; full?: boolean } | null>;
  dayCount: number;
  currentDayIndex: number;
  cityId: CityId;
  cityLabel: string;
  customCity?: string;
}>();
const nickname = defineModel<string>("nickname", { default: "" });
const emit = defineEmits<{
  close: [];
  "create-cloud": [];
  "copy-link": [];
  add: [place: Place];
  vote: [wish: TripWish];
  remove: [wish: TripWish];
  schedule: [wish: TripWish, dayIndex: number];
}>();

// 每則許願選的天（沒選過就用建議天，再沒有就目前這天）
const pickedDay = reactive<Record<string, number>>({});
const dayFor = (wish: TripWish) =>
  pickedDay[wish.id] ?? props.suggestions[wish.id]?.dayIndex ?? props.currentDayIndex;

const kmText = (km: number) => (km < 1 ? `${Math.round(km * 1000)} 公尺` : `${km.toFixed(1)} 公里`);
</script>

<template>
  <BottomSheet :open="open" label="許願池" panel-class="flex h-[88dvh] flex-col overflow-hidden sm:h-[min(88dvh,46rem)] sm:max-w-lg" @close="emit('close')">
    <div class="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-2">
      <div class="min-w-0">
        <h3 class="text-card font-bold text-[#3D2C24]">許願池</h3>
        <p class="text-desc mt-0.5 text-[#736862]">大家把想去的地方丟進來，看到喜歡的按「我也想去」。最多人想去的，再一鍵排進行程。</p>
      </div>
      <button type="button" aria-label="關閉" class="btn-icon-md btn-close shrink-0" @click="emit('close')"><CloseIcon :size="18" /></button>
    </div>

    <!-- 還沒存到雲端：許願池要共編連結才能多人一起用 -->
    <div v-if="!available" class="flex flex-col gap-3 px-5 pb-6" data-testid="wish-need-cloud">
      <p class="text-desc text-[#736862]">許願池要先建立共編連結，旅伴才能一起丟。建立後把連結傳到群組，大家打開就能許願。</p>
      <button type="button" class="btn btn-brand btn-pill btn-h-sm self-start px-5" :disabled="creatingCloud" @click="emit('create-cloud')">
        {{ creatingCloud ? "建立中…" : "建立共編連結" }}
      </button>
    </div>

    <div v-else class="flex min-h-0 flex-1 flex-col px-5 pb-6">
      <div class="flex shrink-0 flex-col gap-2 pb-3">
        <PlaceAutocomplete
          :city-id="cityId"
          :city-label="cityLabel"
          :custom-city="customCity"
          :exclude-ids="[]"
          :placeholder="`想去哪？搜尋或直接打名稱`"
          @select="(pl) => emit('add', pl)"
        />
        <div class="flex items-center justify-between gap-3">
          <label class="text-desc flex min-w-0 items-center gap-1.5 text-[#736862]">
            <span class="shrink-0">你的名字</span>
            <input
              v-model="nickname"
              type="text"
              :maxlength="WISH_BY_MAX"
              placeholder="旅伴"
              class="text-desc w-24 min-w-0 border-0 border-b border-dashed border-[#B8C7D2] bg-transparent px-0.5 py-0.5 font-medium text-[#3D2C24] outline-none focus:border-solid focus:border-[#4A6B5D]"
              data-testid="wish-nickname"
            >
          </label>
          <button type="button" class="text-desc shrink-0 rounded-full border border-[#DDD3C4] px-3 font-medium text-[#385347] transition-colors hover:bg-[#FAF8F3] btn-h-sm" @click="emit('copy-link')">複製共編連結</button>
        </div>
      </div>

      <p v-if="notice" class="text-desc mb-2 shrink-0 rounded-lg bg-[#DCEFE0] px-3 py-2 text-[#385347]" role="status">{{ notice }}</p>
      <p v-if="error" class="text-desc mb-2 shrink-0 rounded-lg bg-[#FBEDE7] px-3 py-2 text-[#B84A27]" role="alert">{{ error }}</p>

      <!-- 可捲區要標 data-scroll-lock-allow，不然會被鎖背景的全域 touchmove 擋掉 -->
      <div data-scroll-lock-allow class="-mx-5 min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[#EDE6DA] px-5" :aria-busy="loading || busy">
        <p v-if="loading && !wishes.length" class="text-desc py-8 text-center text-[#736862]">載入中…</p>
        <p v-else-if="!wishes.length" class="text-desc py-8 text-center text-[#736862]">還沒有人提議。<br>先丟一個想去的地方，再把共編連結傳給旅伴。</p>
        <ul v-else class="divide-y divide-[#EDE6DA]" data-testid="wish-list">
          <li v-for="wish in wishes" :key="wish.id" class="flex items-start gap-3 py-3.5" data-testid="wish-item">
            <div class="min-w-0 flex-1">
              <p class="text-card font-semibold text-[#3D2C24] break-words">{{ wish.place.name }}</p>
              <p class="text-desc mt-0.5 text-[#736862]">
                {{ wish.by }} 提議<span v-if="wish.voterIds.length" class="font-medium text-[#385347]" data-testid="wish-count">・{{ wish.voterIds.length }} 人想去</span><template v-if="wish.place.unlocated">・還沒有地圖位置</template>
              </p>
              <p v-if="!scheduledDays[wish.id]?.length && suggestions[wish.id]" class="text-desc text-[#736862]">
                建議排 D{{ suggestions[wish.id]!.dayIndex + 1 }}（那天會去{{ suggestions[wish.id]!.nearestName }}，相距 {{ kmText(suggestions[wish.id]!.km) }}）
              </p>
              <p v-if="!scheduledDays[wish.id]?.length && suggestions[wish.id]?.full" class="text-desc text-[#9A3E20]" data-testid="wish-full">
                不過每天都排滿了，排進去會超過營業時間，要拿掉別站或縮短停留。
              </p>
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span v-if="scheduledDays[wish.id]?.length" class="text-desc inline-flex items-center gap-1 font-medium text-[#4A6B5D]" data-testid="wish-scheduled">
                  <span aria-hidden="true">✓</span>已排入 {{ scheduledDays[wish.id].map((d) => `D${d}`).join("、") }}
                </span>
                <template v-else>
                  <button type="button" class="text-desc rounded-full bg-[#233034] px-3.5 font-medium text-white btn-h-sm" :disabled="busy" data-testid="wish-schedule" @click="emit('schedule', wish, dayFor(wish))">
                    排進 D{{ dayFor(wish) + 1 }}
                  </button>
                  <label class="text-desc relative inline-flex cursor-pointer items-center gap-0.5 text-[#4A6B5D]">
                    換一天<ChevronIcon />
                    <select
                      class="absolute inset-0 cursor-pointer opacity-0"
                      :value="dayFor(wish)"
                      :aria-label="`「${wish.place.name}」要排第幾天`"
                      @change="pickedDay[wish.id] = Number(($event.target as HTMLSelectElement).value)"
                    >
                      <option v-for="d in dayCount" :key="d" :value="d - 1">D{{ d }}{{ suggestions[wish.id]?.dayIndex === d - 1 ? "（建議）" : "" }}</option>
                    </select>
                  </label>
                </template>
                <button type="button" class="text-desc text-[#736862] hover:text-[#B84A27]" :disabled="busy" :aria-label="`刪除許願「${wish.place.name}」`" @click="emit('remove', wish)">刪除</button>
              </div>
            </div>
            <button
              type="button"
              class="text-desc inline-flex shrink-0 items-center rounded-full border px-3 font-semibold transition-colors btn-h-sm"
              :class="hasVoted(wish) ? 'border-[#3D2C24] bg-[#DCEFE0] text-[#3D2C24]' : 'border-[#DDD3C4] bg-white text-[#54473F] hover:border-[#3D2C24] hover:text-[#3D2C24]'"
              :aria-pressed="hasVoted(wish)"
              :aria-label="`${hasVoted(wish) ? '取消想去' : '我也想去'}「${wish.place.name}」，目前 ${wish.voterIds.length} 人想去`"
              :disabled="busy"
              data-testid="wish-vote"
              @click="emit('vote', wish)"
            >
              {{ hasVoted(wish) ? "✓ 我想去" : "我也想去" }}
            </button>
          </li>
        </ul>
      </div>
    </div>
  </BottomSheet>
</template>
