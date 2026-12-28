<script setup lang="ts">
import { flightTimeNoteForReader, resolveFlightLegs } from '~/data/sampleFlights'
import { formatTripDayDate } from '~/utils/routeMath'
import { getDestinationTimezoneInfo, resolveDestinationAirport } from '~/utils/destination'
import type { CityId, FlightSchedule } from '~/types/travel'

// 日系奶油旅行手帳風格：去程與回程獨立登機證卡片（含航空公司、班號、機場代碼、航廈、起降當地時間、時差與飛行時數）
const props = defineProps<{
  cityId: CityId
  flight?: FlightSchedule
  startDate?: string
  daysCount?: number
  /** 自訂目的地自由文字（例如「紐西蘭」）：有填且解析得到時，登機證改用該地機場，絕不顯示釜山 PUS 示範航班 */
  customDestination?: string
  outboundAirportName?: string
  returnAirportName?: string
  /** reader：公開攻略的讀者，時間說明改成「作者只填了…」而不是叫他訂好票再填 */
  audience?: 'owner' | 'reader'
  /** 公開頁社群行程：未填欄位不可用示範航班冒充作者航班 */
  authorOnly?: boolean
  /** compact：規劃器 Step2 用，去回程各一列（機場代碼＋時間），不顯示時區/航廈/未填紅字 */
  compact?: boolean
}>()

// 自訂目的地機場覆寫：解析不到時為 undefined，沿用內建城市示範航班
const AIRPORT_CODES: Record<string, string> = {
  熊本機場: 'KMJ', 福岡機場: 'FUK', 長崎機場: 'NGS', 鹿兒島機場: 'KOJ',
  那霸機場: 'OKA', 沖繩那霸機場: 'OKA', 成田機場: 'NRT', 羽田機場: 'HND',
  關西機場: 'KIX', 大阪關西機場: 'KIX', 高松機場: 'TAK', 松山機場: 'MYJ',
  金海機場: 'PUS', 釜山金海機場: 'PUS', 仁川機場: 'ICN', 首爾仁川機場: 'ICN'
}
function airportFromName(name?: string) {
  if (!name) return undefined
  const code = name.match(/\(([A-Z]{3})\)|（([A-Z]{3})）/)?.slice(1).find(Boolean) || AIRPORT_CODES[name]
  return { code: code || '—', name: name.replace(/（.*?）|\(.*?\)/g, '').trim() }
}
const destinationOverride = computed(() => {
  const airport = resolveDestinationAirport(props.cityId, props.customDestination)
  const out = airportFromName(props.outboundAirportName || props.flight?.outboundToName)
  const ret = airportFromName(props.returnAirportName || props.flight?.returnFromName)
  if (!props.customDestination?.trim()) {
    return out || ret
      ? { code: ret?.code || out?.code || '—', name: ret?.name || out?.name || '', tzOffset: 9, outboundCode: out?.code, outboundName: out?.name, returnCode: ret?.code, returnName: ret?.name }
      : undefined
  }
  if (!airport) {
    // 自訂目的地解析不到：顯示目的地名稱待確認，絕不套內建城市機場（例如 KIX）
    return { code: ret?.code || '—', name: ret?.name || props.customDestination.trim(), tzOffset: 9, outboundCode: out?.code || '—', outboundName: out?.name || props.customDestination.trim(), returnCode: ret?.code || '—', returnName: ret?.name || props.customDestination.trim() }
  }
  const tz = getDestinationTimezoneInfo(
    props.cityId,
    props.customDestination,
    props.startDate ? new Date(`${props.startDate}T12:00:00`) : new Date()
  )
  return { code: airport.code, name: airport.name, tzOffset: tz.offsetHours ?? 9, outboundCode: out?.code, outboundName: out?.name, returnCode: ret?.code, returnName: ret?.name }
})

const resolved = computed(() =>
  resolveFlightLegs(props.cityId, props.flight, destinationOverride.value, {
    authorOnly: props.authorOnly
  })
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
    userFlightNo: props.flight?.outboundFlightNo?.trim() || '',
    accentBg: 'bg-[#DCEFE0]/65 text-[#385347]',
    dotColor: 'bg-[#4A6B5D]'
  },
  {
    ...resolved.value.returnLeg,
    dateLabel: returnDateLabel.value,
    userFlightNo: props.flight?.returnFlightNo?.trim() || '',
    accentBg: 'bg-[#EDE6DA] text-[#736862]',
    dotColor: 'bg-[#93877C]'
  }
])
</script>

