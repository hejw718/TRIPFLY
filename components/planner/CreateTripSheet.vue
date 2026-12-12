<script setup lang="ts">
// 建立新行程先選方式：套用範本開始（複製現成路線成可編輯草稿）或空白開始。
// 手機底部彈窗、桌機置中視窗；首頁選目的地＋日期的流程不經過這裡，不多一道手續。
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import ArrowRightIcon from '~/components/ui/ArrowRightIcon.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { encodePlannerSharePayload } from '~/utils/routeMath'
import { buildPlannerStateFromItinerary } from '~/utils/copyItinerary'
import type { PublicItinerary } from '~/types/travel'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const router = useRouter()
const { trackEvent } = useAnalytics()

const step = ref<'choose' | 'templates'>('choose')
const closeButtonRef = ref<HTMLButtonElement | null>(null)
let previouslyFocused: HTMLElement | null = null

function close() {
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (step.value === 'templates') step.value = 'choose'
    else close()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return
    if (open) {
      step.value = 'choose'
      previouslyFocused = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKeydown)
      document.body.style.overflow = 'hidden'
      await nextTick()
      closeButtonRef.value?.focus()
    } else {
      document.removeEventListener('keydown', onKeydown)
      document.body.style.overflow = ''
      previouslyFocused?.focus?.()
      previouslyFocused = null
    }
  }
)

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

function startBlank() {
  trackEvent('create_trip_blank', {})
  close()
  router.push('/planner/new')
}

function startFromTemplate(itinerary: PublicItinerary) {
  trackEvent('copy_itinerary', {
    slug: itinerary.slug,
    city: itinerary.cityId,
    source: 'create_sheet'
  })
  const state = buildPlannerStateFromItinerary(itinerary)
  const token = encodePlannerSharePayload(state)
  close()
  router.push(`/planner/${state.id}?data=${token}`)
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E3240]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      @click.self="close"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="建立新行程"
        class="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:max-w-lg sm:rounded-3xl"
      >
        <!-- 標頭 -->
        <div class="flex items-center gap-2 px-5 pt-5 pb-3">
          <button
            v-if="step === 'templates'"
            type="button"
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464] transition-colors hover:border-[#1E3240]"
            aria-label="回到建立方式選擇"
            @click="step = 'choose'"
          >
            <span class="inline-flex rotate-90"><ChevronIcon /></span>
          </button>
          <h2 class="font-editorial flex-1 text-lg font-bold text-[#1E3240]">
            {{ step === 'choose' ? '建立新行程' : '選一份範本' }}
          </h2>
          <button
            ref="closeButtonRef"
            type="button"
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464] transition-colors hover:border-[#1E3240]"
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
            @click="step = 'templates'"
          >
            <span class="flex-1">
              <span class="block text-base font-semibold text-[#1E3240]">
                套用範本開始
              </span>
              <span class="mt-0.5 block text-sm leading-relaxed text-[#5D7485]">
                選一份現成路線，複製成你的行程，再改日期和站點。
              </span>
            </span>
            <span class="inline-flex -rotate-90 text-[#4A6B5D]">
              <ChevronIcon />
            </span>
          </button>

          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 py-4 text-left transition-colors hover:border-[#1E3240]"
            @click="startBlank"
          >
            <span class="flex-1">
              <span class="block text-base font-semibold text-[#1E3240]">
                空白開始
              </span>
              <span class="mt-0.5 block text-sm leading-relaxed text-[#5D7485]">
                自己選目的地和天數，一站一站慢慢排。
              </span>
            </span>
            <span class="inline-flex text-[#5D7485]">
              <ArrowRightIcon />
            </span>
          </button>

          <p class="pt-1 text-center text-xs text-[#7B91A1]">
            免登入就能排，登入後換手機也找得到。
          </p>
        </div>

        <!-- 第二步：範本清單 -->
        <div v-else class="overflow-y-auto px-5 pb-6">
          <ul class="divide-y divide-[#E6EEF3]">
            <li v-for="itinerary in PUBLIC_ITINERARIES" :key="itinerary.slug">
              <button
                type="button"
                class="flex w-full items-center gap-3 py-3.5 text-left"
                @click="startFromTemplate(itinerary)"
              >
                <span class="flex-1">
                  <span class="block text-sm font-semibold text-[#1E3240]">
                    {{ itinerary.cityName }}・{{ itinerary.daysCount }} 天
                    <span class="font-normal text-[#7B91A1]">
                      {{ itinerary.travelStyle }}
                    </span>
                  </span>
                  <span class="mt-0.5 block text-sm leading-relaxed text-[#5D7485]">
                    {{ itinerary.title }}
                  </span>
                </span>
                <span class="inline-flex -rotate-90 text-[#7B91A1]">
                  <ChevronIcon />
                </span>
              </button>
            </li>
          </ul>
          <NuxtLink
            to="/itinerary"
            class="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#4A6B5D] btn-h-sm"
            @click="close"
          >
            看全部行程攻略，含旅人分享
            <ArrowRightIcon />
          </NuxtLink>
        </div>
      </div>
    </div>
  </Teleport>
</template>
