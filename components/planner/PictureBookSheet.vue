<script setup lang="ts">
import { formatDurationShortZh, formatDurationZh } from '~/utils/routeMath'
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { buildEsimOfferGroups } from '~/utils/esimOffers'
import { getDestinationCurrency, resolveDestinationCountry, resolveDestinationProfile } from '~/utils/destination'
import type { HotelStayItem, ItineraryPassItem, Place, PlaceTicketInfo, PlannerState } from '~/types/travel'

interface FormattedDayItem {
  place: Place
  time?: { arrivalTime: string; departTime: string; stayMinutes: number }
  badge: string | null
  seg: { distanceKm: number; minutes: number; modeLabel: string } | null
  segPass?: ItineraryPassItem
  ticket?: PlaceTicketInfo
}

function normalizeTicketUrl(raw?: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

interface FormattedDay {
  dayNumber: number
  title: string
  dateLabel: string
  items: FormattedDayItem[]
}

const props = defineProps<{
  state: PlannerState
  cityLabel: string
  allHotels: HotelStayItem[]
  usedPassesSummary: ItineraryPassItem[]
  formattedDays: FormattedDay[]
}>()

// 頂端固定選單與日期切換（含彈跳動畫觸發鍵）
const activeSection = ref<'overview' | 'schedule' | 'checklists'>('schedule')
const activeDayNum = ref<number>(props.formattedDays[0]?.dayNumber || 1)
const dayPopKey = ref(0)

function selectDay(dayNum: number) {
  activeDayNum.value = dayNum
  dayPopKey.value++
}

const currentFormattedDay = computed(
  () =>
    props.formattedDays.find((d) => d.dayNumber === activeDayNum.value) ||
    props.formattedDays[0]
)

// 出發倒數天數計算
const countdownDays = computed(() => {
  if (!props.state.startDate) return null
  const parts = props.state.startDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const target = new Date(parts[0], parts[1] - 1, parts[2])
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
})

const destinationCountry = computed(() =>
  resolveDestinationCountry(props.state.cityId, props.state.customDestination)
)
const isJapan = computed(() => destinationCountry.value === '日本')
const isKorea = computed(() => destinationCountry.value === '韓國')
const currencyLabel = computed(() =>
  getDestinationCurrency(props.state.cityId, props.state.customDestination)?.label || '當地貨幣'
)

// 可打勾的出發前清單與行李清單（自動儲存於 localStorage）
interface CheckItem {
  id: string
  label: string
  done: boolean
}

const preTripList = ref<CheckItem[]>([
  { id: 'pre-1', label: '護照效期確認（6 個月以上）', done: false },
  {
    id: 'pre-2',
    label: isJapan.value ? '填寫 Visit Japan Web 並截圖 QR Code' : isKorea.value ? '確認韓國入境卡 / Q-CODE 資訊' : '確認入境規定與所需文件',
    done: false
  },
  { id: 'pre-3', label: '購買網卡 / 開通 eSIM 與漫遊', done: false },
  { id: 'pre-4', label: `換匯${currencyLabel.value}並開通海外刷卡`, done: false },
  { id: 'pre-5', label: '投保海外旅平險與不便險', done: false }
])

// 「購買網卡 / 開通 eSIM」待辦直接接上依國家產生的購買連結；
// 自訂目的地解析不到國家就不顯示，不亂猜。
const esimGroups = computed(() => {
  if (props.state.customDestination?.trim() && !resolveDestinationProfile(props.state.customDestination)) {
    return []
  }
  const stopCountries = props.formattedDays.flatMap((day) =>
    day.items.map((item) => item.place.country)
  )
  return buildEsimOfferGroups(
    [resolveDestinationCountry(props.state.cityId, props.state.customDestination), ...stopCountries],
    'picturebook'
  )
})

const packingList = ref<CheckItem[]>([
  { id: 'pack-1', label: '護照、登機證、信用卡與現金', done: false },
  { id: 'pack-2', label: '行動電源（請放隨身行李）與充電線', done: false },
  { id: 'pack-3', label: '常備藥品、OK 繃、防蚊或保暖貼', done: false },
  { id: 'pack-4', label: '好走的球鞋、折疊傘與輕便購物袋', done: false },
  { id: 'pack-5', label: '牙刷保養品與換洗衣物', done: false }
])

// QR Code 快速彈窗（登機證 & Visit Japan Web / 韓國入境）
const activeQrModal = ref<'boarding' | 'vjw' | null>(null)
const uploadedQrImages = reactive<{ boarding: string; vjw: string }>({
  boarding: '',
  vjw: ''
})

function handleQrUpload(type: 'boarding' | 'vjw', event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      uploadedQrImages[type] = reader.result
      try {
        localStorage.setItem(`tripfly_qr_${type}`, reader.result)
      } catch {
        // 忽略容量限制
      }
    }
  }
  reader.readAsDataURL(file)
}

