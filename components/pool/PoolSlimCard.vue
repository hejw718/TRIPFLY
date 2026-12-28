<script setup lang="ts">
// 地區瘦卡：一屏手機至少掃 4–5 家。
// 小圖（或貼紙）、店名、一句話、車站・停留・種類一行、右側「＋」加進行程；
// 營業時間、花費、完整提醒與地圖點開再看，不攤在外面。
import { computed, ref } from 'vue'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { directTicketLinksFor } from '~/config/affiliates'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import { isPoolRestaurant, isPoolSnack, poolBadgeLabel, stayLabel, type PoolPlace } from '~/utils/poolBrowse'
import { poolShortPitch } from '~/utils/poolWeeklyPicks'
import { stopStickerUrl } from '~/utils/stopSticker'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'
import { tipLines } from '~/utils/tipLines'

const props = defineProps<{
  place: PoolPlace
  /** 本週精選標示（精選下方顯示「本週精選」、分類頁置頂時顯示「脆友推薦」） */
  weeklyBadge?: string
}>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()

const expanded = ref(false)
const photoFailed = ref(false)
const photo = computed(() => (photoFailed.value ? undefined : PLACE_PHOTOS[props.place.id]))
const sticker = computed(() => stopStickerUrl({ displayName: props.place.name, place: props.place }))
const tint = computed(() =>
  isPoolRestaurant(props.place) ? '#FDF0E6' : isPoolSnack(props.place) ? '#FFF4E0' : '#EAF2EE'
)

const pitch = computed(() => poolShortPitch(props.place))
const metaLine = computed(() => {
  const parts: string[] = []
  if (props.place.nearestStation) parts.push(props.place.nearestStation)
  const stay = stayLabel(props.place.stayMinutes)
  if (stay) parts.push(stay)
  parts.push(poolBadgeLabel(props.place))
  return parts.join(' · ')
})

const mapLink = computed(() => buildPlaceMapLink(props.place))
const ticketStop = computed(() => ({
  placeId: props.place.id,
  name: props.place.name,
  category: props.place.category,
  tags: props.place.tags,
  estimatedCostTwd: props.place.estimatedCostTwd
}))
const needsTicket = computed(() => isPaidAttractionStop(ticketStop.value))
const freeAdmission = computed(
  () => !needsTicket.value && !isPoolRestaurant(props.place) && hasFreeAdmissionSignal(ticketStop.value)
)
const ticketLinks = computed(() =>
  needsTicket.value
    ? directTicketLinksFor(
        props.place.name,
        `pool_${props.place.poolSlug}`,
        props.place.affiliate ? { provider: props.place.affiliate.provider, url: props.place.affiliate.url } : null
      )
    : []
)
</script>

<template>
  <article
    class="doodle-card-sm overflow-hidden"
    data-testid="pool-slim-card"
  >
    <div class="flex items-center gap-3 px-3 py-2.5">
      <!-- 左側小圖或貼紙 -->
      <button
        type="button"
        class="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-[1.5px] border-[#3D2C24]"
        :style="!photo ? { backgroundColor: tint } : undefined"
        :aria-expanded="expanded"
        :aria-label="`${place.name}，展開營業與詳情`"
        @click="expanded = !expanded"
      >
        <img
          v-if="photo"
          :src="photo"
          :alt="`${place.name}照片`"
          loading="lazy"
          class="h-full w-full object-cover"
          @error="photoFailed = true"
        >
        <img
          v-else-if="sticker"
          :src="sticker"
          alt=""
          aria-hidden="true"
          loading="lazy"
          class="h-full w-full object-contain p-1.5"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        >
      </button>

      <!-- 中間三行：店名＋小標 / 一句話 / 車站・停留・種類＋地圖連結 -->
      <div class="min-w-0 flex-1">
        <button
          type="button"
          class="block w-full text-left"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <div class="flex items-center gap-1.5">
            <h3 class="truncate text-label font-bold text-[#3D2C24]">{{ place.name }}</h3>
            <span
              v-if="weeklyBadge"
              class="shrink-0 rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] px-2 py-px text-mini font-bold text-[#3D2C24]"
            >
              {{ weeklyBadge }}
            </span>
          </div>
          <p v-if="pitch" class="mt-0.5 truncate text-desc text-[#54473F]">
            {{ pitch }}
          </p>
        </button>
        <div class="mt-0.5 flex items-center gap-2 text-mini text-[#736862]">
          <span class="min-w-0 truncate">{{ metaLine }}</span>
          <a
            v-if="mapLink"
            :href="mapLink.url"
            target="_blank"
            rel="noopener noreferrer"
            class="shrink-0 font-semibold text-[#4A6B5D] hover:underline"
          >
            地圖 ↗
          </a>
        </div>
      </div>

      <!-- 右側精簡「＋」加進行程 -->
      <button
        type="button"
        class="btn-ink doodle-press btn-icon-sm text-card"
        :aria-label="`把「${place.name}」加進行程`"
        @click="emit('add', place)"
      >
        ＋
      </button>
    </div>

    <!-- 點開再看：營業時間、花費、完整提醒、地圖與購票 -->
    <div
      v-if="expanded"
      class="space-y-2 border-t border-dashed border-[#D9CFC0] bg-[#FAF8F3] px-3.5 py-3 text-desc text-[#54473F] rounded-b-[16px]"
    >
      <p v-if="place.summary" class="text-[#3D2C24]">{{ place.summary }}</p>
      <p v-if="place.tips" class="space-y-0.5 text-mini text-[#736862]">
        <span v-for="(line, i) in tipLines(place.tips)" :key="i" class="block">{{ line }}</span>
      </p>
      <dl class="space-y-1 text-mini text-[#736862]">
        <div v-if="place.openHours" class="flex gap-2">
          <dt class="shrink-0 font-semibold text-[#3D2C24]">營業</dt>
          <dd>{{ place.openHours }}</dd>
        </div>
        <div v-if="place.estimatedCostTwd > 0" class="flex gap-2">
          <dt class="shrink-0 font-semibold text-[#3D2C24]">花費</dt>
          <dd>約 NT$ {{ place.estimatedCostTwd.toLocaleString('zh-TW') }}</dd>
        </div>
        <div v-if="needsTicket || freeAdmission" class="flex gap-2">
          <dt class="shrink-0 font-semibold text-[#3D2C24]">門票</dt>
          <dd>{{ needsTicket ? '需購票' : '免費' }}</dd>
        </div>
      </dl>
      <div v-if="mapLink || place.bookingUrl || ticketLinks.length" class="flex flex-wrap items-center gap-2 pt-0.5">
        <a
          v-if="mapLink"
          :href="mapLink.url"
          target="_blank"
          rel="noopener noreferrer"
          class="text-mini font-semibold text-[#4A6B5D] hover:underline"
        >在地圖開啟 ↗</a>
        <a
          v-if="place.bookingUrl"
          :href="place.bookingUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center rounded-full border border-[#3D2C24]/30 bg-[#F6F1E7] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]"
        >CatchTable 抽號／訂位 ↗</a>
        <a
          v-for="link in ticketLinks"
          :key="link.provider"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex items-center rounded-full border border-[#5E806C] bg-[#DCEFE0]/70 px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]"
        >{{ link.provider }} 購票 ↗</a>
      </div>
    </div>
  </article>
</template>
