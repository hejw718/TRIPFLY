<script setup lang="ts">
import BottomSheet from '~/components/ui/BottomSheet.vue'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'
import TripFullImageCard, { type ImageCardTheme } from '~/components/planner/TripFullImageCard.vue'
import { exportTripToExcel } from '~/utils/exportExcel'
import { copyText } from '~/utils/clipboard'
import {
  deliverPng,
  isMobileOrInAppBrowser,
  renderElementToPng,
  triggerPngDownload
} from '~/utils/exportTripImage'
import { encodePlannerSharePayload } from '~/utils/routeMath'
import {
  buildTripExportModel,
  formatTripAsAiImagePrompt,
  formatTripAsLineText
} from '~/utils/tripExportModel'
import type { PlannerState } from '~/types/travel'
import { DEFAULT_TRIP_THEME, THEME_PAPER_BG, TRIP_THEME_OPTIONS, buildHandbookShareUrl, parseTripTheme, type TripThemeId } from '~/utils/tripTheme'
import { SEASON_LABEL, decorSeasonFor } from '~/utils/bookSeason'
import { SEASON_STYLE_OPTIONS, readSeasonStyleLocal, resolveSeasonStyle, saveSeasonStyle, seasonStyleToValue, type SeasonCard, type SeasonCardStyle } from '~/utils/seasonStyle'
import { seasonPalette } from '~/utils/seasonPalette'

const THEME_THUMB_IMAGE: Partial<Record<TripThemeId, string>> = {
  'editorial-line': '/illustrations/themes/editorial-line.jpg',
  'kawaii-craft': '/illustrations/themes/kawaii-craft.jpg',
  papercut: '/illustrations/themes/papercut.jpg',
  cinema: '/illustrations/themes/cinema.jpg'
}

const props = withDefaults(
  defineProps<{
    open?: boolean
    /** Step4 攤平模式：不開 Bottom Sheet，內容直接渲染在分頁主畫面 */
    inline?: boolean
    /** Step4 右欄主角框：套用炭褐實線框＋微偏移陰影（doodle-card） */
    heroCard?: boolean
    state: PlannerState
    cityLabel?: string
    initialTheme?: TripThemeId | null
    /** 手冊頁目前套用的季節款式（含網址 ?season=）；規劃器不傳，讀裝置與行程存的 */
    initialSeasonStyle?: SeasonCardStyle | null
    /** 雲端手冊網址（規劃器傳入）：有就分享這個，旅伴看到的會跟著編輯更新 */
    handbookUrl?: string
  }>(),
  {
    open: false,
    inline: false,
    cityLabel: '',
    initialTheme: null,
    initialSeasonStyle: undefined,
    handbookUrl: ''
  }
)

const emit = defineEmits<{
  (e: 'close'): void
  /** 選了風格：規劃器／手冊頁存進行程 handbookTheme，旅伴打開手冊就是這個風格 */
  (e: 'update:theme', theme: TripThemeId): void
  /** 選了季節款式：存進行程 handbookSeasonStyle，手冊與圖片同一個款式 */
  (e: 'update:season-style', style: SeasonCardStyle | null): void
}>()

const router = useRouter()
// 轉 PNG 的底色＝各風格卡片底色（圓角外露的地方不會變白邊）
const { trackEvent } = useAnalytics()

// 行程存的可能是舊風格代號（換新四款前），一律經 parseTripTheme 對應
const selectedTheme = ref<ImageCardTheme>(parseTripTheme(props.initialTheme || props.state.handbookTheme) || DEFAULT_TRIP_THEME)
// 手冊頁切換風格後再打開面板，跟著換
watch(
  () => props.initialTheme || props.state.handbookTheme,
  (t) => {
    const parsed = parseTripTheme(t)
    if (parsed) selectedTheme.value = parsed
  }
)
function selectTheme(theme: TripThemeId) {
  selectedTheme.value = theme
  emit('update:theme', theme)
  // 選 5 款主打風格時自動關閉季節限定，兩者互斥不疊加打架
  if (seasonChoice.value !== null) {
    seasonChoice.value = null
    saveSeasonStyle(props.state.id, null)
    emit('update:season-style', null)
  }
}
// 季節裝飾（看出發日月份）跟手冊同一個款式：網址／手冊頁目前的 ＞ 這台裝置 ＞ 行程存的，
// 沒選過預設繪本風。圖片版面擠到要縮字（超長行程全程圖）時先讓位，手冊上還是有
const decorSeason = computed(() => decorSeasonFor(props.state.startDate))
const seasonChoice = ref<SeasonCardStyle | null>(null)

