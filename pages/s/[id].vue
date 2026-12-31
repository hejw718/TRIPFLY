<script setup lang="ts">
// 限時複製分享唯讀預覽頁（/s/:id）：
// 不進攻略列表、不被搜尋引擎收錄（noindex, nofollow）；
// 訪客與登入者皆可預覽完整行程並一鍵「複製到我的行程」（重複按不產生兩份）。
import { computed, onMounted, ref } from 'vue'
import { getPlaceById } from '~/data/places'
import type { Place, PlannerState } from '~/types/travel'
import { cloneShareCopyToStorage } from '~/utils/shareCopyClone'
import { computeDayTimeline, formatDurationZh } from '~/utils/routeMath'

const route = useRoute()
const shareId = computed(() => String(route.params.id || '').trim())
const { trackEvent } = useAnalytics()
const { user: authUser, fetchMe } = useAuth()

useHead({
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

interface ShareCopyApiResponse {
  id: string
  createdAt: string
  expiresAt: string
  plan: PlannerState
}

const { data, error, pending } = await useFetch<ShareCopyApiResponse>(
  () => `/api/share-copy/${encodeURIComponent(shareId.value)}`,
  { key: () => `share-copy-${shareId.value}` }
)

const plan = computed(() => data.value?.plan || null)
const expired = computed(() => Boolean(error.value) || (!pending.value && !plan.value))

useSeoMeta({
  title: () => (plan.value?.title ? `${plan.value.title}（分享行程）` : '分享行程連結'),
  description: '直直走 SmoothWay 限時分享的順路行程預覽，點一下就能複製到自己的行程繼續編輯。'
})

const customPlaceMap = computed(() => {
  const map = new Map<string, Place>()
  for (const p of plan.value?.customPlaces || []) {
    if (p?.id) map.set(p.id, p)
  }
  if (plan.value?.hotel?.id) map.set(plan.value.hotel.id, plan.value.hotel)
  for (const h of plan.value?.hotels || []) {
    if (h?.place?.id) map.set(h.place.id, h.place)
  }
  return map
})

function resolvePlace(placeId: string): Place | null {
  return customPlaceMap.value.get(placeId) || getPlaceById(placeId) || null
}

const totalStops = computed(() =>
  (plan.value?.days || []).reduce((sum, d) => sum + (d.placeIds?.length || 0), 0)
)

const expiresLabel = computed(() => {
  const raw = data.value?.expiresAt
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
})

const dayViews = computed(() => {
  if (!plan.value) return []
  return plan.value.days.map((day) => {
    const places = (day.placeIds || [])
      .map((id) => resolvePlace(id))
      .filter((p): p is Place => Boolean(p))
    const timeline = computeDayTimeline(
      places,
      day.dayNumber,
      day.transportMode || plan.value!.transportMode || 'transit',
      plan.value!.flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides
    )
    return { day, places, timeline }
  })
})

const copying = ref(false)
async function handleCopyToMyTrips() {
  if (copying.value || !plan.value) return
  copying.value = true
  try {
    const result = cloneShareCopyToStorage(shareId.value, plan.value)
    trackEvent('share_copy_link_copy', {
      share_id: shareId.value,
      city: plan.value.cityId,
      days: plan.value.days.length,
      reused: result.reused,
      logged_in: Boolean(authUser.value)
    })

    // 若使用者已登入，同步把新副本登記進帳號行程清單
    if (authUser.value && !result.reused) {
      await $fetch('/api/auth/trips', {
        method: 'POST',
        body: {
          id: result.tripId,
          title: result.plan.title || '複製的行程',
          cityId: result.plan.cityId || 'busan',
          daysCount: result.plan.days.length,
          stopsCount: totalStops.value,
          startDate: result.plan.startDate,
          substantive: totalStops.value > 0,
          updatedAt: result.plan.updatedAt
        }
      }).catch(() => {})
    }

    await navigateTo(`/planner/${encodeURIComponent(result.tripId)}?step=3`)
  } finally {
    copying.value = false
  }
}

onMounted(() => {
  void fetchMe()
  if (plan.value) {
    trackEvent('share_copy_link_open', {
      share_id: shareId.value,
      city: plan.value.cityId,
      days: plan.value.days.length
    })
  }
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl px-5 py-8 sm:px-8 sm:py-10">
    <!-- 載入中 -->
    <div v-if="pending" class="doodle-card-sm p-8 text-center">
      <p class="text-desc text-[#736862]">正在讀取分享的行程…</p>
    </div>

    <!-- 已過期或不存在：不顯示任何行程內容 -->
    <section v-else-if="expired" class="doodle-card p-7 text-center sm:p-10">
      <p class="font-mono-num text-mini font-semibold tracking-[0.2em] text-[#736862]">
        LINK EXPIRED
      </p>
      <h1 class="mt-2 text-page font-bold text-[#3D2C24]">這份分享連結已過期</h1>
      <p class="mx-auto mt-2 max-w-md text-desc leading-relaxed text-[#736862]">
        限時複製連結超過保留期限後會自動失效，目前無法檢視內容。你也可以直接排一份自己的順路行程。
      </p>
      <div class="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
        <NuxtLink to="/" class="btn-ink doodle-press h-11 px-6 text-label">
          自己排一份順路行程 →
        </NuxtLink>
        <NuxtLink to="/pool" class="btn-line doodle-press h-11 px-5 text-label font-semibold">
          逛日韓景點餐廳清單
        </NuxtLink>
      </div>
    </section>

    <!-- 有效快照預覽 -->
    <template v-else-if="plan">
      <header class="doodle-card p-5 sm:p-6">
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
            唯讀分享預覽
          </span>
          <span v-if="expiresLabel" class="text-mini text-[#736862]">
            連結有效至 {{ expiresLabel }}
          </span>
        </div>
        <h1 class="mt-2 text-page font-bold text-[#3D2C24]">
          {{ plan.title || '分享的順路行程' }}
        </h1>
        <p class="mt-1 text-desc text-[#736862]">
          共 {{ plan.days.length }} 天・{{ totalStops }} 個站點。複製後會變成你自己的副本，隨意改動都不會影響原稿。
        </p>

        <div class="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="share-copy-clone-btn"
            class="btn-ink doodle-press h-11 px-6 text-label"
            :disabled="copying"
            @click="handleCopyToMyTrips"
          >
            {{ copying ? '正在複製到你的行程…' : '複製到我的行程 →' }}
          </button>
          <span class="text-mini text-[#736862]">
            {{ authUser ? '已登入，會自動存進你的帳號' : '免登入即可複製到這台裝置編輯' }}
          </span>
        </div>
      </header>

      <div class="mt-6 space-y-5">
        <section
          v-for="view in dayViews"
          :key="view.day.dayNumber"
          class="doodle-card-sm overflow-hidden"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-[#D9CFC0] bg-[#F6F1E7]/70 px-5 py-3.5">
            <h2 class="text-card font-bold text-[#3D2C24]">
              Day {{ view.day.dayNumber }}
              <span v-if="view.day.title" class="ml-1.5 font-semibold text-[#54473F]">{{ view.day.title }}</span>
            </h2>
            <span class="font-mono-num text-mini text-[#736862]">
              {{ view.places.length }} 站
            </span>
          </div>

          <ol v-if="view.places.length" class="divide-y divide-[#EDE6DA] px-5 py-2">
            <li
              v-for="(place, idx) in view.places"
              :key="`${view.day.dayNumber}-${idx}-${place.id}`"
              class="py-3"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      v-if="view.timeline[idx]"
                      class="font-mono-num text-mini font-semibold text-[#4A6B5D]"
                    >
                      {{ view.timeline[idx].arrivalTime }} – {{ view.timeline[idx].departTime }}
                    </span>
                    <span
                      v-if="view.day.stopMealOverrides?.[idx]"
                      class="rounded-full bg-[#F5E6C4] px-2 py-px text-mini font-semibold text-[#3D2C24]"
                    >
                      {{
                        view.day.stopMealOverrides[idx] === 'breakfast'
                          ? '早餐'
                          : view.day.stopMealOverrides[idx] === 'lunch'
                            ? '午餐'
                            : '晚餐'
                      }}
                    </span>
                  </div>
                  <p class="mt-0.5 text-body font-bold text-[#3D2C24]">{{ place.name }}</p>
                  <p v-if="place.summary" class="mt-0.5 text-desc text-[#54473F]">{{ place.summary }}</p>
                  <p v-if="view.day.stopNotes?.[idx]" class="mt-1 rounded-xl bg-[#FAF8F3] px-3 py-1.5 text-mini text-[#736862]">
                    {{ view.day.stopNotes[idx] }}
                  </p>
                </div>
                <span
                  v-if="view.timeline[idx]?.stayMinutes"
                  class="shrink-0 font-mono-num text-mini text-[#736862]"
                >
                  待 {{ formatDurationZh(view.timeline[idx].stayMinutes) }}
                </span>
              </div>
              <p
                v-if="idx < view.places.length - 1 && view.timeline[idx + 1]?.travelMinutesFromPrev"
                class="mt-2 font-mono-num text-mini text-[#736862]"
              >
                ↓ 移動約 {{ formatDurationZh(view.timeline[idx + 1].travelMinutesFromPrev) }}
              </p>
            </li>
          </ol>
          <p v-else class="px-5 py-4 text-desc text-[#736862]">這一天目前還沒有安排站點。</p>
        </section>
      </div>

      <!-- 底部固定複製按鈕 -->
      <div class="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-[#3D2C24]/20 bg-[#FAF8F3]/95 px-5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-8 sm:px-8">
        <div class="mx-auto flex max-w-3xl justify-center">
          <button
            type="button"
            class="btn-ink doodle-press h-10 w-full max-w-md px-5 text-label"
            :disabled="copying"
            @click="handleCopyToMyTrips"
          >
            {{ copying ? '正在複製到你的行程…' : '複製到我的行程，開始自由調整 →' }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
