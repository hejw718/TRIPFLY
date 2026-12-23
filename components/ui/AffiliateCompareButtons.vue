<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";

const props = defineProps<{
  /** 比價連結（Klook／KKday／Trip.com）；票券只放直達商品頁，空陣列整列隱藏 */
  links: Array<{ provider: string; url: string }>;
  /** 比價列第一列小字，預設「三家比價看看」 */
  label?: string;
  /** 放在已有底色的卡片裡時用：不再自帶灰底色塊，避免兩層底色疊在一起 */
  bare?: boolean;
  /** 單行版：標籤與連結同一行、不帶底色（交通段底下的附註用） */
  inline?: boolean;
}>();

const displayLabel = computed(() => {
  const label = props.label || "三家比價看看";
  // 不滿三家就不要寫三家比價
  return props.links.length >= 3 ? label : label.replace("三家比價看看", "查看票價");
});

defineEmits<{
  click: [provider: string];
}>();
</script>

<template>
  <!-- 極簡比價列：整段收進一條淺灰底小色塊，純文字連結＋外連圖示，
       不畫個別膠囊外框，像行程附註的實用小工具，不搶時間軸閱讀感 -->
  <!-- 兩列版式：標籤自己一列完整顯示，三家連結第二列，不與標籤同行擠壓 -->
  <div
    v-if="links.length > 0"
    class="text-desc"
    :class="inline ? 'flex flex-wrap items-center gap-x-2 gap-y-0.5' : bare ? '' : 'rounded-lg bg-[#EEF3F6] px-3 py-1.5'"
  >
    <div class="break-words text-[#7B91A1]">{{ displayLabel }}</div>
    <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span
        v-for="(link, idx) in links"
        :key="link.provider"
        class="inline-flex shrink-0 items-center gap-x-2 whitespace-nowrap"
      >
        <a
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap py-0.5 font-medium text-[#385347] underline decoration-[#C5D8CC] underline-offset-2 transition-colors hover:text-[#1E3240] hover:decoration-[#4A6B5D]"
          @click="$emit('click', link.provider)"
        >
          {{ link.provider }}<ExternalIcon />
        </a>
        <span v-if="idx < links.length - 1" aria-hidden="true" class="shrink-0 text-[#C9D6DF]">・</span>
      </span>
    </div>
  </div>
</template>
