<script setup lang="ts">
// 建立新行程先選方式：依喜好自動排（依同行成員＋想玩的類型＋目的地，
// 自動產出順路行程，不是複製範本）、我已經有行程（貼上來檢查）或空白開始。
// 手機底部彈窗、桌機置中視窗；首頁選目的地＋日期的流程不經過這裡，不多一道手續。
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import TripCreatorWizard from '~/components/planner/TripCreatorWizard.vue'
import ArrowRightIcon from '~/components/ui/ArrowRightIcon.vue'
import { TRIP_CREATOR_KEY } from '~/composables/useTripCreator'
import { useVisualViewport } from '~/composables/useVisualViewport'
const vv = useVisualViewport()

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
/** 標頭返回、Esc：問答中回上一題，第一題再回到選建立方式 */
function goBack() {
  if (wizardRef.value) wizardRef.value.back()
  else step.value = 'choose'
}

function close() {
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (step.value === 'auto') goBack()
    else close()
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
      lockBodyScroll()
      await nextTick()
      closeButtonRef.value?.focus({ preventScroll: true })
    } else {
      document.removeEventListener('keydown', onKeydown)
      unlockBodyScroll()
      previouslyFocused?.focus?.({ preventScroll: true })
      previouslyFocused = null
    }
  }
)

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', onKeydown)
  if (props.open) unlockBodyScroll()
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
  <Teleport to="body">
   <Transition name="sheet">
    <div
      v-if="open"
      class="fixed inset-x-0 top-0 z-[70] flex h-full items-end justify-center bg-[#233034]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      :style="vv.height.value ? { height: `${vv.height.value}px`, transform: `translateY(${vv.offsetTop.value}px)` } : undefined"
      @click.self="close"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="建立新行程"
        class="flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:max-h-[86dvh] sm:max-w-lg sm:rounded-3xl"
        :class="step === 'auto' ? 'h-[94%] sm:h-[min(86dvh,720px)]' : ''"
      >
        <!-- 標頭 -->
        <div class="flex items-center gap-2 px-5 pt-5 pb-3">
          <button
            v-if="step === 'auto'"
            type="button"
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#DDD3C4] bg-white text-[#54473F] transition-colors hover:border-[#3D2C24]"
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
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#DDD3C4] bg-white text-[#54473F] transition-colors hover:border-[#3D2C24]"
            aria-label="關閉"
            @click="close"
          >
            <svg
              aria-hidden="true"
              class="h-3.5 w-3.5"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            >
              <path d="m2 2 10 10M12 2 2 12" />
            </svg>
          </button>
        </div>

        <!-- 第一步：選建立方式 -->
        <div v-if="step === 'choose'" class="space-y-3 px-5 pb-6">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#B9CFC2] bg-[#EFF5F1] px-4 py-4 text-left transition-colors hover:border-[#4A6B5D]"
            @click="step = 'auto'; trackEvent('trip_create_method', { entry: props.entry || 'create_sheet', method: 'auto' })"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#3D2C24]">
                依喜好自動排
              </span>
              <span class="text-desc mt-0.5 block text-[#736862]">
                回答幾個問題（去哪、哪天、跟誰），依你們的步調自動產出順路行程。
              </span>
            </span>
            <span class="inline-flex -rotate-90 text-[#4A6B5D]">
              <ChevronIcon />
            </span>
          </button>

          <button
            type="button"
            data-testid="create-paste-check"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#DDD3C4] bg-white px-4 py-4 text-left transition-colors hover:border-[#3D2C24]"
            @click="startPasteCheck"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#3D2C24]">
                我已經有行程，貼上來檢查
              </span>
              <span class="text-desc mt-0.5 block text-[#736862]">
                貼上自己排好的行程，照你的時間、住宿和巴士建好，幫你看哪天太趕、哪段接不上。
              </span>
            </span>
            <span class="inline-flex text-[#736862]">
              <ArrowRightIcon />
            </span>
          </button>

          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#DDD3C4] bg-white px-4 py-4 text-left transition-colors hover:border-[#3D2C24]"
            @click="startBlank"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#3D2C24]">
                空白開始
              </span>
              <span class="text-desc mt-0.5 block text-[#736862]">
                自己選目的地和天數，一站一站慢慢排。
              </span>
            </span>
            <span class="inline-flex text-[#736862]">
              <ArrowRightIcon />
            </span>
          </button>

          <p class="text-desc pt-1 text-center text-[#736862]">
            免登入就能排，登入後換手機也找得到。
          </p>
        </div>

        <!-- 第二步：依喜好自動排，一題一題問（components/planner/TripCreatorWizard.vue） -->
        <TripCreatorWizard v-else ref="wizardRef" @submit="generateAutoTrip" @exit="step = 'choose'" />
      </div>
    </div>
   </Transition>
  </Teleport>
</template>