onMounted(() => {
  try {
    const savedBoarding = localStorage.getItem('tripfly_qr_boarding')
    const savedVjw = localStorage.getItem('tripfly_qr_vjw')
    if (savedBoarding) uploadedQrImages.boarding = savedBoarding
    if (savedVjw) uploadedQrImages.vjw = savedVjw

    const savedCheck = localStorage.getItem(`tripfly_check_${props.state.id}`)
    if (savedCheck) {
      const parsed = JSON.parse(savedCheck)
      if (Array.isArray(parsed.pre)) preTripList.value = parsed.pre
      if (Array.isArray(parsed.pack)) packingList.value = parsed.pack
    }
  } catch {
    // 忽略本機讀取錯誤
  }
})

watch(
  [preTripList, packingList],
  () => {
    if (import.meta.client) {
      try {
        localStorage.setItem(
          `tripfly_check_${props.state.id}`,
          JSON.stringify({ pre: preTripList.value, pack: packingList.value })
        )
      } catch {
        // 忽略寫入錯誤
      }
    }
  },
  { deep: true }
)

function isMustVisit(place: Place): boolean {
  return (
    place.tags.includes('必訪') ||
    place.tags.includes('必去') ||
    place.tags.includes('世界遺產') ||
    place.tags.includes('主題樂園')
  )
}

function getTransportChipColor(label: string): string {
  if (label.includes('步行')) return 'bg-[#B9DAA5]'
  if (label.includes('自駕') || label.includes('計程車')) return 'bg-[#F6D27A]'
  return 'bg-[#A8D3E6]'
}
</script>

