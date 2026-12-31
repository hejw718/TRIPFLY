<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
// 景點餐廳清單的一張卡。市區段與近郊段共用，所以抽出來，不要兩邊各寫一份 markup。
//
// 版面取捨：
// 1. 橫幅實景照優先（data/placePhotos.ts，Wikimedia 條目主圖／座標查圖），
//    沒照片或載入失敗才用貼紙橫幅（stopStickerUrl，跟出門手冊同一套規則）。
//    餐廳只放條目對得上的照片，不拿附近街景冒充店面。
// 2. 「想不想去」階段看得到的只有：最近車站、停留時間、營業時間。
//    花費與完整營業時間收進 details——那是「決定要去了，確認一下」才看的。
import { computed, ref } from 'vue'
import { isPoolRestaurant, isPoolSnack, poolAreaLabel, poolBadgeLabel, poolHoursShort, stayLabel, type PoolPlace } from '~/utils/poolBrowse'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'
import { directTicketLinksFor, ticketPurchaseNoteFor } from '~/config/affiliates'
import { stopStickerUrl } from '~/utils/stopSticker'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { tipLines } from '~/utils/tipLines'

const props = defineProps<{ place: PoolPlace }>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()
const { trackEvent } = useAnalytics()

const sticker = computed(() => stopStickerUrl({ displayName: props.place.name, place: props.place }))
// 實景照優先，沒照片（或照片載入失敗）才用貼紙橫幅，不要留空白橫幅
const photoFailed = ref(false)
const photo = computed(() => (photoFailed.value ? undefined : PLACE_PHOTOS[props.place.id]))
const mapLink = computed(() => buildPlaceMapLink(props.place))
/** 貼紙坐在分類色的底盤上（跟右上分類膠囊同一組色），顏色就等於分類 */
const tint = computed(() =>
  isPoolRestaurant(props.place) ? '#FDF0E6' : isPoolSnack(props.place) ? '#FFF4E0' : '#EAF2EE'
)
const badgeClass = computed(() =>
  isPoolRestaurant(props.place)
    ? 'bg-[#FDF0E6] text-[#9A5B1E]'
    : isPoolSnack(props.place)
      ? 'bg-[#FFF4E0] text-[#8A6A1E]'
      : 'bg-[#EAF2EE] text-[#4A6B5D]'
)
// 需購票與購票連結是兩件事（2026-12-30 盤點：110 個需購票、70 個有直達商品頁），
// 有連結給 Klook／KKday 按鈕，沒有的標「現場購票」誠實說明，
// 不用搜尋頁充數（跟 config/affiliates 開頭那條原則一致）。
const ticketStop = computed(() => ({
  placeId: props.place.id,
  name: props.place.name,
  category: props.place.category,
  tags: props.place.tags,
  estimatedCostTwd: props.place.estimatedCostTwd,
}))
const needsTicket = computed(() => isPaidAttractionStop(ticketStop.value))
// 入場免費就明寫免費（溫泉街散步、展望台免費，纜車／試飲另計寫在提醒裡），
// 不要需購票拿掉後什麼都不寫，讓人猜到底要不要錢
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
    surface: 'pool_place_card',
    city: props.place.poolSlug,
    place: props.place.id
  })
}

const hasDetails = computed(
  () => Boolean(props.place.openHours) || props.place.estimatedCostTwd > 0 || Boolean(buildPlaceMapLink(props.place))
)
/** 營業時間接查證日期：同一件事的兩半，分兩行看起來像兩個資訊 */
const hoursLine = computed(() => {
  const hours = poolHoursShort(props.place.openHours)
  const checked = props.place.checkedAt ? `查證 ${props.place.checkedAt}` : ''
  if (hours && checked) return `${hours}（${checked}）`
  return hours || checked
})
</script>

