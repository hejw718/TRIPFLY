<script setup lang="ts">
// 首頁個人化帶（client-only，首頁用 defineAsyncComponent 載入，不進 SSR bundle）。
// 卡片語言規則：白卡＝現在要處理（出發前待辦／進行中），米色＝已結束的回憶收尾，
// 深色只給探索區（站點池／懶人包）。不畫假進度條、不報站數這種產品數字。
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { listMyTrips } from '~/utils/myTrips'
import { tripReadinessIssues, type ReadinessIssue } from '~/utils/tripReadiness'
import { computeDayTimeline } from '~/utils/routeMath'
import { buildDayStops, readLockedStopIndices } from '~/utils/dayStops'
import { tripReadHeaders } from '~/utils/privateNotes'
import {
  addDaysToDateStr,
  evaluateJourneyProgressForDate,
  getDestinationNow,
  minutesToHhmm,
  resolveJourneyDateContext
} from '~/utils/scheduleDelay'
import { getPlaceById } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import type { CityId, Place, PlannerState } from '~/types/travel'

// 這個 app 就是給人在路上開著的，所以「今天」不能只在掛載時算一次：
// PWA 開著過午夜、或從背景切回來，天數都得重算。
const trips = ref(listMyTrips())
const now = ref(new Date())
function refresh() {
  now.value = new Date()
  trips.value = listMyTrips()
}
// 本機＋帳號合併（導覽徽章與行程切換器本來就這樣，只有這條帶子之前漏了）
const { accountTrips } = useAuth()
type BandTrip = {
  id: string
  title: string
  cityId: string
  startDate?: string
  endDate?: string
  accountOnly?: boolean
  editKey?: string
}
const allTrips = computed<BandTrip[]>(() => {
  const local: BandTrip[] = trips.value.map((t) => ({
    id: t.id, title: t.title, cityId: String(t.cityId || ''), startDate: t.startDate, endDate: t.endDate
  }))
  const seen = new Set(local.map((t) => t.id))
  const remote: BandTrip[] = (accountTrips.value || [])
    .filter((a) => a.id && a.startDate && !seen.has(a.id))
    .map((a) => ({
      id: a.id,
      title: a.title,
      cityId: String(a.cityId || ''),
      startDate: a.startDate,
      endDate: addDaysToDateStr(a.startDate as string, Math.max(1, a.daysCount || 1) - 1) || undefined,
      accountOnly: true,
      editKey: a.editKey
    }))
  return [...local, ...remote]
})
function onVisible() {
  if (!document.hidden) refresh()
}
onMounted(() => document.addEventListener('visibilitychange', onVisible))
onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))
onActivated(refresh)

const deviceToday = computed(() => {
  const d = now.value
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

type Phase = 'before' | 'during' | 'after'

// 先用裝置日期挑出「是哪一份行程」。這一步只是選擇，差一天不會挑到別份。
const candidate = computed(() => {
  const list = allTrips.value
  const d = deviceToday.value
  const during = list.find((t) => t.startDate && t.endDate && t.startDate <= d && d <= t.endDate)
  if (during) return during
  const future = list.filter((t) => t.startDate && t.startDate > d)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))[0]
  if (future) return future
  const past = list.filter((t) => t.endDate && t.endDate < d)
    .sort((a, b) => String(b.endDate).localeCompare(String(a.endDate)))[0]
  return past || list[0] || null
})

/** 帳號行程這台沒草稿、還沒結束：抓一次雲端那份並快取，之後待辦與下一站都算得出來 */
const fetchedPlans = ref<Record<string, PlannerState>>({})
const fetching = new Set<string>()
watch(
  () => candidate.value,
  (c) => {
    if (!import.meta.client || !c?.accountOnly || !c.startDate) return
    if (c.endDate && c.endDate < deviceToday.value) return
    if (fetching.has(c.id) || fetchedPlans.value[c.id]) return
    fetching.add(c.id)
    $fetch<{ plan: PlannerState }>(`/api/trips/${encodeURIComponent(c.id)}`, {
      headers: tripReadHeaders(c.editKey)
    })
      .then((res) => {
        if (!res?.plan) return
        fetchedPlans.value = { ...fetchedPlans.value, [c.id]: res.plan }
        try {
          localStorage.setItem(`tripfly_planner_v2_${c.id}`, JSON.stringify(res.plan))
        } catch { /* 存不下就算了，這次仍算得出來 */ }
      })
      .catch(() => { /* 抓不到維持原本文案 */ })
  },
  { immediate: true }
)

const localState = computed<PlannerState | null>(() => {
  const id = candidate.value?.id
  if (!id) return null
  try {
    const raw = localStorage.getItem(`tripfly_planner_v2_${id}`)
    if (raw) return JSON.parse(raw) as PlannerState
  } catch { /* 壞草稿當沒有 */ }
  return fetchedPlans.value[id] || null
})

