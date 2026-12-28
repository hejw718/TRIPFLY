<script setup lang="ts">
// 「編輯站點」抽屜內容：時間、停留、餐別、名稱與備註、營業時間修正、衝突提醒、
// 換附近景點、票券／預約、補定位、鎖定／上下移／移除。
// 從 pages/planner/[id].vue 拆出；資料修改都透過事件交回頁面處理。
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ShoppingCouponHint from "~/components/ui/ShoppingCouponHint.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import type { Place, PlaceTicketInfo, StopMealTag } from "~/types/travel";
import { formatOpenHoursLabel } from "~/utils/openHours";
import { tipLines } from "~/utils/tipLines";
import { minutesToHhmm, type ComputedDelayStop } from "~/utils/scheduleDelay";

export interface HoursCorrectionForm {
  open: string;
  close: string;
  closedDays: string[];
  is24h: boolean;
  closedPermanently: boolean;
}

defineProps<{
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
  closeRelocate: [];
  relocateQuery: [text: string, mode: "auto" | "address"];
  toggleLock: [];
  move: [direction: -1 | 1];
  remove: [];
}>();

const showHoursCorrection = defineModel<boolean>("showHoursCorrection", { required: true });
const hoursForm = defineModel<HoursCorrectionForm>("hoursForm", { required: true });
const relocateInputText = defineModel<string>("relocateInputText", { required: true });
const relocateAddressInput = defineModel<string>("relocateAddressInput", { required: true });

const STOP_MEAL_OPTIONS: Array<{ value: StopMealTag | "auto"; label: string }> = [
  { value: "auto", label: "自動" },
  { value: "breakfast", label: "早餐" },
  { value: "lunch", label: "午餐" },
  { value: "tea", label: "下午茶" },
  { value: "dinner", label: "晚餐" },
  { value: "supper", label: "宵夜" },
  { value: "none", label: "無" },
];
</script>