// 「季節版圖卡」：整張換成節慶設計、不套主題。預設關——
// 預設走「主題為底＋季節裝飾頭尾」，跟出門手冊同一套疊加規則，
// 不然使用者選的風格在手冊看得到、在分享圖裡卻消失（7 款塌成 2 款）。
// 只影響匯出的圖，所以記在這台裝置就好。
const SEASON_FULL_KEY = (tripId: string) => `tripfly_season_full_card_${tripId}`
const seasonFullCard = ref(false)
function toggleSeasonFullCard() {
  seasonFullCard.value = !seasonFullCard.value
  try {
    localStorage.setItem(SEASON_FULL_KEY(props.state.id), seasonFullCard.value ? '1' : '0')
  } catch {
    // 無痕模式忽略
  }
}
const seasonSuppressedForLongTrip = computed(
  () =>
    Boolean(seasonChoice.value) &&
    !isDayMode.value &&
    (model.value.daysCount > 8 || model.value.totalStops > 60)
)
const seasonCard = computed<SeasonCard | null>(() =>
  decorSeason.value && seasonChoice.value && !seasonSuppressedForLongTrip.value
    ? { season: decorSeason.value, style: seasonChoice.value }
    : null
)
function refreshSeasonChoice() {
  try {
    seasonFullCard.value = localStorage.getItem(SEASON_FULL_KEY(props.state.id)) === '1'
  } catch {
    seasonFullCard.value = false
  }
  seasonChoice.value =
    props.initialSeasonStyle !== undefined
      ? props.initialSeasonStyle
      : resolveSeasonStyle({ local: readSeasonStyleLocal(props.state.id), saved: props.state.handbookSeasonStyle })
}
function selectSeasonStyle(style: SeasonCardStyle | null) {
  seasonChoice.value = style
  saveSeasonStyle(props.state.id, style)
  emit('update:season-style', style)
}
const captureHostRef = ref<HTMLElement | null>(null)
const captureCardRef = ref<InstanceType<typeof TripFullImageCard> | null>(null)

// 預覽卡固定 390px 設計寬：依容器實際寬度等比例縮放並把版面寬高一起縮，
// 手機上完整置中、不水平捲動（固定 scale 只縮視覺不縮版面，仍會溢出）
const previewHostRef = ref<HTMLElement | null>(null)
const previewCardRef = ref<HTMLElement | null>(null)
const previewScale = ref(1)
const previewCardHeight = ref(0)
let previewResizeObserver: ResizeObserver | null = null

function measurePreview() {
  const host = previewHostRef.value
  const card = previewCardRef.value
  if (!host) return
  const avail = host.clientWidth - 32 // 扣掉預覽框左右內距，繪本粗框陰影不貼邊
  previewScale.value = avail > 0 ? Math.min(1, avail / 390) : 1
  if (card) previewCardHeight.value = card.offsetHeight
}

const isActive = computed(() => props.inline || props.open)
// 每次打開面板重讀季節款式（手冊頁可能剛換過）
watch(isActive, (active) => { if (active) { refreshSeasonChoice(); if (!props.inline) trackEvent('handbook_view', { source: 'export_modal', city: props.state.cityId || '' }) } }, { immediate: true })

async function setupPreviewObserver() {
  await nextTick()
  measurePreview()
  if (previewHostRef.value && typeof ResizeObserver !== 'undefined') {
    previewResizeObserver?.disconnect()
    previewResizeObserver = new ResizeObserver(() => measurePreview())
    previewResizeObserver.observe(previewHostRef.value)
    if (previewCardRef.value) previewResizeObserver.observe(previewCardRef.value)
  }
}

watch(isActive, async (active) => {
  if (!active) {
    previewResizeObserver?.disconnect()
    previewResizeObserver = null
    return
  }
  await setupPreviewObserver()
})

onMounted(() => {
  if (props.inline) void setupPreviewObserver()
})

onBeforeUnmount(() => previewResizeObserver?.disconnect())

const generatingPng = ref(false)
const pngDoneMessage = ref('')
const previewPngUrl = ref('')
const previewPngFileName = ref('')
const copiedText = ref(false)
const copiedPrompt = ref(false)
const sharedLinkMessage = ref('')
const exportingExcel = ref(false)
const exportedExcelDone = ref(false)
const actionError = ref('')
const previewExpanded = ref(false)
const zoomPreviewOpen = ref(false)
const showOtherFormats = ref(false)

// 圖片形式：全程一張長圖（預設）或一天一張；四種風格兩者通用
type ImageMode = 'full' | 'day'
const imageMode = ref<ImageMode>('full')
const imageModeOptions: Array<{ id: ImageMode; label: string }> = [
  { id: 'full', label: '全程一張' },
  { id: 'day', label: '一天一張' }
]
const isDayMode = computed(() => imageMode.value === 'day')
const selectedDayNumber = ref(1)
/** 傳給圖片卡：一天一張才指定天數，全程傳 null */
const cardDayNumber = computed(() => (isDayMode.value ? selectedDayNumber.value : null))

