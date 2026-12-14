<script setup lang="ts">
import { formatDurationShortZh, formatDurationZh } from '~/utils/routeMath'
import { normalizeTicketUrl } from '~/utils/sharedLinks'
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { getDestinationCurrency, resolveDestinationCountry } from '~/utils/destination'
import type { HotelStayItem, ItineraryPassItem, Place, PlaceTicketInfo, PlannerState } from '~/types/travel'

interface FormattedDayItem {
  place: Place
  time?: { arrivalTime: string; departTime: string; stayMinutes: number }
  badge: string | null
  seg: { distanceKm: number; minutes: number; modeLabel: string } | null
  segPass?: ItineraryPassItem
  ticket?: PlaceTicketInfo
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

const countdownLabel = computed(() => {
  const days = countdownDays.value
  if (days === null) return ''
  if (days > 0) return `出發倒數 ${days} 天`
  if (days === 0) return '就是今天出發！'
  return -days < props.state.days.length ? '旅途進行中' : '旅程已結束'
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

const packingList = ref<CheckItem[]>([
  { id: 'pack-1', label: '護照、登機證、信用卡與現金', done: false },
  { id: 'pack-2', label: '行動電源（請放隨身行李）與充電線', done: false },
  { id: 'pack-3', label: '常備藥品、OK 繃、防蚊或保暖貼', done: false },
  { id: 'pack-4', label: '好走的球鞋、折疊傘與輕便購物袋', done: false },
  { id: 'pack-5', label: '牙刷保養品與換洗衣物', done: false }
])

onMounted(() => {
  try {
    const savedCheck = localStorage.getItem(`tripfly_check_${props.state.id}`)
    if (savedCheck) {
      const parsed = JSON.parse(savedCheck)
      const mergeDone = (current: CheckItem[], saved: unknown) => {
        if (!Array.isArray(saved)) return current
        const doneById = new Map(
          saved
            .filter((item): item is CheckItem => Boolean(item && typeof item === 'object' && 'id' in item))
            .map((item) => [item.id, Boolean(item.done)])
        )
        return current.map((item) => ({ ...item, done: doneById.get(item.id) || false }))
      }
      preTripList.value = mergeDone(preTripList.value, parsed.pre)
      packingList.value = mergeDone(packingList.value, parsed.pack)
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

// 類別色系統：景點山吹黃、餐飲珊瑚粉、住宿水色、交通／航班若竹綠
type CategoryKind = 'sight' | 'dining' | 'lodging' | 'transport'
const CATEGORY_COLORS: Record<CategoryKind, string> = {
  sight: '#F6D27A',
  dining: '#F2A497',
  lodging: '#A8D3E6',
  transport: '#B9DAA5'
}

function categoryKind(item: FormattedDayItem): CategoryKind {
  const category = item.place.category || ''
  const text = `${item.place.name} ${item.place.tags.join(' ')}`
  if (item.badge === '住宿' || category.includes('住宿') || /飯店|酒店|旅館|民宿|Hotel/i.test(text)) return 'lodging'
  if (
    item.badge === '機場' ||
    category.includes('交通') ||
    /機場|空港|車站|駅|港口|碼頭|Airport|Station/i.test(text)
  ) return 'transport'
  if (
    ['早餐', '午餐', '下午茶', '晚餐', '宵夜'].includes(item.badge || '') ||
    category.includes('餐廳') ||
    category.includes('美食')
  ) return 'dining'
  return 'sight'
}

function categoryColor(item: FormattedDayItem): string {
  return CATEGORY_COLORS[categoryKind(item)]
}

// 當日代表插圖：挑最有辨識度的一站（必去優先，其次景點），依名稱選原創 SVG 題材
type DayIllustrationKind =
  | 'tower' | 'castle' | 'shrine' | 'sea' | 'mountain' | 'food'
  | 'train' | 'plane' | 'hotel' | 'park' | 'bridge' | 'onsen' | 'boat' | 'city'

function illustrationKindFor(item: FormattedDayItem): DayIllustrationKind {
  const text = `${item.place.name} ${item.place.category} ${item.place.tags.join(' ')}`
  if (/機場|空港|Airport/i.test(text)) return 'plane'
  if (/溫泉|湯|Onsen/i.test(text)) return 'onsen'
  if (/城堡|城|Castle/i.test(text)) return 'castle'
  if (/神社|寺|廟|宮|Shrine|Temple/i.test(text)) return 'shrine'
  if (/塔|Tower|展望/i.test(text)) return 'tower'
  if (/橋|Bridge/i.test(text)) return 'bridge'
  if (/海|灣|島|沙灘|港|Beach|Bay|Island/i.test(text)) return 'sea'
  if (/山|岳|高原|峽|Mountain/i.test(text)) return 'mountain'
  if (/公園|庭園|花園|森林|Park|Garden/i.test(text)) return 'park'
  if (/市場|餐廳|美食|食堂|咖啡|拉麵|燒肉|壽司/i.test(text) || categoryKind(item) === 'dining') return 'food'
  if (/車站|駅|列車|電車|地鐵|Station|Train/i.test(text)) return 'train'
  if (categoryKind(item) === 'lodging') return 'hotel'
  if (categoryKind(item) === 'transport') return 'train'
  return 'city'
}

const dayRepresentative = computed(() => {
  const items = currentFormattedDay.value?.items || []
  if (!items.length) return null
  const scored = items.map((item, idx) => ({
    item,
    idx,
    score:
      (isMustVisit(item.place) ? 100 : 0) +
      (categoryKind(item) === 'sight' ? 30 : categoryKind(item) === 'dining' ? 12 : 0) +
      Math.min(20, (item.time?.stayMinutes || item.place.stayMinutes || 0) / 10)
  }))
  const best = scored.sort((a, b) => b.score - a.score)[0]
  return { item: best.item, kind: illustrationKindFor(best.item) }
})

const headerTransportKind = computed(() =>
  props.state.transportMode === 'car' ? 'car' : props.state.transportMode === 'taxi' ? 'taxi' : 'train'
)
</script>

<template>
  <div
    id="trip-print-sheet"
    class="font-huninn max-w-md sm:max-w-xl mx-auto bg-[#FFFCF6] text-[#3E3A39] rounded-[28px] border-[3px] border-[#3E3A39] shadow-[6px_6px_0_#3E3A39] overflow-clip print:shadow-none print:max-w-none print:rounded-none"
  >
    <!-- 頂端固定選單（手機優先） -->
    <nav
      aria-label="繪本手冊分區導覽"
      class="sticky top-0 z-20 bg-[#FFFCF6] border-b-[3px] border-[#3E3A39] px-3 py-2.5 flex items-center justify-between gap-2 print:hidden"
    >
      <div class="flex items-center gap-1.5">
        <button
          v-for="tab in [
            { id: 'overview', label: '航班住宿', bg: 'bg-[#B9DAA5]' },
            { id: 'schedule', label: '每日行程', bg: 'bg-[#F6D27A]' },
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
            v-else-if="isKorea"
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
            v-else-if="isJapan"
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
          <!-- 其他目的地：飛機、雲朵與山丘，不亂套別的城市地標 -->
          <svg
            v-else
            viewBox="0 0 220 96"
            class="w-48 h-24 animate-ehon-float"
            aria-label="旅行手繪插圖"
          >
            <circle cx="184" cy="22" r="12" fill="#F6D27A" stroke="#3E3A39" stroke-width="3" />
            <path d="M18 84 Q58 58 96 78 T202 74 L202 90 L18 90 Z" fill="#B9DAA5" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
            <path d="M34 58 L92 34 L78 58 L104 48 L70 74 L66 60 Z" fill="#A8D3E6" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
            <path d="M126 34 C138 22 164 24 172 36 C184 36 194 43 194 51 C194 59 186 64 174 64 L136 64 C124 64 116 57 118 48 C119 42 122 37 126 34 Z" fill="#FFFCF6" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round" />
          </svg>
        </div>

        <!-- 頁首小交通插圖：依主要移動方式輕輕移動 -->
        <svg
          viewBox="0 0 40 30"
          class="animate-ehon-drift absolute bottom-3 right-3 h-8 w-11 opacity-90 print:hidden"
          aria-hidden="true"
        >
          <g v-if="headerTransportKind === 'train'" stroke="#3E3A39" stroke-width="2" stroke-linejoin="round">
            <rect x="7" y="5" width="26" height="16" rx="5" fill="#B9DAA5" />
            <rect x="11" y="9" width="7" height="6" rx="2" fill="#FFFCF6" />
            <rect x="22" y="9" width="7" height="6" rx="2" fill="#FFFCF6" />
            <path d="M4 26 H36 M11 21 L8 26 M29 21 L32 26" fill="none" stroke-linecap="round" />
          </g>
          <g v-else stroke="#3E3A39" stroke-width="2" stroke-linejoin="round">
            <path d="M6 20 L10 11 Q11 8 15 8 H25 Q29 8 31 12 L34 20 Z" fill="#B9DAA5" />
            <path d="M13 11 H20 V17 H10 Z M22 11 H27 L30 17 H22 Z" fill="#FFFCF6" />
            <circle cx="13" cy="22" r="3.5" fill="#F6D27A" />
            <circle cx="28" cy="22" r="3.5" fill="#F6D27A" />
            <path v-if="headerTransportKind === 'taxi'" d="M17 8 L19 4 H24 L26 8 Z" fill="#F6D27A" />
          </g>
        </svg>

        <div class="inline-flex items-center gap-2 bg-[#F6D27A] border-[2.5px] border-[#3E3A39] rounded-full px-3.5 py-1 text-xs font-bold">
          <span>{{ cityLabel }} {{ state.days.length }} 日小旅行</span>
          <span v-if="countdownDays !== null">
            · {{ countdownLabel }}
          </span>
        </div>

        <h1 class="text-2xl font-bold text-[#3E3A39] leading-snug">
          {{ state.title }}
        </h1>
        <p v-if="state.startDate" class="text-xs text-[#3E3A39]/80">
          出發日期：{{ state.startDate }} · {{ state.transportMode === 'car' ? '自駕兜風模式' : state.transportMode === 'taxi' ? '計程車輕鬆移動' : '大眾運輸漫遊模式' }}
        </p>
      </header>

      <!-- 區塊一：航班與住宿卡片 -->
      <section
        v-show="activeSection === 'overview'"
        class="space-y-4 print:block"
      >
        <!-- 航班卡片 -->
        <div class="rounded-3xl bg-[#B9DAA5]/40 border-[3px] border-l-[10px] border-[#3E3A39] border-l-[#B9DAA5] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2">
          <div class="flex items-center justify-between">
            <span class="inline-block rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
              ✈ 航班資訊
            </span>
            <span class="text-xs font-bold">出發前再確認班號與航廈</span>
          </div>
          <div v-if="state.flight" class="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div class="rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] p-3">
              <p class="text-[11px] opacity-75">去程{{ state.flight.outboundDepartTime ? ` ${state.flight.outboundDepartTime} 出發・` : '' }}落地</p>
              <p class="text-base font-bold">{{ state.flight.arrivalTime || '待填時間' }}</p>
              <p class="text-[11px] font-bold text-[#3E3A39]">{{ state.flight.outboundFlightNo || '待填班號' }}</p>
            </div>
            <div class="rounded-2xl bg-[#FFFCF6] border-2 border-[#3E3A39] p-3">
              <p class="text-[11px] opacity-75">回程起飛{{ state.flight.returnArrivalTime ? `・${state.flight.returnArrivalTime} 抵達` : '' }}</p>
              <p class="text-base font-bold">{{ state.flight.departureTime || '待填時間' }}</p>
              <p class="text-[11px] font-bold text-[#3E3A39]">{{ state.flight.returnFlightNo || '待填班號' }}</p>
            </div>
          </div>
          <p v-else class="text-xs text-[#3E3A39]/75 pt-1">
            尚未填寫班機資訊，可回到工作台上方「FLIGHT · 機票」卡片補充。
          </p>
        </div>

        <!-- 住宿資訊卡片 -->
        <div class="rounded-3xl bg-[#A8D3E6]/40 border-[3px] border-l-[10px] border-[#3E3A39] border-l-[#A8D3E6] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2.5">
          <span class="inline-block rounded-full bg-[#A8D3E6] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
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
          class="rounded-3xl bg-[#B9DAA5]/35 border-[3px] border-l-[10px] border-[#3E3A39] border-l-[#B9DAA5] p-4 shadow-[4px_4px_0_#3E3A39] space-y-2"
        >
          <span class="inline-block rounded-full bg-[#B9DAA5] border-2 border-[#3E3A39] px-3 py-0.5 text-xs font-bold">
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
        <!-- 當日代表插圖：原創 SVG，依當天最有辨識度的站選題 -->
        <div
          v-if="dayRepresentative"
          :key="`day-art-${dayPopKey}`"
          class="animate-ehon-slide flex items-center gap-3 rounded-3xl border-[3px] border-[#3E3A39] bg-white px-4 py-2.5 shadow-[4px_4px_0_#3E3A39]"
        >
          <svg viewBox="0 0 40 30" class="h-12 w-16 shrink-0" role="img" :aria-label="`今日代表：${dayRepresentative.item.place.name}`">
            <g stroke="#3E3A39" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <template v-if="dayRepresentative.kind === 'tower'">
                <path d="M20 3 L24 24 H16 Z" fill="#F6D27A" /><path d="M14 24 H26 M17 15 H23" fill="none" /><circle cx="20" cy="10" r="2.5" fill="#F2A497" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'castle'">
                <path d="M8 25 V14 H14 V9 H19 V14 H24 V9 H29 V14 H32 V25 Z" fill="#F6D27A" /><path d="M17 25 V19 Q20 16 23 19 V25" fill="#A8D3E6" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'shrine'">
                <path d="M6 8 Q20 4 34 8 M10 13 H30 M13 8 V25 M27 8 V25" fill="none" stroke="#F2A497" stroke-width="4" /><path d="M6 8 Q20 4 34 8 M10 13 H30 M13 8 V25 M27 8 V25" fill="none" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'sea'">
                <circle cx="31" cy="7" r="4" fill="#F6D27A" /><path d="M3 19 Q10 14 17 19 T31 19 T42 19 V27 H3 Z" fill="#A8D3E6" /><path d="M8 15 L20 15 L17 20 H11 Z" fill="#F2A497" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'mountain'">
                <path d="M3 25 L16 7 L23 16 L28 10 L37 25 Z" fill="#B9DAA5" /><path d="M12 12 L16 7 L20 12 L17 14 L14 12 Z" fill="#FFFCF6" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'food'">
                <path d="M7 18 H33 Q31 26 20 26 Q9 26 7 18 Z" fill="#F2A497" /><path d="M13 14 Q16 9 13 5 M21 14 Q24 9 21 5 M29 14 Q32 9 29 5" fill="none" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'train'">
                <rect x="7" y="5" width="26" height="16" rx="5" fill="#B9DAA5" /><rect x="11" y="9" width="7" height="6" rx="2" fill="#FFFCF6" /><rect x="22" y="9" width="7" height="6" rx="2" fill="#FFFCF6" /><path d="M4 26 H36 M11 21 L8 26 M29 21 L32 26" fill="none" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'plane'">
                <path d="M5 20 L35 7 L27 24 L21 18 L12 24 L14 17 Z" fill="#B9DAA5" /><circle cx="24" cy="14" r="2" fill="#FFFCF6" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'hotel'">
                <path d="M10 25 V10 L20 4 L30 10 V25 Z" fill="#A8D3E6" /><path d="M16 25 V18 H24 V25 M14 13 H18 M23 13 H27" fill="none" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'park'">
                <circle cx="15" cy="11" r="7" fill="#B9DAA5" /><circle cx="27" cy="14" r="5" fill="#F2A497" /><path d="M15 17 V25 M27 19 V25 M4 25 H36" fill="none" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'bridge'">
                <path d="M3 22 Q20 8 37 22 M8 18 V25 M20 14 V25 M32 18 V25 M3 25 H37" fill="none" /><path d="M3 22 Q20 8 37 22" fill="none" stroke="#A8D3E6" stroke-width="4" />
              </template>
              <template v-else-if="dayRepresentative.kind === 'onsen'">
                <path d="M8 20 H32 Q30 27 20 27 Q10 27 8 20 Z" fill="#A8D3E6" /><path d="M14 15 Q17 10 14 5 M22 15 Q25 10 22 5" fill="none" />
              </template>
              <template v-else>
                <path d="M7 25 V12 H15 V25 M17 25 V6 H26 V25 M28 25 V15 H34 V25" fill="#F6D27A" /><path d="M11 16 H12 M21 11 H22 M21 17 H22 M30 19 H31" fill="none" />
              </template>
            </g>
          </svg>
          <div class="min-w-0">
            <p class="text-[11px] font-bold text-[#3E3A39]/65">今日代表</p>
            <p class="truncate text-sm font-bold">{{ dayRepresentative.item.place.name }}</p>
          </div>
          <span class="ml-auto shrink-0 rounded-full border-2 border-[#3E3A39] px-2.5 py-0.5 text-[11px] font-bold" :style="{ backgroundColor: categoryColor(dayRepresentative.item) }">
            Day {{ currentFormattedDay?.dayNumber }}
          </span>
        </div>

        <!-- 日期切換按鈕列 -->
        <div class="flex flex-wrap gap-2 print:hidden">
          <button
            v-for="day in formattedDays"
            :key="`ehon-day-btn-${day.dayNumber}`"
            type="button"
            class="px-3.5 rounded-full font-bold border-[2.5px] border-[#3E3A39] transition-transform active:scale-95 btn-h-sm"
            :class="
              activeDayNum === day.dayNumber
                ? 'animate-ehon-pop bg-[#F6D27A] shadow-[3px_3px_0_#3E3A39] -translate-y-0.5'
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
            class="relative space-y-2 pl-6"
          >
            <span class="absolute bottom-0 left-[7px] top-4 w-[3px] rounded-full bg-[#3E3A39]/20" aria-hidden="true" />
            <span
              class="absolute left-0 top-4 h-[17px] w-[17px] rounded-full border-[3px] border-[#3E3A39]"
              :style="{ backgroundColor: categoryColor(item) }"
              aria-hidden="true"
            />
            <div
              class="rounded-3xl bg-white border-[3px] border-l-[10px] border-[#3E3A39] p-4 shadow-[4px_4px_0_#3E3A39] space-y-1.5"
              :style="{ borderLeftColor: categoryColor(item) }"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="rounded-full border-2 border-[#3E3A39] px-2.5 py-0.5 text-[11px] font-bold" :style="{ backgroundColor: categoryColor(item) }">
                  {{ item.time?.arrivalTime }} – {{ item.time?.departTime }}
                </span>
                <div class="flex items-center gap-1.5">
                  <span
                    v-if="item.badge"
                    class="rounded-full border-2 border-[#3E3A39] px-2.5 py-0.5 text-[10px] font-bold"
                    :style="{ backgroundColor: categoryColor(item) }"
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
                class="inline-flex max-w-full items-center gap-1 break-words rounded-2xl border-2 border-[#3E3A39] bg-[#B9DAA5] px-3 py-0.5 font-bold leading-snug [overflow-wrap:anywhere]"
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

  </div>
</template>
