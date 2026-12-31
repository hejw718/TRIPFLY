<script setup lang="ts">
// 地區瘦卡：一屏手機至少掃 4–5 家。
// 小圖（或貼紙）、店名、一句話、車站・停留・種類一行、右側「＋」加進行程；
// 營業時間、花費、完整提醒與地圖點開再看，不攤在外面。
import { computed, ref } from 'vue'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { directTicketLinksFor, ticketPurchaseNoteFor } from '~/config/affiliates'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import {
  isPoolRestaurant,
  isPoolSnack,
  poolBadgeLabel,
  poolDisplayName,
  poolShortStation,
  stayLabel,
  type PoolPlace
} from '~/utils/poolBrowse'
import { dedupPoolTipLines } from '~/utils/poolWeeklyPicks'
import { stopStickerUrl } from '~/utils/stopSticker'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'
import { tipLines } from '~/utils/tipLines'

const props = defineProps<{
  place: PoolPlace
  /** 本週精選標示（精選下方顯示「本週精選」、分類頁置頂時顯示「脆友推薦」） */
  weeklyBadge?: string
  /** 是否已放進本頁口袋名單 */
  picked?: boolean
}>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()
const { trackEvent } = useAnalytics()

const expanded = ref(false)
const photoFailed = ref(false)
const photo = computed(() => (photoFailed.value ? undefined : PLACE_PHOTOS[props.place.id]))
const sticker = computed(() => stopStickerUrl({ displayName: props.place.name, place: props.place }))
const tint = computed(() =>
  isPoolRestaurant(props.place) ? '#FDF0E6' : isPoolSnack(props.place) ? '#FFF4E0' : '#EAF2EE'
)

const displayName = computed(() => poolDisplayName(props.place))
const badgeLabel = computed(() => poolBadgeLabel(props.place))
const shortStation = computed(() => poolShortStation(props.place.nearestStation))
const stayText = computed(() => stayLabel(props.place.stayMinutes))
const priceText = computed(() =>
  (isPoolRestaurant(props.place) || isPoolSnack(props.place)) && props.place.estimatedCostTwd > 0
    ? `約 NT$${props.place.estimatedCostTwd.toLocaleString('zh-TW')}`
    : ''
)

const summaryText = computed(() => (props.place.summary || props.place.tips || '').trim())
const extraTipLines = computed(() =>
  props.place.tips ? dedupPoolTipLines(props.place.summary, tipLines(props.place.tips)) : []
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
// 僅針對有查證直達訂位商品頁的熱門餐廳顯示「線上訂位」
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
    surface: 'pool_slim_card',
    city: props.place.poolSlug,
    place: props.place.id
  })
}
</script>

<template>
  <article
    class="doodle-card-sm overflow-hidden"
    data-testid="pool-slim-card"
  >
    <div class="flex items-center gap-3 px-3 py-2.5">
      <!-- 左側小圖或貼紙（固定正方形不壓扁） -->
      <button
        type="button"
        class="relative aspect-square h-14 w-14 shrink-0 overflow-hidden rounded-xl border-[1.5px] border-[#3D2C24]"
        :style="!photo ? { backgroundColor: tint } : undefined"
        :aria-expanded="expanded"
        :aria-label="`${displayName}，展開營業與詳情`"
        @click="expanded = !expanded"
      >
        <img
          v-if="photo"
          :src="photo"
          :alt="`${displayName}照片`"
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

      <!-- 中間三行：店名＋小標 / 介紹（展開後原地顯示全文） / 車站・停留・種類＋地圖連結 -->
      <div class="min-w-0 flex-1">
        <button
          type="button"
          class="block w-full text-left"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <div class="flex items-center gap-1.5">
            <h3 class="truncate text-label font-bold text-[#3D2C24]">{{ displayName }}</h3>
            <span
              v-if="weeklyBadge"
              class="shrink-0 rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] px-2 py-px text-mini font-bold text-[#3D2C24]"
            >
              {{ weeklyBadge }}
            </span>
          </div>
          <p v-if="summaryText" class="mt-0.5 text-desc text-[#54473F]" :class="expanded ? '' : 'truncate'">
            {{ summaryText }}
          </p>
        </button>
        <!-- 車站與花費是挑吃的重點；有花費的餐廳／點心正面不擠停留時間（收進展開詳情），景點沒花費才在正面顯示停留 -->
        <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-mini text-[#736862]">
          <span
            v-if="shortStation"
            class="inline-flex max-w-[10rem] shrink-0 items-center gap-0.5 font-medium text-[#3D2C24]"
            :title="place.nearestStation"
          >
            <svg class="h-3 w-3 shrink-0 text-[#4A6B5D]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span class="truncate">{{ shortStation }}</span>
          </span>
          <span v-if="priceText" class="shrink-0 font-mono-num font-semibold text-[#3D2C24]">{{ priceText }}</span>
          <span v-if="!priceText && stayText" class="shrink-0">{{ stayText }}</span>
          <span v-if="badgeLabel" class="shrink-0">{{ badgeLabel }}</span>
          <a
            v-if="mapLink"
            :href="mapLink.url"
            target="_blank"
            rel="noopener noreferrer"
            class="shrink-0 font-semibold text-[#4A6B5D] hover:underline"
          >
            地圖 ↗
          </a>
          <a
            v-if="diningBookingLinks.length"
            :href="diningBookingLinks[0].url"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="shrink-0 font-semibold text-[#4A6B5D] hover:underline"
            @click="onAffiliateClick(diningBookingLinks[0].provider, 'dining')"
          >
            中文訂位 ↗
          </a>
        </div>
      </div>

      <!-- 右側「放口袋」切換按鈕：不跳轉不打斷，勾幾家直接一鍵排順路行程 -->
      <button
        type="button"
        class="doodle-press h-8 shrink-0 rounded-full px-2.5 text-mini font-bold whitespace-nowrap transition-colors"
        :class="
          picked
            ? 'border-[1.5px] border-[#5E806C] bg-[#DCEFE0] text-[#3D2C24]'
            : 'btn-ink'
        "
        :aria-pressed="Boolean(picked)"
        :aria-label="picked ? `把「${displayName}」移出口袋` : `把「${displayName}」放進口袋`"
        @click="emit('add', place)"
      >
        {{ picked ? '✓ 已選' : '＋ 放口袋' }}
      </button>
    </div>

    <!-- 點開再看：只顯示正面沒有的資訊（去重後提醒、營業時間、花費、訂位購票） -->
    <div
      v-if="expanded"
      class="space-y-2 border-t border-dashed border-[#D9CFC0] bg-[#FAF8F3] px-3.5 py-3 text-desc text-[#54473F] rounded-b-[16px]"
    >
      <p v-if="extraTipLines.length" class="space-y-0.5 text-mini text-[#736862]">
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
        <div v-if="priceText && stayText" class="flex gap-2">
          <dt class="shrink-0 font-semibold text-[#3D2C24]">停留</dt>
          <dd>建議約 {{ stayText }}</dd>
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