/**
 * 真正顯示給人看的「今天」用目的地時區算（跟規劃器、出門手冊同一基準），
 * 不然首頁說第 3 天、點進去規劃器說第 4 天。
 */
const destNow = computed(() => {
  const cityId = candidate.value?.cityId
  if (!cityId) return null
  try {
    return getDestinationNow(cityId as CityId, now.value, localState.value?.customDestination)
  } catch {
    return null
  }
})
const todayStr = computed(() => destNow.value?.dateStr || deviceToday.value)

// 階段也用目的地日期重算，不然最後一天的午夜前後會提早跳成「旅程結束」
const trip = computed(() => {
  const t = candidate.value
  if (!t) return null
  const d = todayStr.value
  if (t.startDate && t.endDate && t.startDate <= d && d <= t.endDate) return { t, phase: 'during' as Phase }
  if (t.endDate && t.endDate < d) return { t, phase: 'after' as Phase }
  return { t, phase: 'before' as Phase }
})

// 首屏下方雙卡：左＝出發前／旅行中那份，右＝最近一趟已結束的（收尾：手冊、分帳）。
// 主卡本身就是已結束的話只放一張，不重複。
const pastTrip = computed<BandTrip | null>(() => {
  const main = trip.value
  if (!main || main.phase === 'after') return null
  const d = deviceToday.value
  return allTrips.value
    .filter((t) => t.id !== main.t.id && t.endDate && t.endDate < d)
    .sort((a, b) => String(b.endDate).localeCompare(String(a.endDate)))[0] || null
})
const cards = computed(() => {
  if (!trip.value) return []
  return pastTrip.value ? [trip.value, { t: pastTrip.value, phase: 'after' as Phase }] : [trip.value]
})

const daysUntil = computed(() => {
  const s = trip.value?.t.startDate
  if (!s) return null
  return Math.round((new Date(`${s}T00:00:00`).getTime() - new Date(`${todayStr.value}T00:00:00`).getTime()) / 86400000)
})
const dayNumberToday = computed(() => {
  const s = trip.value?.t.startDate
  if (!s) return 1
  return Math.max(1, Math.round((new Date(`${todayStr.value}T00:00:00`).getTime() - new Date(`${s}T00:00:00`).getTime()) / 86400000) + 1)
})

function resolverFor(state: PlannerState) {
  return (id: string): Place | undefined =>
    state.customPlaces?.find((p) => p.id === id) ||
    getPlaceById(id) ||
    getRecommendedPoolPlaces().find((p) => p.id === id)
}

/** 旅程進行中的「下一站／最晚幾點出發」，跟規劃器同一條鏈（含鎖定） */
const liveProgress = computed(() => {
  if (trip.value?.phase !== 'during') return null
  const state = localState.value
  const mins = destNow.value?.minutes
  if (!state || typeof mins !== 'number') return null
  const dayNumber = dayNumberToday.value
  const day = state.days?.find((d) => d.dayNumber === dayNumber)
  if (!day?.placeIds?.length) return null
  const resolve = resolverFor(state)
  const places = day.placeIds.map(resolve).filter((p): p is Place => Boolean(p))
  if (!places.length) return null
  const { stops } = buildDayStops({
    places,
    dayNumber,
    transportMode: day.transportMode || state.transportMode,
    flight: state.flight,
    stayOverrides: day.stayOverrides,
    startTime: day.startTime,
    stopStartOverrides: day.stopStartOverrides,
    segmentOverrides: day.segmentOverrides,
    lockedStopIndices: readLockedStopIndices(state.id, dayNumber)
  })
  if (!stops.length) return null
  return evaluateJourneyProgressForDate(
    stops,
    mins,
    resolveJourneyDateContext({
      startDate: trip.value.t.startDate,
      dayNumber,
      totalDays: state.days?.length || 1,
      todayDateStr: todayStr.value
    }),
    false
  )
})

const issues = computed<ReadinessIssue[]>(() => {
  if (!trip.value || trip.value.phase !== 'before') return []
  try {
    const state = localState.value
    if (!state) return []
    const resolve = resolverFor(state)
    return tripReadinessIssues({
      days: (state.days || []).map((day) => {
        const places = day.placeIds.map(resolve).filter((p): p is Place => Boolean(p))
        return {
          places,
          timeline: computeDayTimeline(places, day.dayNumber, day.transportMode || state.transportMode,
            state.flight, day.stayOverrides, day.startTime, day.stopStartOverrides, day.segmentOverrides),
        }
      }),
      hotels: state.hotels || (state.hotel ? [{ place: state.hotel }] as never : []),
      flight: state.flight,
      localRoute: state.tripKind === 'local',
    }).slice(0, 4)
  } catch {
    return []
  }
})
</script>

