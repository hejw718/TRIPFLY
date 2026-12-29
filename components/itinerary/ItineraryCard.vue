<script setup lang="ts">
// 行程攻略卡（首頁與 /itinerary 共用）：固定五段，卡片高度與資訊層級一致
//   ① 封面（4:3／桌機 16:10，只放天數一個小標籤） ② 目的地・天數小標 ③ 主標（最多 2 行）
//   ④ 一句話亮點（最多 2 行，見 utils/itineraryScenes） ⑤ 底部：路線摘要＋「複製行程」
// 整張卡可點進攻略頁（標題的連結撐滿整張卡），「複製行程」按鈕疊在上面另外處理。
import { getPlaceById } from '~/data/places'
import { coverPlaceholder } from '~/utils/cityCover'
import { getItineraryCover } from '~/utils/itineraryCover'
import { isDayTripItinerary } from '~/utils/tripKind'
import { buildPlannerStateFromItinerary } from '~/utils/copyItinerary'
import { encodePlannerSharePayload } from '~/utils/routeMath'
import { itineraryPitch } from '~/utils/itineraryScenes'
import type { PublicItinerary } from '~/types/travel'

const props = withDefaults(defineProps<{
  trip: PublicItinerary
  index?: number
  /** 舊參數：首頁精簡版。五段結構兩邊一致，保留參數避免呼叫端改動 */
  compact?: boolean
}>(), { compact: false })

const router = useRouter()
const { trackEvent } = useAnalytics()

const coverSrc = ref(getItineraryCover(props.trip))
// 讀不到就依序退：後台自訂封面 → 預設封面 → 文字佔位圖
function onCoverError() {
  const defaultCover = getItineraryCover({ ...props.trip, coverImageUrl: undefined })
  const placeholder = coverPlaceholder(props.trip.customDestination || props.trip.cityName)
  if (coverSrc.value !== defaultCover && coverSrc.value !== placeholder) coverSrc.value = defaultCover
  else if (coverSrc.value !== placeholder) coverSrc.value = placeholder
}
// SSR 輸出的圖在 hydration 前就載入失敗時 @error 不會觸發，掛載後補檢查一次
const coverImg = ref<HTMLImageElement | null>(null)
onMounted(() => {
  const img = coverImg.value
  if (img && img.complete && img.naturalWidth === 0) onCoverError()
})

const daysLabel = computed(() => (props.trip.daysCount === 1 ? '一日遊' : `${props.trip.daysCount} 天`))
const destinationLine = computed(() => {
  const place = props.trip.customDestination || `${props.trip.country}${props.trip.cityName}`
  const kind = props.trip.routeKind === 'pass' ? ' · Pass 路線' : isDayTripItinerary(props.trip) && props.trip.daysCount !== 1 ? ' · 一日遊' : ''
  return `${place} · ${daysLabel.value}${kind}`
})
const pitch = computed(() => itineraryPitch(props.trip))

const routePreview = computed(() => {
  const names: string[] = []
  for (const day of props.trip.days) {
    for (const stop of day.stops) {
      const name =
        stop.name ||
        props.trip.customPlaces?.find((place) => place.id === stop.placeId)?.name ||
        getPlaceById(stop.placeId)?.name
      const short = name?.replace(/（.*?）/g, '')
      if (short && !names.includes(short)) names.push(short)
      if (names.length >= 3) return names
    }
  }
  return names
})
const stopsCount = computed(() => props.trip.days.reduce((n, d) => n + d.stops.length, 0))

// 複製行程：跟攻略頁「略過、直接複製」同一條路（buildPlannerStateFromItinerary），免登入也能用
const copied = ref(false)
function copyTrip() {
  if (copied.value) return
  const state = buildPlannerStateFromItinerary(props.trip)
  trackEvent('copy_itinerary', { slug: props.trip.slug, city: props.trip.cityId, source: 'card' })
  trackEvent('trip_create_start', { entry: 'guide_card_copy', city: props.trip.cityId })
  copied.value = true
  const token = encodePlannerSharePayload(state)
  // 先讓「已複製」回饋被看到，再進規劃器
  setTimeout(() => router.push(`/planner/${state.id}?data=${token}`), 450)
}
</script>

