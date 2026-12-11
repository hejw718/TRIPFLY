<script setup lang="ts">
import { resolveFlightLegs } from '~/data/sampleFlights'
import { formatTripDayDate } from '~/utils/routeMath'
import { getDestinationTimezoneInfo, resolveDestinationAirport } from '~/utils/destination'
import type { CityId, FlightSchedule } from '~/types/travel'

// 日系奶油旅行手帳風格：去程與回程獨立登機證卡片（含航空公司、班號、機場代碼、航廈、起降當地時間、時差與飛行時數）
const props = defineProps<{
  cityId: CityId
  flight?: FlightSchedule
  startDate?: string
  daysCount?: number
  showSampleBadge?: boolean
  /** 自訂目的地自由文字（例如「紐西蘭」）：有填且解析得到時，登機證改用該地機場，絕不顯示釜山 PUS 示範航班 */
  customDestination?: string
}>()

// 自訂目的地機場覆寫：解析不到時為 undefined，沿用內建城市示範航班
const destinationOverride = computed(() => {
  const airport = resolveDestinationAirport(props.cityId, props.customDestination)
  if (!airport || !props.customDestination?.trim()) return undefined
  const tz = getDestinationTimezoneInfo(
    props.cityId,
    props.customDestination,
    props.startDate ? new Date(`${props.startDate}T12:00:00`) : new Date()
  )
  return { code: airport.code, name: airport.name, tzOffset: tz.offsetHours ?? 9 }
})

const resolved = computed(() =>
  resolveFlightLegs(props.cityId, props.flight, destinationOverride.value)
)

const outboundDateLabel = computed(() => {
  if (!props.startDate) return 'DAY 01'
  return formatTripDayDate(props.startDate, 1)?.shortLabel || props.startDate
})

const returnDateLabel = computed(() => {
  const total = Math.max(1, props.daysCount || 1)
  if (!props.startDate) return `DAY ${String(total).padStart(2, '0')}`
  return formatTripDayDate(props.startDate, total)?.shortLabel || props.startDate
})

