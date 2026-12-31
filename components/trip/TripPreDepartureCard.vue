<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";

const { trackEvent } = useAnalytics();

export interface PreDepartureItem {
  id: string;
  title: string;
  desc: string;
  provider: string;
  url: string;
}

const props = defineProps<{
  tripId: string;
  items: PreDepartureItem[];
}>();

const dismissed = ref(false);
const storageKey = computed(() => `tripfly_predep_dismiss_${props.tripId}`);

onMounted(() => {
  try {
    if (localStorage.getItem(storageKey.value) === "1") {
      dismissed.value = true;
    }
  } catch {
    // 忽略無痕模式
  }
});

function dismiss() {
  dismissed.value = true;
  try {
    localStorage.setItem(storageKey.value, "1");
  } catch {
    // 忽略
  }
}
</script>

<template>
  <section
    v-if="!dismissed && items.length > 0"
    aria-label="出發前準備清單"
    class="rounded-2xl border border-[#DDD3C4] bg-white p-3.5 space-y-2"
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="shrink-0 rounded-full bg-[#F5E6C4] px-2 py-0.5 text-mini font-bold text-[#3D2C24]">出發前準備</span>
        <p class="truncate text-label font-bold text-[#3D2C24]">這 {{ items.length }} 項還沒標記已購</p>
      </div>
      <button
        type="button"
        class="inline-flex shrink-0 items-center gap-1 text-mini font-medium text-[#736862] hover:text-[#3D2C24]"
        @click="dismiss"
      >
        都買好了<CloseIcon :size="14" />
      </button>
    </div>

    <div class="divide-y divide-[#EDE6DA]">
      <div
        v-for="item in items"
        :key="item.id"
        class="flex items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
      >
        <div class="min-w-0">
          <p class="truncate text-desc font-bold text-[#3D2C24]">{{ item.title }}</p>
          <p class="truncate text-mini text-[#736862]">{{ item.desc }}</p>
        </div>
        <a
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#233034] px-3.5 text-mini font-bold text-[#FAF8F3] hover:opacity-90"
          @click="trackEvent('click_affiliate', { offer_id: item.id, provider: item.provider, source_page: `trip:${tripId}` })"
        >
          去買 <ExternalIcon />
        </a>
      </div>
    </div>
  </section>
</template>
