<script setup lang="ts">
import ExternalIcon from '~/components/ui/ExternalIcon.vue'
import AppIcon from '~/components/ui/AppIcon.vue'
import { directTicketLinksFor } from '~/config/affiliates'
import {
  BIG5_LIMIT_A,
  BIG5_LIMIT_B,
  BUSAN_PASS_KRW_PER_TWD,
  busanPassCalcPlaces,
  calcBusanPass,
  type BusanPassPace,
} from '~/utils/busanPassCalc'

// 釜山攻略頁「Pass 划不划算」試算：
// 左半依 BIG5 A 組（高價熱門，最多挑 2）／B 組（人氣體驗，最多挑 3）無框勾選清單，
// 右半為全區唯一主角框「即時試算收據卡」，並誠實提示 24H / 48H 現實可行性（樂天世界、站數、跨東西釜山）。
const props = defineProps<{
  embedded?: boolean
  building?: boolean
}>()
const emit = defineEmits<{
  (e: 'update:selected', ids: string[]): void
  (e: 'build-trip'): void
}>()

const places = busanPassCalcPlaces()
const groupA = places.filter((p) => p.group === 'A')
const groupB = places.filter((p) => p.group === 'B')

const selected = ref<string[]>([
  'busan-cheongsapo-beach-train',
  'busan-x-the-sky',
  'busan-songdo-cable',
])
const pace = ref<BusanPassPace>('48h')
const paces: Array<{ id: BusanPassPace; label: string }> = [
  { id: '24h', label: '24H 衝完' },
  { id: '48h', label: '48H 慢慢玩' },
  { id: 'slow', label: '分散好幾天' },
]

const result = computed(() => calcBusanPass(selected.value, pace.value))
const buyLinks = directTicketLinksFor('Visit Busan Pass（24H / 48H）', 'guide_busan_pass_calc')

const selectedCountA = computed(() => groupA.filter((p) => selected.value.includes(p.id)).length)
const selectedCountB = computed(() => groupB.filter((p) => selected.value.includes(p.id)).length)

const paceMeta = computed(() => {
  if (pace.value === '24h') {
    return {
      label: '24H 衝完',
      hint: '24 小時內跑完可三張一起比（24H／48H／BIG5）。',
    }
  }
  if (pace.value === '48h') {
    return {
      label: '48H 慢慢玩',
      hint: '24H 限時卡時間不夠，以下只比對 48H 與 BIG5。',
    }
  }
  return {
    label: '分散好幾天',
    hint: '跨多天行程不適用 24H／48H 限時卡，僅比對 180 天效期的 BIG5。',
  }
})

// 24H / 48H 現實可行性提示（不擋試算，誠實提醒跑不跑得完）
const WEST_IDS = new Set(['busan-songdo-cable', 'busan-arte-museum', 'busan-songdo-laser-arena'])
const EAST_IDS = new Set(['busan-x-the-sky', 'busan-club-d-oasis', 'busan-lotte-world', 'busan-skyline-luge', 'busan-cheongsapo-beach-train'])
const feasibilityHint = computed(() => {
  const n = selected.value.length
  if (n === 0) return ''
  const hasLotte = selected.value.includes('busan-lotte-world')
  const hasWest = selected.value.some((id) => WEST_IDS.has(id))
  const hasEast = selected.value.some((id) => EAST_IDS.has(id))
  if (pace.value === '24h') {
    if (hasLotte && n >= 3) return '含樂天世界（通常要半天以上），24 小時內跑完全部會非常趕，建議改看 48H 或 BIG5。'
    if (n >= 5) return `24 小時內跑 ${n} 個點（含排隊與車程）通常跑不完，實際省下的可能比試算少。`
    if (hasWest && hasEast && n >= 3) return '勾選跨了東西釜山（單趟車程約 1 小時），24H 記得排同一方向才跑得完。'
  } else if (pace.value === '48h') {
    if (n >= 7) return `48 小時內跑 ${n} 個門票點會很緊湊，建議保留移動與吃飯緩衝。`
    if (hasLotte && n >= 5) return '含樂天世界會吃掉大半天，48H 記得把其他景點集中排在另半天與隔天。'
  }
  return ''
})

function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
  emit('update:selected', [...selected.value])
}

function clearAll() {
  selected.value = []
  emit('update:selected', [])
}

onMounted(() => emit('update:selected', [...selected.value]))
</script>