<template>
  <div v-if="compact" class="grid grid-cols-1 md:grid-cols-2 gap-2">
    <article v-for="leg in legs" :key="leg.direction" class="rounded-xl bg-[#FFFFFF] border border-[#DDD3C4] px-4 py-3">
      <div class="flex items-center justify-between gap-2">
        <span class="rounded-full px-2.5 py-0.5 text-mini tracking-wider" :class="leg.accentBg">{{ leg.direction === 'outbound' ? '去程' : '回程' }}</span>
        <span class="font-mono-num text-mini text-[#736862]">{{ leg.dateLabel }}<template v-if="leg.userFlightNo"> · {{ leg.userFlightNo }}</template></span>
      </div>
      <p class="mt-2 flex items-baseline justify-between gap-2 font-mono-num text-[#3D2C24]">
        <span><span class="text-lg font-bold">{{ leg.fromCode }}</span> <span class="text-sm">{{ leg.departTime }}</span></span>
        <span aria-hidden="true" class="text-[#93877C]">→</span>
        <span class="text-right"><span class="text-lg font-bold">{{ leg.toCode }}</span> <span class="text-sm">{{ leg.arriveTime }}</span></span>
      </p>
    </article>
  </div>
  <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
    <article
      v-for="leg in legs"
      :key="leg.direction"
      class="relative rounded-2xl bg-[#FFFFFF] border border-[#DDD3C4] overflow-hidden"
    >
      <!-- 頂部登機證票頭 -->
      <div class="px-5 py-3 bg-[#FAF8F3] border-b border-[#DDD3C4] flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span
            class="rounded-full px-2.5 py-0.5 text-mini tracking-wider shrink-0"
            :class="leg.accentBg"
          >
            {{ leg.direction === 'outbound' ? '去程' : '回程' }}
          </span>
          <span class="text-xs text-[#3D2C24] min-w-0 break-words">
            {{ leg.airline }}
          </span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="font-mono-num text-xs tracking-wider text-[#3D2C24]">
            {{ leg.flightNo }}
          </span>
        </div>
      </div>

      <!-- 主體：出發機場 ✈ 飛行時數 ✈ 抵達機場 -->
      <div class="px-5 py-4">
        <div class="grid grid-cols-12 items-center gap-2">
          <!-- 出發地 -->
          <div class="col-span-4 space-y-0.5">
            <p class="font-mono-num text-2xl sm:text-[26px] tracking-tight text-[#3D2C24] leading-none">
              {{ leg.fromCode }}
            </p>
            <p class="text-mini text-[#736862] min-w-0 break-words">
              {{ leg.fromName }}
            </p>
            <p class="font-mono-num text-mini text-[#736862]">
              {{ leg.fromTerminal }} · UTC+{{ leg.fromTzOffset }}
            </p>
          </div>

          <!-- 中間航程線與飛行時數 -->
          <div class="col-span-4 flex flex-col items-center justify-center text-center space-y-1">
            <span class="font-mono-num text-mini text-[#4A6B5D]">
              {{ leg.durationLabel }}
            </span>
            <div class="w-full flex items-center gap-1 text-[#736862]">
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
                class="shrink-0 text-[#736862]"
                aria-hidden="true"
              >
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
              </svg>
              <span class="flex-1 border-t border-dashed border-[#C4D2DC]" />
              <span class="h-1.5 w-1.5 rounded-full shrink-0" :class="leg.dotColor" />
            </div>
            <span class="text-mini text-[#736862]">
              {{ leg.tzDiffLabel }}
            </span>
            <span v-if="leg.timeNote" class="text-mini text-[#B84A27]">
              {{ audience === 'reader' ? flightTimeNoteForReader(leg.timeNoteKind) || leg.timeNote : leg.timeNote }}
            </span>
          </div>

          <!-- 抵達地 -->
          <div class="col-span-4 text-right space-y-0.5">
            <p class="font-mono-num text-2xl sm:text-[26px] tracking-tight text-[#3D2C24] leading-none">
              {{ leg.toCode }}
            </p>
            <p class="text-mini text-[#736862] min-w-0 break-words">
              {{ leg.toName }}
            </p>
            <p class="font-mono-num text-mini text-[#736862]">
              {{ leg.toTerminal }} · UTC+{{ leg.toTzOffset }}
            </p>
          </div>
        </div>
      </div>

      <!-- 登機證撕票虛線與左右半圓缺口 -->
      <div class="relative flex items-center">
        <span
          class="-ml-2.5 h-5 w-5 rounded-full bg-[#FAF8F3] border border-[#DDD3C4] shrink-0"
          aria-hidden="true"
        />
        <div class="flex-1 border-t border-dashed border-[#DDD3C4] mx-1" />
        <span
          class="-mr-2.5 h-5 w-5 rounded-full bg-[#FAF8F3] border border-[#DDD3C4] shrink-0"
          aria-hidden="true"
        />
      </div>

      <!-- 底部票根：日期、起飛時間、抵達時間 -->
      <div class="px-5 py-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <p class="font-mono-num text-mini uppercase tracking-[0.14em] text-[#736862]">
            日期
          </p>
          <p class="font-mono-num text-xs text-[#3D2C24] mt-0.5">
            {{ leg.dateLabel }}
          </p>
        </div>
        <div class="text-center">
          <p class="font-mono-num text-mini uppercase tracking-[0.14em] text-[#736862]">
            出發
          </p>
          <p class="font-mono-num text-sm text-[#3D2C24] mt-0.5">
            {{ leg.departTime }}
          </p>
        </div>
        <div class="text-right">
          <p class="font-mono-num text-mini uppercase tracking-[0.14em] text-[#736862]">
            抵達
          </p>
          <p class="font-mono-num text-sm text-[#3D2C24] mt-0.5">
            {{ leg.arriveTime }}
          </p>
        </div>
      </div>
      <div
        v-if="leg.baggageNote"
        class="px-5 py-2 bg-[#FAF8F3]/70 border-t border-[#EDE6DA] text-mini text-[#736862] flex items-start justify-between gap-3"
      >
        <span class="shrink-0">托運行李額度</span>
        <span class="font-medium text-[#3D2C24] text-right whitespace-pre-line">{{ leg.baggageNote }}</span>
      </div>
    </article>
  </div>
</template>