<template>
  <section v-if="cards.length" class="mx-auto max-w-6xl px-5 pt-9 sm:px-8" data-testid="home-trip-band">
    <div class="mb-4 flex items-baseline gap-4">
      <h2 class="text-page font-black text-[#3D2C24]">我的旅遊計畫</h2>
      <NuxtLink to="/my-trips" class="ml-auto shrink-0 text-label font-bold text-[#2E5244] underline-offset-4 hover:underline">查看全部 →</NuxtLink>
    </div>
    <div class="grid gap-4" :class="cards.length > 1 ? 'md:grid-cols-2' : ''">
      <div
        v-for="c in cards"
        :key="c.t.id"
        class="doodle-card p-5"
        :class="c.phase === 'after' ? '!bg-[#F6F1E7]' : ''"
      >
        <template v-if="c.phase === 'before'">
          <p class="inline-block rounded-full border-[1.5px] border-[#3D2C24] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
            {{ daysUntil === 0 ? '今天出發' : daysUntil === 1 ? '明天出發' : daysUntil ? `還有 ${daysUntil} 天` : '下一趟' }}
          </p>
          <h2 class="itinerary-card-title mt-2">{{ c.t.title }}</h2>
          <ul v-if="issues.length" class="mt-3 space-y-2">
            <li v-for="issue in issues" :key="issue.id" class="flex gap-2.5 text-desc text-[#3D2C24]">
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="issue.level === 'fix' ? 'bg-[#E26D5C]' : 'bg-[#D9CFC0]'" />
              <span><span class="font-medium">{{ issue.title }}</span><span v-if="issue.detail" class="block text-mini text-[#736862]">{{ issue.detail }}</span></span>
            </li>
          </ul>
          <p v-else class="mt-2 text-desc text-[#736862]">都排好了，出發前再看一次手冊就好。</p>
          <NuxtLink :to="`/planner/${c.t.id}?step=3`" class="btn-ink doodle-press mt-4 h-10 px-5 text-label">打開行程 →</NuxtLink>
        </template>

        <template v-else-if="c.phase === 'during'">
          <p class="inline-block rounded-full border-[1.5px] border-[#3D2C24] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">旅行中・第 {{ dayNumberToday }} 天</p>
          <h2 class="itinerary-card-title mt-2">{{ c.t.title }}</h2>
          <template v-if="liveProgress && liveProgress.nextStop">
            <p class="mt-2 text-desc text-[#736862]">
              {{ liveProgress.status === 'in_transit' ? '正在前往' : '現在在' }}
              <span class="font-medium text-[#3D2C24]">{{ liveProgress.currentStop?.place.name }}</span>
            </p>
            <p class="mt-2 text-card font-bold text-[#3D2C24]">
              下一站　{{ liveProgress.nextStop.place.name }}
            </p>
            <p v-if="liveProgress.latestDepartMin !== null" class="mt-1 flex flex-wrap items-baseline gap-x-2 text-desc text-[#736862]">
              <span>最晚 <span class="font-mono-num font-bold text-[#3D2C24]">{{ minutesToHhmm(liveProgress.latestDepartMin) }}</span> 出發</span>
              <span
                v-if="liveProgress.minutesUntilLatestDepart !== null"
                class="font-mono-num rounded-full border-[1.5px] border-[#3D2C24] px-2 py-0.5 text-mini font-semibold text-[#3D2C24]"
                :class="liveProgress.minutesUntilLatestDepart <= 10 ? 'bg-[#FBE1DC]' : 'bg-[#DCEFE0]'"
              >
                {{ liveProgress.minutesUntilLatestDepart >= 0 ? `還有 ${liveProgress.minutesUntilLatestDepart} 分` : `已經晚了 ${-liveProgress.minutesUntilLatestDepart} 分` }}
              </span>
            </p>
          </template>
          <p v-else-if="liveProgress && liveProgress.status === 'after_trip'" class="mt-2 text-desc text-[#736862]">今天的行程走完了。</p>
          <p v-else class="mt-2 text-desc text-[#736862]">今天的站序和最晚出發時間，打開時間軸就看得到。</p>
          <NuxtLink :to="`/planner/${c.t.id}?step=3&day=${dayNumberToday}`" class="btn-ink doodle-press mt-4 h-10 px-5 text-label">看今天的路線 →</NuxtLink>
        </template>

        <template v-else>
          <p class="inline-block rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">旅程結束</p>
          <h2 class="itinerary-card-title mt-2">{{ c.t.title }}</h2>
          <p class="mt-2 text-desc text-[#736862]">手冊還在，帳還沒分完的話也在這裡收尾。</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <NuxtLink :to="`/planner/${c.t.id}?step=4`" class="btn-ink doodle-press h-10 px-5 text-label">看手冊</NuxtLink>
            <NuxtLink to="/split" class="btn-line h-10 px-5 text-label">分帳收尾</NuxtLink>
            <NuxtLink :to="`/planner/${c.t.id}?step=4`" class="btn-line h-10 px-5 text-label">公開分享</NuxtLink>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
