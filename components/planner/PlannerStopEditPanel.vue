<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 「編輯站點」抽屜內容：衝突提醒置頂 → 時間控制 → 單張地點資訊卡 → 換附近清單 →
// 進階編輯（餐別・備註・改名預設收合）→ 票券／補定位 → 底部無框工具列。
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ShoppingCouponHint from "~/components/ui/ShoppingCouponHint.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import type { Place, PlaceTicketInfo, StopMealTag } from "~/types/travel";
import { formatOpenHoursLabel } from "~/utils/openHours";
import { tipLines } from "~/utils/tipLines";
import type { PlaceMapLink } from "~/utils/placeMapLink";
import { stopSummaryForDisplay } from "~/utils/routeTextImport";
import { minutesToHhmm, type ComputedDelayStop } from "~/utils/scheduleDelay";

export interface HoursCorrectionForm {
  open: string;
  close: string;
  closedDays: string[];
  is24h: boolean;
  closedPermanently: boolean;
}

const props = defineProps<{
  place: Place;
  displayName: string;
  readonly: boolean;
  isFirst: boolean;
  isLast: boolean;
  delayedStop?: ComputedDelayStop;
  stayLabel: string;
  stayMinutes: number;
  startOverride: string;
  mealOverride: StopMealTag | "auto";
  nameOverride: string;
  rawNote: string;
  privateNote: string;
  /** 顯示用備註（含自動帶入的內容） */
  note: string;
  noteHasMapsLink: boolean;
  isMeal: boolean;
  unlocated: boolean;
  /** 前面有沒定位的站：時間只是大概（跟站卡一樣標「約」） */
  timeUncertain?: boolean;
  /** 還沒定位時：只用站名＋城市搜尋的地圖連結，讓使用者找到店、複製連結貼回來 */
  mapSearchLink?: PlaceMapLink | null;
  openHoursConflict: string | null;
  replaceAlternatives: { place: Place; km: number }[];
  ticket?: PlaceTicketInfo;
  editingTicket: boolean;
  relocateOpen: boolean;
  relocating: boolean;
  addressFallback: boolean;
  relocateErrorMsg: string;
  hoursCorrectionMsg: string;
}>();

const emit = defineEmits<{
  setStartOverride: [value: string];
  adjustStay: [delta: number];
  setStayExact: [value: string];
  setMeal: [value: StopMealTag | "auto"];
  updateDisplayName: [value: string];
  /** 改名輸入完成（離開輸入框）：飯店改名時用來問同名的另一段住宿要不要一起改 */
  commitDisplayName: [];
  updateNote: [value: string];
  updatePrivateNote: [value: string];
  updateCustomName: [placeId: string, value: string];
  relocateFromNote: [note: string];
  openHoursCorrection: [place: Place];
  submitHoursCorrection: [place: Place];
  copyAddress: [place: Place];
  replaceWith: [placeId: string];
  toggleTicketEditor: [];
  clearTicket: [];
  updateTicket: [patch: Partial<PlaceTicketInfo>];
  toggleRelocate: [];
  relocateQuery: [text: string, mode: "auto" | "address"];
  toggleLock: [];
  move: [direction: -1 | 1];
  remove: [];
}>();

const showHoursCorrection = defineModel<boolean>("showHoursCorrection", { required: true });
const hoursForm = defineModel<HoursCorrectionForm>("hoursForm", { required: true });
const relocateInputText = defineModel<string>("relocateInputText", { required: true });
const relocateAddressInput = defineModel<string>("relocateAddressInput", { required: true });

const showAdvancedEdit = ref(false);

const STOP_MEAL_OPTIONS: Array<{ value: StopMealTag | "auto"; label: string }> = [
  { value: "auto", label: "自動" },
  { value: "breakfast", label: "早餐" },
  { value: "lunch", label: "午餐" },
  { value: "tea", label: "下午茶" },
  { value: "dinner", label: "晚餐" },
  { value: "supper", label: "宵夜" },
  { value: "none", label: "無" },
];

