<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";

defineProps<{
  /** 三家比價連結（Klook／KKday／Trip.com） */
  links: Array<{ provider: string; url: string }>;
  /** 按鈕列上方小字，預設「三家比價看看」 */
  label?: string;
}>();

defineEmits<{
  click: [provider: string];
}>();
</script>

<template>
  <div class="space-y-1">
    <p class="text-[10.5px] text-[#7B91A1]">{{ label || "三家比價看看" }}</p>
    <div class="flex gap-1.5">
      <a
        v-for="link in links"
        :key="link.provider"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer sponsored"
        class="flex h-8 flex-1 items-center justify-center gap-0.5 rounded-full border border-[#D7E1E8] bg-white px-1.5 text-[11px] font-medium text-[#3C5464] transition-colors hover:border-[#4A6B5D] hover:text-[#1E3240]"
        @click="$emit('click', link.provider)"
      >
        {{ link.provider }}<ExternalIcon />
      </a>
    </div>
  </div>
</template>
