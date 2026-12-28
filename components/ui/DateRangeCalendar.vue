<script setup lang="ts">
// 攤開的區間日曆：點出發那天、再點回程那天，中間整段標起來，一眼看出幾號到幾號、共幾天。
// 建立行程問答的日期題用（規劃器第 1 步是回頭改，維持兩個日期框 TripDateRangeField）。
// 天數上限、日期運算跟 TripDateRangeField 同一套（utils/tripDateRange.ts）。
import { computed, ref, watch } from 'vue'
import { addDaysToDateStr, dateStrToUtcDay } from '~/utils/scheduleDelay'
import { TRIP_DAYS_MAX, daysForRange, daysNightsLabel, returnDateFor } from '~/utils/tripDateRange'

const props = defineProps<{ startDate: string; days: number }>()
const emit = defineEmits<{ 'update:startDate': [value: string]; 'update:days': [value: number] }>()

const pad = (n: number) => String(n).padStart(2, '0')
const toStr = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const now = new Date()
const today = toStr(now.getFullYear(), now.getMonth() + 1, now.getDate())

/** 'end'：已點出發日，等著點回程日 */
const phase = ref<'start' | 'end'>('start')
const returnDate = computed(() => returnDateFor(props.startDate, props.days))

// 顯示哪個月：預設出發日那個月
const view = ref({ y: Number(props.startDate.slice(0, 4)), m: Number(props.startDate.slice(5, 7)) })
watch(() => props.startDate, (v) => {
  // 外面改了出發日（例如截圖匯入）而且不在畫面這個月，就跳過去
  const y = Number(v.slice(0, 4))
  const m = Number(v.slice(5, 7))
  if (phase.value === 'start' && (y !== view.value.y || m !== view.value.m)) view.value = { y, m }
})
function shiftMonth(delta: -1 | 1) {
  const m0 = view.value.m - 1 + delta
  view.value = { y: view.value.y + Math.floor(m0 / 12), m: ((m0 % 12) + 12) % 12 + 1 }
}
const canGoPrev = computed(() => toStr(view.value.y, view.value.m, 1) > today.slice(0, 8) + '01')
const monthLabel = computed(() => `${view.value.y} 年 ${view.value.m} 月`)

const cells = computed(() => {
  const { y, m } = view.value
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => toStr(y, m, i + 1))
  ]
})
/** 點回程日時最晚能點到哪天（14 天上限） */
const maxEnd = computed(() => addDaysToDateStr(props.startDate, TRIP_DAYS_MAX - 1) || '')

function isDisabled(d: string) {
  if (d < today) return true
  if (phase.value === 'end' && d > props.startDate && d > maxEnd.value) return true
  return false
}
function inRange(d: string) {
  return phase.value === 'start' && d > props.startDate && d < returnDate.value
}
const isStart = (d: string) => d === props.startDate
const isEnd = (d: string) => phase.value === 'start' && d === returnDate.value && props.days > 1

function pick(d: string) {
  if (isDisabled(d)) return
  if (phase.value === 'start' || d < props.startDate) {
    // 先點出發日；等回程時點了更早的日期，就當重選出發日
    emit('update:startDate', d)
    emit('update:days', 1)
    phase.value = 'end'
    return
  }
  const days = daysForRange(props.startDate, d)
  if (days) emit('update:days', days)
  phase.value = 'start'
}

const WEEK = ['日', '一', '二', '三', '四', '五', '六']
const weekdayOf = (d: string) => {
  const day = dateStrToUtcDay(d)
  return day === null ? '' : WEEK[new Date(day * 86400000).getUTCDay()]
}
const shortDate = (d: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}（${weekdayOf(d)}）` : '')
</script>

<template>
  <div>
    <!-- 目前選的區間 -->
    <div class="flex items-center gap-2 rounded-xl border border-[#DDD3C4] bg-white px-3.5 py-2.5" data-testid="range-summary">
      <span class="min-w-0 flex-1">
        <span class="text-label block text-[#736862]">出發</span>
        <span class="text-body font-mono-num block text-[#3D2C24]">{{ shortDate(startDate) }}</span>
      </span>
      <span class="text-[#93877C]" aria-hidden="true">→</span>
      <span class="min-w-0 flex-1">
        <span class="text-label block text-[#736862]">回程</span>
        <span class="text-body font-mono-num block" :class="phase === 'end' ? 'text-[#93877C]' : 'text-[#3D2C24]'">
          {{ phase === 'end' ? '點日曆選' : shortDate(returnDate) }}
        </span>
      </span>
    </div>
    <p class="text-desc mt-1.5 text-[#736862]" data-testid="trip-days-label" aria-live="polite">
      <template v-if="phase === 'end'">再點回程那天（最多 {{ TRIP_DAYS_MAX }} 天）</template>
      <template v-else>共 {{ daysNightsLabel(days) }}</template>
    </p>

    <!-- 月曆 -->
    <div class="mt-3 rounded-xl border border-[#DDD3C4] bg-white p-3">
      <div class="flex items-center justify-between">
        <button type="button" class="btn-icon-sm inline-flex items-center justify-center rounded-full text-[#54473F] hover:bg-[#FAF8F3] disabled:opacity-30" :disabled="!canGoPrev" aria-label="上個月" @click="shiftMonth(-1)">‹</button>
        <p class="text-card font-bold text-[#3D2C24]">{{ monthLabel }}</p>
        <button type="button" class="btn-icon-sm inline-flex items-center justify-center rounded-full text-[#54473F] hover:bg-[#FAF8F3]" aria-label="下個月" @click="shiftMonth(1)">›</button>
      </div>
      <div class="text-mini mt-2 grid grid-cols-7 text-center text-[#736862]" aria-hidden="true">
        <span v-for="w in WEEK" :key="w">{{ w }}</span>
      </div>
      <div class="mt-1 grid grid-cols-7 gap-y-1" role="grid" :aria-label="monthLabel">
        <template v-for="(d, i) in cells" :key="d || `blank-${i}`">
          <span v-if="!d" />
          <button
            v-else
            type="button"
            class="text-desc font-mono-num h-10 transition-colors disabled:text-[#CFC3B1]"
            :class="[
              isStart(d) || isEnd(d) ? 'rounded-full bg-[#4A6B5D] font-bold text-white' : inRange(d) ? 'bg-[#DCEFE0] text-[#3D2C24]' : 'rounded-full text-[#3D2C24] enabled:hover:bg-[#FAF8F3]',
              d === today && !isStart(d) && !isEnd(d) ? 'underline underline-offset-4' : ''
            ]"
            :disabled="isDisabled(d)"
            :aria-pressed="isStart(d) || isEnd(d) || inRange(d)"
            :aria-label="`${shortDate(d)}${isStart(d) ? '，出發' : isEnd(d) ? '，回程' : ''}`"
            :data-date="d"
            @click="pick(d)"
          >
            {{ Number(d.slice(8, 10)) }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
