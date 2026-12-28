<script setup lang="ts">
// 出門手冊標題區最上面的一條風格主視覺帶（5 款主打風格專用，依目的地自動挑地區插畫）；有季節裝飾時改由季節款接手。
import type { TripThemeId } from '~/utils/tripTheme'
import type { Trinket } from '~/utils/tripTrinkets'
import { themeIllustrationUrl } from '~/utils/themeIllustration'

const props = defineProps<{
  theme: TripThemeId
  trinkets?: Trinket[]
  /** 登機證標頭用，例如「5 天・12 站」 */
  summary: string
  /** 目的地文字，供自動對應日本／韓國／海島／全球插畫 */
  destination?: string
}>()

const heroIllustration = computed(() => themeIllustrationUrl(props.theme, props.destination))
</script>

<template>
  <div class="theme-band pointer-events-none select-none print:hidden" aria-hidden="true" :data-theme-band="theme">
    <div v-if="theme === 'editorial-line'" class="overflow-hidden">
      <img v-if="heroIllustration" :src="heroIllustration" alt="" class="h-36 w-full object-contain mix-blend-multiply" />
    </div>

    <div v-else-if="theme === 'kawaii-craft'" class="overflow-hidden rounded-2xl border-2 border-[#3D2C24] bg-[#FFFDF7] shadow-[3px_3px_0_#3D2C24]">
      <img v-if="heroIllustration" :src="heroIllustration" alt="" class="h-36 w-full object-cover" />
    </div>

    <div v-else-if="theme === 'papercut'" class="relative pt-1">
      <span class="absolute -top-0.5 left-12 z-10 h-4 w-16 -rotate-6 bg-[#E6C88B]/85 shadow-sm" />
      <div class="rounded-xl bg-white p-1.5 shadow-md -rotate-[0.6deg]">
        <img v-if="heroIllustration" :src="heroIllustration" alt="" class="h-36 w-full rounded-lg object-cover" />
      </div>
    </div>

    <div v-else-if="theme === 'boarding-pass'" class="flex items-center justify-between rounded-xl bg-[#142E4C] px-3.5 py-2 text-white">
      <span class="font-mono-num text-[11px] font-bold tracking-[0.16em]">SMOOTHWAY AIR</span>
      <span class="font-mono-num text-[11px] font-bold text-[#F59E0B]">{{ summary }}</span>
    </div>

    <div v-else class="relative -mx-4 -mt-2 overflow-hidden">
      <img v-if="heroIllustration" :src="heroIllustration" alt="" class="block h-44 w-full object-cover" />
      <div class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#111113] to-transparent" />
    </div>
  </div>
</template>