<template>
  <article
    class="itin-card doodle-card doodle-press group relative flex w-full min-w-0 max-w-full flex-col overflow-hidden"
  >
    <!-- ① 封面：畫面保持乾淨，只放天數 -->
    <div class="relative aspect-[4/3] w-full overflow-hidden border-b-[1.5px] border-[#3D2C24] bg-[#F2EFE9] sm:aspect-[16/10]">
      <img
        ref="coverImg"
        :src="coverSrc"
        :alt="trip.title"
        class="itin-cover h-full w-full object-cover"
        loading="lazy"
        @error="onCoverError"
      >
      <span class="absolute right-3 top-3 rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-label font-bold text-[#3D2C24]">{{ daysLabel }}</span>
    </div>

    <div class="flex flex-1 flex-col px-4 pt-3 pb-4" :class="compact ? 'max-sm:px-3 max-sm:pb-3' : ''">
      <!-- ② 目的地・天數 -->
      <p class="text-mini leading-snug text-[#736862]" data-testid="cover-destination">
        {{ destinationLine }}<template v-if="trip.authorName"> · {{ trip.authorName }}</template>
      </p>
      <!-- ③ 主標（連結撐滿整張卡） -->
      <h3 class="itinerary-card-title mt-1 line-clamp-2 min-h-[2.9em] break-words" :class="compact ? 'max-sm:line-clamp-3 max-sm:min-h-[4.2em]' : ''">
        <NuxtLink :to="`/itinerary/${trip.slug}`" class="after:absolute after:inset-0 after:content-['']">{{ trip.title }}</NuxtLink>
      </h3>
      <!-- ④ 一句話亮點 -->
      <p class="mt-1 line-clamp-2 min-h-[3.2em] text-desc text-[#736862]" :class="compact ? 'max-sm:hidden' : ''">{{ pitch }}</p>

      <!-- ⑤ 路線摘要＋底部全寬「複製行程」 -->
      <p class="mt-auto truncate border-t border-dashed border-[#D9CFC0] pt-3 text-mini text-[#736862]" :class="compact ? 'max-sm:hidden' : ''">
        {{ routePreview.join(' → ') }}<template v-if="stopsCount > routePreview.length"> 等 {{ stopsCount }} 站</template>
      </p>
      <button
        type="button"
        class="copy-btn relative z-10 mt-3 h-10 w-full text-desc font-bold"
        :class="copied ? 'inline-flex items-center justify-center gap-1 rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] text-[#3D2C24]' : 'btn-line doodle-press hover:bg-[#233034] hover:text-white'"
        :aria-live="copied ? 'polite' : undefined"
        data-testid="card-copy-trip"
        @click="copyTrip"
      >
        {{ copied ? '✓ 已複製到行程' : '複製行程' }}
      </button>
    </div>
  </article>
</template>

<style scoped>
/* 卡片 hover 下壓（main.css 的 doodle-press）；封面輕微放大（不蓋字） */
.itin-cover {
  /* 各來源照片色調不一（陰天、正午、夜拍）：統一稍微提亮加飽和，列表看起來是同一套 */
  filter: saturate(1.12) contrast(1.04) brightness(1.03);
  transition: transform 300ms ease-out;
}
.itin-card:hover .itin-cover { transform: scale(1.03); }
@media (max-width: 639px) {
  .itinerary-card-title { font-size: 15px; line-height: 1.4; }
}
/* 複製按鈕：按下微縮、變色 */
.copy-btn { transition: background-color 160ms ease-out, transform 120ms ease-out; }
.copy-btn:active { transform: scale(0.95); }
@media (prefers-reduced-motion: reduce) {
  .itin-cover, .copy-btn { transition: none; }
  .itin-card:hover .itin-cover, .copy-btn:active { transform: none; }
}
</style>
