<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import CloseIcon from '~/components/ui/CloseIcon.vue'
// 景點餐廳清單「口袋一鍵排行程」極簡彈窗：
// 只問「玩幾天」，10 秒直接生出順路行程或 Q 版出門手冊；老用戶也可切換加進既有行程。
import { computed, ref, watch } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
import { listMyTrips, type MyTripSummary } from '~/utils/myTrips'
import { poolDisplayName, type PoolPlace } from '~/utils/poolBrowse'
import { suggestDaysForPocketCount } from '~/utils/poolQuickPlan'

const props = defineProps<{
  open: boolean
  slug: string
  cityName: string
  pickedPlaces: PoolPlace[]
  generating?: boolean
}>()

const emit = defineEmits<{
  close: []
  remove: [placeId: string]
  clear: []
  generate: [payload: { days: number; target: 'planner' | 'handbook' }]
  addToExisting: [tripId: string]
}>()

const DAY_OPTIONS = [1, 2, 3, 4, 5] as const
const selectedDays = ref<number>(3)
const existingTrips = ref<MyTripSummary[]>([])
const showExisting = ref(false)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    selectedDays.value = suggestDaysForPocketCount(props.pickedPlaces.length)
    existingTrips.value = listMyTrips()
    showExisting.value = false
  },
  { immediate: true }
)

function sameCity(trip: MyTripSummary): boolean {
  const a = String(trip.cityId || '')
  const b = String(props.slug || '')
  if (!a || !b) return false
  return a === b || a.includes(b) || b.includes(a)
}

const sortedExistingTrips = computed(() =>
  [...existingTrips.value].sort((a, b) => Number(sameCity(b)) - Number(sameCity(a)))
)
</script>

<template>
  <BottomSheet
    :open="open"
    :label="`把這 ${pickedPlaces.length} 家排成${cityName}順路行程`"
    panel-class="max-w-lg"
    @close="emit('close')"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-1 pb-2">
      <div class="flex shrink-0 items-start justify-between gap-3">
        <div>
          <p class="text-mini font-semibold text-[#4A6B5D]">
            已收進口袋・{{ pickedPlaces.length }} 家
          </p>
          <h2 class="mt-0.5 text-card font-bold text-[#3D2C24]">
            把想吃的排成{{ cityName }}順路行程
          </h2>
          <p class="mt-0.5 text-desc text-[#736862]">
            會優先把你挑的店排進去，自動補上順路景點跟其他餐，不用登入。
          </p>
        </div>
        <button
          type="button"
          aria-label="關閉"
          class="btn-icon-md btn-close"
          @click="emit('close')"
        ><CloseIcon :size="18" /></button>
      </div>

      <div
        class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-0.5"
        data-scroll-lock-allow
      >
        <!-- 已選店家膠囊清單 -->
        <div>
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="text-label font-semibold text-[#3D2C24]">你的口袋名單</span>
            <button
              v-if="pickedPlaces.length > 1"
              type="button"
              class="text-mini font-medium text-[#736862] hover:text-[#3D2C24] hover:underline"
              @click="emit('clear')"
            >
              全部清空
            </button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <span
              v-for="place in pickedPlaces"
              :key="place.id"
              class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#5E806C] bg-[#DCEFE0]/70 px-3 py-1 text-mini font-semibold text-[#3D2C24]"
            >
              <span class="truncate">{{ poolDisplayName(place) }}</span>
              <button
                type="button"
                class="btn-icon-sm btn-remove shrink-0"
                :aria-label="`移出「${poolDisplayName(place)}」`"
                @click="emit('remove', place.id)"
              ><CloseIcon /></button>
            </span>
          </div>
        </div>

        <!-- 只問一件事：玩幾天 -->
        <div>
          <p class="mb-2 text-label font-semibold text-[#3D2C24]">這趟大概玩幾天？</p>
          <div class="grid grid-cols-5 gap-2">
            <button
              v-for="d in DAY_OPTIONS"
              :key="d"
              type="button"
              class="h-10 rounded-full border-[1.5px] text-label font-bold transition-colors"
              :class="
                selectedDays === d
                  ? 'border-[#3D2C24] bg-[#233034] text-white'
                  : 'border-[#DDD3C4] bg-white text-[#3D2C24] hover:border-[#3D2C24]'
              "
              @click="selectedDays = d"
            >
              {{ d }} 天
            </button>
          </div>
          <p class="mt-1.5 text-mini text-[#736862]">
            排完隨時可以改天數、調班機或換住宿。
          </p>
        </div>

        <!-- 老用戶捷徑：也可以加進這台裝置上既有的行程 -->
        <div v-if="sortedExistingTrips.length" class="border-t border-dashed border-[#D9CFC0] pt-3">
          <button
            type="button"
            class="flex w-full items-center justify-between text-left text-label font-semibold text-[#4A6B5D] hover:underline"
            :aria-expanded="showExisting"
            @click="showExisting = !showExisting"
          >
            <span>或把這些店加進我既有的行程（{{ sortedExistingTrips.length }} 份）</span>
            <ChevronIcon :open="showExisting" />
          </button>
          <div v-if="showExisting" class="mt-2.5 space-y-2">
            <button
              v-for="t in sortedExistingTrips"
              :key="t.id"
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DDD3C4] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#3D2C24]"
              @click="emit('addToExisting', t.id)"
            >
              <span class="min-w-0">
                <span class="block truncate text-label font-semibold text-[#3D2C24]">{{ t.title }}</span>
                <span class="text-mini text-[#736862]">
                  {{ t.destination }}・{{ t.daysCount }} 天・{{ t.stopsCount }} 站
                </span>
              </span>
              <span
                v-if="!sameCity(t)"
                class="shrink-0 rounded-full bg-[#F5E6C4] px-2 py-0.5 text-mini font-semibold text-[#3D2C24]"
              >
                不同城市
              </span>
              <span v-else class="shrink-0 text-mini font-semibold text-[#4A6B5D]">加入這份 →</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 主次雙動作：直接排行程編輯 / 直接看 Q 版手冊 -->
      <div class="shrink-0 space-y-2 border-t border-[#EDE6DA] pt-3">
        <button
          type="button"
          class="btn-ink doodle-press h-11 w-full text-label"
          :disabled="generating || !pickedPlaces.length"
          @click="emit('generate', { days: selectedDays, target: 'planner' })"
        >
          {{ generating ? '正在幫你排順路行程…' : `一鍵排成 ${selectedDays} 天順路行程 →` }}
        </button>
        <button
          type="button"
          class="btn-line doodle-press h-10 w-full text-label font-semibold"
          :disabled="generating || !pickedPlaces.length"
          @click="emit('generate', { days: selectedDays, target: 'handbook' })"
        >
          先直接看 Q 版出門手冊 →
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