<template>
  <article class="doodle-card-sm doodle-press flex flex-col overflow-hidden">
    <div class="relative border-b-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
      <img
        v-if="photo"
        :src="photo"
        :alt="`${place.name}照片`"
        loading="lazy"
        class="aspect-[16/10] w-full object-cover"
        @error="photoFailed = true"
      >
      <span
        v-else
        class="flex aspect-[16/10] w-full items-center justify-center"
        :style="{ backgroundColor: tint }"
      >
        <img
          v-if="sticker"
          :src="sticker"
          alt=""
          aria-hidden="true"
          loading="lazy"
          class="h-28 w-28 object-contain sm:h-32 sm:w-32"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        >
      </span>
      <span class="absolute left-3.5 top-3.5 inline-flex rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
        {{ poolBadgeLabel(place) }}
      </span>
    </div>
    <div class="flex flex-1 items-start gap-3.5 p-5 pb-4">
      <div class="min-w-0 flex-1">
        <h2 class="mt-1 text-card font-bold text-[#3D2C24]">{{ place.name }}</h2>
        <p v-if="place.localName" class="mt-0.5 text-label text-[#A89C90]">{{ place.localName }}</p>
        <p class="mt-1.5 text-desc text-[#54473F]">{{ place.summary }}</p>
        <p v-if="place.tips" class="mt-2.5 flex gap-2 rounded-xl bg-[#FAF8F3] px-3.5 py-2.5 text-desc text-[#736862]">
          <svg class="mt-0.5 h-4 w-4 shrink-0 text-[#E8A33D]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3Z" /></svg>
          <span class="min-w-0">
            <span v-for="(line, i) in tipLines(place.tips)" :key="i" class="block">{{ line }}</span>
          </span>
        </p>

        <!-- 停留列放地圖（位置資訊放一起），需購票／免費移到下一列跟購票連結放一起 -->
        <p v-if="stayLabel(place.stayMinutes) || mapLink || poolAreaLabel(place)" class="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-[#736862]">
          <span v-if="stayLabel(place.stayMinutes)" class="inline-flex items-center gap-1.5">
            <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            建議停留 {{ stayLabel(place.stayMinutes) }}
          </span>
          <template v-if="mapLink">
            <span v-if="stayLabel(place.stayMinutes)" aria-hidden="true">・</span>
            <a
              :href="mapLink.url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-semibold text-[#4A6B5D] hover:underline"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" /><circle cx="12" cy="10" r="2.6" /></svg>
              在地圖開啟 ↗
            </a>
          </template>
          <span v-if="poolAreaLabel(place)" class="inline-flex rounded-full bg-[#DCE7F2] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]">
            近郊・{{ poolAreaLabel(place) }}
          </span>
        </p>
      </div>
    </div>

    <div v-if="needsTicket || freeAdmission || ticketLinks.length || diningBookingLinks.length || place.bookingUrl" class="flex flex-wrap items-center gap-2 px-5 pb-4 text-label">
      <span v-if="needsTicket || freeAdmission" class="inline-flex items-center gap-1.5 text-[#736862]">
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 9a2 2 0 0 0 0 6v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a2 2 0 0 1 0-6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" /><path d="M14 4v16" stroke-dasharray="2 2" /></svg>
        {{ needsTicket ? (ticketLinks.length ? '需購票' : ticketPurchaseNoteFor(place.name)) : '免費' }}
      </span>
      <a
        v-if="place.bookingUrl"
        :href="place.bookingUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center rounded-full border border-[#3D2C24]/30 bg-[#F6F1E7] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24] hover:border-[#3D2C24]"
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
        class="inline-flex items-center rounded-full border border-[#5E806C] bg-[#DCEFE0]/70 px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24] hover:bg-[#DCEFE0]"
        @click="onAffiliateClick(link.provider, 'ticket')"
      >{{ link.provider }} 購票 ↗</a>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#D9CFC0] px-5 py-3">
      <details v-if="hasDetails" class="group contents text-label text-[#736862]">
        <summary class="cursor-pointer list-none font-semibold text-[#3D2C24] underline-offset-2 hover:underline">
          營業時間與花費 <span class="inline-block transition-transform group-open:rotate-180"><ChevronIcon /></span>
        </summary>
        <dl class="order-3 w-full space-y-1.5 rounded-xl bg-[#FAF8F3] px-4 py-3">
          <div v-if="place.openHours" class="flex gap-3">
            <dt class="flex shrink-0 items-center gap-1.5 font-medium">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
              營業
            </dt>
            <dd>{{ place.openHours }}<span v-if="place.checkedAt" class="text-[#A89C90]">（查證 {{ place.checkedAt }}）</span></dd>
          </div>
          <div v-if="place.estimatedCostTwd > 0" class="flex gap-3">
            <dt class="flex shrink-0 items-center gap-1.5 font-medium">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 9a2 2 0 0 0 0 6v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a2 2 0 0 1 0-6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" /><path d="M14 4v16" stroke-dasharray="2 2" /></svg>
              花費
            </dt>
            <dd>約 NT$ {{ place.estimatedCostTwd.toLocaleString('zh-TW') }}</dd>
          </div>
          <div v-if="place.nearestStation" class="flex gap-3">
            <dt class="flex shrink-0 items-center gap-1.5 font-medium">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="3" width="12" height="13" rx="3" /><path d="M6 10h12M8.5 20l-1.5 2M15.5 20l1.5 2" /><circle cx="9.5" cy="13" r="1" /><circle cx="14.5" cy="13" r="1" /></svg>
              車站
            </dt>
            <dd>{{ place.nearestStation }}</dd>
          </div>
        </dl>
      </details>
      <span v-else />

      <button
        type="button"
        class="btn-ink doodle-press order-2 h-10 px-5 text-label"
        @click="emit('add', place)"
      >
        ＋ 加進行程
      </button>
    </div>
  </article>
</template>

<style scoped>
/* Safari 的 details 三角形 */
summary::-webkit-details-marker { display: none; }
</style>
