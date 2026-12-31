<script setup lang="ts">
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'
import AppIcon from '~/components/ui/AppIcon.vue'
import { segmentDurationText } from '~/utils/segmentDisplay'
import { decodePlannerSharePayload, formatDurationShortZh, formatDurationZh } from '~/utils/routeMath'
import { buildTripExportModel } from '~/utils/tripExportModel'
import { carRentalTimesText } from '~/utils/carRentalText'
import type { PlannerState } from '~/types/travel'

definePageMeta({
  layout: false
})

const route = useRoute()
const router = useRouter()
const { trackEvent } = useAnalytics()

const tripId = computed(() => String(route.params.id || 'new'))
const state = ref<PlannerState | null>(null)
const loading = ref(true)
const loadError = ref('')

const model = computed(() => (state.value ? buildTripExportModel(state.value) : null))
// 只排當地（一日遊、Pass 路線）沒住宿就不放「尚未填寫住宿」；總覽全空時整塊不顯示
const showHotelInfo = computed(() => Boolean(model.value && (model.value.hasRealHotel || !model.value.isLocal)))
const hasOverview = computed(() => {
  const m = model.value
  if (!m) return false
  const hasFlight = Boolean(m.flight && (m.flight.arrivalTime || m.flight.departureTime))
  return hasFlight || showHotelInfo.value || Boolean(m.carRental) || m.usedPasses.length > 0
})

useHead(() => ({
  title: model.value ? `${model.value.title}｜列印版 — 直直走 SmoothWay` : '行程列印版 — 直直走 SmoothWay'
}))

async function loadTripForPrint() {
  const printLoadStartedAt = Date.now()
  loading.value = true
  loadError.value = ''

  // 1. 優先讀取由規劃器或手冊剛寫入的列印快照（確保未存雲端的最新編輯也能直接列印）
  try {
    const snap = sessionStorage.getItem(`tripfly_print_snapshot_${tripId.value}`)
    if (snap) {
      const parsed = JSON.parse(snap) as PlannerState
      if (parsed && Array.isArray(parsed.days)) {
        state.value = parsed
      }
    }
  } catch {
    // 忽略 sessionStorage 存取錯誤
  }

  // 2. 嘗試網址 ?data= 快照
  if (!state.value) {
    const encoded = typeof route.query.data === 'string' ? route.query.data : ''
    if (encoded) {
      const decoded = decodePlannerSharePayload(encoded, tripId.value)
      if (decoded) state.value = decoded
    }
  }

  // 3. 嘗試讀取雲端行程
  if (!state.value && tripId.value !== 'new') {
    try {
      // API 回 { plan }；舊程式讀 state 永遠讀不到，換瀏覽器開列印頁就空白
      const res = await $fetch<{ plan?: PlannerState; state?: PlannerState }>(`/api/trips/${encodeURIComponent(tripId.value)}`)
      const cloud = res?.plan || res?.state
      if (cloud && Array.isArray(cloud.days)) {
        state.value = cloud
      }
    } catch {
      // 略過，退回本機草稿
    }
  }

  // 4. 回退本機 localStorage 草稿
  if (!state.value) {
    try {
      const saved = localStorage.getItem(`tripfly_planner_v2_${tripId.value}`)
      if (saved) {
        const parsed = JSON.parse(saved) as PlannerState
        if (parsed && Array.isArray(parsed.days)) {
          state.value = parsed
        }
      }
    } catch {
      // 忽略解析錯誤
    }
  }

  if (!state.value) {
    loadError.value = '找不到這份行程資料，請回到規劃器或出門手冊再試一次。'
  }
  const remain = 1000 - (Date.now() - printLoadStartedAt)
  if (remain > 0) {
    await new Promise((resolve) => setTimeout(resolve, remain))
  }
  loading.value = false
}

function handlePrint() {
  if (model.value) {
    trackEvent('export_pdf', {
      city: model.value.cityId,
      days_count: model.value.daysCount,
      theme: 'a4_clean'
    })
  }
  if (import.meta.client) {
    window.print()
  }
}

function handleBack() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
  } else {
    router.push(`/trip/${tripId.value}`)
  }
}

onMounted(async () => {
  trackEvent('handbook_view', { source: 'print' })
  await loadTripForPrint()
  if (route.query.auto === '1' && state.value) {
    await nextTick()
    setTimeout(() => {
      window.print()
    }, 250)
  }
})
</script>

