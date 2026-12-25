<script setup lang="ts">
// 站點池的一張卡。市區段與近郊段共用，所以抽出來，不要兩邊各寫一份 markup。
//
// 版面取捨：
// 1. 左上配一張貼紙（stopStickerUrl，跟出門手冊同一套規則與同一批圖檔）。
//    522 張全文字卡沒有視覺錨點，掃視時眼睛沒有落點；貼紙是現成的，不用新素材。
// 2. 「停留・車站」留在外面，「營業・花費・查證」收進 details。
//    在「我在想要不要去」這個階段用不到營業時間，那是「決定要去了，確認一下」才看的；
//    五行規格表原本佔掉卡片一半高度。
import { computed } from 'vue'
import { isPoolRestaurant, isPoolSnack, poolAreaLabel, stayLabel, type PoolPlace } from '~/utils/poolBrowse'
import { buildPlaceMapLink } from '~/utils/placeMapLink'
import { stopStickerUrl } from '~/utils/stopSticker'

const props = defineProps<{ place: PoolPlace }>()
const emit = defineEmits<{ add: [place: PoolPlace] }>()

const sticker = computed(() => stopStickerUrl({ displayName: props.place.name, place: props.place }))
const hasDetails = computed(
  () => Boolean(props.place.openHours) || props.place.estimatedCostTwd > 0 || Boolean(props.place.checkedAt)
)
</script>

<template>
  <article class="rounded-[20px] border border-[#D7E1E8] bg-white p-5">
    <div class="flex items-start gap-3">
      <img
        v-if="sticker"
        :src="sticker"
        alt=""
        aria-hidden="true"
        loading="lazy"
        class="h-12 w-12 shrink-0 object-contain"
        @error="($event.target as HTMLImageElement).style.display = 'none'"
      >
      <div class="min-w-0 flex-1">
        <div class="flex items-start justify-between gap-3">
          <h2 class="text-card font-bold text-[#1E3240]">{{ place.name }}</h2>
          <span
            class="shrink-0 rounded-full px-3 py-1 text-mini"
            :class="isPoolRestaurant(place)
              ? 'bg-[#FDF0E6] text-[#9A5B1E]'
              : isPoolSnack(place)
                ? 'bg-[#FFF4E0] text-[#8A6A1E]'
                : 'bg-[#EAF2EE] text-[#4A6B5D]'"
          >
            {{ place.category }}
          </span>
        </div>
        <p v-if="place.localName" class="mt-1 text-mini text-[#8FA4B3]">{{ place.localName }}</p>
        <p v-if="poolAreaLabel(place)" class="mt-1 inline-flex rounded-full bg-[#EEF1F7] px-2.5 py-0.5 text-mini text-[#4A5B7A]">
          近郊・{{ poolAreaLabel(place) }}
        </p>
      </div>
    </div>

    <p class="mt-2.5 text-desc text-[#33475B]">{{ place.summary }}</p>
    <p v-if="place.tips" class="mt-2 text-desc text-[#4A6B5D]">{{ place.tips }}</p>

    <!-- 想不想去階段看得到的兩件事 -->
    <p v-if="stayLabel(place.stayMinutes) || place.nearestStation" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-[#566C7C]">
      <span v-if="stayLabel(place.stayMinutes)" class="inline-flex items-center gap-1.5">
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
        約 {{ stayLabel(place.stayMinutes) }}
      </span>
      <span v-if="place.nearestStation" class="inline-flex min-w-0 items-center gap-1.5">
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="3" width="12" height="13" rx="3" /><path d="M6 10h12M8.5 20l-1.5 2M15.5 20l1.5 2" /><circle cx="9.5" cy="13" r="1" /><circle cx="14.5" cy="13" r="1" /></svg>
        <span class="truncate">{{ place.nearestStation }}</span>
      </span>
    </p>

    <!-- 決定要去了才看的：營業時間、花費、查證日期 -->
    <details v-if="hasDetails" class="mt-2 text-label text-[#566C7C]">
      <summary class="cursor-pointer list-none text-label font-medium text-[#4A6B5D] underline-offset-2 hover:underline">
        營業時間與花費
      </summary>
      <dl class="mt-2 space-y-1">
        <div v-if="place.openHours" class="flex gap-2"><dt class="shrink-0 font-medium">營業</dt><dd>{{ place.openHours }}</dd></div>
        <div v-if="place.estimatedCostTwd > 0" class="flex gap-2">
          <dt class="shrink-0 font-medium">花費</dt>
          <dd>約 NT$ {{ place.estimatedCostTwd.toLocaleString('zh-TW') }}</dd>
        </div>
        <div v-if="place.checkedAt" class="flex gap-2">
          <dt class="shrink-0 font-medium">查證</dt>
          <dd>{{ place.checkedAt }}</dd>
        </div>
      </dl>
    </details>

    <div class="mt-3 flex flex-wrap items-center gap-1.5">
      <span
        v-for="t in place.tags"
        :key="t"
        class="rounded-full bg-[#F4F7F9] px-2.5 py-0.5 text-mini text-[#566C7C]"
      >{{ t }}</span>
      <span class="ml-auto flex items-center gap-3">
        <a
          v-if="buildPlaceMapLink(place)"
          :href="buildPlaceMapLink(place)!.url"
          target="_blank"
          rel="noopener noreferrer"
          class="text-label font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
        >在地圖開啟 ↗</a>
        <button
          type="button"
          class="h-9 shrink-0 rounded-full border border-[#4A6B5D] px-4 text-label font-medium text-[#4A6B5D] transition-colors hover:bg-[#4A6B5D] hover:text-white"
          @click="emit('add', place)"
        >
          加進我的行程
        </button>
      </span>
    </div>
  </article>
</template>

<style scoped>
/* Safari 的 details 三角形 */
summary::-webkit-details-marker { display: none; }
summary::before { content: '▸ '; }
details[open] summary::before { content: '▾ '; }
</style>
