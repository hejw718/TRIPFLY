<script setup lang="ts">
import type { AffiliateOffer } from '~/types/travel'
import { buildAffiliateUrl } from '~/config/affiliates'

// 編輯部風格聯盟行銷原生導購條：去漸層、高信任感排版，並自動注入分潤追蹤參數
const props = defineProps<{
  offer: AffiliateOffer
  sourcePage?: string
}>()

const { trackEvent } = useAnalytics()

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
  <div class="bg-[#FAF8F5] border border-[#E7E2D9] border-l-[3px] border-l-[#B84A27] px-4 py-3.5">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-[11px]">
          <span class="font-semibold text-[#B84A27] tracking-wide">
            {{ offer.badge }}
          </span>
          <span class="text-[#D6D0C4]">|</span>
          <span class="font-mono-num text-[#78716C]">
            {{ offer.provider }}
          </span>
        </div>
        <h4 class="text-sm font-semibold text-[#1C1917] leading-snug">
          {{ offer.title }}
        </h4>
        <p class="text-xs text-[#57534E] leading-relaxed">
          {{ offer.subtitle }}
        </p>
      </div>

      <div class="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
        <span class="font-mono-num text-sm font-semibold text-[#1C1917]">
          {{ offer.priceText }}
        </span>
        <a
          :href="trackedUrl"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex items-center gap-1 border border-[#1C1917] bg-white hover:bg-[#1C1917] text-[#1C1917] hover:text-[#FAF8F5] text-xs font-medium px-3 py-1.5 transition-colors"
          @click="handleClick"
        >
          <span>{{ offer.ctaLabel }}</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  </div>
</template>
