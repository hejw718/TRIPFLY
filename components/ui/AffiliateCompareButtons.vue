<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";

defineProps<{
  /** 三家比價連結（Klook／KKday／Trip.com） */
  links: Array<{ provider: string; url: string }>;
  /** 比價列左側小字，預設「三家比價看看」 */
  label?: string;
}>();

defineEmits<{
  click: [provider: string];
}>();
</script>

<template>
  <!-- 極簡比價列：整段收進一條淺灰底小色塊，純文字連結＋外連圖示，
       不畫個別膠囊外框，像行程附註的實用小工具，不搶時間軸閱讀感 -->
  <div
    class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg bg-[#EEF3F6] px-3 py-1.5 text-[11.5px] leading-relaxed"
  >
    <span class="text-[#7B91A1]">{{ label || "三家比價看看" }}</span>
    <template v-for="(link, idx) in links" :key="link.provider">
      <span v-if="idx > 0" aria-hidden="true" class="text-[#C9D6DF]">・</span>
      <a
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer sponsored"
        class="inline-flex items-center gap-0.5 py-0.5 font-medium text-[#385347] underline decoration-[#C5D8CC] underline-offset-2 transition-colors hover:text-[#1E3240] hover:decoration-[#4A6B5D]"
        @click="$emit('click', link.provider)"
      >
        {{ link.provider }}<ExternalIcon />
      </a>
    </template>
  </div>
</template>
