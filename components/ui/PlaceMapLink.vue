<script setup lang="ts">
import { computed } from "vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { buildPlaceMapLink } from "~/utils/placeMapLink";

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
    class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#D7E1E8] bg-white px-2 py-0.5 text-mini font-medium text-[#385347] transition-colors hover:border-[#4A6B5D]/50 hover:bg-[#E3ECE6]/60"
    :aria-label="`在 ${link.label} 開啟 ${name || ''}`"
    @click.stop
  >
    {{ link.label }} <ExternalIcon />
  </a>
</template>
