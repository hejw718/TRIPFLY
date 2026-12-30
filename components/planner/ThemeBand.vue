<script setup lang="ts">
// 5 款主打風格的頂部主視覺帶（出門手冊頁與匯出／首頁圖卡 StyleTripCard 共用，確保圖框、無框與特效永遠同步）。
import type { TripThemeId } from '~/utils/tripTheme'
import type { Trinket } from '~/utils/tripTrinkets'
import { themeIllustrationUrl } from '~/utils/themeIllustration'

const props = withDefaults(
  defineProps<{
    theme: TripThemeId
    trinkets?: Trinket[]
    /** 登機證標頭用，例如「5 天・12 站」或「5 天」 */
    summary: string
    /** 目的地文字，供自動對應日本／韓國／海島／全球插畫 */
    destination?: string
    /** handbook：出門手冊活網頁；card：首頁展示／Step 4 預覽／匯出長圖 */
    variant?: 'handbook' | 'card'
  }>(),
  {
    variant: 'handbook',
  }
)

const heroIllustration = computed(() => themeIllustrationUrl(props.theme, props.destination))
const isCard = computed(() => props.variant === 'card')
</script>

<template>
  <div
    class="theme-band pointer-events-none select-none"
    :class="isCard ? '' : 'print:hidden'"
    :aria-hidden="!$slots.overlay ? 'true' : undefined"
    :data-theme-band="theme"
  >
    <div v-if="theme === 'editorial-line'" class="overflow-hidden" :class="isCard ? 'my-3' : '-mx-4 -mt-2'">
      <img
        v-if="heroIllustration"
        :src="heroIllustration"
        alt=""
        aria-hidden="true"
        class="block w-full mix-blend-multiply"
        :class="isCard ? 'h-40 object-contain' : 'h-auto'"
      />
    </div>

    <div v-else-if="theme === 'kawaii-craft'" class="overflow-hidden" :class="isCard ? '' : '-mx-4 -mt-2'">
      <img
        v-if="heroIllustration"
        :src="heroIllustration"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto mix-blend-multiply"
      />
    </div>

    <div v-else-if="theme === 'papercut'" class="relative" :class="isCard ? 'pb-9' : '-mx-4 -mt-2'">
      <template v-if="isCard">
        <span
          class="absolute -top-1 left-12 z-10 h-4 w-16 -rotate-6 bg-[#E6C88B]/85 shadow-sm"
          aria-hidden="true"
        />
        <div class="rounded-xl bg-white p-1.5 shadow-md -rotate-[0.6deg]">
          <img
            v-if="heroIllustration"
            :src="heroIllustration"
            alt=""
            aria-hidden="true"
            class="h-44 w-full rounded-lg object-cover"
          />
        </div>
        <slot name="overlay" />
      </template>
      <img
        v-else-if="heroIllustration"
        :src="heroIllustration"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto"
      />
    </div>

    <div
      v-else-if="theme === 'boarding-pass'"
      class="flex items-center justify-between bg-[#142E4C] text-white"
      :class="isCard ? 'px-4 py-3' : 'rounded-xl px-3.5 py-2'"
    >
      <span class="font-mono-num text-[11px] font-bold tracking-[0.16em]">SMOOTHWAY AIR</span>
      <span class="font-mono-num text-[11px] font-bold text-[#F59E0B]">{{ summary }}</span>
    </div>

    <div v-else class="relative overflow-hidden" :class="isCard ? '' : '-mx-4 -mt-2'">
      <img
        v-if="heroIllustration"
        :src="heroIllustration"
        alt=""
        aria-hidden="true"
        class="block w-full object-cover"
        :class="isCard ? 'h-56' : 'h-auto'"
      />
      <div
        v-if="$slots.overlay"
        class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#111113] via-black/60 to-transparent px-4 pb-3 pt-14"
      >
        <slot name="overlay" />
      </div>
      <div
        v-else
        class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#111113] to-transparent"
      />
    </div>
  </div>
</template>