<template>
  <div class="space-y-4">
    <div v-if="!props.embedded" class="space-y-1">
      <h3 class="text-card font-bold text-[#3D2C24]">釜山 Pass 划不划算？勾勾看</h3>
      <p class="text-desc text-[#736862]">門票為粗估、Pass 為官方價，勾完右邊即時算結果。</p>
    </div>

    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <!-- 左半 7 欄：無外框 A / B 分組勾選清單 ＋ 玩的節奏 -->
      <div class="space-y-4 lg:col-span-7">
        <div class="flex items-baseline justify-between gap-2">
          <p class="text-desc font-semibold text-[#5C4A3E]">勾選想去的門票景點（已依 BIG5 分組）</p>
          <button
            v-if="selected.length > 0"
            type="button"
            class="shrink-0 text-mini text-[#736862] underline underline-offset-4 hover:text-[#3D2C24]"
            @click="clearAll"
          >
            清除勾選
          </button>
        </div>

        <!-- A 組與 B 組各自成段，項目不加外框，僅選中浮出淡鼠尾草綠底 -->
        <div
          v-for="section in [
            { key: 'A', badge: 'A 組', desc: `高價熱門・BIG5 最多挑 ${BIG5_LIMIT_A}`, count: selectedCountA, limit: BIG5_LIMIT_A, list: groupA, pillClass: 'bg-[#F5E6C4]' },
            { key: 'B', badge: 'B 組', desc: `人氣體驗・BIG5 最多挑 ${BIG5_LIMIT_B}`, count: selectedCountB, limit: BIG5_LIMIT_B, list: groupB, pillClass: 'bg-[#DCE7F2]' },
          ]"
          :key="section.key"
          class="space-y-1.5"
        >
          <div class="flex items-center justify-between gap-2 text-mini">
            <span class="inline-flex items-center gap-1.5 font-bold text-[#3D2C24]">
              <span class="rounded px-1.5 py-0.5 text-mini font-black text-[#3D2C24]" :class="section.pillClass">
                {{ section.badge }}
              </span>
              <span class="font-medium text-[#736862]">{{ section.desc }}</span>
            </span>
            <span
              class="font-mono-num shrink-0"
              :class="section.count > section.limit ? 'font-bold text-[#8C3B2B]' : 'text-[#736862]'"
            >
              已勾 {{ section.count }}<template v-if="section.count > section.limit">（超出 BIG5 上限 {{ section.limit }}）</template>
            </span>
          </div>

          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <button
              v-for="place in section.list"
              :key="place.id"
              type="button"
              :title="place.name"
              class="flex min-h-[42px] items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors"
              :class="
                selected.includes(place.id)
                  ? 'bg-[#DCEFE0] text-[#3D2C24]'
                  : 'bg-transparent text-[#54473F] hover:bg-[#F2EFE9]'
              "
              :aria-pressed="selected.includes(place.id)"
              @click="toggle(place.id)"
            >
              <span class="flex min-w-0 items-start gap-2">
                <span
                  class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] font-bold leading-none"
                  :class="
                    selected.includes(place.id)
                      ? 'border-[#3D2C24] bg-[#233034] text-white'
                      : 'border-[#B8AEA0] bg-white text-transparent'
                  "
                  aria-hidden="true"
                >
                  ✓
                </span>
                <span class="text-desc leading-snug" :class="selected.includes(place.id) ? 'font-bold text-[#3D2C24]' : 'font-medium'">
                  {{ place.name }}
                </span>
              </span>
              <span class="font-mono-num mt-0.5 shrink-0 text-mini" :class="selected.includes(place.id) ? 'font-semibold text-[#3D2C24]' : 'text-[#736862]'">
                NT${{ place.estimateTwd.toLocaleString() }}
              </span>
            </button>
          </div>
        </div>

        <!-- 玩的節奏：無外框橫排 -->
        <div class="flex flex-wrap items-center gap-2 border-t border-dashed border-[#D9CFC0] pt-3" role="group" aria-label="玩的節奏">
          <span class="text-label font-semibold text-[#5C4A3E]">玩的節奏</span>
          <button
            v-for="item in paces"
            :key="item.id"
            type="button"
            class="h-8 rounded-full px-3.5 text-label transition-colors"
            :class="
              pace === item.id
                ? 'bg-[#233034] font-bold text-[#FAF8F3]'
                : 'bg-[#F2EFE9] font-medium text-[#54473F] hover:bg-[#E7E1D6]'
            "
            :aria-pressed="pace === item.id"
            @click="pace = item.id"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <!-- 右半 5 欄：全屏唯一主角框「即時試算收據卡」（桌機 sticky 跟隨、內部只用虛線分隔，零框中框） -->
      <div class="doodle-card space-y-3.5 p-5 lg:sticky lg:top-[136px] lg:col-span-5">
        <div class="flex items-start justify-between gap-2 border-b border-dashed border-[#D9CFC0] pb-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <p class="text-mini font-bold tracking-wider text-[#4A6B5D]">即時試算結論</p>
              <span class="rounded-full bg-[#F2EFE9] px-2 py-0.5 text-mini font-semibold text-[#5C4A3E]">
                {{ paceMeta.label }}
              </span>
            </div>
            <h3 class="mt-1 text-section font-black leading-snug text-[#3D2C24]">
              <template v-if="selected.length === 0">先勾幾個想去的景點</template>
              <template v-else-if="result.best">
                建議買 {{ result.best.variant.label }}，省約 NT${{ result.best.savingsTwd.toLocaleString() }}
              </template>
              <template v-else>不用買 Pass，單買門票就好</template>
            </h3>
          </div>
          <span
            v-if="selected.length > 0 && result.best"
            class="shrink-0 rounded-full border border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]"
          >
            最划算
          </span>
        </div>

        <!-- 連動節奏的時限說明 -->
        <p class="rounded-xl bg-[#F6F1E7] px-3 py-2 text-mini leading-relaxed text-[#5C4A3E]">
          {{ paceMeta.hint }}
        </p>

        <p v-if="selected.length === 0" class="text-desc text-[#736862]">
          左邊勾選想去的點，這裡會馬上算出 BIG5 / 24H / 48H 哪張最省。
        </p>

        <template v-else>
          <div class="flex items-baseline justify-between gap-2 text-desc text-[#54473F]">
            <span>已選 A 組 {{ selectedCountA }} ＋ B 組 {{ selectedCountB }}・單買約</span>
            <strong class="font-mono-num shrink-0 text-card text-[#3D2C24]">NT${{ result.singleTotalTwd.toLocaleString() }}</strong>
          </div>

          <div class="space-y-1.5 border-y border-dashed border-[#E5DDD0] py-2">
            <div
              v-for="row in result.rows"
              :key="row.variant.id"
              class="rounded-xl px-2.5 py-2 text-desc transition-colors"
              :class="
                result.best?.variant.id === row.variant.id
                  ? 'bg-[#DCEFE0]/70 text-[#3D2C24]'
                  : 'text-[#736862]'
              "
            >
              <div class="flex items-baseline justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <strong :class="result.best?.variant.id === row.variant.id ? 'text-[#3D2C24]' : 'font-semibold text-[#54473F]'">
                    {{ row.variant.label }}
                  </strong>
                  <span
                    v-if="result.best?.variant.id === row.variant.id"
                    class="rounded-full bg-[#233034] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#FAF8F3]"
                  >
                    推薦
                  </span>
                </div>
                <span class="font-mono-num font-bold">
                  約 NT${{ row.totalTwd.toLocaleString() }}
                </span>
              </div>
              <div class="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-mini">
                <span>
                  {{ row.variant.note }}（₩{{ row.variant.priceKrw.toLocaleString() }} ≈ NT${{ row.variant.priceTwd.toLocaleString() }}）
                </span>
                <span v-if="row.savingsTwd > 0" class="font-bold text-[#4A6B5D]">省約 NT${{ row.savingsTwd.toLocaleString() }}</span>
                <span v-else>比單買貴</span>
              </div>
              <!-- BIG5 超額提示 -->
              <p
                v-if="row.variant.id === 'big5' && row.extraCount > 0"
                class="mt-1.5 rounded-lg bg-[#FDF3F0] px-2.5 py-1.5 text-mini leading-relaxed text-[#8C3B2B]"
              >
                <AppIcon name="warning" :size="14" /> 超出 BIG5 額度（A 組上限 {{ BIG5_LIMIT_A }}／B 組上限 {{ BIG5_LIMIT_B }}），超出額度部分（{{ row.extraCount }} 站，約 NT${{ row.extraCostTwd.toLocaleString() }}）須另行單買，已計入上方總計。
              </p>
            </div>
          </div>

          <!-- 24H / 48H 現實可行性提示 -->
          <p
            v-if="feasibilityHint"
            class="rounded-xl bg-[#FDF3F0] px-3 py-2 text-mini leading-relaxed text-[#8C3B2B]"
          >
            <AppIcon name="warning" :size="14" /> {{ feasibilityHint }}
          </p>

          <p class="text-mini leading-relaxed text-[#736862]">
            ※ 參考匯率以 1 NT$ ≈ {{ BUSAN_PASS_KRW_PER_TWD }} 韓元估算，實際售價依購票平台為準。
          </p>

          <div class="flex flex-col gap-2 pt-1">
            <div v-if="result.best && buyLinks.length" class="grid grid-cols-2 gap-2">
              <a
                v-for="(link, idx) in buyLinks"
                :key="link.provider"
                :href="link.url"
                target="_blank"
                rel="noopener noreferrer sponsored"
                class="h-10 text-label font-bold"
                :class="idx === 0 ? 'btn-ink doodle-press' : 'btn-line doodle-press'"
              >
                {{ link.provider }} 買 {{ result.best.variant.label }} <ExternalIcon />
              </a>
            </div>
            <button
              v-if="props.embedded"
              type="button"
              :disabled="props.building"
              class="h-10 w-full text-label font-bold"
              :class="result.best && buyLinks.length ? 'text-[#4A6B5D] hover:underline' : 'btn-ink doodle-press'"
              @click="emit('build-trip')"
            >
              {{ props.building ? '排程中...' : `把這 ${selected.length} 站排進釜山行程 →` }}
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- 輕量補充：Pass 不含地鐵公車（無外框暖米帶） -->
    <p class="rounded-xl bg-[#F2EFE9] px-4 py-2.5 text-mini leading-relaxed text-[#5C4A3E]">
      <strong class="text-[#3D2C24]">搭地鐵公車另外刷卡：</strong>釜山 Pass 不含交通，機場便利商店買 T-money 空卡加值，或辦 WOWPASS（換匯＋刷卡＋交通卡）即可。
    </p>
  </div>
</template>