<template>
  <div class="print-page min-h-screen bg-[#F5F5F4] text-[#171717] print:bg-white">
    <LoadingSpinner v-if="loading" overlay size="lg" label="正在準備列印版行程…" />

    <div
      v-else-if="loadError || !model"
      class="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4"
    >
      <p class="text-base font-semibold text-[#171717]">{{ loadError }}</p>
      <button
        type="button"
        class="rounded-full bg-[#171717] text-white px-5 py-2.5 text-sm font-medium"
        @click="handleBack"
      >
        返回上一頁
      </button>
    </div>

    <template v-else>
      <!-- 頂部操作列（列印時自動隱藏） -->
      <div class="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E5E5E5] print:hidden">
        <div class="max-w-[210mm] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D4] px-3.5 h-[38px] text-sm font-medium text-[#262626] hover:bg-[#F5F5F5]"
            @click="handleBack"
          >
            ← 返回
          </button>
          <div class="flex items-center gap-2">
            <span class="hidden sm:inline text-xs text-[#525252]">
              A4 白底省墨版・可印紙本或另存 PDF
            </span>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full bg-[#171717] text-white px-5 h-[40px] text-sm font-semibold hover:bg-[#333333]"
              @click="handlePrint"
            >
              列印 / 另存 PDF
            </button>
          </div>
        </div>
      </div>

      <!-- A4 白底省墨列印本體 -->
      <main class="print-sheet max-w-[210mm] mx-auto my-6 bg-white border border-[#E5E5E5] p-6 sm:p-10 space-y-6 print:my-0 print:border-0 print:p-0 print:max-w-none">
        <!-- 封面表頭 -->
        <header class="border-b-2 border-[#171717] pb-4 space-y-2">
          <div class="flex items-baseline justify-between gap-4 text-xs text-[#525252]">
            <span>{{ model.cityLabel }}・行程表</span>
            <span class="font-mono-num">共 {{ model.daysCount }} 天・{{ model.totalStops }} 站</span>
          </div>
          <h1 class="text-2xl font-bold leading-snug text-[#171717] break-words">
            {{ model.title }}
          </h1>
          <p class="text-xs text-[#404040] flex flex-wrap gap-x-4 gap-y-1">
            <span v-if="model.startDate">出發日期：{{ model.startDate }}</span>
            <span>主要交通：{{ model.transportModeLabel }}</span>
          </p>
        </header>

        <!-- 行前重點總覽 -->
        <section
          v-if="hasOverview"
          class="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-[#D4D4D4] p-4 text-xs print:grid-cols-2"
        >
          <div v-if="model.flight && (model.flight.arrivalTime || model.flight.departureTime)" class="space-y-1">
            <p class="font-semibold text-[#171717]">航班資訊</p>
            <p v-if="model.flight.arrivalTime" class="text-[#404040]">
              去程 {{ model.flight.outboundFlightNo || '未填班號' }}・{{ model.flight.arrivalTime }} 落地
            </p>
            <p v-if="model.flight.departureTime" class="text-[#404040]">
              回程 {{ model.flight.returnFlightNo || '未填班號' }}・{{ model.flight.departureTime }} 起飛
            </p>
          </div>

          <div v-if="showHotelInfo" class="space-y-1">
            <p class="font-semibold text-[#171717]">住宿資訊</p>
            <template v-if="model.hasRealHotel">
              <p v-for="h in model.hotels" :key="`print-hotel-${h.id}`" class="text-[#404040] break-words">
                <span class="font-mono-num font-semibold text-[#171717]">D{{ h.checkInDay }}–D{{ h.checkOutDay }}</span>
                {{ h.place.name }}
                <span v-if="h.note">（{{ h.note }}）</span>
              </p>
            </template>
            <p v-else class="text-[#525252]">尚未填寫住宿</p>
          </div>

          <div v-if="model.carRental" class="space-y-1">
            <p class="font-semibold text-[#171717]">租車資訊</p>
            <p class="text-[#404040]">
              {{ model.carRental.company || '自駕租車' }}・{{ model.carRental.pickupLocation }}
            </p>
            <p class="text-[#525252]">
              {{ carRentalTimesText(model.carRental) }}
              <span v-if="model.carRental.note">・{{ model.carRental.note }}</span>
            </p>
          </div>

          <div v-if="model.usedPasses.length > 0" class="space-y-1">
            <p class="font-semibold text-[#171717]">預計使用套票</p>
            <p class="text-[#404040]">
              {{ model.usedPasses.map((p) => p.name).join('、') }}
            </p>
          </div>
        </section>

        <!-- 逐日行程 -->
        <section
          v-for="day in model.days"
          :key="`print-day-${day.dayNumber}`"
          class="print-day space-y-3"
        >
          <div class="flex items-baseline justify-between border-b border-[#171717] pb-1.5 print-keep-with-next">
            <h2 class="text-base font-bold text-[#171717]">
              第 {{ day.dayNumber }} 天
              <span v-if="day.dateLabel" class="font-mono-num text-xs font-normal text-[#525252] ml-2">
                {{ day.dateLabel }}
              </span>
            </h2>
            <span class="font-mono-num text-mini text-[#525252]">
              共 {{ day.exportStops.length }} 站
            </span>
          </div>

          <p v-if="day.meetupText" class="text-sm font-semibold text-[#171717]"><AppIcon name="pin" :size="14" /> {{ day.meetupText }}</p>
          <p v-if="day.exportStops.length === 0" class="text-xs text-[#737373] py-2">
            這天尚未安排站點
          </p>

          <ol v-else class="space-y-2.5">
            <li
              v-for="(stop, idx) in day.exportStops"
              :key="`print-stop-${day.dayNumber}-${idx}`"
              class="print-stop space-y-1"
            >
              <div class="grid grid-cols-12 gap-2 items-baseline text-xs">
                <div class="col-span-3 sm:col-span-2 font-mono-num font-semibold text-[#171717] whitespace-nowrap">
                  {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
                </div>
                <div class="col-span-9 sm:col-span-10 space-y-0.5 min-w-0">
                  <div class="flex items-baseline gap-1.5 flex-wrap">
                    <span
                      v-if="stop.badge"
                      class="inline-block border border-[#525252] px-1.5 py-0.5 text-mini font-semibold text-[#171717] leading-none"
                    >
                      {{ stop.badge }}
                    </span>
                    <span class="text-sm font-bold text-[#171717] break-words">
                      {{ stop.displayName }}
                    </span>
                    <span class="font-mono-num text-mini text-[#525252]">
                      ({{ formatDurationShortZh(stop.stayMinutes) }})
                    </span>
                  </div>

                  <p v-if="stop.localLabel" class="text-xs font-medium text-[#262626] break-words">
                    {{ stop.localLabel }}
                  </p>

                  <p v-if="stop.note" class="text-xs font-medium text-[#171717] bg-[#F5F5F5] px-2 py-1 break-words print:bg-transparent">
                    備註：{{ stop.note }}
                  </p>

                  <p
                    v-if="stop.place.summary || stop.openHoursLabel"
                    class="text-mini leading-relaxed text-[#525252] break-words"
                  >
                    {{ stop.place.summary }}
                    <span v-if="stop.openHoursLabel">
                      <template v-if="stop.place.summary">・</template>{{ stop.openHoursLabel }}
                    </span>
                  </p>
                </div>
              </div>

              <!-- 站間交通段 -->
              <div v-if="stop.segmentToNext" class="grid grid-cols-12 gap-2 text-mini text-[#404040]">
                <div class="col-span-3 sm:col-span-2" />
                <div class="col-span-9 sm:col-span-10 pl-3 border-l border-[#A3A3A3] py-0.5">
                  ↓ {{ segmentDurationText(stop.segmentToNext, formatDurationZh) }}<template v-if="!stop.segmentToNext.unlocated">（{{ stop.segmentToNext.distanceKm.toFixed(1) }} 公里）</template>
                  <span v-if="stop.segmentToNext.fareText">・{{ stop.segmentToNext.fareText }}</span>
                  <span v-if="stop.segmentPass" class="font-semibold text-[#171717]">
                    ・套票：{{ stop.segmentPass.name.split('（')[0] }}
                  </span>
                </div>
              </div>
            </li>
          </ol>

          <p v-if="day.nightHotel" class="text-xs text-[#404040] pt-1">
            今晚住這裡：{{ day.nightHotel.place.name }}
            <span v-if="day.nightHotel.note">（{{ day.nightHotel.note }}）</span>
          </p>
        </section>

        <footer class="pt-4 border-t border-[#D4D4D4] flex items-center justify-between text-mini text-[#737373]">
          <span>由直直走 SmoothWay 整理</span>
          <span>時間與交通為估算參考，請依現場路況調整</span>
        </footer>
      </main>
    </template>
  </div>
</template>

<style scoped>
@page {
  size: A4;
  margin: 12mm;
}

.print-stop {
  break-inside: avoid;
  page-break-inside: avoid;
}

.print-keep-with-next {
  break-after: avoid;
  page-break-after: avoid;
}
</style>
