<script setup lang="ts">
import PictureBookSheet from '~/components/planner/PictureBookSheet.vue'
import { formatOpenHoursLabel } from '~/utils/openHours'
import { getRecommendedPassesFor } from '~/utils/destination'
import { getPlaceById } from '~/data/places'
import { exportTripToExcel } from '~/utils/exportExcel'
import {
  computeDayTimeline,
  estimateTravelMinutes,
  formatDurationShortZh,
  formatDurationZh,
  formatTripDayDate,
  isAirportPlace
} from '~/utils/routeMath'
import type { HotelStayItem, ItineraryPassItem, Place, PlannerState } from '~/types/travel'

const props = defineProps<{
  open: boolean
  state: PlannerState
  cityLabel: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

type ExportThemeId = 'picturebook' | 'editorial' | 'journal' | 'boarding' | 'mono'

const { trackEvent } = useAnalytics()

const selectedTheme = ref<ExportThemeId>('picturebook')
const copiedText = ref(false)
const exportingExcel = ref(false)
const exportedExcelDone = ref(false)
const exportError = ref('')
const totalStops = computed(() =>
  props.state.days.reduce((sum, d) => sum + (d.placeIds?.length || 0), 0)
)

const themeOptions: Array<{ id: ExportThemeId; label: string; dotColor: string }> = [
  { id: 'picturebook', label: '日系繪本風', dotColor: '#F2A497' },
  { id: 'editorial', label: '編輯部雜誌', dotColor: '#1E4D40' },
  { id: 'journal', label: '日系旅手帳', dotColor: '#8B6B4E' },
  { id: 'boarding', label: '航空登機證', dotColor: '#1E3A8A' },
  { id: 'mono', label: '極簡黑白', dotColor: '#171717' }
]

// 依所選風格回傳對應的配色與版面語彙
const themeStyles = computed(() => {
  switch (selectedTheme.value) {
    case 'journal':
      return {
        sheet: 'bg-[#FAF5EB] border-[#E5DAC7] text-[#3F3126]',
        headerBorder: 'border-b border-dashed border-[#8B6B4E]',
        kicker: 'text-[#8B6B4E]',
        titleFont: 'font-editorial text-[#3F3126]',
        metaText: 'text-[#7A6552]',
        summaryBox: 'bg-[#F3EBD9]/75 border-[#DFD1B8]',
        dayHeaderBorder: 'border-b border-[#CBBBA0]',
        dayTitle: 'font-editorial text-[#3F3126]',
        timeText: 'text-[#5C4636]',
        placeTitle: 'text-[#3F3126]',
        placeDesc: 'text-[#6E5A49]',
        segmentLine: 'border-[#CBBBA0] text-[#7A5C3E]',
        badgePrimary: 'bg-[#5C6F56] text-[#FAF5EB]',
        badgeMeal: 'bg-[#B5654D] text-[#FAF5EB]',
        passHighlight: 'text-[#B5654D]',
        footerBorder: 'border-[#E5DAC7] text-[#9A8570]'
      }
    case 'boarding':
      return {
        sheet: 'bg-white border-[#CBD5E1] text-[#0F172A]',
        headerBorder: 'border-b-2 border-[#1E3A8A] bg-[#0F172A] text-white -mx-8 sm:-mx-12 -mt-8 sm:-mt-12 px-8 sm:px-12 pt-8 sm:pt-10 pb-6',
        kicker: 'text-[#93C5FD]',
        titleFont: 'font-mono-num tracking-tight text-white',
        metaText: 'text-[#CBD5E1]',
        summaryBox: 'bg-[#F8FAFC] border-dashed border-2 border-[#CBD5E1]',
        dayHeaderBorder: 'border-b-2 border-[#1E3A8A]',
        dayTitle: 'font-mono-num tracking-wide text-[#1E3A8A]',
        timeText: 'text-[#1E3A8A]',
        placeTitle: 'text-[#0F172A]',
        placeDesc: 'text-[#475569]',
        segmentLine: 'border-[#94A3B8] text-[#1E3A8A]',
        badgePrimary: 'bg-[#1E3A8A] text-white',
        badgeMeal: 'bg-[#C2410C] text-white',
        passHighlight: 'text-[#C2410C]',
        footerBorder: 'border-[#CBD5E1] text-[#64748B]'
      }
    case 'mono':
      return {
        sheet: 'bg-white border-[#171717] text-[#171717]',
        headerBorder: 'border-b-2 border-[#171717]',
        kicker: 'text-[#525252]',
        titleFont: 'font-editorial text-[#171717]',
        metaText: 'text-[#525252]',
        summaryBox: 'bg-white border-[#171717]',
        dayHeaderBorder: 'border-b border-[#171717]',
        dayTitle: 'font-editorial text-[#171717]',
        timeText: 'text-[#171717]',
        placeTitle: 'text-[#171717]',
        placeDesc: 'text-[#525252]',
        segmentLine: 'border-[#A3A3A3] text-[#404040]',
        badgePrimary: 'bg-[#171717] text-white',
        badgeMeal: 'border border-[#171717] bg-white text-[#171717]',
        passHighlight: 'text-[#171717] underline',
        footerBorder: 'border-[#D4D4D4] text-[#737373]'
      }
    case 'editorial':
    default:
      return {
        sheet: 'bg-white border-[#E7E2D9] text-[#1C1917]',
        headerBorder: 'border-b-2 border-[#1C1917]',
        kicker: 'text-[#1E4D40]',
        titleFont: 'font-editorial text-[#1C1917]',
        metaText: 'text-[#57534E]',
        summaryBox: 'bg-[#FAF8F5] border-[#E7E2D9]',
        dayHeaderBorder: 'border-b border-[#1C1917]',
        dayTitle: 'font-editorial text-[#1C1917]',
        timeText: 'text-[#1C1917]',
        placeTitle: 'text-[#1C1917]',
        placeDesc: 'text-[#57534E]',
        segmentLine: 'border-[#D6D0C4] text-[#1E4D40]',
        badgePrimary: 'bg-[#1E4D40] text-[#FAF8F5]',
        badgeMeal: 'bg-[#B84A27] text-[#FAF8F5]',
        passHighlight: 'text-[#B84A27]',
        footerBorder: 'border-[#E7E2D9] text-[#A8A29E]'
      }
  }
})

// 解析單一景點（含內建、自訂與多間飯店）
function resolvePlace(id: string): Place | undefined {
  if (props.state.hotel?.id === id) return props.state.hotel
  const stay = props.state.hotels?.find((h) => h.place.id === id)
  if (stay) return stay.place
  // 與規劃器一致：自訂站優先
  return props.state.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
}

const allHotels = computed<HotelStayItem[]>(() => {
  if (props.state.hotels && props.state.hotels.length > 0) return props.state.hotels
  if (props.state.hotel) {
    return [
      {
        id: props.state.hotel.id,
        place: props.state.hotel,
        checkInDay: 1,
        checkOutDay: Math.max(2, props.state.days.length),
        note: props.state.hotelNote
      }
    ]
  }
  return []
})

const cityPasses = computed<ItineraryPassItem[]>(
  () => getRecommendedPassesFor(props.state.cityId, props.state.customDestination)
)

const usedPassesSummary = computed<ItineraryPassItem[]>(() => {
  const idSet = new Set<string>()
  props.state.days.forEach((day) => {
    ;(day.passIds || []).forEach((id) => idSet.add(id))
    Object.values(day.segmentPasses || {}).forEach((id) => {
      if (id) idSet.add(id)
    })
  })
  return cityPasses.value.filter((p) => idSet.has(p.id))
})

function getMealBadge(place: Place, override?: string): string | null {
  if (override === 'none') return null
  if (override === 'breakfast') return '早餐'
  if (override === 'lunch') return '午餐'
  if (override === 'tea') return '下午茶'
  if (override === 'dinner') return '晚餐'
  if (override === 'supper') return '宵夜'
  if (place.id.startsWith('meal-breakfast-')) return '早餐'
  if (place.id.startsWith('meal-lunch-')) return '午餐'
  if (place.id.startsWith('meal-dinner-')) return '晚餐'
  const mealTag = (place.tags || []).find((t) => ['早餐', '午餐', '下午茶', '晚餐', '宵夜'].includes(t))
  if (mealTag) return mealTag
  if (place.id.startsWith('hotel-') || place.category === '住宿區域') return '住宿'
  if (isAirportPlace(place)) return '機場'
  return null
}

const formattedDays = computed(() => {
  return props.state.days.map((day) => {
    // 解析不到地點資料的站也不能消失：用站名覆寫或佔位名照樣顯示
    const places = (day.placeIds || []).map((id, idx) => {
      const base =
        resolvePlace(id) ||
        ({
          id,
          name: day.stopNameOverrides?.[idx]?.trim() || '未命名站點（請回規劃器補站名）',
          cityId: props.state.cityId,
          cityName: '',
          country: '',
          category: '景點',
          lat: 0,
          lng: 0,
          stayMinutes: 60,
          openHours: '',
          summary: '',
          estimatedCostTwd: 0,
          tags: []
        } as Place)
      const customName = day.stopNameOverrides?.[idx]?.trim()
      return customName ? { ...base, name: customName } : base
    })
    const timeline = computeDayTimeline(
      places,
      day.dayNumber,
      props.state.transportMode,
      props.state.flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides
    )
    const dateInfo = formatTripDayDate(props.state.startDate, day.dayNumber)

    const items = places.map((place, idx) => {
      const next = places[idx + 1]
      const segOverride = day.segmentOverrides?.[idx]
      const segBase = next
        ? estimateTravelMinutes(
            place,
            next,
            segOverride?.mode === 'car' ? 'car' : segOverride?.mode ? 'transit' : props.state.transportMode
          )
        : null
      const seg = segBase
        ? {
            ...segBase,
            minutes:
              typeof segOverride?.minutes === 'number' ? segOverride.minutes : segBase.minutes,
            modeLabel:
              segOverride?.mode === 'walk'
                ? '步行'
                : segOverride?.mode === 'car'
                  ? '計程車'
                  : segBase.modeLabel
          }
        : null
      const segPassId = day.segmentPasses?.[idx]
      const segPass = segPassId
        ? cityPasses.value.find((p) => p.id === segPassId)
        : undefined
      return {
        place,
        time: timeline[idx],
        badge: getMealBadge(place, day.stopMealOverrides?.[idx]),
        seg,
        segPass,
        ticket: day.tickets?.[idx]
      }
    })

    return {
      dayNumber: day.dayNumber,
      title: day.title,
      dateLabel: dateInfo?.shortLabel || '',
      items
    }
  })
})

function handlePrintPdf() {
  trackEvent('export_pdf', {
    city: props.state.cityId,
    days_count: props.state.days.length,
    theme: selectedTheme.value
  })
  if (import.meta.client) {
    window.print()
  }
}

async function handleExportExcel() {
  if (exportingExcel.value) return
  exportingExcel.value = true
  exportError.value = ''
  try {
    await exportTripToExcel(props.state, props.cityLabel)
    trackEvent('export_excel', {
      city: props.state.cityId,
      days_count: props.state.days.length
    })
    exportedExcelDone.value = true
    setTimeout(() => {
      exportedExcelDone.value = false
    }, 3000)
  } catch {
    exportError.value = '匯出失敗，請重新整理頁面再試一次。'
  } finally {
    exportingExcel.value = false
  }
}

async function handleCopyLineText() {
  const lines: string[] = []
  lines.push(`【${props.state.title}】`)
  if (props.state.startDate) {
    lines.push(`出發日期：${props.state.startDate}（共 ${props.state.days.length} 天）`)
  }
  if (props.state.flight) {
    lines.push(
      `班機：去程 ${props.state.flight.outboundFlightNo || ''} ${props.state.flight.arrivalTime} 落地 / 回程 ${props.state.flight.returnFlightNo || ''} ${props.state.flight.departureTime} 起飛`
    )
  }
  if (allHotels.value.length > 0) {
    allHotels.value.forEach((h) => {
      lines.push(
        `住宿（D${h.checkInDay}–D${h.checkOutDay}）：${h.place.name}${h.note ? `（${h.note}）` : ''}`
      )
    })
  }
  if (props.state.carRental) {
    lines.push(
      `租車：${props.state.carRental.company || '自駕'} · ${props.state.carRental.pickupLocation}（${props.state.carRental.pickupTime}–${props.state.carRental.returnTime}）`
    )
  }
  if (usedPassesSummary.value.length > 0) {
    lines.push(
      `交通套票：${usedPassesSummary.value.map((p) => p.name.split('（')[0]).join('、')}`
    )
  }

  lines.push('')
  formattedDays.value.forEach((day) => {
    lines.push(`━━ Day ${day.dayNumber}${day.dateLabel ? ` · ${day.dateLabel}` : ''} ━━`)
    day.items.forEach((item) => {
      const tag = item.badge ? `[${item.badge}] ` : ''
      const timeRange = item.time
        ? `${item.time.arrivalTime}-${item.time.departTime}`
        : ''
      lines.push(`${timeRange} ${tag}${item.place.name}`)
      if (item.seg) {
        const passText = item.segPass
          ? `（套票：${item.segPass.name.split('（')[0]}）`
          : ''
        lines.push(`   ↓ ${item.seg.modeLabel} 約 ${formatDurationShortZh(item.seg.minutes)}${passText}`)
      }
    })
    lines.push('')
  })

  lines.push('— 由 走順路 SmoothWay 製作')

  if (import.meta.client && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      trackEvent('copy_line_text', {
        city: props.state.cityId,
        days_count: props.state.days.length,
        theme: selectedTheme.value
      })
      copiedText.value = true
      setTimeout(() => {
        copiedText.value = false
      }, 3000)
    } catch {
      // 忽略剪貼簿權限失敗
    }
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 bg-[#1C1917]/65 backdrop-blur-sm overflow-y-auto p-4 sm:p-8 print:static print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="精美行程表輸出預覽"
    >
      <!-- 頂部風格切換與輸出操作列（列印時自動隱藏） -->
      <div class="max-w-3xl mx-auto mb-4 bg-[#1C1917] text-[#FAF8F5] px-5 py-4 space-y-3 print:hidden">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#A8A29E] mr-1">
              風格
            </span>
            <button
              v-for="opt in themeOptions"
              :key="opt.id"
              type="button"
              class="inline-flex items-center gap-1.5 px-3 border transition-colors btn-h-sm"
              :class="
                selectedTheme === opt.id
                  ? 'border-white bg-white text-[#1C1917] font-semibold'
                  : 'border-white/20 text-[#D6D0C4] hover:border-white/60 hover:text-white'
              "
              @click="selectedTheme = opt.id"
            >
              <span
                class="inline-block w-2 h-2 rounded-full"
                :style="{ backgroundColor: opt.dotColor }"
              />
              <span>{{ opt.label }}</span>
            </button>
          </div>

          <button
            type="button"
            class="text-[#A8A29E] hover:text-white px-2 btn-h-sm"
            aria-label="關閉預覽"
            @click="emit('close')"
          >
            關閉 ×
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
          <p class="text-[11px] text-[#A8A29E]">
            即時切換手冊風格，支援另存 PDF、複製 LINE 文字或匯出含公式的 Excel 試算表
          </p>
          <p v-if="totalStops === 0" class="text-[11px] font-semibold text-[#F2A497]">
            這份行程還沒有站點，匯出會是空的。先回規劃器加站，或從「我的行程」切換到有站點的那份。
          </p>
          <p v-if="exportError" class="text-[11px] font-semibold text-[#F2A497]">{{ exportError }}</p>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="border border-white/30 hover:bg-white/10 font-medium px-3.5 transition-colors btn-h-sm"
              @click="handleCopyLineText"
            >
              {{ copiedText ? '✓ 已複製 LINE 文字版' : '複製 LINE 文字版' }}
            </button>
            <button
              type="button"
              class="bg-[#E82E6B] hover:bg-[#C92259] text-white font-semibold px-3.5 transition-colors disabled:opacity-60 btn-h-sm"
              :disabled="exportingExcel"
              @click="handleExportExcel"
            >
              {{
                exportingExcel
                  ? '產生 Excel 中...'
                  : exportedExcelDone
                    ? '✓ 已下載 Excel (.xlsx)'
                    : '下載 Excel (.xlsx)'
              }}
            </button>
            <button
              type="button"
              class="bg-[#1E4D40] hover:bg-[#163A30] text-[#FAF8F5] font-semibold px-4 transition-colors btn-h-sm"
              @click="handlePrintPdf"
            >
              列印 / 另存 PDF
            </button>
          </div>
        </div>
      </div>

      <!-- 日系繪本風專屬互動手冊（和紙白＋粗線框＋SVG插圖＋倒數＋待辦清單＋QR彈窗） -->
      <PictureBookSheet
        v-if="selectedTheme === 'picturebook'"
        :state="state"
        :city-label="cityLabel"
        :all-hotels="allHotels"
        :used-passes-summary="usedPassesSummary"
        :formatted-days="formattedDays"
      />

      <!-- 其他四種 A4 出版手冊風格本體 -->
      <div
        v-else
        id="trip-print-sheet"
        class="max-w-3xl mx-auto border p-8 sm:p-12 space-y-8 shadow-2xl transition-colors print:shadow-none print:border-none print:max-w-none print:p-6"
        :class="themeStyles.sheet"
      >
        <!-- 手冊封面表頭 -->
        <header class="pb-6 space-y-3" :class="themeStyles.headerBorder">
          <div
            class="flex items-baseline justify-between gap-4 font-mono-num text-[11px] uppercase tracking-[0.18em]"
            :class="themeStyles.kicker"
          >
            <span>
              {{ selectedTheme === 'boarding' ? `BOARDING PASS · ${cityLabel}` : `SMOOTHWAY TRAVEL DOSSIER · ${cityLabel}` }}
            </span>
            <span>{{ state.days.length }} DAYS</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold leading-tight" :class="themeStyles.titleFont">
            {{ state.title }}
          </h1>
          <p class="font-mono-num text-xs" :class="themeStyles.metaText">
            <span v-if="state.startDate">出發日期：{{ state.startDate }} · </span>
            <span>移動方式：{{ state.transportMode === 'car' ? '自駕 / 計程車' : '大眾運輸為主' }}</span>
          </p>
        </header>

        <!-- 行前重要資訊總覽 -->
        <section
          v-if="state.flight || allHotels.length > 0 || state.carRental || usedPassesSummary.length > 0"
          class="grid grid-cols-1 sm:grid-cols-2 gap-4 border p-5 text-xs"
          :class="themeStyles.summaryBox"
        >
          <div v-if="state.flight" class="space-y-1">
            <p class="font-mono-num text-[10px] uppercase tracking-wider opacity-70 font-semibold">
              FLIGHT · 航班資訊
            </p>
            <p class="font-mono-num font-semibold">
              去程 {{ state.flight.outboundFlightNo || '—' }} · {{ state.flight.arrivalTime }} 落地
            </p>
            <p class="font-mono-num opacity-80">
              回程 {{ state.flight.returnFlightNo || '—' }} · {{ state.flight.departureTime }} 起飛
            </p>
          </div>

          <div v-if="allHotels.length > 0" class="space-y-1">
            <p class="font-mono-num text-[10px] uppercase tracking-wider opacity-70 font-semibold">
              下榻住宿
            </p>
            <p v-for="h in allHotels" :key="`exp-h-${h.id}`">
              <span class="font-mono-num font-semibold" :class="themeStyles.kicker">D{{ h.checkInDay }}–D{{ h.checkOutDay }}</span>
              {{ h.place.name }}
              <span v-if="h.note" class="opacity-70">（{{ h.note }}）</span>
            </p>
          </div>

          <div v-if="state.carRental" class="space-y-1">
            <p class="font-mono-num text-[10px] uppercase tracking-wider opacity-70 font-semibold">
              租車資訊
            </p>
            <p class="font-medium">
              {{ state.carRental.company || '自駕租車' }} · {{ state.carRental.pickupLocation }}
            </p>
            <p class="font-mono-num opacity-80">
              取還車時間：{{ state.carRental.pickupTime }} – {{ state.carRental.returnTime }}
              <span v-if="state.carRental.note"> · {{ state.carRental.note }}</span>
            </p>
          </div>

          <div v-if="usedPassesSummary.length > 0" class="space-y-1">
            <p class="font-mono-num text-[10px] uppercase tracking-wider opacity-70 font-semibold">
              預計使用套票
            </p>
            <p class="font-medium" :class="themeStyles.kicker">
              {{ usedPassesSummary.map((p) => p.name).join('、') }}
            </p>
          </div>
        </section>

        <!-- 逐日詳細時間表 -->
        <section
          v-for="day in formattedDays"
          :key="`exp-day-${day.dayNumber}`"
          class="space-y-4 break-inside-avoid"
        >
          <div class="flex items-baseline justify-between pb-2" :class="themeStyles.dayHeaderBorder">
            <h2 class="text-lg font-bold" :class="themeStyles.dayTitle">
              DAY {{ String(day.dayNumber).padStart(2, '0') }}
              <span v-if="day.dateLabel" class="font-mono-num text-xs font-normal opacity-75 ml-2">
                {{ day.dateLabel }}
              </span>
            </h2>
            <span class="font-mono-num text-[11px] opacity-60">
              共 {{ day.items.length }} 站
            </span>
          </div>

          <ol class="space-y-3">
            <li
              v-for="(item, idx) in day.items"
              :key="`exp-stop-${day.dayNumber}-${idx}`"
              class="space-y-1.5"
            >
              <div class="grid grid-cols-12 gap-3 items-baseline text-xs">
                <div class="col-span-3 sm:col-span-2 font-mono-num font-semibold" :class="themeStyles.timeText">
                  {{ item.time?.arrivalTime }} – {{ item.time?.departTime }}
                </div>
                <div class="col-span-9 sm:col-span-10 space-y-0.5">
                  <div class="flex items-baseline gap-2 flex-wrap">
                    <span
                      v-if="item.badge"
                      class="font-mono-num text-[10px] px-1.5 py-0.5 font-semibold"
                      :class="
                        item.badge === '住宿' || item.badge === '機場'
                          ? themeStyles.badgePrimary
                          : themeStyles.badgeMeal
                      "
                    >
                      {{ item.badge }}
                    </span>
                    <span class="text-sm font-bold" :class="themeStyles.placeTitle">
                      {{ item.place.name }}
                    </span>
                    <span class="font-mono-num text-[10px] opacity-60">
                      ({{ formatDurationShortZh(item.time?.stayMinutes || item.place.stayMinutes) }})
                    </span>
                  </div>
                  <p class="text-[11px] leading-relaxed" :class="themeStyles.placeDesc">
                    {{ item.place.summary }}
                    <span v-if="formatOpenHoursLabel(item.place.openHours)" class="opacity-75">
                      · {{ formatOpenHoursLabel(item.place.openHours) }}
                    </span>
                  </p>
                </div>
              </div>

              <!-- 移動段 -->
              <div v-if="item.seg" class="grid grid-cols-12 gap-3 text-[11px]">
                <div class="col-span-3 sm:col-span-2" />
                <div
                  class="col-span-9 sm:col-span-10 pl-3 border-l py-0.5 font-mono-num"
                  :class="themeStyles.segmentLine"
                >
                  ↓ {{ item.seg.modeLabel }} 約 {{ formatDurationZh(item.seg.minutes) }}（{{ item.seg.distanceKm.toFixed(1) }} 公里）
                  <span v-if="item.segPass" class="font-semibold ml-1" :class="themeStyles.passHighlight">
                    · 使用套票：{{ item.segPass.name.split('（')[0] }}
                  </span>
                </div>
              </div>
            </li>
          </ol>
        </section>

        <!-- 手冊頁尾 -->
        <footer
          class="pt-6 border-t flex items-center justify-between font-mono-num text-[10px]"
          :class="themeStyles.footerBorder"
        >
          <span>GENERATED BY 走順路排程 SMOOTHWAY</span>
          <span>HAVE A SMOOTH JOURNEY</span>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
