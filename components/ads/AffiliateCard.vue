<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import type { AffiliateOffer } from '~/types/travel'
import { buildAffiliateUrl, isDirectAffiliateProductUrl } from '~/config/affiliates'

// 編輯部風格聯盟行銷原生導購條：去漸層、高信任感排版，並自動注入分潤追蹤參數
const props = defineProps<{
  offer: AffiliateOffer
  sourcePage?: string
}>()

const { trackEvent } = useAnalytics()

// 只連直達商品頁；搜尋／分類／首頁連結不顯示整張卡
const isDirect = computed(() => isDirectAffiliateProductUrl(props.offer.url))
const trackedUrl = computed(() =>
  buildAffiliateUrl(props.offer.provider, props.offer.url, props.sourcePage || props.offer.id)
)

function handleClick() {
  trackEvent('click_affiliate', {
    offer_id: props.offer.id,
    provider: props.offer.provider,
    source_page: props.sourcePage || 'unknown'
  })
}
</script>

<template>
  <div v-if="isDirect" class="bg-[#F4F7F9] border border-[#D7E1E8] border-l-[3px] border-l-[#B84A27] px-4 py-3.5">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-[11px]">
          <span class="font-semibold text-[#B84A27] tracking-wide">
            {{ offer.badge }}
          </span>
          <span class="text-[#C9D6DF]">|</span>
          <span class="font-mono-num text-[#7B91A1]">
            {{ offer.provider }}
          </span>
        </div>
        <h4 class="text-sm font-semibold text-[#1E3240] leading-snug">
          {{ offer.title }}
        </h4>
        <p class="text-xs text-[#5D7485] leading-relaxed">
          {{ offer.subtitle }}
        </p>
      </div>

      <div class="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
        <span class="font-mono-num text-sm font-semibold text-[#1E3240]">
          {{ offer.priceText }}
        </span>
        <a
          :href="trackedUrl"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="btn btn-pill inline-flex items-center gap-1 font-medium btn-sm btn-h-sm"
          @click="handleClick"
        >
          <span>{{ offer.ctaLabel }}</span>
          <ExternalIcon />
        </a>
      </div>
    </div>
  </div>
</template>
