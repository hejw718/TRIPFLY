<script setup lang="ts">
import { formatDurationShortZh, formatDurationZh } from '~/utils/routeMath'
import { isPlaceholderHotelId } from '~/data/sampleHotels'
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import {
  evaluateJourneyProgressForDate,
  minutesToHhmm,
  type ComputedDelayStop,
  type JourneyDateContext
} from '~/utils/scheduleDelay'

// 功能③：「還剩多少時間可以出發」行程進度卡片（依當地時間計算最晚出發時間，剩不到 10 分鐘轉提醒色，延誤即時同步）
const props = defineProps<{
  stops: ComputedDelayStop[]
  activeMinutes: number
  isPreviewMode: boolean
  tzLabel: string
  journeyContext?: JourneyDateContext
  dayNumber?: number
  editHotelUrl?: string
}>()

const progress = computed(() =>
  props.journeyContext
    ? evaluateJourneyProgressForDate(
        props.stops,
        props.activeMinutes,
        props.journeyContext,
        props.isPreviewMode
      )
    : evaluateJourneyProgressForDate(
        props.stops,
        props.activeMinutes,
        {
          phase: 'unknown',
          dayDateStr: null,
          daysUntilStart: null,
          isDayToday: false,
          isDayPast: false,
          isDayFuture: false
        },
        props.isPreviewMode
      )
)

const isBeforeTrip = computed(
  () => !props.isPreviewMode && props.journeyContext?.phase === 'before_trip'
)
const isAfterWholeTrip = computed(
  () => !props.isPreviewMode && props.journeyContext?.phase === 'after_trip'
)
const countdownLabel = computed(() => {
  const days = props.journeyContext?.daysUntilStart
  if (days === null || days === undefined) return ''
  if (days > 1) return `距離出發還有 ${days} 天`
  if (days === 1) return '明天出發'
  return ''
})

// 剩不到 10 分鐘（且有下一站）時切換為提醒色
const isUrgent = computed(() => {
  if (progress.value.status === 'in_transit') return false
  if (!progress.value.nextStop) return false
  if (progress.value.status === 'before_trip' || progress.value.status === 'after_trip') {
    return false
  }
  const mins = progress.value.minutesUntilLatestDepart
  return mins !== null && mins < 10
})