const advancedSummary = computed(() => {
  const parts: string[] = [];
  if (props.mealOverride !== "auto") {
    const found = STOP_MEAL_OPTIONS.find((o) => o.value === props.mealOverride);
    if (found) parts.push(found.label);
  }
  if (props.nameOverride.trim()) parts.push("已改名");
  if (props.rawNote.trim() || props.privateNote.trim()) parts.push("有備註");
  return parts.join("・");
});
</script>

<template>
  <div class="space-y-4">
    <!-- ① 時間摘要 ＋ 衝突警告置頂（打開第一眼就看到） -->
    <div class="space-y-2">
      <p v-if="delayedStop" class="text-desc font-mono-num text-[#736862]">
        {{ timeUncertain ? "約 " : "" }}{{ minutesToHhmm(delayedStop.actualStartMin) }} – {{ minutesToHhmm(delayedStop.actualEndMin) }}・{{ stayLabel }}
      </p>

      <div v-if="openHoursConflict" class="text-desc rounded-xl bg-[#FFF4EC] border border-[#E26D5C]/50 px-3 py-2 font-medium text-[#9A3412]">
        <AppIcon name="warning" :size="14" /> {{ openHoursConflict }}
      </div>
      <div v-if="(delayedStop?.conflictWithNextMin ?? 0) > 0" class="text-desc rounded-xl bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[#9A3E20]">
        <AppIcon name="warning" :size="14" /> 時間衝突：加上移動會超過下一站固定行程 {{ delayedStop?.conflictWithNextMin }} 分鐘，可縮短停留或調整順序。
      </div>
      <div v-else-if="(delayedStop?.conflictFromPrevMin ?? 0) > 0" class="text-desc rounded-xl bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[#9A3E20]">
        <AppIcon name="warning" :size="14" /> 時間衝突：前一站往後移會重疊 {{ delayedStop?.conflictFromPrevMin }} 分鐘，本站維持 {{ minutesToHhmm(delayedStop?.actualStartMin ?? 0) }}。
      </div>
      <div v-if="ticket?.movedFromDay" class="flex items-center justify-between gap-2 rounded-xl border border-[#C97355]/40 bg-[#FDF6F3] px-3 py-2" data-testid="ticket-moved-notice">
        <span class="text-desc text-[#9A3E20]">原本排在 D{{ ticket.movedFromDay }}，記得改預約日期</span>
        <button type="button" class="text-desc shrink-0 font-semibold text-[#9A3E20] underline underline-offset-2" @click="emit('updateTicket', { movedFromDay: undefined })">已改好</button>
      </div>
    </div>

    <!-- ② 核心時間調整 -->
    <div class="grid grid-cols-2 gap-3">
      <label class="block">
        <span class="text-mini mb-1 block text-[#736862]">指定開始時間（留空自動）</span>
        <span class="flex items-center gap-1">
          <Time24Input :model-value="startOverride" placeholder="自動計算" class="input input-sm w-full" aria-label="指定開始時間" @update:model-value="emit('setStartOverride', $event)" />
          <button v-if="startOverride" type="button" class="btn-icon-sm btn-remove shrink-0" aria-label="清除指定開始時間" @click="emit('setStartOverride', '')"><CloseIcon /></button>
        </span>
      </label>
      <label class="block">
        <span class="text-mini mb-1 block text-[#736862]">停留分鐘</span>
        <span class="flex items-center gap-1">
          <button type="button" class="btn-h-sm shrink-0 rounded-xl border border-[#DDD3C4] bg-white px-2.5 text-desc font-medium text-[#3D2C24]" @click="emit('adjustStay', -5)">−5</button>
          <input :value="stayMinutes" type="number" min="0" max="900" class="input input-sm w-full text-center font-mono-num" aria-label="停留分鐘" @change="emit('setStayExact', ($event.target as HTMLInputElement).value)" />
          <button type="button" class="btn-h-sm shrink-0 rounded-xl border border-[#DDD3C4] bg-white px-2.5 text-desc font-medium text-[#3D2C24]" @click="emit('adjustStay', 5)">+5</button>
        </span>
      </label>
    </div>

    <!-- 既有備註預覽（若有連結可一鍵補定位） -->
    <div v-if="note" class="text-desc flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#DCEFE0]/55 px-3 py-2 text-[#385347]">
      <span class="min-w-0 break-all">{{ note }}</span>
      <button v-if="!readonly && unlocated && noteHasMapsLink" type="button" :disabled="relocating" class="text-desc shrink-0 font-medium text-[#4A6B5D] underline underline-offset-4 disabled:opacity-50" @click="emit('relocateFromNote', note)">{{ relocating ? "定位中…" : "依此連結補定位" }}</button>
    </div>

    <!-- ③ 單張乾淨的「地點資訊卡」（營業時間＋地址＋簡介＋小提醒合一） -->
    <section class="rounded-2xl border border-[#EDE6DA] bg-[#FAF8F3] p-3.5 space-y-2.5 text-desc">
      <ShoppingCouponHint :name="`${displayName} ${place.name}`" />

      <!-- 營業時間（單行＋右側修正，不重複兩次「出發前建議確認」） -->
      <div class="space-y-0.5">
        <div class="flex items-start justify-between gap-2">
          <p v-if="formatOpenHoursLabel(place.openHours)" class="min-w-0 text-[#3D2C24]">
            {{ formatOpenHoursLabel(place.openHours) }}
          </p>
          <p v-else class="text-[#A89C90]">營業時間未確認</p>
          <button v-if="!readonly" type="button" class="shrink-0 text-mini font-medium text-[#736862] underline underline-offset-2" @click="emit('openHoursCorrection', place)">修正</button>
        </div>
        <p v-if="place.checkedAt" class="text-mini text-[#9B9087]">{{ place.checkedAt }} 查證・出發前建議確認</p>
        <p v-else-if="place.aiUnverified" class="text-mini text-[#9B9087]">AI 整理尚未查證・出發前建議確認</p>
        <p v-else-if="formatOpenHoursLabel(place.openHours)" class="text-mini text-[#9B9087]">參考時段・出發前建議確認</p>
      </div>

      <p v-if="hoursCorrectionMsg" class="text-mini font-medium text-[#4A6B5D]">{{ hoursCorrectionMsg }}</p>
      <div v-if="showHoursCorrection && !readonly" class="space-y-2 rounded-xl border border-[#DDD3C4] bg-white p-3">
        <div class="flex items-center gap-2 text-[#3D2C24]">
          <label>開門 <input v-model="hoursForm.open" type="time" class="input input-sm" :disabled="hoursForm.is24h || hoursForm.closedPermanently" /></label>
          <label>關門 <input v-model="hoursForm.close" type="time" class="input input-sm" :disabled="hoursForm.is24h || hoursForm.closedPermanently" /></label>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-[#3D2C24]">
          <span class="text-[#736862]">每週公休</span>
          <label v-for="d in ['一','二','三','四','五','六','日']" :key="d" class="flex items-center gap-1 rounded-full border border-[#DDD3C4] bg-[#FAF8F3] px-2 py-0.5">
            <input v-model="hoursForm.closedDays" type="checkbox" :value="d" class="accent-[#4A6B5D]" />週{{ d }}
          </label>
        </div>
        <div class="flex flex-wrap gap-4 text-[#3D2C24]">
          <label class="flex items-center gap-1.5"><input v-model="hoursForm.is24h" type="checkbox" class="accent-[#4A6B5D]" />24 小時營業</label>
          <label class="flex items-center gap-1.5"><input v-model="hoursForm.closedPermanently" type="checkbox" class="accent-[#B84A27]" />已歇業</label>
        </div>
        <div class="flex gap-2">
          <button type="button" class="rounded-full bg-[#233034] px-4 py-1.5 font-semibold text-white" @click="emit('submitHoursCorrection', place)">送出修正</button>
          <button type="button" class="rounded-full border border-[#DDD3C4] px-4 py-1.5 text-[#736862]" @click="showHoursCorrection = false">取消</button>
        </div>
      </div>

      <!-- 地址（單行＋右側複製） -->
      <div v-if="place.localName || place.localAddress" class="flex items-start justify-between gap-2 border-t border-[#EDE6DA] pt-2.5">
        <span class="min-w-0 break-words text-[#3D2C24]">{{ [place.localName, place.localAddress].filter(Boolean).join(" ") }}</span>
        <button type="button" class="shrink-0 text-mini font-semibold text-[#4A6B5D] underline underline-offset-2" @click="emit('copyAddress', place)">複製</button>
      </div>

      <!-- 簡介與店家提醒 -->
      <!-- 沒定位跟站卡、摘要列同一個說法；「位置是大概的」舊存檔也換成新寫法 -->
      <p v-if="unlocated || place.summary" class="border-t border-[#EDE6DA] pt-2.5 leading-relaxed text-[#736862]">
        {{ unlocated || place.summary.includes("座標暫設") || place.summary.includes("手動自訂加入的口袋地點") ? "還沒定位，補上後才算得出到這站的路程和時間。" : stopSummaryForDisplay(place.summary) }}
      </p>
      <div v-if="place.tips" class="border-t border-[#EDE6DA] pt-2 text-[#7A4A12] space-y-0.5">
        <p v-for="(line, i) in tipLines(place.tips)" :key="i" class="flex items-start gap-1.5"><AppIcon name="warning" :size="14" class="mt-[0.2em]" /><span>{{ line }}</span></p>
      </div>
      <div v-if="place.bookingUrl" class="pt-0.5">
        <a :href="place.bookingUrl" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-semibold text-[#B84A27] underline underline-offset-2">
          官方訂位 <ExternalIcon />
        </a>
      </div>
    </section>

    <!-- ④ 換附近（精簡列表，不再包 3 顆超長膠囊） -->
    <section v-if="replaceAlternatives.length" class="space-y-1.5">
      <p class="text-mini font-semibold text-[#736862]">不喜歡這站？換附近的</p>
      <div class="divide-y divide-[#EDE6DA] rounded-2xl border border-[#EDE6DA] bg-white">
        <button
          v-for="alt in replaceAlternatives"
          :key="alt.place.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAF8F3]"
          @click="emit('replaceWith', alt.place.id)"
        >
          <span class="text-desc min-w-0 truncate font-medium text-[#3D2C24]">{{ alt.place.name }}</span>
          <!-- 標題已寫「換附近的」，每列只留距離，不再每列重複「換這家」 -->
          <span class="text-mini shrink-0 font-mono-num text-[#4A6B5D]">{{ alt.km.toFixed(1) }}km</span>
        </button>
      </div>
    </section>

    <!-- ⑤ 進階編輯折疊區（餐別・備註・改站名預設收合，點了才開） -->
    <section class="rounded-2xl border border-[#EDE6DA] bg-white">
      <button
        type="button"
        class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
        :aria-expanded="showAdvancedEdit"
        @click="showAdvancedEdit = !showAdvancedEdit"
      >
        <span class="text-desc font-semibold text-[#3D2C24]">備註・餐別・改站名</span>
        <span class="text-mini inline-flex items-center gap-1.5 text-[#736862]">
          <template v-if="advancedSummary">{{ advancedSummary }}</template>
          <ChevronIcon :open="showAdvancedEdit" />
        </span>
      </button>

      <div v-if="showAdvancedEdit" class="space-y-3 border-t border-[#EDE6DA] px-3.5 pb-3.5 pt-3">
        <div>
          <p class="text-mini mb-1.5 font-semibold text-[#736862]">餐別</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="opt in STOP_MEAL_OPTIONS"
              :key="`sheet-meal-${opt.value}`"
              type="button"
              class="text-mini rounded-full border px-2.5 py-1 transition-colors"
              :class="mealOverride === opt.value ? 'border-[#4A6B5D] bg-[#DCEFE0] font-semibold text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'"
              @click="emit('setMeal', opt.value)"
            >
              {{ opt.value === 'auto' ? '自動（依時間）' : opt.label }}
            </button>
          </div>
        </div>

        <label class="block">
          <span class="text-mini mb-1 block text-[#736862]">顯示名稱</span>
          <input :value="nameOverride" type="text" :placeholder="place.name" class="input input-sm w-full" @input="emit('updateDisplayName', ($event.target as HTMLInputElement).value)" @change="emit('commitDisplayName')" />
        </label>
        <label class="block">
          <span class="text-mini mb-1 block text-[#736862]">公開備註（攻略看得到）</span>
          <input :value="rawNote" type="text" placeholder="出口、午休、退稅…" class="input input-sm w-full" @input="emit('updateNote', ($event.target as HTMLInputElement).value)" />
        </label>
        <label v-if="!readonly" class="block">
          <span class="text-mini mb-1 block text-[#736862]">私人備註（只有你和共編的人看得到）</span>
          <input :value="privateNote" type="text" placeholder="費用、誰訂的、電話…" class="input input-sm w-full" @input="emit('updatePrivateNote', ($event.target as HTMLInputElement).value)" />
        </label>
        <label v-if="isMeal && !readonly" class="block">
          <span class="text-mini mb-1 block text-[#736862]">餐廳名稱</span>
          <input :value="place.name" type="text" class="input input-sm w-full" @input="emit('updateCustomName', place.id, ($event.target as HTMLInputElement).value)" />
        </label>
      </div>
    </section>

    <!-- ⑥ 票券／預約與補定位 -->
    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-3 px-0.5">
        <span v-if="ticket?.purchased && ticket?.note" class="text-mini rounded-lg bg-[#DCEFE0]/70 px-2 py-1 text-[#4A6B5D]">{{ ticket?.note }}</span>
        <span v-if="ticket?.purchased && ticket?.priceLocal" class="text-mini font-mono-num rounded-lg border border-[#EDE6DA] bg-[#FAF8F3] px-2 py-1 text-[#736862]">已付 {{ ticket?.priceLocal?.toLocaleString() }}</span>
        <button type="button" class="text-desc font-semibold text-[#4A6B5D] hover:underline" @click="emit('toggleTicketEditor')">
          {{ editingTicket ? "收合票券" : ticket?.purchased ? "編輯票券／預約" : "＋ 票券／預約" }}
        </button>
        <button v-if="unlocated" type="button" class="text-desc font-semibold text-[#736862] hover:underline" @click="emit('toggleRelocate')">
          {{ relocateOpen ? "收合定位" : "去補定位" }}
        </button>
      </div>

      <!-- 票券展開表單 -->
      <div v-if="!readonly && editingTicket" class="space-y-2.5 rounded-xl border border-[#4A6B5D]/30 bg-[#FAF8F3] p-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-mini font-semibold text-[#4A6B5D]">票券與購買憑證（請勿填護照或卡號）</span>
          <button type="button" class="text-mini text-[#B84A27] hover:underline" @click="emit('clearTicket')">取消已購票</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="sm:col-span-2">
            <label class="text-mini mb-1 block text-[#736862]">購買／電子憑證網址（Klook / KKday / 官網訂單頁）</label>
            <input
              aria-label="購買／電子憑證網址（支援 Klook / KKday / Trip.com / 官網訂單頁）"
              :value="ticket?.ticketUrl || ''"
              type="url"
              placeholder="https://..."
              class="text-body input input-sm w-full"
              @input="emit('updateTicket', { purchased: true, ticketUrl: ($event.target as HTMLInputElement).value })"
            />
          </div>
          <div>
            <label class="text-mini mb-1 block text-[#736862]">入場／預約時段（選填）</label>
            <input
              aria-label="入場／預約時段（選填）"
              :value="ticket?.entryTime || ''"
              type="text"
              placeholder="例如 16:30 入場"
              class="text-body input input-sm w-full"
              @input="emit('updateTicket', { purchased: true, entryTime: ($event.target as HTMLInputElement).value })"
            />
          </div>
          <div>
            <label class="text-mini mb-1 block text-[#736862]">已付金額（當地幣別，選填）</label>
            <input
              aria-label="已付金額（當地幣別，選填）"
              :value="ticket?.priceLocal ?? ''"
              type="number"
              min="0"
              placeholder="例如 3500"
              class="text-body input input-sm w-full"
              @input="emit('updateTicket', { purchased: true, priceLocal: ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : undefined })"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="text-mini mb-1 block text-[#736862]">訂單備註／兌換方式（選填）</label>
            <input
              aria-label="訂單備註／兌換方式（選填）"
              :value="ticket?.note || ''"
              type="text"
              placeholder="例如 掃 QR 直接入場"
              class="text-body input input-sm w-full"
              @input="emit('updateTicket', { purchased: true, note: ($event.target as HTMLInputElement).value })"
            />
          </div>
        </div>
      </div>

      <!-- 單站補定位面板 -->
      <div v-if="!readonly && relocateOpen" class="space-y-2.5 rounded-xl border border-[#DDD3C4] bg-[#F8FAFB] p-3 text-desc">
        <!-- 輸入框提示已寫「貼 Google Maps 連結或店名＋城市」，上方按鈕已是「收合定位」：不再另放標題與「關閉」。
             沒有連結的人先點「在 Google Maps 找這家」（只用店名＋城市搜，不帶暫借的座標），找到再複製連結貼回來 -->
        <a
          v-if="mapSearchLink"
          :href="mapSearchLink.url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 font-semibold text-[#4A6B5D] underline-offset-4 hover:underline"
          data-testid="relocate-map-search"
        >在 {{ mapSearchLink.label }} 找這家 <ExternalIcon /></a>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            v-model="relocateInputText"
            type="text"
            aria-label="Google Maps 連結或店名加城市"
            placeholder="貼 Google Maps 連結或店名＋城市"
            class="text-body input input-sm flex-1"
            @keydown.enter.prevent="emit('relocateQuery', relocateInputText, 'auto')"
          />
          <button
            type="button"
            :disabled="relocating || !relocateInputText.trim()"
            class="shrink-0 rounded-full bg-[#233034] px-3.5 font-medium text-white transition-colors hover:bg-[#314A5C] disabled:opacity-40 btn-h-sm"
            @click="emit('relocateQuery', relocateInputText, 'auto')"
          >
            {{ relocating ? "定位中…" : "套用定位" }}
          </button>
        </div>
        <div v-if="addressFallback" class="space-y-2 border-t border-[#EDE6DA] pt-2">
          <p class="text-desc text-[#9A3E20]">{{ relocateErrorMsg }}</p>
          <div class="flex flex-col sm:flex-row gap-2">
            <input
              v-model="relocateAddressInput"
              type="text"
              aria-label="補填店家地址查詢座標"
              placeholder="貼上完整地址，或輸入店名＋城市"
              class="text-body input input-sm flex-1"
              @keydown.enter.prevent="emit('relocateQuery', relocateAddressInput, 'address')"
            />
            <button
              type="button"
              :disabled="relocating || !relocateAddressInput.trim()"
              class="shrink-0 rounded-full border border-[#4A6B5D] bg-white px-3.5 font-medium text-[#4A6B5D] transition-colors hover:bg-[#4A6B5D] hover:text-white disabled:opacity-40 btn-h-sm"
              @click="emit('relocateQuery', relocateAddressInput, 'address')"
            >
              {{ relocating ? "查詢中…" : "用地址查座標" }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ⑦ 底部無框工具列（與出門手冊一致的細線設計，不再畫 4 顆膠囊） -->
    <div class="grid grid-cols-4 divide-x divide-[#EDE6DA] border-t border-[#EDE6DA] pt-3 text-center">
      <button type="button" class="text-desc py-1.5 font-medium text-[#736862] hover:text-[#3D2C24]" @click="emit('toggleLock')">
        {{ delayedStop?.isLocked ? '解鎖' : '鎖定' }}
      </button>
      <button type="button" :disabled="isFirst" class="text-desc py-1.5 font-medium text-[#736862] hover:text-[#3D2C24] disabled:opacity-30" aria-label="上移" @click="emit('move', -1)">
        <span class="text-card" aria-hidden="true">↑</span>
      </button>
      <button type="button" :disabled="isLast" class="text-desc py-1.5 font-medium text-[#736862] hover:text-[#3D2C24] disabled:opacity-30" aria-label="下移" @click="emit('move', 1)">
        <span class="text-card" aria-hidden="true">↓</span>
      </button>
      <button type="button" class="text-desc py-1.5 font-semibold text-[#B84A27] hover:opacity-80" @click="emit('remove')">
        移除
      </button>
    </div>
  </div>
</template>
