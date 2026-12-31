<script setup lang="ts">
import CloseIcon from '~/components/ui/CloseIcon.vue'
// 換城市是導覽不是篩選：麵包屑與大標已經寫了現在在哪，所以做成大標旁的一個下拉，
// 21 個城市放抽屜裡挑，頁面不會被推下去。以前攤成 8 個 chip ＋「顯示全部」
// 佔掉四分之一屏，第一張卡片被擠到摺線以下。
import { computed, ref } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

const props = defineProps<{ slug: string; cityName: string }>()
const route = useRoute()
const cities = poolCities(allPoolPlaces())
const open = ref(false)
/** 換城市保留目前的分類／搜尋／排序 */
const keepQuery = computed(() => {
  const { kind, q, sort } = route.query
  return { ...(kind ? { kind } : {}), ...(q ? { q } : {}), ...(sort ? { sort } : {}) }
})
</script>

<template>
  <span class="inline-flex items-center">
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-xl px-1.5 py-0.5 transition-colors hover:bg-[#F2EFE9]"
      :aria-expanded="open"
      :aria-label="`目前是${props.cityName}，換一個城市`"
      @click="open = true"
    >
      {{ props.cityName }}
      <ChevronIcon :open="open" class="text-[#A89C90]" />
    </button>

    <BottomSheet :open="open" label="換一個城市" panel-class="max-w-lg" @close="open = false">
      <div class="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1">
        <div class="flex shrink-0 items-start justify-between gap-3">
          <div>
            <h2 class="text-card font-bold text-[#3D2C24]">換一個城市</h2>
            <p class="mt-0.5 text-desc text-[#736862]">數字是那個城市收錄的地點數。</p>
          </div>
          <button type="button" aria-label="關閉" class="btn-icon-md btn-close" @click="open = false"><CloseIcon :size="18" /></button>
        </div>
        <nav
          aria-label="城市"
          class="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1"
          data-scroll-lock-allow
        >
          <ul class="grid grid-cols-2 gap-2">
            <li v-for="c in cities" :key="c.slug">
              <NuxtLink
                :to="{ path: `/pool/${c.slug}`, query: keepQuery }"
                :aria-current="c.slug === props.slug ? 'page' : undefined"
                class="flex h-11 items-center justify-between gap-2 rounded-xl border-[1.5px] px-4 text-label transition-colors"
                :class="c.slug === props.slug
                  ? 'border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]'
                  : 'border-[#DDD3C4] bg-white text-[#3D2C24] hover:border-[#3D2C24]'"
                @click="open = false"
              >
                <span class="truncate">{{ c.cityName }}</span>
                <span class="font-mono-num shrink-0 text-mini" :class="c.slug === props.slug ? 'text-[#4A6B5D]' : 'text-[#736862]'">
                  {{ c.total }}
                </span>
              </NuxtLink>
            </li>
          </ul>
        </nav>
      </div>
    </BottomSheet>
  </span>
</template>
