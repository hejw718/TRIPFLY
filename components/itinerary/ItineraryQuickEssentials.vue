<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";

const { trackEvent } = useAnalytics();

export interface QuickEssentialItem {
  id: string;
  tag: string;
  tagTone: "cream" | "sage" | "blue";
  subTag?: string;
  title: string;
  desc: string;
  primaryCta: string;
  links: Array<{ provider: string; url: string }>;
}

const props = defineProps<{
  items: QuickEssentialItem[];
  sourcePage: string;
}>();

const TONE_CLASS: Record<QuickEssentialItem["tagTone"], string> = {
  cream: "bg-[#F5E6C4] text-[#3D2C24]",
  sage: "bg-[#DCEFE0] text-[#4A6B5D]",
  blue: "bg-[#DCE7F2] text-[#3D2C24]",
};

function onLinkClick(item: QuickEssentialItem, provider: string) {
  trackEvent("click_affiliate", {
    offer_id: item.id,
    provider,
    source_page: props.sourcePage,
  });
}
</script>

<template>
  <section
    v-if="items.length > 0"
    aria-label="這趟行程會用到的票券與住宿"
    class="rounded-[20px] border border-[#DDD3C4] bg-[#FAF8F3] p-4 space-y-3"
  >
    <div class="flex items-baseline justify-between gap-2">
      <div>
        <h2 class="text-card font-bold text-[#3D2C24]">這趟行程會用到的票與住宿</h2>
        <p class="text-mini text-[#736862] mt-0.5">依這份路線自動整理，點開直達商品頁不用重找</p>
      </div>
      <span class="font-mono-num shrink-0 text-mini font-medium text-[#736862]">共 {{ items.length }} 項</span>
    </div>

    <div class="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
      <div
        v-for="item in items"
        :key="item.id"
        class="shrink-0 w-[248px] sm:w-[260px] rounded-2xl border border-[#DDD3C4] bg-white p-3.5 flex flex-col justify-between gap-3"
      >
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-1.5">
            <span class="rounded-full px-2 py-0.5 text-mini font-bold" :class="TONE_CLASS[item.tagTone]">
              {{ item.tag }}
            </span>
            <span v-if="item.subTag" class="truncate text-mini font-semibold text-[#4A6B5D]">
              {{ item.subTag }}
            </span>
          </div>
          <p class="pt-0.5 text-label font-bold leading-snug text-[#3D2C24] break-words">{{ item.title }}</p>
          <p class="text-mini leading-relaxed text-[#736862] break-words">{{ item.desc }}</p>
        </div>

        <div v-if="item.links.length > 0" class="space-y-1.5">
          <a
            :href="item.links[0]!.url"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="inline-flex h-9 w-full items-center justify-center gap-1 rounded-full bg-[#233034] px-3 text-mini font-bold text-[#FAF8F3] transition-opacity hover:opacity-90"
            @click="onLinkClick(item, item.links[0]!.provider)"
          >
            <span class="truncate">{{ item.primaryCta }}</span>
            <ExternalIcon />
          </a>
          <p v-if="item.links.length > 1" class="text-center text-mini text-[#736862]">
            也看看：
            <template v-for="(link, idx) in item.links.slice(1)" :key="link.provider">
              <a
                :href="link.url"
                target="_blank"
                rel="noopener noreferrer sponsored"
                class="underline decoration-[#C5D8CC] underline-offset-2 hover:text-[#3D2C24]"
                @click="onLinkClick(item, link.provider)"
              >
                {{ link.provider }}
              </a>
              <span v-if="idx < item.links.length - 2" aria-hidden="true"> · </span>
            </template>
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
