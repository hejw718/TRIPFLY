<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 第 3 步左欄「DAY XX 使用票券」卡：當天標記的票券（已購顯示憑證、未購顯示票價）
// 與右上角收合的整趟「全部票券夾」。從 pages/planner/[id].vue 拆出；每列狀態由頁面算好傳入。
import type { ItineraryPassItem } from "~/types/travel";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";

export interface DayTicketRow {
  pass: ItineraryPassItem;
  owned: boolean;
  /** 已購票來源（例如 KKday） */
  source: string;
  /** 使用者自己貼的憑證網址；沒貼是空字串 */
  ticketUrl: string;
}

export interface OwnedTicketItem {
  key: string;
  dayNumber?: number;
  title: string;
  entryTime?: string;
  ticketUrl?: string;
  passId?: string;
  source?: string;
}

defineProps<{
  dayNumber: number;
  rows: DayTicketRow[];
  ownedTickets: OwnedTicketItem[];
  /** 整趟已購套票數（票券夾按鈕上的數字） */
  ownedCount: number;
  readonly: boolean;
}>();

const emit = defineEmits<{
  openTicket: [passId: string];
  unmark: [passId: string];
}>();

const showAll = defineModel<boolean>("showAll", { required: true });
</script>

<template>
  <div
    class="text-desc rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#DCEFE0] px-4 py-3 space-y-2"
  >
      <div class="flex items-center justify-between gap-2">
        <span class="text-mini font-mono-num uppercase tracking-[0.14em] text-[#3D2C24] font-bold">
          DAY {{ String(dayNumber).padStart(2, "0") }} 使用票券
        </span>
        <button
          v-if="ownedTickets.length > 0"
          type="button"
          class="text-desc shrink-0 font-semibold text-[#3D2C24] underline-offset-2 hover:underline"
          :aria-expanded="showAll"
          @click="showAll = !showAll"
        >
          全部票券夾 ({{ ownedCount }}) <ChevronIcon :open="showAll" />
        </button>
      </div>

      <p v-if="rows.length === 0" class="text-desc text-[#54473F]">
        今天還沒有標記使用票券。
      </p>
      <div v-else class="space-y-1.5">
        <template v-for="{ pass, owned, source, ticketUrl } in rows" :key="`marked-pass-${pass.id}`">
          <!-- 已購買：顯示已購票標籤，不顯示票價；只有「開啟票券」會連出去 -->
          <div
            class="text-desc flex items-center gap-2 rounded-xl border border-[#3D2C24]/25 bg-white px-3 py-2"
          >
            <span class="min-w-0 flex-1 font-semibold text-[#3D2C24]">{{ pass.name }}</span>
            <span
              v-if="owned"
              class="shrink-0 rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]"
            >
              已購票<template v-if="source"> · {{ source }}</template>
            </span>
            <a
              v-if="owned && ticketUrl"
              :href="ticketUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="shrink-0 font-semibold text-[#4A6B5D] underline-offset-2 hover:underline"
            >
              開啟憑證 <ExternalIcon />
            </a>
            <button
              v-else-if="owned && !readonly"
              type="button"
              class="shrink-0 text-[#736862] underline-offset-2 hover:text-[#4A6B5D] hover:underline"
              @click.prevent="emit('openTicket', pass.id)"
            >
              補貼連結
            </button>
            <template v-else-if="!owned">
              <span class="font-mono-num shrink-0 text-[#B84A27]">{{ pass.priceText }}</span>
              <button
                type="button"
                class="shrink-0 font-semibold text-[#4A6B5D] underline-offset-2 hover:underline"
                @click.prevent="emit('openTicket', pass.id)"
              >
                查看票價
              </button>
            </template>
            <button
              v-if="!readonly"
              type="button"
              class="btn-icon-sm btn-remove shrink-0"
              aria-label="取消標記此套票"
              @click.prevent="emit('unmark', pass.id)"
            ><CloseIcon /></button>
          </div>
        </template>
      </div>

      <!-- 全部票券夾：整趟已購票券（含非當日使用），預設收合 -->
      <div v-if="showAll && ownedTickets.length > 0" class="space-y-1.5 border-t border-[#3D2C24]/20 pt-2">
        <div
          v-for="item in ownedTickets"
          :key="item.key"
          class="text-desc flex flex-wrap items-center gap-2 rounded-xl border border-[#3D2C24]/25 bg-white px-3 py-2"
        >
          <span v-if="item.dayNumber" class="text-desc font-mono-num shrink-0 font-semibold text-[#4A6B5D]">
            D{{ item.dayNumber }}
          </span>
          <span v-else class="text-desc font-mono-num shrink-0 font-semibold text-[#B84A27]">
            套票
          </span>
          <span class="min-w-0 flex-1 font-medium text-[#3D2C24]">{{ item.title }}</span>
          <span v-if="item.entryTime" class="text-desc font-mono-num shrink-0 bg-[#DCEFE0] px-1.5 py-0.5 text-[#4A6B5D]">
            {{ item.entryTime }}
          </span>
          <span class="shrink-0 rounded-full bg-[#4A6B5D] px-2 py-0.5 font-semibold text-white">已購<template v-if="item.source">・{{ item.source }}</template></span>
          <a
            v-if="item.ticketUrl"
            :href="item.ticketUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="shrink-0 font-semibold text-[#4A6B5D] underline underline-offset-2 hover:text-[#3A574B]"
          >
            開啟憑證 <ExternalIcon />
          </a>
          <button
            v-else-if="item.passId && !readonly"
            type="button"
            class="shrink-0 text-[#736862] underline-offset-2 hover:text-[#4A6B5D] hover:underline"
            @click.prevent="emit('openTicket', item.passId)"
          >
            補貼連結
          </button>
        </div>
      </div>
  </div>
</template>
