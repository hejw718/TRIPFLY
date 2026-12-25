<script setup lang="ts">
// 首頁個人化帶（client-only，首頁用 defineAsyncComponent 載入，不進 SSR bundle）。
// 卡片語言規則：白卡＝現在要處理（出發前待辦／進行中），米色＝已結束的回憶收尾，
// 深色只給探索區（站點池／懶人包）。不畫假進度條、不報站數這種產品數字。
import { computed } from 'vue'
import { listMyTrips } from '~/utils/myTrips'
import { tripReadinessIssues, type ReadinessIssue } from '~/utils/tripReadiness'
import { computeDayTimeline } from '~/utils/routeMath'
import { getPlaceById } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import type { Place, PlannerState } from '~/types/travel'

const trips = listMyTrips()
const today = new Date()
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

type Phase = 'before' | 'during' | 'after'
const trip = computed(() => {
  // 進行中優先，其次最近的未來，再來最近結束的
  const during = trips.find((t) => t.startDate && t.endDate && t.startDate <= todayStr && todayStr <= t.endDate)
  if (during) return { t: during, phase: 'during' as Phase }
  const future = trips.filter((t) => t.startDate && t.startDate > todayStr)
    .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))[0]
  if (future) return { t: future, phase: 'before' as Phase }
  const past = trips.filter((t) => t.endDate && t.endDate < todayStr)
    .sort((a, b) => String(b.endDate).localeCompare(String(a.endDate)))[0]
  if (past) return { t: past, phase: 'after' as Phase }
  return trips[0] ? { t: trips[0], phase: 'before' as Phase } : null
})

const daysUntil = computed(() => {
  const s = trip.value?.t.startDate
  if (!s) return null
  return Math.round((new Date(`${s}T00:00:00`).getTime() - new Date(`${todayStr}T00:00:00`).getTime()) / 86400000)
})
const dayNumberToday = computed(() => {
  const s = trip.value?.t.startDate
  if (!s) return 1
  return Math.max(1, Math.round((new Date(`${todayStr}T00:00:00`).getTime() - new Date(`${s}T00:00:00`).getTime()) / 86400000) + 1)
})

const issues = computed<ReadinessIssue[]>(() => {
  if (!trip.value || trip.value.phase !== 'before') return []
  try {
    const raw = localStorage.getItem(`tripfly_planner_v2_${trip.value.t.id}`)
    if (!raw) return []
    const state = JSON.parse(raw) as PlannerState
    const resolve = (id: string): Place | undefined =>
      state.customPlaces?.find((p) => p.id === id) || getPlaceById(id) ||
      getRecommendedPoolPlaces().find((p) => p.id === id)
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
  <section v-if="trip" class="mx-auto max-w-5xl px-5 pt-5 sm:px-8">
    <div
      class="rounded-[20px] border p-5"
      :class="trip.phase === 'after' ? 'border-[#E8DFC8] bg-[#FBF6E9]' : 'border-[#D7E1E8] bg-white'"
    >
      <template v-if="trip.phase === 'before'">
        <p class="text-mini font-medium text-[#4A6B5D]">
          {{ daysUntil === 0 ? '今天出發' : daysUntil === 1 ? '明天出發' : daysUntil ? `還有 ${daysUntil} 天` : '下一趟' }}
        </p>
        <h2 class="mt-1 text-card font-bold text-[#1E3240]">{{ trip.t.title }}</h2>
        <ul v-if="issues.length" class="mt-3 space-y-2">
          <li v-for="issue in issues" :key="issue.id" class="flex gap-2.5 text-desc text-[#33475B]">
            <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="issue.level === 'fix' ? 'bg-[#D98E4A]' : 'bg-[#B9C6CF]'" />
            <span><span class="font-medium text-[#1E3240]">{{ issue.title }}</span><span v-if="issue.detail" class="block text-mini text-[#566C7C]">{{ issue.detail }}</span></span>
          </li>
        </ul>
        <p v-else class="mt-2 text-desc text-[#566C7C]">都排好了，出發前再看一次手冊就好。</p>
        <NuxtLink :to="`/planner/${trip.t.id}?step=3`" class="mt-4 inline-flex h-10 items-center rounded-full bg-[#4A6B5D] px-5 text-label font-medium text-white">打開行程 →</NuxtLink>
      </template>

      <template v-else-if="trip.phase === 'during'">
        <p class="text-mini font-medium text-[#4A6B5D]">旅行中・第 {{ dayNumberToday }} 天</p>
        <h2 class="mt-1 text-card font-bold text-[#1E3240]">{{ trip.t.title }}</h2>
        <p class="mt-2 text-desc text-[#566C7C]">今天的站序和最晚出發時間，打開時間軸就看得到。</p>
        <NuxtLink :to="`/planner/${trip.t.id}?step=3&day=${dayNumberToday}`" class="mt-4 inline-flex h-10 items-center rounded-full bg-[#4A6B5D] px-5 text-label font-medium text-white">看今天的路線 →</NuxtLink>
      </template>

      <template v-else>
        <p class="text-mini font-medium text-[#8A6A1E]">旅程結束</p>
        <h2 class="mt-1 text-card font-bold text-[#1E3240]">{{ trip.t.title }}</h2>
        <p class="mt-2 text-desc text-[#566C7C]">手冊還在，帳還沒分完的話也在這裡收尾。</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <NuxtLink :to="`/planner/${trip.t.id}?step=4`" class="inline-flex h-10 items-center rounded-full bg-[#1E3240] px-5 text-label font-medium text-white">看手冊</NuxtLink>
          <NuxtLink to="/split" class="inline-flex h-10 items-center rounded-full border border-[#C9D6DF] px-5 text-label font-medium text-[#33475B]">分帳收尾</NuxtLink>
          <NuxtLink :to="`/planner/${trip.t.id}?step=4`" class="inline-flex h-10 items-center rounded-full border border-[#C9D6DF] px-5 text-label font-medium text-[#33475B]">公開分享</NuxtLink>
        </div>
      </template>
    </div>
  </section>
</template>
