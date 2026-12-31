<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
// 本週脆友推薦大卡：16:10 實景照（沒圖才用貼紙）、徽章「種類・細項・脆友推薦」、
// 店名、一句定位、車站・建議停留・場景標籤一行、加進行程主按鈕。
import { computed, ref } from 'vue'
import { SCENE_TAGS } from '~/data/places'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { directTicketLinksFor, ticketPurchaseNoteFor } from '~/config/affiliates'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import {
  isPoolRestaurant,
  isPoolSnack,
  poolBadgeLabel,
  poolDisplayName,
  poolSubKindOf,
  poolShortStation,
  stayLabel,
  type PoolPlace
} from '~/utils/poolBrowse'
import { dedupPoolTipLines } from '~/utils/poolWeeklyPicks'
import { POOL_FOOD_ILLUSTRATIONS } from '~/data/cityIllustrations'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'
import { tipLines } from '~/utils/tipLines'

const props = defineProps<{ place: PoolPlace; picked?: boolean }>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()
const { trackEvent } = useAnalytics()

const SCENE_SET = new Set<string>(SCENE_TAGS)
const expanded = ref(false)
const photoFailed = ref(false)
const photo = computed(() => (photoFailed.value ? undefined : PLACE_PHOTOS[props.place.id]))
const displayName = computed(() => poolDisplayName(props.place))
const badgeLabel = computed(() => poolBadgeLabel(props.place))

// 無實景照時用料理類別插畫橫幅（同城市圖畫風），不再放與標題重複的招牌大字
const foodBanner = computed(() => {
  if (isPoolRestaurant(props.place)) {
    return POOL_FOOD_ILLUSTRATIONS[poolSubKindOf(props.place, 'meal') || 'soup']
  }
  if (isPoolSnack(props.place)) {
    return POOL_FOOD_ILLUSTRATIONS[poolSubKindOf(props.place, 'snack') || 'dessert']
  }
  return POOL_FOOD_ILLUSTRATIONS.spot
})

const summaryText = computed(() => (props.place.summary || props.place.tips || '').trim())
const extraTipLines = computed(() =>
  props.place.tips ? dedupPoolTipLines(props.place.summary, tipLines(props.place.tips)) : []
)
const sceneLabels = computed(() => (props.place.tags || []).filter((t) => SCENE_SET.has(t)))
const shortStation = computed(() => poolShortStation(props.place.nearestStation))
const stayText = computed(() => stayLabel(props.place.stayMinutes))
const priceText = computed(() =>
  (isPoolRestaurant(props.place) || isPoolSnack(props.place)) && props.place.estimatedCostTwd > 0
    ? `約 NT$${props.place.estimatedCostTwd.toLocaleString('zh-TW')}`
    : ''
)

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
const diningBookingLinks = computed(() =>
  !needsTicket.value && (isPoolRestaurant(props.place) || isPoolSnack(props.place))
    ? directTicketLinksFor(
        props.place.name,
        `pool_dining_${props.place.poolSlug}`,
        props.place.affiliate ? { provider: props.place.affiliate.provider, url: props.place.affiliate.url } : null
      )
    : []
)
function onAffiliateClick(provider: string, kind: 'ticket' | 'dining') {
  trackEvent('click_affiliate', {
    provider,
    kind,
    surface: 'pool_featured_card',
    city: props.place.poolSlug,
    place: props.place.id
  })
}
const hasDetails = computed(
  () =>
    Boolean(props.place.openHours) ||
    props.place.estimatedCostTwd > 0 ||
    extraTipLines.value.length > 0 ||
    summaryText.value.length > 36 ||
    Boolean(props.place.bookingUrl) ||
    ticketLinks.value.length > 0 ||
    diningBookingLinks.value.length > 0
)
</script>

