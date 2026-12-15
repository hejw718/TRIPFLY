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
  <div class="paper-panel p-5 space-y-3.5">
      <div class="border-b border-[#D7E1E8] pb-2.5 space-y-1">
        <p
          class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#4A6B5D] font-semibold"
        >
          票券整理 · {{ cityLabel }}
        </p>
        <h2 class="text-xs font-semibold text-[#1E3240]">
          本路線常用票券
        </h2>
        <p class="text-[11px] text-[#7B91A1]">
          依站點／路段精準標記：景點票只綁付費站點，交通票只綁適用路段。
        </p>
      </div>

      <ul class="divide-y divide-[#E6EEF3]">
        <li
          v-for="{ pass, usedSegments, owned, ownedLink, buyUrl, markedToday } in rows"
          :key="`planner-pass-${pass.id}`"
          class="py-3 first:pt-0 last:pb-0 space-y-2"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs font-semibold text-[#1E3240] leading-snug">
                {{ pass.name }}
              </p>
              <p class="font-mono-num text-[10px] text-[#7B91A1] mt-0.5">
                {{ pass.provider }} · {{ pass.priceText }}
                <span
                  v-if="usedSegments > 0"
                  class="text-[#4A6B5D] font-semibold ml-1"
                >
                  · 已套用 {{ usedSegments }} 段
                </span>
              </p>
            </div>
            <a
              v-if="owned && normalizeTicketUrl(ownedLink)"
              :href="normalizeTicketUrl(ownedLink)"
              target="_blank"
              rel="noopener noreferrer"
              class="shrink-0 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium px-2.5 transition-colors btn-h-sm"
            >
              開啟票券 <ExternalIcon />
            </a>
            <span
              v-else-if="owned"
              class="shrink-0 bg-[#E3ECE6] border border-[#4A6B5D]/40 text-[#4A6B5D] text-[11px] font-semibold px-2 py-1"
            >
              ✓ 已持有
            </span>
            <a
              v-else-if="buyUrl"
              :href="buyUrl!"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="btn btn-pill shrink-0 font-medium btn-sm btn-h-sm"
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
          </div>

          <!-- 已持有此套票時，提供購買／憑證網址輸入欄 -->
          <div v-if="owned && !readonly" class="pt-0.5">
            <input
        aria-label="貼上套票購買／電子憑證網址"
              :value="ownedLink"
              type="url"
              placeholder="貼上套票購買／電子憑證網址（點右上可直接開啟）"
              class="input input-sm w-full text-[11px]"
              @input="emit('updateLink', pass.id, ($event.target as HTMLInputElement).value)"
            />
          </div>

          <div v-if="!readonly" class="flex items-center justify-between gap-2">
            <button
              type="button"
              class="text-[11px] underline underline-offset-2 transition-colors"
              :class="
                owned
                  ? 'text-[#4A6B5D] font-semibold'
                  : 'text-[#7B91A1] hover:text-[#1E3240]'
              "
              @click="emit('toggleOwned', pass.id)"
            >
              {{ owned ? "✓ 我已購買（點此取消）" : "我已購買此套票" }}
            </button>
            <button
              type="button"
              class="shrink-0 border font-medium px-2.5 transition-colors btn-h-sm"
              :class="
                markedToday
                  ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#4A6B5D] hover:border-[#B84A27] hover:text-[#B84A27]'
                  : 'border-[#C9D6DF] bg-white text-[#1E3240] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'
              "
              @click="emit('toggleOnDay', pass.id)"
            >
              {{
                markedToday
                  ? `取消 D${dayNumber} 標記`
                  : classifyPass(pass) === "attraction-pass" || classifyPass(pass) === "single-ticket"
                    ? `標記 D${dayNumber} 適用站點`
                    : classifyPass(pass) === "rental-car"
                      ? `套用到 D${dayNumber} 自駕路段`
                      : `套用到 D${dayNumber} 適用路段`
              }}
            </button>
          </div>
        </li>
      </ul>
  </div>
</template>