<template>
  <div
    id="trip-print-sheet"
    class="font-huninn max-w-md sm:max-w-xl mx-auto bg-[#FFFCF6] text-[#3E3A39] rounded-[28px] border-[3px] border-[#3E3A39] shadow-[6px_6px_0_#3E3A39] overflow-hidden print:shadow-none print:max-w-none print:rounded-none"
  >
    <!-- 頂端固定選單（手機優先） -->
    <nav
      aria-label="繪本手冊分區導覽"
      class="sticky top-0 z-20 bg-[#FFFCF6] border-b-[3px] border-[#3E3A39] px-3 py-2.5 flex items-center justify-between gap-2 print:hidden"
    >
      <div class="flex items-center gap-1.5">
        <button
          v-for="tab in [
            { id: 'overview', label: '航班住宿', bg: 'bg-[#F6D27A]' },
            { id: 'schedule', label: '每日行程', bg: 'bg-[#A8D3E6]' },
            { id: 'checklists', label: '行前清單', bg: 'bg-[#B9DAA5]' }
          ] as const"
          :key="tab.id"
          type="button"
          class="px-3 rounded-full font-bold border-[2.5px] border-[#3E3A39] transition-transform active:scale-95 btn-h-sm"
          :class="activeSection === tab.id ? `${tab.bg} shadow-[2px_2px_0_#3E3A39]` : 'bg-white'"
          @click="activeSection = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- QR Code 快捷按鈕 -->
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          class="px-2.5 rounded-full font-bold bg-[#F2A497] border-[2.5px] border-[#3E3A39] shadow-[2px_2px_0_#3E3A39] active:scale-95 btn-h-sm"
          title="開啟登機證 QR Code"
          @click="activeQrModal = 'boarding'"
        >
          登機QR
        </button>
        <button
          type="button"
          class="px-2.5 rounded-full font-bold bg-[#F6D27A] border-[2.5px] border-[#3E3A39] shadow-[2px_2px_0_#3E3A39] active:scale-95 btn-h-sm"
          :title="isJapan ? '開啟 Visit Japan Web QR Code' : '開啟入境 QR Code'"
          @click="activeQrModal = 'vjw'"
        >
          {{ isJapan ? 'VJW QR' : isKorea ? '入境QR' : '入境文件' }}
        </button>
      </div>
    </nav>

    <div class="p-5 sm:p-6 space-y-6">
      <!-- 首頁插圖 ＋ 標題 ＋ 出發倒數 -->
      <header class="rounded-3xl bg-[#A8D3E6]/35 border-[3px] border-[#3E3A39] p-5 text-center space-y-3 relative overflow-hidden">
        <!-- 原創目的地特色 SVG 插圖（會輕輕晃動） -->
        <div class="flex justify-center">
          <!-- 沖繩：海浪與鯨鯊 -->
          <svg
            v-if="state.cityId === 'okinawa'"
            viewBox="0 0 220 96"
            class="w-48 h-24 animate-ehon-float"
            aria-label="沖繩手繪插圖"
          >
            <circle cx="176" cy="24" r="14" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
            <path d="M18 76 Q48 60 78 76 T138 76 T202 76 L202 90 L18 90 Z" fill="#A8D3E6" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
            <path d="M62 56 C74 34 128 32 146 52 C154 44 166 40 174 42 C166 52 166 60 174 68 C162 68 152 64 146 58 C126 70 78 70 62 56 Z" fill="#F2A497" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
            <circle cx="84" cy="52" r="3" fill="#3E3A39" />
            <circle cx="102" cy="48" r="2.2" fill="#FFFCF6" />
            <circle cx="112" cy="53" r="2.2" fill="#FFFCF6" />
            <circle cx="122" cy="48" r="2.2" fill="#FFFCF6" />
          </svg>

          <!-- 韓國（釜山／首爾）：可愛天空膠囊列車與海雲 -->
          <svg
            v-else-if="state.cityId === 'busan' || state.cityId === 'seoul'"
            viewBox="0 0 220 96"
            class="w-48 h-24 animate-ehon-float"
            aria-label="韓國旅遊手繪插圖"
          >
            <path d="M16 74 L204 74" stroke="#3E3A39" stroke-width="3" stroke-linecap="round" />
            <path d="M44 74 L44 86 M110 74 L110 86 M176 74 L176 86" stroke="#3E3A39" stroke-width="3" stroke-linecap="round" />
            <circle cx="182" cy="22" r="12" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
            <rect x="64" y="28" width="92" height="44" rx="14" fill="#F2A497" stroke="#3E3A39" stroke-width="3" />
            <rect x="76" y="38" width="28" height="18" rx="5" fill="#FFFCF6" stroke="#3E3A39" stroke-width="2.5" />
            <rect x="116" y="38" width="28" height="18" rx="5" fill="#FFFCF6" stroke="#3E3A39" stroke-width="2.5" />
            <circle cx="88" cy="72" r="6" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
            <circle cx="132" cy="72" r="6" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
          </svg>

          <!-- 日本（東京／京阪神／四國）：富士山＋紅色鳥居＋可愛雲朵 -->
          <svg
            v-else
            viewBox="0 0 220 96"
            class="w-48 h-24 animate-ehon-float"
            aria-label="日本旅遊手繪插圖"
          >
            <circle cx="42" cy="26" r="13" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
            <path d="M52 84 L106 24 L160 84 Z" fill="#A8D3E6" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
            <path d="M89 43 L106 24 L123 43 L114 48 L106 42 L98 48 Z" fill="#FFFCF6" stroke="#3E3A39" stroke-width="2.5" stroke-linejoin="round" />
            <!-- 可愛鳥居 -->
            <path d="M150 48 L198 48 M156 58 L192 58 M162 48 L162 84 M186 48 L186 84" stroke="#F2A497" stroke-width="5" stroke-linecap="round" />
            <path d="M150 48 L198 48 M156 58 L192 58 M162 48 L162 84 M186 48 L186 84" stroke="#3E3A39" stroke-width="2.2" stroke-linecap="round" />
            <path d="M18 84 L204 84" stroke="#3E3A39" stroke-width="3" stroke-linecap="round" />
          </svg>
        </div>

        <div class="inline-flex items-center gap-2 bg-[#F6D27A] border-[2.5px] border-[#3E3A39] rounded-full px-3.5 py-1 text-xs font-bold">
          <span>{{ cityLabel }} {{ state.days.length }} 日小旅行</span>
          <span v-if="countdownDays !== null">
            · {{ countdownDays > 0 ? `出發倒數 ${countdownDays} 天` : countdownDays === 0 ? '就是今天出發！' : '旅途進行中' }}
          </span>
        </div>

        <h1 class="text-2xl font-bold text-[#3E3A39] leading-snug">
          {{ state.title }}
        </h1>
        <p v-if="state.startDate" class="text-xs text-[#3E3A39]/80">
          出發日期：{{ state.startDate }} · {{ state.transportMode === 'car' ? '自駕兜風模式' : '電車漫遊模式' }}
        </p>
      </header>

      <!-- 區塊一：航班與住宿卡片 -->
      <section
        v-show="activeSection === 'overview'"
        class="space-y-4 print:block"
      >
        <!-- 航班卡片 -->
        <div class="rounded-3xl bg-[#F6D27A]/40 border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2">
          <div class="flex items-center justify-between">
            <span class="inline-block rounded-full bg-[#F6D27A] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
              ✈ 航班資訊
            </span>
            <button
              type="button"
              class="text-xs font-bold underline underline-offset-4 print:hidden"
              @click="activeQrModal = 'boarding'"
            >
              開啟登機 QR →
            </button>
          </div>
          <div v-if="state.flight" class="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div class="rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] p-3">
              <p class="text-[11px] opacity-75">去程落地</p>
              <p class="text-base font-bold">{{ state.flight.arrivalTime }}</p>
              <p class="text-[11px] font-bold text-[#3E3A39]">{{ state.flight.outboundFlightNo || '待填班號' }}</p>
            </div>
            <div class="rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] p-3">
              <p class="text-[11px] opacity-75">回程起飛</p>
              <p class="text-base font-bold">{{ state.flight.departureTime }}</p>
              <p class="text-[11px] font-bold text-[#3E3A39]">{{ state.flight.returnFlightNo || '待填班號' }}</p>
            </div>
          </div>
          <p v-else class="text-xs text-[#3E3A39]/75 pt-1">
            尚未填寫班機資訊，可回到工作台上方「FLIGHT · 機票」卡片補充。
          </p>
        </div>

        <!-- 住宿資訊卡片 -->
        <div class="rounded-3xl bg-[#B9DAA5]/45 border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2.5">
          <span class="inline-block rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
            🏠 住宿資訊
          </span>
          <div v-if="allHotels.length > 0" class="space-y-2">
            <div
              v-for="h in allHotels"
              :key="`ehon-h-${h.id}`"
              class="rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] p-3 text-xs space-y-0.5"
            >
              <p class="font-bold text-sm">{{ h.place.name }}</p>
              <p class="text-[11px]">第 {{ h.checkInDay }} 天入住 → 第 {{ h.checkOutDay }} 天退房</p>
              <p v-if="h.note" class="text-[11px] opacity-75">{{ h.note }}</p>
            </div>
          </div>
          <p v-else class="text-xs text-[#3E3A39]/75">
            尚未填寫下榻飯店。
          </p>
        </div>

        <!-- 使用套票 -->
        <div
          v-if="usedPassesSummary.length > 0"
          class="rounded-3xl bg-[#F2A497]/35 border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2"
        >
          <span class="inline-block rounded-full bg-[#F2A497] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
            本趟票券
          </span>
          <ul class="space-y-1 text-xs">
            <li v-for="p in usedPassesSummary" :key="`ehon-pass-${p.id}`" class="font-bold">
              ・{{ p.name }}（{{ p.priceText }}）
            </li>
          </ul>
        </div>
      </section>

      <!-- 區塊二：每日行程（上方日期切換＋下方繪本時間軸） -->
      <section v-show="activeSection === 'schedule'" class="space-y-4 print:block">
        <!-- 日期切換按鈕列 -->
        <div class="flex flex-wrap gap-2 print:hidden">
          <button
            v-for="day in formattedDays"
            :key="`ehon-day-btn-${day.dayNumber}`"
            type="button"
            class="px-3.5 font-bold border-[2.5px] border-[#3E3A39] transition-transform active:scale-95 btn-h-sm"
            :class="
              activeDayNum === day.dayNumber
                ? 'bg-[#F2A497] shadow-[3px_3px_0_#3E3A39] -translate-y-0.5'
                : 'bg-white hover:bg-[#F6D27A]/40'
            "
            @click="selectDay(day.dayNumber)"
          >
            Day {{ day.dayNumber }}
            <span v-if="day.dateLabel" class="ml-1 font-normal">{{ day.dateLabel }}</span>
          </button>
        </div>

        <!-- 當日繪本時間軸（切換日期有彈跳效果） -->
        <div
          v-if="currentFormattedDay"
          :key="dayPopKey"
          class="animate-ehon-pop space-y-3"
        >
          <div
            v-for="(item, idx) in currentFormattedDay.items"
            :key="`ehon-item-${currentFormattedDay.dayNumber}-${idx}`"
            class="space-y-2"
          >
            <div class="rounded-3xl bg-white border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="rounded-full bg-[#F6D27A] border-2 border-[#3E3A39] px-2.5 py-0.5 text-[11px] font-bold">
                  {{ item.time?.arrivalTime }} – {{ item.time?.departTime }}
                </span>
                <div class="flex items-center gap-1.5">
                  <span
                    v-if="item.badge"
                    class="rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-2.5 py-0.5 text-[10px] font-bold"
                  >
                    {{ item.badge }}
                  </span>
                  <span
                    v-if="item.ticket?.purchased"
                    class="rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-2.5 py-0.5 text-[10px] font-bold"
                  >
                    ✓ {{ item.ticket.entryTime ? `已預約 ${item.ticket.entryTime}` : '已購票' }}
                  </span>
                  <span
                    v-if="isMustVisit(item.place)"
                    class="rounded-full bg-[#F2A497] border-2 border-[#3E3A39] px-2.5 py-0.5 text-[10px] font-bold"
                  >
                    ★ 必去
                  </span>
                </div>
              </div>

              <h3 class="text-base font-bold text-[#3E3A39]">
                {{ item.place.name }}
              </h3>
              <p class="text-xs text-[#3E3A39]/80 leading-relaxed">
                {{ item.place.summary }}
              </p>

              <div
                v-if="item.ticket?.purchased && (item.ticket.note || normalizeTicketUrl(item.ticket.ticketUrl))"
                class="pt-1 flex flex-wrap items-center gap-2"
              >
                <a
                  v-if="normalizeTicketUrl(item.ticket.ticketUrl)"
                  :href="normalizeTicketUrl(item.ticket.ticketUrl)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 rounded-full bg-[#A8D3E6] hover:bg-[#F6D27A] border-2 border-[#3E3A39] px-3 font-bold text-[#3E3A39] transition-colors btn-h-sm"
                >
                  開啟票券 <ExternalIcon />
                </a>
                <span
                  v-if="item.ticket.note"
                  class="text-[11px] font-bold text-[#3E3A39]/85"
                >
                  {{ item.ticket.note }}
                </span>
              </div>
            </div>

            <!-- 彩色交通方式小標籤 -->
            <div v-if="item.seg" class="pl-5 flex flex-wrap items-center gap-2 text-[11px]">
              <span
                class="inline-flex max-w-full items-center gap-1 break-words rounded-2xl border-2 border-[#3E3A39] px-3 py-0.5 font-bold leading-snug [overflow-wrap:anywhere]"
                :class="getTransportChipColor(item.seg.modeLabel)"
              >
                ↓ {{ item.seg.modeLabel }} · 約 {{ formatDurationShortZh(item.seg.minutes) }}
              </span>
              <span
                v-if="item.segPass"
                class="rounded-full bg-[#F2A497] border-2 border-[#3E3A39] px-2.5 py-0.5 font-bold"
              >
                套票：{{ item.segPass.name.split('（')[0] }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 區塊三：可打勾出發前清單與行李清單 -->
      <section v-show="activeSection === 'checklists'" class="space-y-4 print:block">
        <div class="rounded-3xl bg-[#B9DAA5]/35 border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
              ✓ 出發前清單
            </span>
            <span class="text-xs font-bold">
              {{ preTripList.filter((i) => i.done).length }} / {{ preTripList.length }}
            </span>
          </div>
          <ul class="space-y-2">
            <li v-for="item in preTripList" :key="item.id">
              <label class="flex items-center gap-2.5 rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] px-3 py-2 text-xs cursor-pointer">
                <input v-model="item.done" type="checkbox" class="h-4 w-4 accent-[#3E3A39]" />
                <span :class="item.done ? 'line-through opacity-55' : 'font-bold'">
                  {{ item.label }}
                </span>
              </label>
              <!-- eSIM 待辦下方直接給依國家產生的購買連結 -->
              <div
                v-if="item.id === 'pre-3' && esimGroups.length > 0"
                class="mt-1.5 ml-2 space-y-1.5"
              >
                <div
                  v-for="group in esimGroups"
                  :key="group.country"
                  class="flex flex-wrap items-center gap-1.5"
                >
                  <span class="text-[11px] font-bold text-[#3E3A39]/70">
                    {{ group.country }} eSIM：
                  </span>
                  <a
                    v-for="link in group.links"
                    :key="`${group.country}-${link.provider}`"
                    :href="link.url"
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    class="inline-flex items-center gap-1 rounded-full bg-white border-2 border-[#3E3A39] px-2.5 py-0.5 text-[11px] font-bold btn-h-sm"
                  >
                    <span>{{ link.provider }}</span>
                    <ExternalIcon />
                  </a>
                </div>
              </div>
            </li>
          </ul>
        </div>

        <div class="rounded-3xl bg-[#A8D3E6]/35 border-[3px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="rounded-full bg-[#A8D3E6] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
              🧳 行李清單
            </span>
            <span class="text-xs font-bold">
              {{ packingList.filter((i) => i.done).length }} / {{ packingList.length }}
            </span>
          </div>
          <ul class="space-y-2">
            <li v-for="item in packingList" :key="item.id">
              <label class="flex items-center gap-2.5 rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] px-3 py-2 text-xs cursor-pointer">
                <input v-model="item.done" type="checkbox" class="h-4 w-4 accent-[#3E3A39]" />
                <span :class="item.done ? 'line-through opacity-55' : 'font-bold'">
                  {{ item.label }}
                </span>
              </label>
            </li>
          </ul>
        </div>
      </section>
    </div>

    <!-- 登機證 & Visit Japan Web QR Code 快捷彈窗 -->
    <div
      v-if="activeQrModal"
      class="fixed inset-0 z-[60] bg-[#3E3A39]/70 flex items-center justify-center p-4 print:hidden"
      @click.self="activeQrModal = null"
    >
      <div class="w-full max-w-sm rounded-3xl bg-[#FFFCF6] border-[3px] border-[#3E3A39] shadow-[6px_6px_0_#3E3A39] p-5 space-y-4 text-center">
        <div class="flex items-center justify-between">
          <span class="rounded-full bg-[#F6D27A] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
            {{ activeQrModal === 'boarding' ? '✈ 登機證 QR Code' : isJapan ? '🇯🇵 Visit Japan Web QR' : isKorea ? '🇰🇷 入境檢疫 QR Code' : '入境文件 QR Code' }}
          </span>
          <button
            type="button"
            class="font-bold px-2 btn-h-sm"
            @click="activeQrModal = null"
          >
            關閉 ×
          </button>
        </div>

        <div class="rounded-2xl bg-white border-[3px] border-[#3E3A39] p-4 flex flex-col items-center justify-center min-h-[220px]">
          <img
            v-if="uploadedQrImages[activeQrModal]"
            :src="uploadedQrImages[activeQrModal]"
            alt="已上傳的 QR Code"
            class="max-h-56 w-auto object-contain"
          />
          <div v-else class="space-y-3 text-center">
            <!-- 可愛 QR 示意圖示 -->
            <svg viewBox="0 0 80 80" class="w-20 h-20 mx-auto" aria-hidden="true">
              <rect x="6" y="6" width="24" height="24" rx="4" fill="#F2A497" stroke="#3E3A39" stroke-width="3" />
              <rect x="13" y="13" width="10" height="10" rx="2" fill="#3E3A39" />
              <rect x="50" y="6" width="24" height="24" rx="4" fill="#A8D3E6" stroke="#3E3A39" stroke-width="3" />
              <rect x="57" y="13" width="10" height="10" rx="2" fill="#3E3A39" />
              <rect x="6" y="50" width="24" height="24" rx="4" fill="#B9DAA5" stroke="#3E3A39" stroke-width="3" />
              <rect x="13" y="57" width="10" height="10" rx="2" fill="#3E3A39" />
              <rect x="44" y="44" width="10" height="10" fill="#3E3A39" />
              <rect x="60" y="44" width="12" height="12" fill="#F6D27A" stroke="#3E3A39" stroke-width="2.5" />
              <rect x="44" y="60" width="28" height="12" fill="#3E3A39" />
            </svg>
            <p class="text-xs text-[#3E3A39]/80">
              上傳你的截圖後會保存在手機本機，過海關一秒點開掃描！
            </p>
          </div>
        </div>

        <label class="block w-full cursor-pointer rounded-2xl bg-[#F2A497] border-[2.5px] border-[#3E3A39] shadow-[3px_3px_0_#3E3A39] py-2.5 text-xs font-bold">
          <span>{{ uploadedQrImages[activeQrModal] ? '更換 QR Code 截圖' : '從相簿選擇 QR Code 截圖' }}</span>
          <input
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleQrUpload(activeQrModal, $event)"
          />
        </label>
      </div>
    </div>
  </div>
</template>