<template>
  <div class="space-y-3.5">
    <p v-if="delayedStop" class="text-desc font-mono-num text-[#736862]">{{ minutesToHhmm(delayedStop.actualStartMin) }} – {{ minutesToHhmm(delayedStop.actualEndMin) }}・{{ stayLabel }}</p>
    <div class="grid grid-cols-2 gap-3">
      <label class="block">
        <span class="text-desc mb-1 block text-[#736862]">指定開始時間（留空自動）</span>
        <span class="flex items-center gap-1">
          <Time24Input :model-value="startOverride" placeholder="自動計算" class="input input-sm w-full" aria-label="指定開始時間" @update:model-value="emit('setStartOverride', $event)" />
          <button v-if="startOverride" type="button" class="shrink-0 text-[#A89C90]" aria-label="清除指定開始時間" @click="emit('setStartOverride', '')">×</button>
        </span>
      </label>
      <label class="block">
        <span class="text-desc mb-1 block text-[#736862]">停留分鐘</span>
        <span class="flex items-center gap-1">
          <button type="button" class="btn-h-sm shrink-0 rounded-full border border-[#DDD3C4] px-2" @click="emit('adjustStay', -5)">−5</button>
          <input :value="stayMinutes" type="number" min="0" max="600" class="input input-sm w-full text-center font-mono-num" aria-label="停留分鐘" @change="emit('setStayExact', ($event.target as HTMLInputElement).value)" />
          <button type="button" class="btn-h-sm shrink-0 rounded-full border border-[#DDD3C4] px-2" @click="emit('adjustStay', 5)">+5</button>
        </span>
      </label>
    </div>
    <div>
      <p class="text-card mb-2 font-bold text-[#3D2C24]">餐別</p>
      <div class="flex flex-wrap gap-2">
        <button v-for="opt in STOP_MEAL_OPTIONS" :key="`sheet-meal-${opt.value}`" type="button"
          class="text-desc rounded-full border px-3 py-1.5 transition-colors"
          :class="mealOverride === opt.value ? 'border-[#4A6B5D] bg-[#DCEFE0] font-semibold text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'"
          @click="emit('setMeal', opt.value)">{{ opt.value === 'auto' ? '自動（依時間）' : opt.label }}</button>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <label class="block"><span class="text-label mb-1 block text-[#736862]">顯示名稱</span>
        <input :value="nameOverride" type="text" :placeholder="place.name" class="input input-sm w-full" @input="emit('updateDisplayName', ($event.target as HTMLInputElement).value)" /></label>
      <label class="block"><span class="text-label mb-1 block text-[#736862]">公開備註（攻略看得到）</span>
        <input :value="rawNote" type="text" placeholder="出口、午休、退稅…" class="input input-sm w-full" @input="emit('updateNote', ($event.target as HTMLInputElement).value)" /></label>
    </div>

    <label v-if="!readonly" class="block"><span class="text-label mb-1 block text-[#736862]">私人備註（只有你和共編的人看得到）</span>
      <input :value="privateNote" type="text" placeholder="費用、誰訂的、電話…" class="input input-sm w-full" @input="emit('updatePrivateNote', ($event.target as HTMLInputElement).value)" /></label>
    <label v-if="isMeal && !readonly" class="block"><span class="text-label mb-1 block text-[#736862]">餐廳名稱</span>
      <input :value="place.name" type="text" class="input input-sm w-full" @input="emit('updateCustomName', place.id, ($event.target as HTMLInputElement).value)" /></label>
    <div v-if="note" class="text-desc flex flex-wrap items-center justify-between gap-2 text-[#385347] bg-[#DCEFE0]/55 border-l-2 border-[#4A6B5D] px-2.5 py-1">
      <span class="min-w-0 break-all">{{ note }}</span>
      <button v-if="!readonly && unlocated && noteHasMapsLink" type="button" :disabled="relocating" class="text-desc shrink-0 font-medium text-[#4A6B5D] underline underline-offset-4 disabled:opacity-50" @click="emit('relocateFromNote', note)">{{ relocating ? "定位中…" : "依此連結補定位" }}</button>
    </div>

    <!-- 站點資訊與衝突提醒（原卡片展開區，統一收進抽屜） -->
    <div class="text-desc space-y-2">
      <ShoppingCouponHint :name="`${displayName} ${place.name}`" />
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p v-if="formatOpenHoursLabel(place.openHours)" class="text-desc text-[#736862]">{{ formatOpenHoursLabel(place.openHours) }}<span class="text-[#A9BCC8]">（參考，出發前建議確認）</span></p>
        <p v-else class="text-desc text-[#A9BCC8]">營業時間未確認</p>
        <button v-if="!readonly" type="button" class="text-desc text-[#A89C90] underline underline-offset-2" @click="emit('openHoursCorrection', place)">✎ 修正</button>
      </div>
      <p v-if="place.checkedAt" class="text-desc text-[#A9BCC8]">營業時間 {{ place.checkedAt }} 查證，出發前建議確認</p>
      <p v-else-if="place.aiUnverified" class="text-desc text-[#A9BCC8]">AI 整理，未查證，出發前建議確認</p>
      <div v-if="place.localName || place.localAddress" class="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-[#FAF8F3] border border-[#EDE6DA] px-2.5 py-1.5">
        <span class="text-desc min-w-0 break-words text-[#3D2C24]">{{ [place.localName, place.localAddress].filter(Boolean).join(" ") }}</span>
        <button type="button" class="text-desc shrink-0 font-medium text-[#4A6B5D] underline underline-offset-2" @click="emit('copyAddress', place)">複製地址</button>
      </div>
      <p v-if="hoursCorrectionMsg" class="text-desc text-[#4A6B5D]">{{ hoursCorrectionMsg }}</p>
      <div v-if="showHoursCorrection && !readonly" class="space-y-2 rounded-lg border border-[#DDD3C4] bg-[#FAF8F3] p-3">
        <div class="text-desc flex items-center gap-2 text-[#3D2C24]">
          <label>開門 <input v-model="hoursForm.open" type="time" class="input input-sm" :disabled="hoursForm.is24h || hoursForm.closedPermanently" /></label>
          <label>關門 <input v-model="hoursForm.close" type="time" class="input input-sm" :disabled="hoursForm.is24h || hoursForm.closedPermanently" /></label>
        </div>
        <div class="text-desc flex flex-wrap items-center gap-1.5 text-[#3D2C24]">
          <span class="text-[#736862]">每週公休</span>
          <label v-for="d in ['一','二','三','四','五','六','日']" :key="d" class="flex items-center gap-1 rounded-full border border-[#DDD3C4] bg-white px-2 py-0.5">
            <input v-model="hoursForm.closedDays" type="checkbox" :value="d" class="accent-[#4A6B5D]" />週{{ d }}
          </label>
        </div>
        <div class="text-desc flex flex-wrap gap-4 text-[#3D2C24]">
          <label class="flex items-center gap-1.5"><input v-model="hoursForm.is24h" type="checkbox" class="accent-[#4A6B5D]" />24 小時營業</label>
          <label class="flex items-center gap-1.5"><input v-model="hoursForm.closedPermanently" type="checkbox" class="accent-[#B84A27]" />已歇業</label>
        </div>
        <div class="flex gap-2">
          <button type="button" class="text-desc rounded-full bg-[#233034] px-4 py-1.5 font-semibold text-white" @click="emit('submitHoursCorrection', place)">送出修正</button>
          <button type="button" class="text-desc rounded-full border border-[#DDD3C4] px-4 py-1.5 text-[#736862]" @click="showHoursCorrection = false">取消</button>
        </div>
      </div>
      <p v-if="place.summary" class="text-desc text-[#736862]">{{ place.summary.includes("座標暫設") || place.summary.includes("手動自訂加入的口袋地點") ? "還沒定位，先用前一站附近估算。補上定位後交通時間會準一點。" : place.summary }}</p>
      <div v-if="place.tips" class="text-desc rounded-lg bg-[#FDF3E7] px-2.5 py-2 text-[#7A4A12]"><p v-for="(line, i) in tipLines(place.tips)" :key="i">⚠️ {{ line }}</p></div>
      <a v-if="place.bookingUrl" :href="place.bookingUrl" target="_blank" rel="noopener noreferrer" class="text-desc inline-block rounded-full border border-[#B84A27] px-3.5 py-1.5 font-medium text-[#B84A27]">官方訂位 <ExternalIcon /></a>
      <div v-if="openHoursConflict" class="text-desc rounded-lg bg-[#FFF7ED] border border-[#EA580C]/40 px-3 py-1.5 text-[#9A3412]">⚠ {{ openHoursConflict }}</div>
      <div v-if="(delayedStop?.conflictWithNextMin ?? 0) > 0" class="text-desc rounded-lg bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[#9A3E20]">⚠ 時間衝突：此站結束加上移動時間，將超過下一站固定行程 {{ delayedStop?.conflictWithNextMin }} 分鐘（固定行程已維持原訂時間，請自行決定是否縮短停留或調整順序）。</div>
      <div v-else-if="(delayedStop?.conflictFromPrevMin ?? 0) > 0" class="text-desc rounded-lg bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[#9A3E20]">⚠ 時間衝突：前一站往後移，會跟本站時間重疊 {{ delayedStop?.conflictFromPrevMin }} 分鐘，本站維持原訂時間 {{ minutesToHhmm(delayedStop?.actualStartMin ?? 0) }}。</div>
    </div>

    <!-- 不喜歡這一站：換附近還沒排過的景點 -->
    <div v-if="replaceAlternatives.length" class="space-y-2">
      <p class="text-desc text-[#736862]">不喜歡這一站？換附近的：</p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="alt in replaceAlternatives"
          :key="alt.place.id"
          type="button"
          class="text-desc rounded-full border border-[#DDD3C4] bg-white px-3.5 py-2 text-[#385347] hover:border-[#4A6B5D]/50"
          @click="emit('replaceWith', alt.place.id)"
        >
          換成{{ alt.place.name }}（{{ alt.km.toFixed(1) }}km）
        </button>
      </div>
    </div>

    <!-- 票券／預約 -->
    <div class="space-y-2">
      <!-- 整天對調把已訂的站換到別天：提醒去改預約日期，改好才按掉 -->
      <div v-if="ticket?.movedFromDay" class="flex flex-wrap items-center gap-2 rounded-xl border border-[#C97355]/40 bg-[#FDF6F3] px-3 py-2" data-testid="ticket-moved-notice">
        <span class="text-desc flex-1 text-[#9A3E20]">原本排在 D{{ ticket.movedFromDay }}，記得改預約日期</span>
        <button type="button" class="text-desc rounded-full border border-[#C97355]/50 bg-white px-3 py-1.5 font-medium text-[#9A3E20]" @click="emit('updateTicket', { movedFromDay: undefined })">已改好</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="ticket?.purchased && ticket?.note" class="text-desc rounded-lg text-[#4A6B5D] bg-[#DCEFE0]/70 px-2 py-1">{{ ticket?.note }}</span>
        <span v-if="ticket?.purchased && ticket?.priceLocal" class="text-desc font-mono-num rounded-lg text-[#736862] bg-[#FAF8F3] border border-[#EDE6DA] px-2 py-1">已付 {{ ticket?.priceLocal?.toLocaleString() }}</span>
        <button type="button" class="text-desc rounded-full border px-3.5 py-2" :class="ticket?.purchased ? 'border-[#4A6B5D]/40 bg-[#DCEFE0]/40 text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'" @click="emit('toggleTicketEditor')">{{ editingTicket ? "收合票券" : ticket?.purchased ? "票券／預約" : "＋ 票券／預約" }}</button>
        <button v-if="unlocated" type="button" class="text-desc rounded-full border px-3.5 py-2" :class="relocateOpen ? 'border-[#4A6B5D]/50 bg-[#DCEFE0]/70 text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'" @click="emit('toggleRelocate')">{{ relocateOpen ? "收合定位" : "補 Google Maps 連結" }}</button>
      </div>
            <!-- 票券／購買網址展開編輯表單 -->
            <div
              v-if="!readonly && editingTicket"
              class="bg-[#FAF8F3] border border-[#4A6B5D]/30 p-3 space-y-2.5"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-desc font-semibold text-[#4A6B5D]">
                  票券與購買憑證資訊（請勿填入護照號或信用卡資訊）
                </span>
                <button
                  type="button"
                  class="text-desc text-[#B84A27] hover:underline"
                  @click="emit('clearTicket')"
                >
                  取消已購票
                </button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="sm:col-span-2">
                  <label class="text-label block text-[#736862] mb-1">
                    購買／電子憑證網址（支援 Klook / KKday / Trip.com / 官網訂單頁）
                  </label>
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
                  <label class="text-label block text-[#736862] mb-1">
                    入場／預約時段（選填）
                  </label>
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
                  <label class="text-label block text-[#736862] mb-1">
                    已付金額（當地幣別，選填）
                  </label>
                  <input
    aria-label="已付金額（當地幣別，選填）"
                    :value="ticket?.priceLocal ?? ''"
                    type="number"
                    min="0"
                    placeholder="例如 3500（匯出 Excel 自動代入）"
                    class="text-body input input-sm w-full"
                    @input="emit('updateTicket', { purchased: true, priceLocal: ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : undefined })"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="text-label block text-[#736862] mb-1">
                    訂單備註／兌換方式（選填）
                  </label>
                  <input
    aria-label="訂單備註／兌換方式（選填）"
                    :value="ticket?.note || ''"
                    type="text"
                    placeholder="例如 掃 QR 直接入場、需提前 15 分鐘換實體票"
                    class="text-body input input-sm w-full"
                    @input="emit('updateTicket', { purchased: true, note: ($event.target as HTMLInputElement).value })"
                  />
                </div>
              </div>
            </div>
          <!-- 單站專屬「補 Google Maps 連結／店名／地址」定位面板 -->
          <div
            v-if="!readonly && relocateOpen"
            class="text-desc mt-2.5 border border-[#DDD3C4] bg-[#F8FAFB] p-3 space-y-2.5"
          >
            <div class="flex items-start justify-between gap-3">
              <span class="min-w-0 font-medium leading-relaxed text-[#3D2C24]">
                補定位：貼上 Google Maps 連結或輸入「店名＋城市」
              </span>
              <button
                type="button"
                class="text-desc shrink-0 whitespace-nowrap text-[#736862] hover:text-[#3D2C24]"
                @click="emit('closeRelocate')"
              >
                關閉
              </button>
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
              <input
                v-model="relocateInputText"
                type="text"
                aria-label="Google Maps 連結或店名加城市"
                placeholder="貼上 Google Maps 連結，或輸入店名＋城市"
                class="text-body input input-sm flex-1"
                @keydown.enter.prevent="emit('relocateQuery', relocateInputText, 'auto')"
              />
              <button
                type="button"
                :disabled="relocating || !relocateInputText.trim()"
                class="shrink-0 bg-[#233034] hover:bg-[#314A5C] text-white px-3.5 font-medium transition-colors disabled:opacity-40 btn-h-sm"
                @click="emit('relocateQuery', relocateInputText, 'auto')"
              >
                {{ relocating ? "定位中…" : "套用定位" }}
              </button>
            </div>

            <!-- 第 3 層備援：連結與店名都抓不到座標時，自動展開地址欄位再用 Geocoding 查座標 -->
            <div
              v-if="addressFallback"
              class="pt-2 border-t border-[#EDE6DA] space-y-2"
            >
              <p class="text-desc text-[#9A3E20]">
                {{ relocateErrorMsg }}
              </p>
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
                  class="shrink-0 border border-[#4A6B5D] bg-white hover:bg-[#4A6B5D] text-[#4A6B5D] hover:text-white px-3.5 font-medium transition-colors disabled:opacity-40 btn-h-sm"
                  @click="emit('relocateQuery', relocateAddressInput, 'address')"
                >
                  {{ relocating ? "查詢中…" : "用地址查座標" }}
                </button>
              </div>
            </div>
          </div>

    </div>
    <div class="flex flex-wrap gap-2 border-t border-[#EDE6DA] pt-4">
      <button type="button" class="text-desc rounded-full border border-[#DDD3C4] px-3.5 py-2 text-[#736862]" @click="emit('toggleLock')">{{ delayedStop?.isLocked ? '解除鎖定' : '鎖定此站' }}</button>
      <button type="button" :disabled="isFirst" class="text-desc rounded-full border border-[#DDD3C4] px-3.5 py-2 text-[#736862] disabled:opacity-30" @click="emit('move', -1)">↑ 上移</button>
      <button type="button" :disabled="isLast" class="text-desc rounded-full border border-[#DDD3C4] px-3.5 py-2 text-[#736862] disabled:opacity-30" @click="emit('move', 1)">↓ 下移</button>
      <button type="button" class="text-desc rounded-full border border-[#E8CFC4] px-3.5 py-2 text-[#B84A27]" @click="emit('remove')">移除此站</button>
    </div>
  </div>
</template>
