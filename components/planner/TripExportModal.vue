<script setup lang="ts">
import BottomSheet from '~/components/ui/BottomSheet.vue'
import TripDayImageCard, { type ImageCardTheme } from '~/components/planner/TripDayImageCard.vue'
import { exportTripToExcel } from '~/utils/exportExcel'
import {
  isMobileOrInAppBrowser,
  renderElementToPng,
  triggerPngDownload,
  tryNativeSharePng
} from '~/utils/exportTripImage'
import { encodePlannerSharePayload } from '~/utils/routeMath'
import {
  buildTripExportModel,
  formatTripAsAiImagePrompt,
  formatTripAsLineText
} from '~/utils/tripExportModel'
import type { PlannerState } from '~/types/travel'

const props = withDefaults(
  defineProps<{
    open: boolean
    state: PlannerState
    cityLabel?: string
    initialDayIndex?: number
  }>(),
  {
    cityLabel: '',
    initialDayIndex: 0
  }
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const router = useRouter()
const { trackEvent } = useAnalytics()

const selectedTheme = ref<ImageCardTheme>('timetable')
const selectedDayIndex = ref(0)
const captureHostRef = ref<HTMLElement | null>(null)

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
  const avail = host.clientWidth - 24 // 扣掉預覽框 p-3 左右內距
  previewScale.value = avail > 0 ? Math.min(1, avail / 390) : 1
  if (card) previewCardHeight.value = card.offsetHeight
}

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) {
      previewResizeObserver?.disconnect()
      previewResizeObserver = null
      return
    }
    await nextTick()
    measurePreview()
    if (previewHostRef.value && typeof ResizeObserver !== 'undefined') {
      previewResizeObserver?.disconnect()
      previewResizeObserver = new ResizeObserver(() => measurePreview())
      previewResizeObserver.observe(previewHostRef.value)
      if (previewCardRef.value) previewResizeObserver.observe(previewCardRef.value)
    }
  }
)

onBeforeUnmount(() => previewResizeObserver?.disconnect())

// 切換天數：同步清掉上一張產好的 PNG，預覽與按鈕都跟著 selectedDayIndex 走
function selectDay(idx: number) {
  selectedDayIndex.value = idx
  previewPngUrl.value = ''
  previewPngFileName.value = ''
  pngDoneMessage.value = ''
  nextTick(measurePreview)
}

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

// 日期標籤縮短成「12/30」：完整「12月30日 (三)」太寬，手機三個就被右緣切字
function compactDayDate(dateLabel: string): string {
  const m = dateLabel.match(/(\d+)月(\d+)日/)
  return m ? `${m[1]}/${m[2]}` : dateLabel
}

const themeOptions: Array<{ id: ImageCardTheme; label: string; dotColor: string }> = [
  { id: 'timetable', label: '清爽時間表', dotColor: '#4A6B5D' },
  { id: 'maproute', label: '地圖路線', dotColor: '#7BA08C' },
  { id: 'picturebook', label: '日系繪本', dotColor: '#F2A497' },
  { id: 'journal', label: '日系旅手帳', dotColor: '#8B6B4E' }
]

// 唯一資料源：所有輸出（PNG / LINE / Excel / A4 列印）共用同一份 Model
const model = computed(() => buildTripExportModel(props.state, props.cityLabel))

const activeDay = computed(
  () => model.value.days[selectedDayIndex.value] || model.value.days[0]
)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const safeIdx = Math.max(
      0,
      Math.min(props.initialDayIndex || 0, Math.max(0, model.value.days.length - 1))
    )
    selectedDayIndex.value = safeIdx
    previewPngUrl.value = ''
    previewPngFileName.value = ''
    pngDoneMessage.value = ''
    actionError.value = ''
  }
)

// 切換風格或天數時清掉上一張預覽圖，避免誤存舊圖
watch([selectedTheme, selectedDayIndex], () => {
  previewPngUrl.value = ''
  previewPngFileName.value = ''
  pngDoneMessage.value = ''
})

