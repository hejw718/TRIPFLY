<script setup lang="ts">
// 景點餐廳清單頁最底部的輕量行前準備卡：
// 全頁只出現這 1 張、不插在餐廳清單中間，視覺與上方投稿提示卡同級低調。
import { computed, ref } from 'vue'
import { buildHotelSearchUrl, directTicketLinksFor, type AffiliateProvider } from '~/config/affiliates'

const props = defineProps<{
  slug: string
  cityName: string
  country: string
}>()

const { trackEvent } = useAnalytics()
const dismissed = ref(false)

/** 各城市最方便吃正餐與宵夜的住宿熱區 */
const FOOD_HUB_BY_SLUG: Record<string, { label: string; query: string }> = {
  busan: { label: '西面・海雲台', query: '西面 海雲台' },
  seoul: { label: '明洞・弘大', query: '明洞 弘大' },
  tokyo: { label: '新宿・上野', query: '新宿 上野' },
  kansai: { label: '難波・梅田', query: '難波 梅田' },
  okinawa: { label: '那霸國際通', query: '那霸 國際通' },
  hokkaido: { label: '札幌薄野・大通', query: '札幌 薄野' },
  shikoku: { label: '高松・道後', query: '高松站' },
  jeju: { label: '濟州市區・蓮洞', query: '濟州市 蓮洞' },
  fukuoka: { label: '博多・天神', query: '博多 天神' }
}

const subId = computed(() => `pool_bottom_${props.slug}`)

const esimLinks = computed(() =>
  directTicketLinksFor(`${props.country || props.cityName} esim`, `${subId.value}_esim`)
)
const esimPrimary = computed(() => esimLinks.value[0] || null)
const esimAlts = computed(() => esimLinks.value.slice(1))

const foodHub = computed(() => FOOD_HUB_BY_SLUG[props.slug] || { label: `${props.cityName}市中心`, query: props.cityName })

const hotelProviders: AffiliateProvider[] = ['Trip.com', 'Agoda', 'Booking']
const hotelLinks = computed(() =>
  hotelProviders.map((provider) => ({
    provider,
    url: buildHotelSearchUrl(provider, foodHub.value.query, props.cityName, `${subId.value}_hotel`)
  }))
)
const hotelPrimary = computed(() => hotelLinks.value[0])
const hotelAlts = computed(() => hotelLinks.value.slice(1))

function onTrack(provider: AffiliateProvider, kind: 'esim' | 'hotel') {
  trackEvent('click_affiliate', {
    provider,
    kind,
    surface: 'pool_bottom',
    city: props.slug
  })
}
</script>

<template>
  <aside
    v-if="!dismissed"
    aria-label="行前順手準備"
    class="mt-4 rounded-[20px] border border-[#E6DDD0] bg-[#FAF8F3] px-5 py-4"
  >
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="text-label font-bold text-[#3D2C24]">
          準備出發去{{ cityName }}吃一輪？
        </p>
        <p class="mt-0.5 text-mini text-[#736862]">
          滑完想吃的店了，行前順手把找路用的網路跟宵夜方便回飯店的住宿一起看一看。
        </p>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-full px-2 py-0.5 text-mini text-[#A89C90] hover:bg-[#F2EFE9] hover:text-[#3D2C24]"
        aria-label="收起行前準備提示"
        @click="dismissed = true"
      >
        ✕
      </button>
    </div>

    <div
      class="mt-3.5 grid grid-cols-1 gap-3"
      :class="esimPrimary ? 'sm:grid-cols-2' : ''"
    >
      <!-- eSIM（有查證直達商品頁才顯示） -->
      <div
        v-if="esimPrimary"
        class="flex flex-col justify-between gap-2.5 rounded-xl border border-[#EDE6DA] bg-white/80 px-4 py-3"
      >
        <div>
          <p class="text-label font-bold text-[#3D2C24]">
            {{ country || cityName }}上網 eSIM
          </p>
          <p class="mt-0.5 text-mini text-[#736862]">
            在地開地圖導航、翻譯菜單、遠端抽號不用等 Wi-Fi。
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <a
            :href="esimPrimary.url"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="inline-flex h-8 items-center rounded-full bg-[#233034] px-3.5 text-mini font-semibold text-white hover:bg-[#314146]"
            @click="onTrack(esimPrimary.provider, 'esim')"
          >
            {{ esimPrimary.provider }} 看方案 ↗
          </a>
          <span v-if="esimAlts.length" class="inline-flex items-center gap-1.5 text-mini text-[#736862]">
            <span>比價：</span>
            <a
              v-for="alt in esimAlts"
              :key="alt.provider"
              :href="alt.url"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="font-semibold text-[#4A6B5D] hover:underline"
              @click="onTrack(alt.provider, 'esim')"
            >{{ alt.provider }} ↗</a>
          </span>
        </div>
      </div>

      <!-- 美食密集區住宿 -->
      <div class="flex flex-col justify-between gap-2.5 rounded-xl border border-[#EDE6DA] bg-white/80 px-4 py-3">
        <div>
          <p class="text-label font-bold text-[#3D2C24]">
            住{{ foodHub.label }}附近
          </p>
          <p class="mt-0.5 text-mini text-[#736862]">
            吃宵夜、逛夜市走路就能回飯店，少搭一趟車更輕鬆。
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <a
            :href="hotelPrimary.url"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="inline-flex h-8 items-center rounded-full bg-[#233034] px-3.5 text-mini font-semibold text-white hover:bg-[#314146]"
            @click="onTrack(hotelPrimary.provider, 'hotel')"
          >
            {{ hotelPrimary.provider }} 查空房 ↗
          </a>
          <span class="inline-flex items-center gap-1.5 text-mini text-[#736862]">
            <span>比價：</span>
            <a
              v-for="alt in hotelAlts"
              :key="alt.provider"
              :href="alt.url"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="font-semibold text-[#4A6B5D] hover:underline"
              @click="onTrack(alt.provider, 'hotel')"
            >{{ alt.provider }} ↗</a>
          </span>
        </div>
      </div>
    </div>
  </aside>
</template>