// 與出門手冊共用同一套風格主題：選一次，圖與手冊連結同風格
const themeOptions = TRIP_THEME_OPTIONS

// 唯一資料源：所有輸出（PNG / LINE / Excel / A4 列印）共用同一份 Model
const model = computed(() => buildTripExportModel(props.state, props.cityLabel))

// 全程一張長圖：天數／站數多時字會自動縮小，先講清楚不要默默糊掉（一天一張不會）
const isLongTrip = computed(
  () => !isDayMode.value && (model.value.daysCount > 5 || model.value.totalStops > 35)
)
const isVeryLongTrip = computed(() => model.value.daysCount > 8 || model.value.totalStops > 60)

watch(isActive, (active) => {
  if (!active) return
  const initial = parseTripTheme(props.initialTheme)
  if (initial) selectedTheme.value = initial
  // 行程天數可能變少：選的天超出就回到第 1 天
  if (!model.value.days.some((d) => d.dayNumber === selectedDayNumber.value)) {
    selectedDayNumber.value = model.value.days[0]?.dayNumber ?? 1
  }
  previewPngUrl.value = ''
  previewPngFileName.value = ''
  pngDoneMessage.value = ''
  actionError.value = ''
})

// 切換風格時清掉上一張預覽圖，避免誤存舊圖；AI Prompt 連動同一風格，複製回饋也重置
watch([selectedTheme, seasonCard], async () => {
  previewPngUrl.value = ''
  previewPngFileName.value = ''
  pngDoneMessage.value = ''
  copiedPrompt.value = false
  // 切風格後預覽卡高度不同（地圖風多小圖）：重測縮放與高度，預覽即時重繪不殘留舊風格
  await nextTick()
  measurePreview()
  void setupPreviewObserver()
})

// 切換圖片形式或天數：同樣清掉舊圖，預覽高度重測
watch([imageMode, selectedDayNumber], async () => {
  previewPngUrl.value = ''
  previewPngFileName.value = ''
  pngDoneMessage.value = ''
  await nextTick()
  measurePreview()
  void setupPreviewObserver()
})

// 檔名、分享標題、完成訊息：依全程／單日
const pngLabels = computed(() => {
  if (!isDayMode.value) {
    return {
      fileSuffix: '全程行程圖',
      shareTitle: `${model.value.title}｜全程行程圖`,
      doneMessage: '已下載全程行程圖片',
      alt: `${model.value.title} 全程行程圖片`
    }
  }
  const n = selectedDayNumber.value
  return {
    fileSuffix: `第${n}天`,
    shareTitle: `${model.value.title}｜第 ${n} 天`,
    doneMessage: `已下載第 ${n} 天圖片`,
    alt: `${model.value.title} 第 ${n} 天行程圖片`
  }
})

