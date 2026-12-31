<script setup lang="ts">
import { computed } from "vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { buildPlaceMapLink, openPlaceMapLink } from "~/utils/placeMapLink";

// 站點旁的地圖外連小膠囊：韓國連 Naver Map，其他國家連 Google Maps，另開分頁。
const props = defineProps<{
  name?: string | null;
  country?: string | null;
  lat?: number | null;
  lng?: number | null;
  localName?: string | null;
  localAddress?: string | null;
  /** 行程目的地國家，站點沒標國家時用來判斷韓國 */
  countryHint?: string | null;
}>();

function onClick(event: MouseEvent) {
  // 手機韓國站開 Naver App 圖釘（nmap://），桌機維持網頁版新分頁
  if (openPlaceMapLink(link.value)) event.preventDefault();
}

const link = computed(() =>
  buildPlaceMapLink(
    { name: props.name, country: props.country, lat: props.lat, lng: props.lng, localName: props.localName, localAddress: props.localAddress },
    props.countryHint,
  ),
);
</script>

<template>
  <a
    v-if="link"
    :href="link.url"
    target="_blank"
    rel="noopener noreferrer"
    class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#DDD3C4] bg-white px-2.5 py-0.5 text-desc font-medium text-[#4A6B5D] transition-colors hover:border-[#4A6B5D]/50 hover:bg-[#DCEFE0]/60"
    :aria-label="`在 ${link.label} 開啟 ${name || ''}`"
    @click.stop="onClick"
  >
    {{ link.label }} <ExternalIcon />
  </a>
</template>
