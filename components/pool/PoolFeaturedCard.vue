<script setup lang="ts">
// 本週脆友推薦大卡：16:10 實景照（沒圖才用貼紙）、徽章「種類・細項・脆友推薦」、
// 店名、一句定位、車站・建議停留・場景標籤一行、加進行程主按鈕。
import { computed, ref } from 'vue'
import { SCENE_TAGS } from '~/data/places'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { directTicketLinksFor } from '~/config/affiliates'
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

const displayName = computed(() => poolDisplayName(props.place))
const badgeLabel = computed(() => poolBadgeLabel(props.place))

// 無實景照時的招牌字卡設定：
// 1. 優先取店名括號裡的招牌菜／重點（例：丸燒章魚仙貝、人形町泡芙），不亂切 summary 提醒句
// 2. 不重複印價格或站名（下方 meta 行已有，避免同一資訊出現兩次）
// 3. 甜點小吃規則排在海鮮前，避免「丸燒章魚仙貝」被歸成海味料理
const signatureCard = computed(() => {
  const name = displayName.value
  const text = `${name} ${(props.place.tags || []).join(' ')}`
  const rules: Array<{ re: RegExp; dish: string; bg: string; accent: string }> = [
    { re: /仙貝|麻糬|抹茶|泡芙|可頌|貝果|bagel|吐司|麵包|蛋糕|派|糯米糕|餅乾|甜點|優格|gelato|冰淇淋/i, dish: '人氣甜點', bg: '#FFF1DE', accent: '#8F4D2A' },
    { re: /咖啡|cafe|coffee|烘焙/i, dish: '人氣咖啡', bg: '#EFE9E1', accent: '#4E3B31' },
    { re: /炸雞|치킨/, dish: '韓式炸雞', bg: '#FCEAD8', accent: '#B84A27' },
    { re: /煎餅|綠豆煎餅|糖餅/, dish: '現煎餅點', bg: '#FBF0D9', accent: '#9A5B13' },
    { re: /烤肉|燒肉|牛腸|烤腸|五花肉|排骨|里脊|黑豚|炭烤/, dish: '炭火烤肉', bg: '#FBE8E2', accent: '#9A3E20' },
    { re: /湯飯|雪濃湯|牛肉湯|蔘雞湯|一隻雞|馬鈴薯湯|辣雞湯|釜飯/, dish: '暖胃湯鍋', bg: '#F8EFE2', accent: '#7A4B2A' },
    { re: /刀削麵|拉麵|炸醬麵|冷麵|麵疙瘩|餃子/, dish: '招牌麵食', bg: '#F6EFE6', accent: '#5C4A3E' },
    { re: /醬蟹|烤貝|海鮮|章魚|鰻魚|壽司/, dish: '海味料理', bg: '#E6F1F5', accent: '#2A556B' }
  ]
  const hit = rules.find((r) => r.re.test(text))
  // 從店名括號抓招牌詞（避開純分店名如「明洞店」「聖水」「總店」）
  const parenMatch = name.match(/[（(]([^）)]+)[）)]/)
  const parenText = parenMatch?.[1]?.trim() || ''
  const isBranchOnly = parenText.length <= 4 && /(店|本店|總店|分店|站|明洞|弘大|聖水|新沙|安國|市廳|合井|延南|望遠|新堂|藥水|瑞草|蠶室|漢南)$/.test(parenText)
  const headline =
    parenText && !isBranchOnly && parenText.length <= 14
      ? parenText
      : hit?.dish || badgeLabel.value
  return {
    headline,
    bg: hit?.bg || tint.value,
    accent: hit?.accent || '#4A6B5D'
  }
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
      <!-- 無實景照時與照片卡同高（h-36 sm:h-40），兩欄並排齊頭不出現高度落差；沒貼紙就不畫空框 -->
      <div
        v-else
        class="flex h-36 items-center justify-center gap-3.5 px-5 pt-6 sm:h-40"
        :style="{ backgroundColor: signatureCard.bg }"
      >
        <img
          v-if="sticker"
          :src="sticker"
          alt=""
          aria-hidden="true"
          loading="lazy"
          class="h-16 w-16 shrink-0 object-contain"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        >
        <div class="min-w-0">
          <p class="truncate text-section font-black leading-tight tracking-tight" :style="{ color: signatureCard.accent }">
            {{ signatureCard.headline }}
          </p>
        </div>
      </div>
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
        <span aria-hidden="true" class="text-mini text-[#736862]">{{ expanded ? '▴' : '▾' }}</span>
      </button>
      <span v-else />

      <button
        type="button"
        class="btn-ink doodle-press h-10 px-4 text-label"
        @click.stop="emit('add', place)"
      >
        ＋ 加進行程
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