function buildSafeFileName(suffix: string): string {
  const base = (model.value.title || `${model.value.cityLabel}行程`).replace(/[\\/:*?"<>|]/g, '_')
  return `${base}_${suffix}.png`
}

async function handleExportPng() {
  if (generatingPng.value || model.value.days.length === 0) return
  generatingPng.value = true
  actionError.value = ''
  pngDoneMessage.value = ''

  try {
    // 順路藍圖先等實際道路線形載入（逾時自動退回直線示意，不卡產圖）
    await captureCardRef.value?.waitForRoutes()
    await nextTick()
    const targetEl = captureHostRef.value?.firstElementChild as HTMLElement | null
    if (!targetEl) {
      throw new Error('找不到行程卡渲染區域')
    }

    // 只有整張換成季節卡時才用白底；裝飾層模式仍然跟著主題的紙張底色
    const bgColor =
      seasonCard.value ? '#FFFFFF' : (THEME_PAPER_BG[selectedTheme.value] ?? '#FFFFFF')
    const labels = pngLabels.value
    const fileName = buildSafeFileName(labels.fileSuffix)
    const { blob, dataUrl } = await renderElementToPng(targetEl, fileName, {
      width: 390,
      scale: 2,
      backgroundColor: bgColor
    })

    previewPngUrl.value = dataUrl
    previewPngFileName.value = fileName

    trackEvent('export_png', {
      city: model.value.cityId,
      days_count: model.value.daysCount,
      image_mode: imageMode.value,
      ...(isDayMode.value ? { day_number: selectedDayNumber.value } : {}),
      theme: selectedTheme.value,
      ...(seasonCard.value ? { season_card: `${seasonCard.value.season}-${seasonCard.value.style}` } : {})
    })

    // 行動裝置優先呼叫原生分享（可直接傳 LINE 或存相簿）；不支援（例如 LINE 內建瀏覽器）留預覽長按；桌機下載
    const delivered = await deliverPng(blob, dataUrl, fileName, labels.shareTitle)
    pngDoneMessage.value = {
      shared: '已開啟分享選單，可直接傳到 LINE 或存入相簿',
      cancelled: '圖片已產生，下方長按圖片也可儲存或轉傳',
      preview: '圖片已產生，請長按下方圖片儲存到相簿或轉傳 LINE',
      downloaded: labels.doneMessage,
    }[delivered]
  } catch {
    actionError.value = '圖片產生失敗，預覽還在，請再按一次儲存／分享。'
  } finally {
    generatingPng.value = false
  }
}

function currentHandbookUrl(): string {
  return buildHandbookShareUrl(window.location.origin, {
    tripId: props.state.id || 'new',
    cloudUrl: props.handbookUrl || undefined,
    theme: selectedTheme.value,
    savedTheme: props.state.handbookTheme,
    season: seasonChoice.value,
    savedSeason: props.state.handbookSeasonStyle,
    encode: () =>
      encodePlannerSharePayload({
        ...props.state,
        handbookTheme: selectedTheme.value,
        handbookSeasonStyle: seasonStyleToValue(seasonChoice.value)
      })
  })
}

// 複製被瀏覽器擋下時的備援：把內容攤開成可全選的文字框，不默默沒反應
const copyFallbackText = ref('')

async function handleShareHandbookLink() {
  actionError.value = ''
  sharedLinkMessage.value = ''
  copyFallbackText.value = ''
  if (!import.meta.client) return

  const shareUrl = currentHandbookUrl()
  const shareTitle = `${model.value.title}｜出門手冊`
  const shareText = `我用直直走排好的 ${model.value.cityLabel} ${model.value.daysCount} 天行程（共 ${model.value.totalStops} 站），點開就能看地圖導航或複製自己改：`

  if (isMobileOrInAppBrowser() && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl
      })
      trackEvent('share_handbook_link', { city: model.value.cityId, method: 'native_share', theme: selectedTheme.value })
      sharedLinkMessage.value = '已開啟分享選單'
      return
    } catch (err: unknown) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : ''
      if (name === 'AbortError') return
    }
  }

  if (await copyText(`${shareText}\n${shareUrl}`)) {
    trackEvent('share_handbook_link', { city: model.value.cityId, method: 'clipboard', theme: selectedTheme.value })
    sharedLinkMessage.value = '✓ 連結複製好了，貼到 LINE 就好'
    setTimeout(() => {
      sharedLinkMessage.value = ''
    }, 3000)
    return
  }
  copyFallbackText.value = `${shareText}\n${shareUrl}`
  actionError.value = '瀏覽器擋下了自動複製，下面文字框裡的內容長按全選就能複製。'
}

async function handleCopyAiPrompt() {
  actionError.value = ''
  const promptText = formatTripAsAiImagePrompt(model.value, selectedTheme.value)
  if (!import.meta.client) return
  try {
    if (!(await copyText(promptText))) throw new Error('copy failed')
    trackEvent('copy_ai_image_prompt', {
      city: model.value.cityId,
      days_count: model.value.daysCount,
      style: selectedTheme.value
    })
    copiedPrompt.value = true
    setTimeout(() => {
      copiedPrompt.value = false
    }, 3500)
  } catch {
    actionError.value = '複製失敗，請確認瀏覽器剪貼簿權限。'
  }
}

async function handleCopyLineText() {
  actionError.value = ''
  copyFallbackText.value = ''
  if (!import.meta.client) return
  const text = formatTripAsLineText(model.value, currentHandbookUrl())
  if (await copyText(text)) {
    trackEvent('copy_line_text', {
      city: model.value.cityId,
      days_count: model.value.daysCount
    })
    copiedText.value = true
    setTimeout(() => {
      copiedText.value = false
    }, 3000)
    return
  }
  // 複製失敗要有明確反應＋備援：攤開文字框讓使用者自己全選複製
  copyFallbackText.value = text
  actionError.value = '瀏覽器擋下了自動複製，下面文字框裡的內容長按全選就能複製。'
}

async function handleExportExcel() {
  if (exportingExcel.value) return
  exportingExcel.value = true
  actionError.value = ''
  try {
    await exportTripToExcel(props.state, model.value.cityLabel, model.value)
    trackEvent('export_excel', {
      city: model.value.cityId,
      days_count: model.value.daysCount
    })
    exportedExcelDone.value = true
    setTimeout(() => {
      exportedExcelDone.value = false
    }, 3000)
  } catch {
    actionError.value = 'Excel 匯出失敗，請重新整理後再試一次。'
  } finally {
    exportingExcel.value = false
  }
}

function handleOpenPrintPage() {
  actionError.value = ''
  const targetId = props.state.id || 'new'
  if (import.meta.client) {
    try {
      sessionStorage.setItem(`tripfly_print_snapshot_${targetId}`, JSON.stringify(props.state))
    } catch {
      // 若 sessionStorage 不可用，改靠 ?data= 傳遞
    }
  }
  const token = encodePlannerSharePayload(props.state)
  emit('close')
  router.push(`/trip/${encodeURIComponent(targetId)}/print?data=${encodeURIComponent(token)}`)
}
</script>