function buildGoogleNavUrl(stop: ComputedDelayStop): string {
  const dest =
    stop.place.lat && stop.place.lng
      ? `${stop.place.lat},${stop.place.lng}`
      : encodeURIComponent(stop.place.name)
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`
}
</script>

<template>
  <section
    v-if="stops.length > 0"
    class="rounded-2xl border p-4 sm:p-5 transition-colors"
    :class="
      isUrgent
        ? 'bg-[#FDF2EC] border-[#C97355]'
        : 'bg-[#FFFFFF] border-[#D7E1E8]'
    "
    aria-label="即時行程進度與出發提醒"
  >
    <!-- 頂部狀態列 -->
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" :class="isUrgent ? 'border-[#E9C4B4]' : 'border-[#E6EEF3]'">
      <div class="flex items-center gap-2">
        <span
          class="rounded-full px-2.5 py-0.5 text-[10px] tracking-wider"
          :class="
            isUrgent
              ? 'bg-[#C97355] text-white'
              : 'bg-[#E3ECE6]/80 text-[#385347]'
          "
        >
          {{
            isBeforeTrip
              ? '還沒出發'
              : progress.status === 'after_trip'
                ? isAfterWholeTrip
                  ? '旅程完成'
                  : '這一天已走完'
                : progress.status === 'before_trip'
                  ? '出發前'
                : isUrgent
                  ? '準備出發提醒'
                  : '行程進度'
          }}
        </span>
        <span class="font-mono-num text-[11px] text-[#5D7485]">
          {{ isPreviewMode ? '時間軸預覽' : tzLabel }} · {{ minutesToHhmm(activeMinutes) }}
        </span>
      </div>

      <span
        v-if="progress.nextStop && progress.nextStop.delayAddedMin > 0"
        class="font-mono-num text-[11px] text-[#B85D3B]"
      >
        下一站比原訂晚 {{ formatDurationZh(progress.nextStop.delayAddedMin) }}
      </span>
    </div>

    <!-- 狀態 1：旅程已結束 → 歡迎回家 -->
    <div v-if="progress.status === 'after_trip'" class="pt-3.5 flex items-center justify-between gap-4">
      <div class="space-y-1">
        <p class="text-base text-[#1E3240]">
          {{
            isAfterWholeTrip
              ? '歡迎回家，這趟旅程已順利走完！'
              : '這一天的行程已走完，後面的日子照原訂時間進行。'
          }}
        </p>
        <p class="text-xs text-[#5D7485]">
          最後一站：{{ progress.currentStop?.place.name }}（已於 {{ progress.currentStop ? minutesToHhmm(progress.currentStop.actualEndMin) : '' }} 結束）
        </p>
      </div>
      <span class="font-mono-num text-xs rounded-full bg-[#E6EEF3] text-[#5D7485] px-3 py-1 shrink-0">
        DONE
      </span>
    </div>

    <!-- 狀態 2：還沒出發 → 顯示第一站 -->
    <div v-else-if="progress.status === 'before_trip' && progress.nextStop" class="pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-1">
        <p class="text-[11px] text-[#7B91A1]">
            {{ isBeforeTrip ? (countdownLabel || '行程還沒開始') + ` · 第 ${dayNumber || 1} 天第一站` : '即將展開今天的第一站' }}
          </p>
        <p class="text-base text-[#1E3240]">
          {{ progress.nextStop.place.name }}
        </p>
        <p class="font-mono-num text-xs text-[#4A6B5D]">
          預計 {{ minutesToHhmm(progress.nextStop.actualStartMin) }} 開始<template v-if="progress.minutesUntilLatestDepart !== null"> · 距離出發還有 {{ formatDurationZh(progress.minutesUntilLatestDepart) }}</template>
        </p>
      </div>
      <a
        v-if="isPlaceholderHotelId(progress.nextStop.place.id) && editHotelUrl"
        :href="editHotelUrl"
        class="btn btn-brand btn-pill shrink-0 self-start sm:self-center btn-sm btn-h-sm"
      >
        填入我的飯店
      </a>
      <a
        v-else
        :href="buildGoogleNavUrl(progress.nextStop)"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-brand btn-pill shrink-0 self-start sm:self-center btn-sm btn-h-sm"
      >
        導航至第一站 <ExternalIcon />
      </a>
    </div>

    <!-- 狀態 3：行程進行中（顯示目前所在站點、下一站、最晚出發時間與剩餘分鐘、導航按鈕） -->
    <div v-else class="pt-3.5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <!-- 目前預計所在站點 -->
      <div class="md:col-span-4 space-y-0.5">
        <p class="text-[11px] text-[#7B91A1]">
          {{ progress.status === 'in_transit' ? '正在前往下一站途中（剛離開）' : '目前預計所在站點' }}
        </p>
        <p class="text-sm sm:text-base text-[#1E3240] min-w-0 break-words">
          {{ progress.currentStop?.place.name }}
        </p>
        <p v-if="progress.currentStop" class="font-mono-num text-[11px] text-[#5D7485]">
          {{ minutesToHhmm(progress.currentStop.actualStartMin) }} – {{ minutesToHhmm(progress.currentStop.actualEndMin) }}
        </p>
      </div>

      <!-- 最晚出發時間與倒數 -->
      <div
        class="md:col-span-4 rounded-xl px-3.5 py-2.5 border"
        :class="
          isUrgent
            ? 'bg-white/90 border-[#C97355]/60'
            : 'bg-[#F4F7F9] border-[#D7E1E8]'
        "
      >
        <template v-if="progress.status === 'in_transit' && progress.nextStop">
          <p class="text-[10.5px] text-[#7B91A1]">已出發，前往下一站</p>
          <p class="mt-0.5 font-mono-num text-lg text-[#1E3240]">
            預計 {{ minutesToHhmm(progress.nextStop.actualStartMin) }} 抵達
          </p>
        </template>
        <template v-else-if="progress.nextStop && progress.latestDepartMin !== null">
          <p class="text-[10.5px]" :class="isUrgent ? 'text-[#B85D3B]' : 'text-[#7B91A1]'">
            最晚幾點要出發（移動約 {{ formatDurationShortZh(progress.currentStop?.travelToNextMinutes || 0) }}）
          </p>
          <div class="mt-0.5 flex items-baseline gap-2 flex-wrap">
            <span
              class="font-mono-num text-lg"
              :class="isUrgent ? 'text-[#B85D3B]' : 'text-[#1E3240]'"
            >
              {{ minutesToHhmm(progress.latestDepartMin) }}
            </span>
            <span
              class="font-mono-num text-xs"
              :class="isUrgent ? 'text-[#B85D3B] font-semibold' : 'text-[#4A6B5D]'"
            >
              <template v-if="(progress.minutesUntilLatestDepart ?? 0) > 0">
                · 還剩 {{ formatDurationZh(progress.minutesUntilLatestDepart) }}
              </template>
              <template v-else-if="(progress.minutesUntilLatestDepart ?? 0) === 0">
                · 就是現在出發！
              </template>
              <template v-else>
                · 已超過 {{ formatDurationZh(Math.abs(progress.minutesUntilLatestDepart ?? 0)) }}
              </template>
            </span>
          </div>
        </template>
        <template v-else>
          <p class="text-[11px] text-[#7B91A1]">本日最後一站</p>
          <p class="text-xs text-[#1E3240] mt-0.5">
            慢慢享受這站，無須趕往下一站
          </p>
        </template>
      </div>

      <!-- 下一站與 Google 導航按鈕 -->
      <div class="md:col-span-4 flex items-center justify-between gap-3">
        <div v-if="progress.nextStop" class="min-w-0 space-y-0.5">
          <p class="text-[11px] text-[#7B91A1]">下一站</p>
          <p class="text-sm text-[#1E3240] min-w-0 break-words">
            {{ progress.nextStop.place.name }}
          </p>
          <p class="font-mono-num text-[11px] text-[#4A6B5D]">
            預計 {{ minutesToHhmm(progress.nextStop.actualStartMin) }} 抵達
          </p>
        </div>
        <a
          v-if="progress.nextStop && isPlaceholderHotelId(progress.nextStop.place.id) && editHotelUrl"
          :href="editHotelUrl"
          class="shrink-0 rounded-full px-3.5 transition-colors btn-h-sm bg-[#1E3240] hover:bg-[#2E4A5C] text-[#F4F7F9]"
        >
          填入我的飯店
        </a>
        <a
          v-else-if="progress.nextStop"
          :href="buildGoogleNavUrl(progress.nextStop)"
          target="_blank"
          rel="noopener noreferrer"
          class="shrink-0 rounded-full px-3.5 transition-colors btn-h-sm"
          :class="
            isUrgent
              ? 'bg-[#C97355] hover:bg-[#B25E42] text-white'
              : 'bg-[#1E3240] hover:bg-[#2E4A5C] text-[#F4F7F9]'
          "
        >
          導航 <ExternalIcon />
        </a>
      </div>
    </div>
  </section>
</template>
