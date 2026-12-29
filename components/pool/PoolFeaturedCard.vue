<script setup lang="ts">
// 本週脆友推薦大卡：16:10 實景照（沒圖才用貼紙）、徽章「種類・細項・脆友推薦」、
// 店名、一句定位、車站・建議停留・場景標籤一行、加進行程主按鈕。
import { computed, ref } from 'vue'
import { SCENE_TAGS } from '~/data/places'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { directTicketLinksFor } from '~/config/affiliates'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import { isPoolRestaurant, isPoolSnack, poolBadgeLabel, stayLabel, type PoolPlace } from '~/utils/poolBrowse'
import { dedupPoolTipLines } from '~/utils/poolWeeklyPicks'
import { stopStickerUrl } from '~/utils/stopSticker'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'
import { tipLines } from '~/utils/tipLines'

const props = defineProps<{ place: PoolPlace }>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()

const SCENE_SET = new Set<string>(SCENE_TAGS)
const expanded = ref(false)
const photoFailed = ref(false)
const photo = computed(() => (photoFailed.value ? undefined : PLACE_PHOTOS[props.place.id]))
const sticker = computed(() => stopStickerUrl({ displayName: props.place.name, place: props.place }))
const tint = computed(() =>
  isPoolRestaurant(props.place) ? '#FDF0E6' : isPoolSnack(props.place) ? '#FFF4E0' : '#EAF2EE'
)

const summaryText = computed(() => (props.place.summary || props.place.tips || '').trim())
const extraTipLines = computed(() =>
  props.place.tips ? dedupPoolTipLines(props.place.summary, tipLines(props.place.tips)) : []
)
const sceneLabels = computed(() => (props.place.tags || []).filter((t) => SCENE_SET.has(t)))
const metaParts = computed(() => {
  const parts: string[] = []
  if (props.place.nearestStation) parts.push(props.place.nearestStation)
  const stay = stayLabel(props.place.stayMinutes)
  if (stay) parts.push(`建議停留 ${stay}`)
  for (const tag of sceneLabels.value.slice(0, 2)) parts.push(tag)
  return parts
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
const hasDetails = computed(
  () =>
    Boolean(props.place.openHours) ||
    props.place.estimatedCostTwd > 0 ||
    extraTipLines.value.length > 0 ||
    summaryText.value.length > 36 ||
    Boolean(props.place.bookingUrl) ||
    ticketLinks.value.length > 0
)
</script>

<template>
  <article class="doodle-card-sm doodle-press flex flex-col overflow-hidden" data-testid="pool-featured-card">
    <div class="relative border-b-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
      <img
        v-if="photo"
        :src="photo"
        :alt="`${place.name}照片`"
        loading="lazy"
        class="aspect-[16/9] w-full object-cover"
        @error="photoFailed = true"
      >
      <span
        v-else
        class="flex h-28 w-full items-center justify-center"
        :style="{ backgroundColor: tint }"
      >
        <img
          v-if="sticker"
          :src="sticker"
          alt=""
          aria-hidden="true"
          loading="lazy"
          class="h-20 w-20 object-contain"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        >
      </span>
      <span class="absolute left-3 top-2.5 inline-flex max-w-[calc(100%-24px)] truncate rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
        {{ poolBadgeLabel(place) }}・脆友推薦
      </span>
    </div>

    <div class="flex flex-1 flex-col px-4 pt-3 pb-2.5">
      <h3 class="text-card font-bold text-[#3D2C24]">{{ place.name }}</h3>
      <p v-if="summaryText" class="mt-1 text-desc text-[#54473F]" :class="expanded ? '' : 'line-clamp-2'">{{ summaryText }}</p>
      <p v-if="metaParts.length || mapLink" class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-mini text-[#736862]">
        <span v-if="metaParts.length" class="truncate">{{ metaParts.join(' · ') }}</span>
        <a
          v-if="mapLink"
          :href="mapLink.url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#4A6B5D] hover:underline"
        >
          {{ mapLink.label }} ↗
        </a>
      </p>
    </div>

    <div class="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-[#D9CFC0] px-4 py-3">
      <button
        v-if="hasDetails"
        type="button"
        :aria-expanded="expanded"
        class="inline-flex h-10 items-center gap-1 text-label font-semibold text-[#3D2C24] underline-offset-2 hover:underline"
        @click="expanded = !expanded"
      >
        <span>{{ expanded ? '收起詳情' : '營業與詳情' }}</span>
        <span aria-hidden="true" class="text-mini text-[#736862]">{{ expanded ? '▴' : '▾' }}</span>
      </button>
      <span v-else />

      <button
        type="button"
        class="btn-ink doodle-press h-10 px-4 text-label"
        @click="emit('add', place)"
      >
        ＋ 加進行程
      </button>
    </div>

    <div
      v-if="hasDetails && expanded"
      class="space-y-2 border-t border-dashed border-[#D9CFC0] bg-[#FAF8F3] px-4 py-3 text-desc text-[#54473F]"
    >
      <p v-if="extraTipLines.length" class="space-y-0.5">
        <span v-for="(line, i) in extraTipLines" :key="i" class="block">{{ line }}</span>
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
      <div v-if="place.bookingUrl || ticketLinks.length" class="flex flex-wrap items-center gap-2 pt-0.5">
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