<template>
  <component
    :is="inline ? 'div' : BottomSheet"
    :open="open"
    label="傳給旅伴"
    panel-class="max-w-xl max-h-[88vh] flex flex-col"
    :class="inline ? (heroCard ? 'doodle-card w-full overflow-hidden' : 'paper-panel w-full overflow-hidden') : undefined"
    @close="emit('close')"
  >
    <!-- 頂部標題列（攤平模式由分頁標題承擔，不重複） -->
    <div v-if="!inline" class="flex items-center justify-between gap-3 px-5 pt-1 pb-3 border-b border-[#E5ECEF]">
      <div class="min-w-0">
        <h2 class="text-card font-bold text-[#3D2C24] truncate">傳給旅伴</h2>
        <p class="text-desc text-[#736862] truncate">{{ model.title }}</p>
      </div>
      <button
        type="button"
        class="text-desc h-[34px] px-3 rounded-full border border-[#DDD3C4] font-medium text-[#736862] hover:text-[#3D2C24] shrink-0"
        aria-label="關閉"
        @click="emit('close')"
      >
        關閉
      </button>
    </div>

    <!-- 可捲動內容區：上方選風格；左邊動作清單（一列一件事＋小按鈕），寬螢幕右邊放圖片預覽 -->
    <div
      data-scroll-lock-allow
      :class="inline ? 'px-5 py-5 sm:px-6' : 'flex-1 overflow-y-auto overscroll-contain px-5 py-4'"
    >
      <p
        v-if="model.totalStops === 0"
        class="text-desc mb-4 rounded-xl bg-[#FDF2EC] border border-[#E8CFC4] px-3.5 py-2.5 font-medium text-[#9A3E20]"
      >
        這份行程還沒有站點，匯出會是空的。建議先加站再匯出。
      </p>
      <p
        v-if="actionError"
        class="text-desc mb-4 rounded-xl bg-[#FDF2EC] border border-[#E8CFC4] px-3.5 py-2.5 font-medium text-[#9A3E20]"
      >
        {{ actionError }}
      </p>
      <textarea
        v-if="copyFallbackText"
        :value="copyFallbackText"
        readonly
        rows="8"
        class="text-desc mb-4 w-full rounded-xl border border-[#DDD3C4] bg-white px-3.5 py-2.5 text-[#3D2C24]"
        aria-label="手動複製內容"
        @focus="($event.target as HTMLTextAreaElement).select()"
        @click="($event.target as HTMLTextAreaElement).select()"
      />

      <!-- 精簡四層：① 挑個樣子・存成圖片 → ② 傳連結給旅伴（看／共編並排）→ ③ 公開到精選行程（外露）→ ④ 其他格式一排 -->
      <div class="divide-y divide-[#EDE6DA]">
        <!-- 1. 挑個樣子・存成圖片：左選（手機1排／桌機2排上下捲動）× 右即時預覽畫面 -->
        <div class="pb-4 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-card font-bold text-[#3D2C24]">{{ isDayMode ? `存成圖片（第 ${selectedDayNumber} 天）` : '挑個樣子・存成圖片' }}</p>
              <p class="text-desc text-[#736862]">
                {{ pngDoneMessage || '手冊和圖片一起換樣子' }}
              </p>
            </div>
            <button
              type="button"
              class="btn-line doodle-press h-9 shrink-0 px-4 text-desc font-semibold disabled:opacity-60"
              :disabled="generatingPng || model.days.length === 0"
              @click="handleExportPng"
            >
              {{ generatingPng ? '產生中…' : '儲存圖片' }}
            </button>
          </div>

          <!-- 全程一張／一天一張切換 -->
          <div class="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="圖片形式">
            <button
              v-for="opt in imageModeOptions"
              :key="opt.id"
              type="button"
              role="radio"
              :aria-checked="imageMode === opt.id"
              class="text-desc h-7 px-3 rounded-full border whitespace-nowrap transition-colors"
              :class="
                imageMode === opt.id
                  ? 'border-[#3D2C24] bg-[#DCEFE0] text-[#3D2C24] font-semibold'
                  : 'border-[#DDD3C4] bg-white text-[#736862] hover:border-[#3D2C24]'
              "
              @click="imageMode = opt.id"
            >
              {{ opt.label }}
            </button>
            <template v-if="isDayMode && model.days.length > 1">
              <span class="mx-0.5 h-4 w-px bg-[#DDD3C4]" aria-hidden="true" />
              <button
                v-for="day in model.days"
                :key="`export-day-tab-${day.dayNumber}`"
                type="button"
                class="text-desc h-7 px-2.5 rounded-full border whitespace-nowrap transition-colors"
                :class="
                  selectedDayNumber === day.dayNumber
                    ? 'border-[#3D2C24] bg-[#DCEFE0] text-[#3D2C24] font-semibold'
                    : 'border-[#DDD3C4] bg-white text-[#736862]'
                "
                @click="selectedDayNumber = day.dayNumber"
              >
                第 {{ day.dayNumber }} 天
              </button>
            </template>
          </div>

          <!-- 左選風格（手機 1 排、桌機 2 排，固定高上下捲動不爆版）× 右側即時預覽畫面 -->
          <div class="flex items-stretch gap-2.5 rounded-2xl border border-[#EDE6DA] bg-[#FAF8F3] p-2.5 sm:gap-3 sm:p-3">
            <!-- 左側縮圖選擇欄 -->
            <div
              data-scroll-lock-allow
              class="h-[330px] w-[92px] shrink-0 overflow-y-auto overscroll-contain pr-1 sm:w-[184px]"
              role="radiogroup"
              aria-label="選個樣子"
              data-testid="season-style-picker"
            >
              <div class="grid grid-cols-1 gap-1.5 p-1 sm:grid-cols-2">
                <!-- 5 款主打風格 -->
                <button
                  v-for="opt in themeOptions"
                  :key="opt.id"
                  type="button"
                  role="radio"
                  :aria-checked="!seasonChoice && selectedTheme === opt.id"
                  class="flex flex-col items-center gap-1 rounded-xl p-1 text-center transition-all"
                  :class="
                    !seasonChoice && selectedTheme === opt.id
                      ? 'bg-white shadow-sm ring-1 ring-[#3D2C24]'
                      : 'hover:bg-white/70'
                  "
                  @click="selectTheme(opt.id)"
                >
                  <span
                    class="flex h-12 w-full items-center justify-center overflow-hidden rounded-lg border transition-colors"
                    :class="!seasonChoice && selectedTheme === opt.id ? 'border-[#3D2C24]' : 'border-[#E6DDD0]'"
                    :style="{ backgroundColor: THEME_PAPER_BG[opt.id] }"
                  >
                    <img
                      v-if="THEME_THUMB_IMAGE[opt.id]"
                      :src="THEME_THUMB_IMAGE[opt.id]"
                      alt=""
                      aria-hidden="true"
                      class="h-full w-full"
                      :class="opt.id === 'editorial-line' ? 'object-contain mix-blend-multiply p-0.5' : 'object-cover'"
                    />
                    <span
                      v-else
                      class="flex flex-col items-center justify-center font-mono-num text-[10px] font-black leading-tight text-[#142E4C]"
                      aria-hidden="true"
                    >
                      <span class="text-[#E85D2A]">✈</span>
                      <span>TPE·KIX</span>
                    </span>
                  </span>
                  <span
                    class="w-full truncate text-mini leading-tight"
                    :class="!seasonChoice && selectedTheme === opt.id ? 'font-bold text-[#3D2C24]' : 'font-medium text-[#736862]'"
                  >
                    {{ opt.label }}
                  </span>
                </button>

                <!-- 季節限定：直接接在同清單裡並掛上小角標，未來新增再多款也不佔額外高度 -->
                <template v-if="decorSeason">
                  <button
                    v-for="opt in SEASON_STYLE_OPTIONS.filter((o) => o.id !== null)"
                    :key="`season-${opt.label}`"
                    type="button"
                    role="radio"
                    :aria-checked="seasonChoice === opt.id"
                    class="relative flex flex-col items-center gap-1 rounded-xl p-1 text-center transition-all"
                    :class="
                      seasonChoice === opt.id
                        ? 'bg-white shadow-sm ring-1 ring-[#B5432E]'
                        : 'hover:bg-white/70'
                    "
                    @click="selectSeasonStyle(opt.id)"
                  >
                    <span class="pointer-events-none absolute right-1 top-1 z-10 rounded-full bg-[#B5432E] px-1.5 py-px text-[10px] font-bold leading-tight text-white">
                      {{ SEASON_LABEL[decorSeason] }}
                    </span>
                    <span
                      class="relative block h-12 w-full overflow-hidden rounded-lg border transition-colors"
                      :class="seasonChoice === opt.id ? 'border-[#B5432E]' : 'border-[#E6DDD0]'"
                      :style="{ backgroundColor: opt.id ? seasonPalette(decorSeason, opt.id).bg1 : '#FAF8F3' }"
                    >
                      <img
                        v-if="decorSeason === 'winter' && opt.id === 'cozy'"
                        src="/illustrations/season/winter-snow-hero.webp"
                        alt=""
                        aria-hidden="true"
                        class="h-full w-full object-cover"
                      />
                      <img
                        v-else-if="decorSeason === 'winter' && opt.id === 'sticker'"
                        src="/illustrations/season/winter-advent-hero.webp"
                        alt=""
                        aria-hidden="true"
                        class="h-full w-full object-cover"
                      />
                      <img
                        v-else-if="decorSeason === 'spring' && opt.id === 'cozy'"
                        src="/illustrations/season/spring-sakura-hero.webp"
                        alt=""
                        aria-hidden="true"
                        class="h-full w-full object-cover"
                      />
                      <img
                        v-else-if="decorSeason === 'spring' && opt.id === 'sticker'"
                        src="/illustrations/season/spring-outing-hero.webp"
                        alt=""
                        aria-hidden="true"
                        class="h-full w-full object-cover"
                      />
                      <span v-else-if="opt.id" class="absolute bottom-0 left-1/2 block w-[390px] origin-bottom -translate-x-1/2 scale-[0.24]">
                        <SeasonDecor :season="decorSeason" :variant="opt.id" part="bottom" />
                      </span>
                    </span>
                    <span
                      class="w-full truncate text-mini leading-tight"
                      :class="seasonChoice === opt.id ? 'font-bold text-[#B5432E]' : 'font-medium text-[#736862]'"
                    >
                      {{ decorSeason === 'winter' ? (opt.id === 'cozy' ? '冬日雪景' : '聖誕送禮') : decorSeason === 'spring' ? (opt.id === 'cozy' ? '櫻花野餐' : '春日郊遊') : opt.label }}
                    </span>
                  </button>
                </template>
              </div>
            </div>

            <!-- 右側即時圖片預覽（截圖走離屏原尺寸節點，不截這裡） -->
            <div v-if="model.days.length" class="flex min-w-0 flex-1 flex-col">
              <div
                ref="previewHostRef"
                role="button"
                tabindex="0"
                aria-label="點一下放大預覽行程圖片"
                class="group relative cursor-zoom-in select-none [-webkit-user-select:none] overflow-hidden rounded-xl border border-[#E6DDD0] bg-white px-2 pt-2 pb-2 transition-colors hover:border-[#3D2C24]"
                :class="previewExpanded ? '' : 'h-[294px]'"
                @click="zoomPreviewOpen = true"
                @keydown.enter.prevent="zoomPreviewOpen = true"
                @keydown.space.prevent="zoomPreviewOpen = true"
              >
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-full border border-[#3D2C24]/25 bg-[#FAF8F3]/92 px-2 py-0.5 text-mini font-semibold text-[#3D2C24] shadow-sm backdrop-blur-xs"
                >
                  放大看
                </span>
                <div
                  class="mx-auto"
                  :style="{
                    width: `${390 * previewScale}px`,
                    height: previewCardHeight ? `${previewCardHeight * previewScale}px` : undefined
                  }"
                >
                  <div
                    ref="previewCardRef"
                    class="origin-top-left"
                    :style="{ transform: `scale(${previewScale})` }"
                  >
                    <TripFullImageCard
                      :key="`${selectedTheme}-${seasonCard ? `${seasonCard.season}-${seasonCard.style}` : ''}-${seasonFullCard ? 'full-card' : 'decor'}-${cardDayNumber ?? 'full'}`"
                      :model="model"
                      :theme="selectedTheme"
                      :day-number="cardDayNumber"
                      :season-card="seasonCard"
                      :season-full-card="seasonFullCard"
                    />
                  </div>
                </div>
                <div
                  v-if="!previewExpanded"
                  class="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent"
                />
              </div>
              <button
                type="button"
                class="mt-2 h-7 w-full rounded-full border border-[#DDD3C4] bg-white text-mini font-semibold text-[#54473F] transition-colors hover:border-[#3D2C24] hover:text-[#3D2C24]"
                :aria-expanded="previewExpanded"
                @click="previewExpanded = !previewExpanded"
              >
                {{ previewExpanded ? '收合預覽 ▴' : '展開完整預覽 ▾' }}
              </button>
            </div>
          </div>

          <p
            v-if="isLongTrip"
            class="text-desc rounded-xl bg-[#FDF6EC] border border-[#E8D9BC] px-3 py-2 font-medium text-[#7A5A1E]"
          >
            {{
              isVeryLongTrip
                ? '天數和站點很多，全程圖會很長、字會明顯縮小，季節裝飾先不套在圖片上（手冊上還是有）；改用一天一張或傳連結會更清楚。'
                : '天數較多，全程圖的字會自動縮小一點，放大看還是清楚的。'
            }}
          </p>
          <!-- iOS Safari / LINE 內建瀏覽器備援：產好的 PNG 直接顯示，長按就能存相簿或轉傳 -->
          <div
            v-if="previewPngUrl"
            class="rounded-2xl border border-[#DDD3C4] bg-[#FBF9F5] p-3 space-y-2 text-center"
          >
            <p class="text-desc font-medium text-[#385347]">長按下方圖片即可儲存到相簿或轉傳 LINE</p>
            <img
              :src="previewPngUrl"
              :alt="pngLabels.alt"
              class="mx-auto w-full max-w-[320px] rounded-xl shadow-sm border border-[#EDE6DA]"
            />
            <button
              type="button"
              class="text-desc inline-flex items-center justify-center h-8 px-3.5 rounded-full border border-[#DDD3C4] bg-white font-medium text-[#3D2C24]"
              @click="triggerPngDownload(previewPngUrl, previewPngFileName)"
            >
              重新下載檔案
            </button>
          </div>
        </div>

        <!-- 2. 傳連結給旅伴（手冊連結與共編連結並排，一句話看懂差別） -->
        <div class="py-4 space-y-2.5">
          <div>
            <p class="text-card font-bold text-[#3D2C24]">傳連結給旅伴</p>
            <p class="text-desc text-[#736862]">
              {{ sharedLinkMessage || '手冊連結只能看且會自動更新；共編連結可免登入一起改' }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="btn-ink doodle-press h-10 flex-1 min-w-[140px] px-4 text-label"
              @click="handleShareHandbookLink"
            >
              複製手冊連結
            </button>
            <slot name="share-links" />
          </div>
        </div>

        <!-- 3. 公開到精選行程（外露不折疊，直接從這裡公開／更新） -->
        <slot name="publish" />

        <!-- 4. 其他匯出格式：一排輕量小按鈕，不佔多行說明 -->
        <div class="pt-3.5 flex flex-wrap items-center gap-2">
          <span class="text-mini font-semibold text-[#736862]">其他格式</span>
          <button
            type="button"
            class="h-8 rounded-full border border-[#DDD3C4] bg-white px-3 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
            @click="handleCopyLineText"
          >
            {{ copiedText ? '✓ 已複製純文字' : '複製純文字' }}
          </button>
          <button
            type="button"
            class="h-8 rounded-full border border-[#DDD3C4] bg-white px-3 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24] disabled:opacity-60"
            :disabled="exportingExcel"
            @click="handleExportExcel"
          >
            {{ exportingExcel ? '產生中…' : exportedExcelDone ? '✓ 已下載 Excel' : '下載 Excel' }}
          </button>
          <button
            type="button"
            class="h-8 rounded-full border border-[#DDD3C4] bg-white px-3 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
            @click="handleOpenPrintPage"
          >
            列印／PDF
          </button>
        </div>
      </div>
    </div>

    <!-- 隱藏離屏固定 390px 渲染容器（專門供 DOM 轉 PNG 使用，不受裝置寬度與縮放影響） -->
    <div
      v-if="isActive && model.days.length"
      ref="captureHostRef"
      aria-hidden="true"
      class="is-exporting fixed -left-[9999px] top-0 pointer-events-none"
    >
      <TripFullImageCard
        ref="captureCardRef"
        :model="model"
        :theme="selectedTheme"
        :day-number="cardDayNumber"
        :season-card="seasonCard"
        :season-full-card="seasonFullCard"
      />
    </div>
    <!-- 點右側小預覽後放大看原尺寸（使用共用 BottomSheet，避免手刻 fixed） -->
    <BottomSheet
      :open="zoomPreviewOpen"
      label="放大預覽行程圖片"
      panel-class="sm:max-w-[440px]"
      @close="zoomPreviewOpen = false"
    >
      <div class="flex min-h-0 flex-1 flex-col px-4 pt-1">
        <div class="mb-2.5 flex items-center justify-between gap-2">
          <p class="truncate text-card font-bold text-[#3D2C24]">
            {{ isDayMode ? `第 ${selectedDayNumber} 天預覽` : '行程圖片預覽' }}
          </p>
          <button
            type="button"
            aria-label="關閉放大預覽"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3D2C24]/25 bg-white text-body text-[#3D2C24] hover:bg-[#F2EFE9]"
            @click="zoomPreviewOpen = false"
          >
            ×
          </button>
        </div>
        <div data-scroll-lock-allow class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
          <div class="mx-auto w-full max-w-[390px] overflow-hidden rounded-[22px] border-[1.5px] border-[#3D2C24] shadow-[0_4px_0_#3D2C24]">
            <TripFullImageCard
              :model="model"
              :theme="selectedTheme"
              :day-number="cardDayNumber"
              :season-card="seasonCard"
              :season-full-card="seasonFullCard"
              fluid
            />
          </div>
        </div>
        <div class="mx-auto mt-3 flex w-full max-w-[390px] shrink-0 gap-2">
          <button
            type="button"
            class="btn-ink doodle-press h-11 flex-1 text-body font-bold disabled:opacity-60"
            :disabled="exportingPng"
            @click="zoomPreviewOpen = false; handleExportPng()"
          >
            {{ exportingPng ? '產生圖片中…' : '儲存圖片' }}
          </button>
        </div>
      </div>
    </BottomSheet>
  </component>
</template>
