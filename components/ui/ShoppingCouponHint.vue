<script setup lang="ts">
import { couponHref, matchCouponForStop } from '~/data/koreaCoupons'

const props = defineProps<{
  /** 站點名稱，對到韓國購物優惠券才顯示提示 */
  name?: string | null
}>()

const coupon = computed(() => matchCouponForStop(props.name))
</script>

<template>
  <p v-if="coupon" class="mt-1 text-[11px] leading-relaxed">
    <a
      :href="couponHref(coupon, 'stop_hint')"
      target="_blank"
      rel="noopener noreferrer"
      class="font-medium text-[#4A6B5D] underline decoration-[#4A6B5D]/40 underline-offset-2 hover:text-[#385347]"
    >
      {{ coupon.hintText || '這家有觀光客優惠券' }}
    </a>
  </p>
</template>
