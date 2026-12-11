<script setup lang="ts">
import { formatLastEdited, listMyTrips, refreshMyTripsFromCloud, type MyTripSummary } from '~/utils/myTrips'
import { getCityCover } from '~/utils/cityCover'

// 我的行程列表：這台裝置存過的全部行程（本機草稿＋雲端共編），最近編輯排最前
useSeoMeta({
  title: '我的行程',
  description: '你存過的全部行程都在這裡，一點就打開繼續排。'
})
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

const trips = ref<MyTripSummary[]>([])
const loaded = ref(false)
const searchQuery = ref('')
const copiedTripId = ref('')

onMounted(async () => {
  trips.value = listMyTrips()
  loaded.value = true
  // 雲端行程可能在別台裝置／共編被改過：向伺服器刷新站數與更新時間，
  // 不要只看這台裝置的舊副本（會出現站數少一站、尚無編輯紀錄）
  const refreshed = await refreshMyTripsFromCloud(trips.value)
  if (refreshed) trips.value = listMyTrips()
})

const filteredTrips = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return trips.value
  return trips.value.filter(
    (trip) =>
      trip.title.toLowerCase().includes(q) ||
      trip.destination.toLowerCase().includes(q)
  )
})

function dateRangeLabel(trip: MyTripSummary): string {
  if (!trip.startDate) return '日期未定'
  if (!trip.endDate || trip.endDate === trip.startDate) return trip.startDate
  return `${trip.startDate} ～ ${trip.endDate}`
}

async function copyCollabLink(trip: MyTripSummary) {
  if (!trip.editKey || !import.meta.client) return
  const url = `${window.location.origin}/planner/${trip.id}#key=${encodeURIComponent(trip.editKey)}`
  try {
    await navigator.clipboard.writeText(url)
    copiedTripId.value = trip.id
    setTimeout(() => {
      if (copiedTripId.value === trip.id) copiedTripId.value = ''
    }, 3000)
  } catch {
    // 忽略剪貼簿權限錯誤
  }
}
</script>

<template>
  <div class="max-w-5xl mx-auto px-5 sm:px-8 pt-8 pb-16">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-[#1E3240]">
          我的行程
          <span v-if="loaded" class="font-mono-num text-base text-[#7B91A1]">
            （{{ trips.length }} 份）
          </span>
        </h1>
        <p class="mt-1 text-sm text-[#5D7485]">
          你存過的全部行程都在這裡，最近編輯的排最前面，一點就打開繼續排。
        </p>
      </div>
      <NuxtLink
        to="/planner/new"
        class="btn btn-brand btn-pill shrink-0 min-h-[44px] inline-flex items-center text-sm font-medium"
      >
        ＋ 新增行程
      </NuxtLink>
    </div>

    <div v-if="loaded && trips.length > 0" class="mt-5">
      <label class="sr-only" for="my-trips-search">搜尋我的行程</label>
      <input
        id="my-trips-search"
        v-model="searchQuery"
        type="search"
        placeholder="搜尋行程名稱或目的地，例如：釜山、四國"
        class="w-full min-h-[44px] rounded-full border border-[#C9D6DF] bg-white px-5 py-2.5 text-sm text-[#1E3240] placeholder:text-[#8FA4B3] focus:border-[#1E3240] focus:outline-none"
      />
    </div>

    <!-- 空狀態 -->
    <div
      v-if="loaded && trips.length === 0"
      class="mt-8 paper-panel px-6 py-12 text-center space-y-3"
    >
      <p class="font-editorial text-lg font-bold text-[#1E3240]">
        還沒有存過的行程
      </p>
      <p class="text-sm text-[#5D7485]">
        從空白開始排，或到行程攻略複製一份現成的來改。
      </p>
      <div class="flex flex-wrap justify-center gap-2.5 pt-1">
        <NuxtLink
          to="/planner/new"
          class="btn btn-brand btn-pill min-h-[44px] inline-flex items-center text-sm font-medium"
        >
          ＋ 新增行程
        </NuxtLink>
        <NuxtLink
          to="/itinerary"
          class="inline-flex min-h-[44px] items-center rounded-full border border-[#1E3240] px-6 py-2.5 text-sm font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white"
        >
          看行程攻略 →
        </NuxtLink>
      </div>
    </div>

    <!-- 搜尋無結果 -->
    <p
      v-else-if="loaded && filteredTrips.length === 0"
      class="mt-8 text-center text-sm text-[#5D7485]"
    >
      找不到符合「{{ searchQuery }}」的行程，換個關鍵字試試。
    </p>

    <!-- 行程卡片 -->
    <div
      v-else
      class="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
    >
      <article
        v-for="trip in filteredTrips"
        :key="trip.id"
        class="paper-panel overflow-hidden flex flex-col"
      >
        <NuxtLink :to="`/planner/${trip.id}`" class="block">
          <img
            :src="getCityCover(trip.cityId)"
            :alt="`${trip.destination}行程封面`"
            class="h-32 w-full object-cover"
            loading="lazy"
          />
        </NuxtLink>
        <div class="flex flex-1 flex-col gap-2 p-4">
          <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              class="rounded-full bg-[#E6EEF3] px-2 py-0.5 font-medium text-[#3C5464]"
            >
              {{ trip.destination }}
            </span>
            <span
              class="rounded-full px-2 py-0.5 font-medium"
              :class="
                trip.isCloud
                  ? 'bg-[#E3ECE6] text-[#385347]'
                  : 'bg-[#F4F7F9] text-[#5D7485]'
              "
            >
              {{ trip.isCloud ? '☁ 可共編' : '只在這台裝置' }}
            </span>
          </div>

          <NuxtLink
            :to="`/planner/${trip.id}`"
            class="font-editorial text-base font-bold leading-snug text-[#1E3240] hover:text-[#4A6B5D]"
          >
            {{ trip.title }}
          </NuxtLink>

          <p class="font-mono-num text-xs text-[#5D7485]">
            {{ dateRangeLabel(trip) }} · {{ trip.daysCount }} 天 ·
            {{ trip.stopsCount }} 站
          </p>
          <p class="text-xs text-[#7B91A1]">
            {{ formatLastEdited(trip.updatedAt) }}
          </p>

          <!-- 卡片動作：開啟行程整排主按鈕，旅行手冊／複製共編連結等寬第二排，不孤行換行 -->
          <div class="mt-auto grid grid-cols-2 gap-2 pt-2">
            <NuxtLink
              :to="`/planner/${trip.id}`"
              class="col-span-2 inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-full bg-[#1E3240] px-4 text-sm font-medium text-white transition-colors hover:bg-[#4A6B5D] sm:h-[38px]"
            >
              開啟行程
            </NuxtLink>
            <NuxtLink
              :to="`/trip/${trip.id}`"
              class="inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-full border border-[#C9D6DF] bg-white px-3 text-sm font-medium text-[#3C5464] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] sm:h-[38px]"
              :class="trip.isCloud ? '' : 'col-span-2'"
            >
              旅行手冊
            </NuxtLink>
            <button
              v-if="trip.isCloud"
              type="button"
              class="inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-full border border-[#C9D6DF] bg-white px-3 text-sm font-medium text-[#3C5464] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] sm:h-[38px]"
              @click="copyCollabLink(trip)"
            >
              {{ copiedTripId === trip.id ? '共編連結已複製 ✓' : '複製共編連結' }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
