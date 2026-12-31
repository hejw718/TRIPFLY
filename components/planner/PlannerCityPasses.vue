<script setup lang="ts">
// 第 3 步右欄「本路線常用票券」：本城市適用套票、已購買標記、憑證網址與標到當天。
// 從 pages/planner/[id].vue 拆出；每列的狀態由頁面算好傳入。
import type { ItineraryPassItem } from "~/types/travel";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { normalizeTicketUrl } from "~/utils/sharedLinks";
import { classifyPass } from "~/utils/ticketBinding";

export interface CityPassRow {
  pass: ItineraryPassItem;
  /** 這天已套用幾段交通 */
  usedSegments: number;
  owned: boolean;
  ownedLink: string;
  buyUrl: string | null;
  markedToday: boolean;
}

defineProps<{
  rows: CityPassRow[];
  cityId: string;
  cityLabel: string;
  dayNumber: number;
  readonly: boolean;
}>();

const emit = defineEmits<{
  toggleOwned: [passId: string];
  toggleOnDay: [passId: string];
  updateLink: [passId: string, url: string];
}>();

const { trackEvent } = useAnalytics();
</script>

<template>
  <div class="doodle-card-sm p-5 space-y-3.5">
      <div class="border-b border-[#EDE6DA] pb-2.5 space-y-1">
        <h2 class="text-mini font-semibold text-[#736862]">
          {{ cityLabel }}常用票券
        </h2>
        <p class="text-desc text-[#736862]">
          買好就按「已買」，再標出用在哪天。
        </p>
      </div>

      <ul class="divide-y divide-[#EDE6DA]">
        <li
          v-for="{ pass, usedSegments, owned, ownedLink, buyUrl, markedToday } in rows"
          :key="`planner-pass-${pass.id}`"
          class="py-3 first:pt-0 last:pb-0 space-y-2"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-card font-semibold text-[#3D2C24]">
                {{ pass.name }}
              </p>
              <p class="text-desc font-mono-num text-[#736862] mt-0.5">
                {{ pass.provider }} · {{ pass.priceText }}
                <span
                  v-if="usedSegments > 0"
                  class="text-[#4A6B5D] font-semibold ml-1"
                >
                  · 已套用 {{ usedSegments }} 段
                </span>
              </p>
            </div>
          </div>

          <!-- 已持有此套票時，提供購買／憑證網址輸入欄 -->
          <div v-if="owned && !readonly" class="pt-0.5">
            <input
              aria-label="貼上套票購買／電子憑證網址"
              :value="ownedLink"
              type="url"
              placeholder="貼上憑證網址，之後一鍵開啟"
              class="text-body input input-sm w-full"
              @input="emit('updateLink', pass.id, ($event.target as HTMLInputElement).value)"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <a
              v-if="owned && normalizeTicketUrl(ownedLink)"
              :href="normalizeTicketUrl(ownedLink)"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-ink doodle-press btn-h-sm px-4"
            >
              開啟票券 <ExternalIcon />
            </a>
            <span
              v-else-if="owned && readonly"
              class="inline-flex items-center rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]"
            >
              ✓ 已持有
            </span>
            <a
              v-else-if="buyUrl && !owned"
              :href="buyUrl!"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="btn-ink doodle-press btn-h-sm px-4"
              @click="
                trackEvent('click_affiliate', {
                  offer_id: pass.id,
                  provider: pass.provider,
                  source_page: `planner:${cityId}`,
                })
              "
            >
              購票 <ExternalIcon />
            </a>
            <button
              v-if="!readonly"
              type="button"
              class="chip-filter"
              :class="owned ? 'chip-filter-active' : ''"
              :aria-pressed="owned"
              @click="emit('toggleOwned', pass.id)"
            >
              <!-- 租車不是「套票」：寫「已訂好」 -->
              {{ classifyPass(pass) === "rental-car" ? (owned ? "✓ 已訂好" : "已訂好") : (owned ? "✓ 已買" : "已買") }}
            </button>
            <button
              v-if="!readonly"
              type="button"
              class="chip-filter"
              :class="markedToday ? 'chip-filter-active' : ''"
              :aria-pressed="markedToday"
              @click="emit('toggleOnDay', pass.id)"
            >
              {{
                markedToday
                  ? `取消 D${dayNumber} 標記`
                  : classifyPass(pass) === "attraction-pass" || classifyPass(pass) === "single-ticket"
                    ? `在 D${dayNumber} 標出可用的站`
                    : classifyPass(pass) === "rental-car"
                      ? `套用到 D${dayNumber} 自駕路段`
                      : `在 D${dayNumber} 標出可用的交通`
              }}
            </button>
          </div>
        </li>
      </ul>
  </div>
</template>