function buildSafeFileName(suffix: string): string {
  const base = (model.value.title || `${model.value.cityLabel}行程`).replace(/[\\/:*?"<>|]/g, '_')
  return `${base}_${suffix}.png`
}

async function handleExportPng() {
  if (generatingPng.value || !activeDay.value) return
  generatingPng.value = true
  actionError.value = ''
  pngDoneMessage.value = ''

  try {
    await nextTick()
    const targetEl = captureHostRef.value?.firstElementChild as HTMLElement | null
    if (!targetEl) {
      throw new Error('找不到行程卡渲染區域')
    }

    const bgColor = selectedTheme.value === 'picturebook' ? '#FCF8F0' : selectedTheme.value === 'journal' ? '#FAF5EB' : '#FFFFFF'
    const fileName = buildSafeFileName(`第${activeDay.value.dayNumber}天`)
    const { blob, dataUrl } = await renderElementToPng(targetEl, fileName, {
      width: 390,
      scale: 2,
      backgroundColor: bgColor
    })

    previewPngUrl.value = dataUrl
    previewPngFileName.value = fileName

    trackEvent('export_png', {
      city: model.value.cityId,
      day_number: activeDay.value.dayNumber,
      theme: selectedTheme.value
    })

    // 行動裝置優先呼叫原生分享（可直接傳 LINE 或存相簿）
    if (isMobileOrInAppBrowser()) {
      const shareResult = await tryNativeSharePng(
        blob,
        fileName,
        `${model.value.title}｜第 ${activeDay.value.dayNumber} 天`
      )
      if (shareResult === 'shared') {
        pngDoneMessage.value = '已開啟分享選單，可直接傳到 LINE 或存入相簿'
        return
      }
      if (shareResult === 'cancelled') {
        pngDoneMessage.value = '圖片已產生，下方長按圖片也可儲存或轉傳'
        return
      }
      // 不支援 navigator.share（例如 LINE 內建瀏覽器）：保留下方圖片預覽與長按提示
      pngDoneMessage.value = '圖片已產生，請長按下方圖片儲存到相簿或轉傳 LINE'
      return
    }

    // 桌機直接下載 PNG
    triggerPngDownload(dataUrl, fileName)
    pngDoneMessage.value = `已下載第 ${activeDay.value.dayNumber} 天圖片`
  } catch {
    actionError.value = '圖片產生失敗，請稍後再試一次。'
  } finally {
    generatingPng.value = false
  }
}

async function handleShareHandbookLink() {
  actionError.value = ''
  sharedLinkMessage.value = ''
  if (!import.meta.client) return

  const targetId = props.state.id || 'new'
  const token = encodePlannerSharePayload(props.state)
  const shareUrl = `${window.location.origin}/trip/${encodeURIComponent(targetId)}?data=${encodeURIComponent(token)}`
  const shareTitle = `${model.value.title}｜出門手冊`
  const shareText = `我用直直走排好的 ${model.value.cityLabel} ${model.value.daysCount} 天行程（共 ${model.value.totalStops} 站），點開就能看地圖導航或複製自己改：`

  if (isMobileOrInAppBrowser() && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl
      })
      trackEvent('share_handbook_link', { city: model.value.cityId, method: 'native_share' })
      sharedLinkMessage.value = '已開啟分享選單'
      return
    } catch (err: unknown) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : ''
      if (name === 'AbortError') return
    }
  }

  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`)
      trackEvent('share_handbook_link', { city: model.value.cityId, method: 'clipboard' })
      sharedLinkMessage.value = '✓ 已複製手冊連結，直接貼到 LINE 就好'
      setTimeout(() => {
        sharedLinkMessage.value = ''
      }, 3000)
      return
    } catch {
      // 忽略剪貼簿失敗
    }
  }
  actionError.value = '無法自動複製連結，請直接複製瀏覽器網址列分享。'
}

async function handleCopyAiPrompt() {
  actionError.value = ''
  const promptText = formatTripAsAiImagePrompt(model.value)
  if (!import.meta.client || !navigator.clipboard) {
    actionError.value = '目前瀏覽器不支援自動複製。'
    return
  }
  try {
    await navigator.clipboard.writeText(promptText)
    trackEvent('copy_ai_image_prompt', {
      city: model.value.cityId,
      days_count: model.value.daysCount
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
  const text = formatTripAsLineText(model.value)
  if (!import.meta.client || !navigator.clipboard) {
    actionError.value = '目前瀏覽器不支援自動複製，請改用圖片或 Excel。'
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    trackEvent('copy_line_text', {
      city: model.value.cityId,
      days_count: model.value.daysCount
    })
    copiedText.value = true
    setTimeout(() => {
      copiedText.value = false
    }, 3000)
  } catch {
    actionError.value = '複製失敗，請確認瀏覽器剪貼簿權限。'
  }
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
  <BottomSheet
    :open="open"
    label="帶走與分享行程"
    panel-class="max-w-xl max-h-[88vh] flex flex-col"
    @close="emit('close')"
  >
    <!-- 頂部標題列 -->
    <div class="flex items-center justify-between gap-3 px-5 pt-1 pb-3 border-b border-[#E5ECEF]">
      <div class="min-w-0">
        <h2 class="text-base font-bold text-[#1E3240] truncate">帶走／分享行程</h2>
        <p class="text-xs text-[#5D7485] truncate">{{ model.title }}</p>
      </div>
      <button
        type="button"
        class="h-[34px] px-3 rounded-full border border-[#D7E1E8] text-xs font-medium text-[#5D7485] hover:text-[#1E3240] shrink-0"
        aria-label="關閉"
        @click="emit('close')"
      >
        關閉
      </button>
    </div>

    <!-- 可捲動內容區 -->
    <div
      data-scroll-lock-allow
      class="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-5"
    >
      <p
        v-if="model.totalStops === 0"
        class="rounded-xl bg-[#FDF2EC] border border-[#E8CFC4] px-3.5 py-2.5 text-xs font-medium text-[#9A3E20]"
      >
        這份行程還沒有站點，匯出會是空的。建議先加站再帶走。
      </p>

      <p
        v-if="actionError"
        class="rounded-xl bg-[#FDF2EC] border border-[#E8CFC4] px-3.5 py-2.5 text-xs font-medium text-[#9A3E20]"
      >
        {{ actionError }}
      </p>

      <!-- 主入口：存成圖片（一天一張，傳 LINE／社群） -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 class="text-sm font-bold text-[#1E3240]">存成圖片（傳 LINE／社群）</h3>
            <p class="text-xs text-[#5D7485]">一天一張高解析圖片，放大看也清楚</p>
          </div>
          <!-- 兩種風格切換 -->
          <div class="flex flex-wrap items-center justify-end gap-1.5">
            <button
              v-for="opt in themeOptions"
              :key="opt.id"
              type="button"
              class="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-full border text-xs transition-colors"
              :class="
                selectedTheme === opt.id
                  ? 'border-[#1E3240] bg-[#1E3240] text-white font-semibold'
                  : 'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#94A8B6]'
              "
              @click="selectedTheme = opt.id"
            >
              <span
                class="inline-block w-2 h-2 rounded-full"
                :style="{ backgroundColor: opt.dotColor }"
              />
              <span>{{ opt.label }}</span>
            </button>
          </div>
        </div>

        <!-- 天數切換 -->
        <div v-if="model.days.length > 1" class="-mx-5 flex items-center gap-1.5 overflow-x-auto px-5 pb-0.5 scroll-px-5">
          <button
            v-for="(day, idx) in model.days"
            :key="`export-day-tab-${day.dayNumber}`"
            type="button"
            class="h-[32px] px-1.5 rounded-full border text-[11px] sm:text-xs whitespace-nowrap shrink-0 grow basis-[76px] truncate transition-colors"
            :class="
              selectedDayIndex === idx
                ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#2F4B3F] font-semibold'
                : 'border-[#D7E1E8] bg-white text-[#5D7485]'
            "
            @click="selectDay(idx)"
          >
            第{{ day.dayNumber }}天<template v-if="day.dateLabel"><span class="opacity-60">・</span><span class="opacity-75">{{ compactDayDate(day.dateLabel) }}</span></template>
          </button>
        </div>

        <!-- 主按鈕 -->
        <button
          type="button"
          class="w-full h-[42px] rounded-full bg-[#4A6B5D] hover:bg-[#3A564A] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          :disabled="generatingPng || !activeDay"
          @click="handleExportPng"
        >
          {{
            generatingPng
              ? '正在產生高解析圖片…'
              : `儲存／分享第 ${activeDay?.dayNumber || 1} 天圖片（PNG）`
          }}
        </button>

        <p v-if="pngDoneMessage" class="text-xs font-medium text-[#2F5241] text-center">
          {{ pngDoneMessage }}
        </p>

        <!-- iOS Safari / LINE 內建瀏覽器備援：產好的 PNG 直接顯示，長按就能存相簿或轉傳 -->
        <div
          v-if="previewPngUrl"
          class="rounded-2xl border border-[#D7E1E8] bg-[#F7FAFB] p-3 space-y-2 text-center"
        >
          <p class="text-xs font-medium text-[#385347]">
            長按下方圖片即可儲存到相簿或轉傳 LINE
          </p>
          <img
            :src="previewPngUrl"
            :alt="`${model.title} 第 ${activeDay?.dayNumber || 1} 天行程圖片`"
            class="mx-auto w-full max-w-[320px] rounded-xl shadow-sm border border-[#E5ECEF]"
          />
          <button
            type="button"
            class="inline-flex items-center justify-center h-[32px] px-3.5 rounded-full border border-[#D7E1E8] bg-white text-xs font-medium text-[#1E3240]"
            @click="triggerPngDownload(previewPngUrl, previewPngFileName)"
          >
            重新下載檔案
          </button>
        </div>

        <!-- 即時卡片預覽（未點產圖前先看樣式） -->
        <div
          v-else-if="activeDay"
          ref="previewHostRef"
          class="rounded-2xl border border-[#E5ECEF] bg-[#F4F7F8] p-3 overflow-hidden"
        >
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
              <TripDayImageCard
                :key="`${activeDay.dayNumber}-${selectedTheme}`"
                :model="model"
                :day="activeDay"
                :theme="selectedTheme"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- 次要功能：依序為 1. 分享手冊連結 2. 複製 LINE 文字 3. 下載 Excel 4. 列印／存成 PDF 5. 複製 AI 繪圖 Prompt -->
      <section class="pt-4 border-t border-[#E5ECEF] space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-semibold text-[#5D7485]">其他帶走與分享方式</h3>
          <span v-if="sharedLinkMessage" class="text-xs font-medium text-[#2F5241]">
            {{ sharedLinkMessage }}
          </span>
        </div>

        <button
          type="button"
          class="w-full h-[38px] px-4 rounded-full border border-[#4A6B5D] bg-[#E3ECE6] hover:bg-[#D5E4DA] text-xs font-semibold text-[#2F4B3F] transition-colors"
          @click="handleShareHandbookLink"
        >
          一鍵分享出門手冊連結給旅伴
        </button>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            class="h-[38px] px-3 rounded-full border border-[#D7E1E8] bg-white hover:bg-[#F7FAFB] text-xs font-semibold text-[#1E3240] transition-colors"
            @click="handleCopyLineText"
          >
            {{ copiedText ? '✓ 已複製 LINE 文字' : '複製 LINE 文字' }}
          </button>

          <button
            type="button"
            class="h-[38px] px-3 rounded-full border border-[#D7E1E8] bg-white hover:bg-[#F7FAFB] text-xs font-semibold text-[#1E3240] transition-colors disabled:opacity-60"
            :disabled="exportingExcel"
            @click="handleExportExcel"
          >
            {{
              exportingExcel
                ? '產生 Excel 中…'
                : exportedExcelDone
                  ? '✓ 已下載 Excel'
                  : '下載 Excel'
            }}
          </button>

          <button
            type="button"
            class="h-[38px] px-3 rounded-full border border-[#D7E1E8] bg-white hover:bg-[#F7FAFB] text-xs font-semibold text-[#1E3240] transition-colors"
            @click="handleOpenPrintPage"
          >
            列印／存成 PDF
          </button>
        </div>

        <button
          type="button"
          class="w-full h-[36px] px-3 rounded-full border border-dashed border-[#C7D6DF] bg-[#F7FAFB] hover:bg-[#EEF4F7] text-xs font-medium text-[#3C5464] transition-colors"
          @click="handleCopyAiPrompt"
        >
          {{
            copiedPrompt
              ? '✓ 已複製 Prompt，貼到 Gemini / ChatGPT 就能生手繪圖'
              : '複製 AI 手繪行程圖 Prompt（貼到 Gemini / ChatGPT 用）'
          }}
        </button>
      </section>
    </div>

    <!-- 隱藏離屏固定 390px 渲染容器（專門供 DOM 轉 PNG 使用，不受裝置寬度與縮放影響） -->
    <div
      v-if="open && activeDay"
      ref="captureHostRef"
      aria-hidden="true"
      class="fixed -left-[9999px] top-0 pointer-events-none"
    >
      <TripDayImageCard
        :model="model"
        :day="activeDay"
        :theme="selectedTheme"
      />
    </div>
  </BottomSheet>
</template>
