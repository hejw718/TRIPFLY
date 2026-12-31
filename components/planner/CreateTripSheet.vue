<script setup lang="ts">
import CloseIcon from '~/components/ui/CloseIcon.vue'
// 建立新行程先選方式：依喜好自動排（依同行成員＋想玩的類型＋目的地，
// 自動產出順路行程，不是複製範本）、我已經有行程（貼上來檢查）或空白開始。
// 手機底部彈窗、桌機置中視窗；首頁選目的地＋日期的流程不經過這裡，不多一道手續。
import BottomSheet from '~/components/ui/BottomSheet.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import TripCreatorWizard from '~/components/planner/TripCreatorWizard.vue'
import ArrowRightIcon from '~/components/ui/ArrowRightIcon.vue'
import { TRIP_CREATOR_KEY } from '~/composables/useTripCreator'

const props = defineProps<{ open: boolean; initialAction?: 'paste'; entry?: string }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const step = ref<'choose' | 'auto'>('choose')
const closeButtonRef = ref<HTMLButtonElement | null>(null)
let previouslyFocused: HTMLElement | null = null

const { trackEvent } = useAnalytics()
const creator = useTripCreator({
  initialCity: 'busan',
  initialDays: 3,
  syncCityWithRecommendation: false
})
provide(TRIP_CREATOR_KEY, creator)
const wizardRef = ref<InstanceType<typeof TripCreatorWizard> | null>(null)
/** 標頭返回：問答中回上一題，第一題再回到選建立方式 */
function goBack() {
  if (wizardRef.value) wizardRef.value.back()
  else step.value = 'choose'
}

function close() {
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open || step.value !== 'auto') return
  if (event.key === 'Escape') {
    event.preventDefault()
    goBack()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return
    if (open) {
      trackEvent('trip_create_start', { entry: props.entry || (props.initialAction === 'paste' ? 'home_paste' : 'create_sheet') })
      if (props.initialAction === 'paste') { startPasteCheck(); return }
      step.value = 'choose'
      creator.resetForm()
      previouslyFocused = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      closeButtonRef.value?.focus({ preventScroll: true })
    } else {
      document.removeEventListener('keydown', onKeydown)
      previouslyFocused?.focus?.({ preventScroll: true })
      previouslyFocused = null
    }
  }
)

onBeforeUnmount(() => {
  if (import.meta.client) document.removeEventListener('keydown', onKeydown)
})

function startBlank() {
  trackEvent('trip_create_method', { entry: props.entry || 'create_sheet', method: 'blank' })
  creator.startBlank({ track: true, beforeNavigate: close })
}

function startPasteCheck() {
  trackEvent('trip_create_method', { entry: props.entry || 'create_sheet', method: 'paste' })
  creator.startPasteCheck({ beforeNavigate: close })
}

async function generateAutoTrip() {
  await creator.generateTrip({ analyticsMode: 'auto_sheet', beforeNavigate: close })
}
</script>

<template>
  <BottomSheet
    :open="open"
    label="建立新行程"
    :close-on-esc="step === 'choose'"
    :panel-class="step === 'auto' ? 'h-[92%] overflow-hidden sm:h-[min(86dvh,720px)] sm:max-w-lg' : 'overflow-hidden sm:max-w-lg'"
    @close="close"
  >
    <!-- 標頭 -->
    <div class="flex shrink-0 items-center gap-2 px-5 pt-2 pb-3">
      <button
        v-if="step === 'auto'"
        type="button"
        class="btn-line btn-icon-sm"
        aria-label="上一題"
        @click="goBack"
      >
        <span class="inline-flex rotate-90"><ChevronIcon /></span>
      </button>
      <h2 class="text-section font-editorial flex-1 font-bold text-[#3D2C24]">
        {{ step === 'choose' ? '建立新行程' : '依喜好自動排' }}
      </h2>
      <button
        ref="closeButtonRef"
        type="button"
        class="btn-icon-md btn-close"
        aria-label="關閉"
        @click="close"
      ><CloseIcon :size="18" /></button>
    </div>

    <!-- 第一步：選建立方式 -->
    <div v-if="step === 'choose'" class="space-y-3 overflow-y-auto overscroll-contain px-5 pb-2" data-scroll-lock-allow>
      <button
        type="button"
        class="doodle-card-sm doodle-press flex w-full items-center gap-3 !bg-[#DCEFE0] px-4 py-4 text-left"
        @click="step = 'auto'; trackEvent('trip_create_method', { entry: props.entry || 'create_sheet', method: 'auto' })"
      >
        <span class="flex-1">
          <span class="text-card block font-bold text-[#3D2C24]">
            依喜好自動排
          </span>
          <span class="text-desc mt-0.5 block text-[#54473F]">
            回答幾個問題（去哪、哪天、跟誰），依你們的步調自動產出順路行程。
          </span>
        </span>
        <span class="inline-flex -rotate-90 text-[#3D2C24]">
          <ChevronIcon />
        </span>
      </button>

      <button
        type="button"
        data-testid="create-paste-check"
        class="doodle-card-sm doodle-press flex w-full items-center gap-3 px-4 py-4 text-left"
        @click="startPasteCheck"
      >
        <span class="flex-1">
          <span class="text-card block font-bold text-[#3D2C24]">
            我已經有行程，貼上來檢查
          </span>
          <span class="text-desc mt-0.5 block text-[#736862]">
            貼上自己排好的行程，照你的時間、住宿和巴士建好，幫你看哪天太趕、哪段接不上。
          </span>
        </span>
        <span class="inline-flex text-[#3D2C24]">
          <ArrowRightIcon />
        </span>
      </button>

      <button
        type="button"
        class="doodle-card-sm doodle-press flex w-full items-center gap-3 px-4 py-4 text-left"
        @click="startBlank"
      >
        <span class="flex-1">
          <span class="text-card block font-bold text-[#3D2C24]">
            空白開始
          </span>
          <span class="text-desc mt-0.5 block text-[#736862]">
            自己選目的地和天數，一站一站慢慢排。
          </span>
        </span>
        <span class="inline-flex text-[#3D2C24]">
          <ArrowRightIcon />
        </span>
      </button>

      <p class="text-desc pt-1 text-center text-[#736862]">
        免登入就能排，登入後換手機也找得到。
      </p>
    </div>

    <!-- 第二步：依喜好自動排，一題一題問（components/planner/TripCreatorWizard.vue） -->
    <TripCreatorWizard v-else ref="wizardRef" @submit="generateAutoTrip" @exit="step = 'choose'" />
  </BottomSheet>
</template>
