<script setup lang="ts">
import ExternalIcon from '~/components/ui/ExternalIcon.vue'
import { directTicketLinksFor } from '~/config/affiliates'
import {
  busanPassCalcPlaces,
  calcBusanPass,
  type BusanPassPace,
} from '~/utils/busanPassCalc'

// 釜山攻略頁互動：勾想去的景點，馬上看買哪張 Pass 划算（或不用買）。
// embedded：放進三步決策模組時標題由外層出，這裡不重複；勾選同步給外層排進行程。
const props = defineProps<{ embedded?: boolean }>()
const emit = defineEmits<{ (e: 'update:selected', ids: string[]): void }>()
const places = busanPassCalcPlaces()
const selected = ref<string[]>([
  'busan-cheongsapo-beach-train',
  'busan-x-the-sky',
  'busan-songdo-cable',
])
const pace = ref<BusanPassPace>('48h')
const paces: Array<{ id: BusanPassPace; label: string }> = [
  { id: '24h', label: '24 小時衝完' },
  { id: '48h', label: '48 小時慢慢玩' },
  { id: 'slow', label: '不趕，分散好幾天' },
]

const result = computed(() => calcBusanPass(selected.value, pace.value))
const buyLinks = directTicketLinksFor('Visit Busan Pass（24H / 48H）', 'guide_busan_pass_calc')

function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
  emit('update:selected', [...selected.value])
}

onMounted(() => emit('update:selected', [...selected.value]))
</script>

<template>
  <div class="space-y-4 rounded-[20px] bg-[#F6F1E7] p-4 sm:p-5">
    <div v-if="!props.embedded" class="space-y-1">
      <h3 class="text-card font-semibold text-[#3D2C24]">釜山 Pass 划不划算？勾勾看</h3>
      <p class="text-desc text-[#736862]">還沒排行程，先算買不買 Pass。勾選不會建立行程；排行程後系統會依你的站點再自動算一次。門票粗估，Pass 是官方價。</p>
    </div>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="place in places"
        :key="place.id"
        type="button"
        class="min-h-[44px] rounded-full border-[1.5px] px-3.5 py-2 text-desc transition-colors"
        :class="
          selected.includes(place.id)
            ? 'border-[#3D2C24] bg-[#233034] font-bold text-[#FAF8F3] shadow-[0_2px_0_#3D2C24]'
            : 'border-[#3D2C24] bg-white font-medium text-[#54473F] hover:bg-[#FAF8F3]'
        "
        :aria-pressed="selected.includes(place.id)"
        @click="toggle(place.id)"
      >
        {{ place.name }} · 約 NT${{ place.estimateTwd.toLocaleString() }}
      </button>
    </div>

    <div class="flex flex-wrap gap-2" role="group" aria-label="玩的節奏">
      <button
        v-for="item in paces"
        :key="item.id"
        type="button"
        class="min-h-[44px] rounded-full border-[1.5px] px-3.5 py-2 text-desc transition-colors"
        :class="
          pace === item.id
            ? 'border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]'
            : 'border-transparent font-medium text-[#736862] hover:text-[#3D2C24]'
        "
        :aria-pressed="pace === item.id"
        @click="pace = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="selected.length === 0" class="text-desc text-[#736862]">
      先勾幾個想去的景點，我再幫你算。
    </div>
    <div v-else class="space-y-2">
      <p class="text-desc text-[#54473F]">
        全單買約 <strong class="font-mono-num">NT${{ result.singleTotalTwd.toLocaleString() }}</strong>
      </p>
      <div
        v-for="row in result.rows"
        :key="row.variant.id"
        class="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-[16px] px-3.5 py-2.5 text-desc"
        :class="result.best?.variant.id === row.variant.id ? 'border-[1.5px] border-[#5E806C] bg-white text-[#3D2C24]' : 'bg-white/60 text-[#736862]'"
      >
        <strong>{{ row.variant.label }}</strong>
        <span class="font-mono-num">約 NT${{ row.totalTwd.toLocaleString() }}</span>
        <span v-if="row.savingsTwd > 0" class="font-semibold text-[#4A6B5D]">
          省約 NT${{ row.savingsTwd.toLocaleString() }}
        </span>
        <span v-else>比單買貴，不用買這張</span>
        <span v-if="result.best?.variant.id === row.variant.id" class="rounded-full bg-[#4A6B5D] px-2 py-0.5 text-mini font-semibold text-white">
          最划算
        </span>
        <span class="w-full text-mini">{{ row.variant.note }} · ₩{{ row.variant.priceKrw.toLocaleString() }}</span>
      </div>
      <p v-if="!result.best" class="text-desc font-semibold text-[#3D2C24]">
        這樣玩不用買 Pass，單買門票就好。
      </p>
      <div v-else-if="buyLinks.length" class="flex flex-wrap items-center gap-2 pt-1">
        <a
          v-for="link in buyLinks"
          :key="link.provider"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="btn btn-pill inline-flex items-center gap-1 btn-sm btn-h-sm"
        >
          {{ link.provider }} 買 {{ result.best.variant.label }} <ExternalIcon />
        </a>
      </div>
      <p v-if="!props.embedded" class="text-mini text-[#736862]">
        Pass 不含地鐵公車。機場進市區搭輕軌刷 T-money 就好，上面「機場到市區」有比法。
      </p>
    </div>
  </div>
</template>