<template>
  <article
    class="doodle-card-sm doodle-press flex flex-col overflow-hidden"
    :class="hasDetails ? 'cursor-pointer' : ''"
    data-testid="pool-featured-card"
    @click="hasDetails && (expanded = !expanded)"
  >
    <div class="relative border-b-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
      <img
        v-if="photo"
        :src="photo"
        :alt="`${displayName}照片`"
        loading="lazy"
        class="h-36 w-full object-cover sm:h-40"
        @error="photoFailed = true"
      >
      <img
        v-else
        :src="foodBanner"
        alt=""
        aria-hidden="true"
        loading="lazy"
        class="h-36 w-full object-cover sm:h-40"
      >
      <span class="absolute left-3 top-2.5 inline-flex max-w-[calc(100%-24px)] truncate rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
        {{ badgeLabel }}・脆友推薦
      </span>
    </div>

    <div class="flex flex-1 flex-col px-4 pt-3 pb-2.5">
      <h3 class="text-card font-bold text-[#3D2C24]">{{ displayName }}</h3>
      <p v-if="summaryText" class="mt-1 text-desc text-[#54473F]" :class="expanded ? '' : 'line-clamp-2'">{{ summaryText }}</p>
      <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-mini text-[#736862]">
        <span
          v-if="shortStation"
          class="inline-flex max-w-[15rem] items-center gap-1 rounded-md bg-[#F2EFE9] px-2 py-0.5 font-semibold text-[#3D2C24]"
          :title="place.nearestStation"
        >
          <svg class="h-3.5 w-3.5 shrink-0 text-[#4A6B5D]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          <span class="truncate">{{ shortStation }}</span>
        </span>
        <span v-if="priceText" class="shrink-0 font-mono-num font-bold text-[#3D2C24]">{{ priceText }}</span>
        <span v-if="stayText" class="shrink-0">建議停留 {{ stayText }}</span>
        <span v-for="tag in sceneLabels.slice(0, 2)" :key="tag" class="shrink-0">{{ tag }}</span>
        <a
          v-if="mapLink"
          :href="mapLink.url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#4A6B5D] hover:underline"
          @click.stop
        >
          {{ mapLink.label }} ↗
        </a>
        <a
          v-if="diningBookingLinks.length"
          :href="diningBookingLinks[0].url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#4A6B5D] hover:underline"
          @click.stop="onAffiliateClick(diningBookingLinks[0].provider, 'dining')"
        >
          中文訂位 ↗
        </a>
      </div>
    </div>

    <div class="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-[#D9CFC0] px-4 py-3">
      <button
        v-if="hasDetails"
        type="button"
        :aria-expanded="expanded"
        class="inline-flex h-10 items-center gap-1 text-label font-semibold text-[#3D2C24] underline-offset-2 hover:underline"
        @click.stop="expanded = !expanded"
      >
        <span>{{ expanded ? '收起詳情' : '營業與詳情' }}</span>
        <span class="text-[#736862]"><ChevronIcon :open="expanded" /></span>
      </button>
      <span v-else />

      <button
        type="button"
        class="doodle-press h-10 rounded-full px-4 text-label font-bold transition-colors"
        :class="
          picked
            ? 'border-[1.5px] border-[#5E806C] bg-[#DCEFE0] text-[#3D2C24]'
            : 'btn-ink'
        "
        :aria-pressed="Boolean(picked)"
        @click.stop="emit('add', place)"
      >
        {{ picked ? '✓ 已放口袋' : '＋ 放口袋' }}
      </button>
    </div>

    <div
      v-if="hasDetails && expanded"
      class="cursor-auto space-y-2 border-t border-dashed border-[#D9CFC0] bg-[#FAF8F3] px-4 py-3 text-desc text-[#54473F]"
      @click.stop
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
          <dd>{{ needsTicket ? (ticketLinks.length ? '需購票' : ticketPurchaseNoteFor(place.name)) : '免費' }}</dd>
        </div>
      </dl>
      <div v-if="place.bookingUrl || ticketLinks.length || diningBookingLinks.length" class="flex flex-wrap items-center gap-2 pt-0.5">
        <a
          v-if="place.bookingUrl"
          :href="place.bookingUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center rounded-full border border-[#3D2C24]/30 bg-[#F6F1E7] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]"
        >CatchTable 抽號／訂位 ↗</a>
        <a
          v-for="link in diningBookingLinks"
          :key="`dining-${link.provider}`"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex items-center rounded-full border border-[#5E806C] bg-[#DCEFE0]/70 px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24] hover:bg-[#DCEFE0]"
          @click="onAffiliateClick(link.provider, 'dining')"
        >{{ link.provider }} 線上訂位 ↗</a>
        <a
          v-for="link in ticketLinks"
          :key="link.provider"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex items-center rounded-full border border-[#5E806C] bg-[#DCEFE0]/70 px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]"
          @click="onAffiliateClick(link.provider, 'ticket')"
        >{{ link.provider }} 購票 ↗</a>
      </div>
    </div>
  </article>
</template>