const legs = computed(() => [
  {
    ...resolved.value.outbound,
    dateLabel: outboundDateLabel.value,
    accentBg: 'bg-[#E3ECE6]/65 text-[#385347]',
    dotColor: 'bg-[#4A6B5D]'
  },
  {
    ...resolved.value.returnLeg,
    dateLabel: returnDateLabel.value,
    accentBg: 'bg-[#E6EEF3] text-[#5D7485]',
    dotColor: 'bg-[#7B91A1]'
  }
])
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    <article
      v-for="leg in legs"
      :key="leg.direction"
      class="relative rounded-2xl bg-[#FFFFFF] border border-[#D7E1E8] overflow-hidden"
    >
      <!-- 頂部登機證票頭 -->
      <div class="px-5 py-3 bg-[#F4F7F9] border-b border-[#D7E1E8] flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span
            class="rounded-full px-2.5 py-0.5 text-[10px] tracking-wider shrink-0"
            :class="leg.accentBg"
          >
            {{ leg.direction === 'outbound' ? '去程' : '回程' }}
          </span>
          <span class="text-xs text-[#1E3240] truncate">
            {{ leg.airline }}
          </span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span
            v-if="showSampleBadge && resolved.isSample"
            class="rounded-full bg-white border border-[#D7E1E8] px-2 py-0.5 text-[10px] text-[#7B91A1]"
          >
            範例，非你的航班
          </span>
          <span class="font-mono-num text-xs tracking-wider text-[#1E3240]">
            {{ leg.flightNo }}
          </span>
        </div>
      </div>

      <!-- 主體：出發機場 ✈ 飛行時數 ✈ 抵達機場 -->
      <div class="px-5 py-4">
        <div class="grid grid-cols-12 items-center gap-2">
          <!-- 出發地 -->
          <div class="col-span-4 space-y-0.5">
            <p class="font-mono-num text-2xl sm:text-[26px] tracking-tight text-[#1E3240] leading-none">
              {{ leg.fromCode }}
            </p>
            <p class="text-[11px] text-[#5D7485] truncate">
              {{ leg.fromName }}
            </p>
            <p class="font-mono-num text-[10px] text-[#7B91A1]">
              {{ leg.fromTerminal }} · UTC+{{ leg.fromTzOffset }}
            </p>
          </div>

          <!-- 中間航程線與飛行時數 -->
          <div class="col-span-4 flex flex-col items-center justify-center text-center space-y-1">
            <span class="font-mono-num text-[11px] text-[#4A6B5D]">
              {{ leg.durationLabel }}
            </span>
            <div class="w-full flex items-center gap-1 text-[#7B91A1]">
              <span class="h-1.5 w-1.5 rounded-full shrink-0" :class="leg.dotColor" />
              <span class="flex-1 border-t border-dashed border-[#C4D2DC]" />
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="shrink-0 text-[#5D7485]"
                aria-hidden="true"
              >
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
              </svg>
              <span class="flex-1 border-t border-dashed border-[#C4D2DC]" />
              <span class="h-1.5 w-1.5 rounded-full shrink-0" :class="leg.dotColor" />
            </div>
            <span class="text-[10px] text-[#7B91A1]">
              {{ leg.tzDiffLabel }}
            </span>
          </div>

          <!-- 抵達地 -->
          <div class="col-span-4 text-right space-y-0.5">
            <p class="font-mono-num text-2xl sm:text-[26px] tracking-tight text-[#1E3240] leading-none">
              {{ leg.toCode }}
            </p>
            <p class="text-[11px] text-[#5D7485] truncate">
              {{ leg.toName }}
            </p>
            <p class="font-mono-num text-[10px] text-[#7B91A1]">
              {{ leg.toTerminal }} · UTC+{{ leg.toTzOffset }}
            </p>
          </div>
        </div>
      </div>

      <!-- 登機證撕票虛線與左右半圓缺口 -->
      <div class="relative flex items-center">
        <span
          class="-ml-2.5 h-5 w-5 rounded-full bg-[#F4F7F9] border border-[#D7E1E8] shrink-0"
          aria-hidden="true"
        />
        <div class="flex-1 border-t border-dashed border-[#D7E1E8] mx-1" />
        <span
          class="-mr-2.5 h-5 w-5 rounded-full bg-[#F4F7F9] border border-[#D7E1E8] shrink-0"
          aria-hidden="true"
        />
      </div>

      <!-- 底部票根：日期、起飛時間、抵達時間 -->
      <div class="px-5 py-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <p class="font-mono-num text-[9px] uppercase tracking-[0.14em] text-[#7B91A1]">
            DATE
          </p>
          <p class="font-mono-num text-xs text-[#1E3240] mt-0.5">
            {{ leg.dateLabel }}
          </p>
        </div>
        <div class="text-center">
          <p class="font-mono-num text-[9px] uppercase tracking-[0.14em] text-[#7B91A1]">
            DEPART
          </p>
          <p class="font-mono-num text-sm text-[#1E3240] mt-0.5">
            {{ leg.departTime }}
          </p>
        </div>
        <div class="text-right">
          <p class="font-mono-num text-[9px] uppercase tracking-[0.14em] text-[#7B91A1]">
            ARRIVE
          </p>
          <p class="font-mono-num text-sm text-[#1E3240] mt-0.5">
            {{ leg.arriveTime }}
          </p>
        </div>
      </div>
      <div
        v-if="leg.baggageNote"
        class="px-5 py-2 bg-[#F4F7F9]/70 border-t border-[#E6EEF3] text-[11px] text-[#5D7485] flex items-start justify-between gap-3"
      >
        <span class="shrink-0">托運行李額度</span>
        <span class="font-medium text-[#1E3240] text-right whitespace-pre-line">{{ leg.baggageNote }}</span>
      </div>
    </article>
  </div>
</template>
