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
  <div class="space-y-5 rounded-[20px] border-[1.5px] border-[#3D2C24]/20 bg-[#F6F1E7] p-4 sm:p-5">
    <div v-if="!props.embedded" class="space-y-1">
      <h3 class="text-card font-semibold text-[#3D2C24]">釜山 Pass 划不划算？勾勾看</h3>
      <p class="text-desc text-[#736862]">還沒排行程，先算買不買 Pass。勾選不會建立行程；排行程後系統會依你的站點再自動算一次。門票粗估，Pass 是官方價。</p>
    </div>

    <!-- 景點勾選：整齊雙欄清單（左勾選＋名稱、右靠右價格），告別長短不一的膠囊亂堆 -->
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <button
        v-for="place in places"
        :key="place.id"
        type="button"
        class="flex min-h-[46px] items-center justify-between gap-2.5 rounded-xl border-[1.5px] px-3 py-2 text-left transition-colors"
        :class="
          selected.includes(place.id)
            ? 'border-[#3D2C24] bg-[#DCEFE0] text-[#3D2C24]'
            : 'border-[#DDD3C4] bg-white text-[#54473F] hover:border-[#3D2C24]/50'
        "
        :aria-pressed="selected.includes(place.id)"
        @click="toggle(place.id)"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span
            class="flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] font-bold leading-none"
            :class="
              selected.includes(place.id)
                ? 'border-[#3D2C24] bg-[#233034] text-white'
                : 'border-[#B8AEA0] bg-white text-transparent'
            "
            aria-hidden="true"
          >
            ✓
          </span>
          <span class="truncate text-desc" :class="selected.includes(place.id) ? 'font-bold text-[#3D2C24]' : 'font-medium'">
            {{ place.name }}
          </span>
        </span>
        <span class="font-mono-num shrink-0 text-mini" :class="selected.includes(place.id) ? 'font-semibold text-[#3D2C24]' : 'text-[#736862]'">
          約 NT${{ place.estimateTwd.toLocaleString() }}
        </span>
      </button>
    </div>

    <!-- 玩的節奏：與景點清單明確分隔 -->
    <div class="space-y-2 border-t border-dashed border-[#D9CFC0] pt-4">
      <p class="text-label font-semibold text-[#3D2C24]">玩的節奏</p>
      <div class="flex flex-wrap gap-2" role="group" aria-label="玩的節奏">
        <button
          v-for="item in paces"
          :key="item.id"
          type="button"
          class="chip-filter"
          :class="pace === item.id ? 'chip-filter-active' : ''"
          :aria-pressed="pace === item.id"
          @click="pace = item.id"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 試算結果：先給一句結論，再列各方案數字 -->
    <div class="space-y-2.5 border-t border-dashed border-[#D9CFC0] pt-4">
      <p v-if="selected.length === 0" class="text-desc text-[#736862]">
        先勾幾個想去的景點，我再幫你算。
      </p>
      <template v-else>
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-body font-bold text-[#3D2C24]">
            <template v-if="result.best">
              建議買 {{ result.best.variant.label }}，省約 NT${{ result.best.savingsTwd.toLocaleString() }}
            </template>
            <template v-else>
              這樣玩不用買 Pass，單買門票就好
            </template>
          </p>
          <p class="font-mono-num text-desc text-[#736862]">
            已選 {{ selected.length }} 站・全單買約 NT${{ result.singleTotalTwd.toLocaleString() }}
          </p>
        </div>

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div
            v-for="row in result.rows"
            :key="row.variant.id"
            class="flex flex-col justify-between gap-1 rounded-xl px-3.5 py-2.5 text-desc"
            :class="result.best?.variant.id === row.variant.id ? 'border-[1.5px] border-[#5E806C] bg-white text-[#3D2C24]' : 'border border-[#E5DDD0] bg-white/70 text-[#736862]'"
          >
            <div class="flex flex-wrap items-center gap-2">
              <strong class="text-[#3D2C24]">{{ row.variant.label }}</strong>
              <span class="font-mono-num">約 NT${{ row.totalTwd.toLocaleString() }}</span>
              <span v-if="result.best?.variant.id === row.variant.id" class="ml-auto rounded-full border border-[#3D2C24] bg-[#F5E6C4] px-2 py-0.5 text-mini font-bold text-[#3D2C24]">
                最划算
              </span>
            </div>
            <p class="text-mini">
              <span v-if="row.savingsTwd > 0" class="font-semibold text-[#4A6B5D]">省約 NT${{ row.savingsTwd.toLocaleString() }}</span>
              <span v-else>比單買貴，不用買這張</span>
              · {{ row.variant.note }}（₩{{ row.variant.priceKrw.toLocaleString() }}）
            </p>
          </div>
        </div>

        <div v-if="result.best && buyLinks.length" class="flex flex-wrap items-center gap-2 pt-1">
          <a
            v-for="link in buyLinks"
            :key="link.provider"
            :href="link.url"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="btn-ink doodle-press h-9 px-4 text-label"
          >
            {{ link.provider }} 買 {{ result.best.variant.label }} <ExternalIcon />
          </a>
        </div>
        <p v-if="!props.embedded" class="text-mini text-[#736862]">
          Pass 不含地鐵公車。機場進市區搭輕軌刷 T-money 就好，上面「機場到市區」有比法。
        </p>
      </template>
    </div>
  </div>
</template>
