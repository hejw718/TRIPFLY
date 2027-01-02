<script setup lang="ts">
// 訂位截圖匯入：選機票／訂房確認截圖 → 交給 /api/parse-booking 辨識 → 預覽勾選 → 套用。
// 截圖在瀏覽器先縮到長邊 1600px 的 JPEG 再上傳，只用來辨識，伺服器不保存。
import { compressImageFile } from "~/utils/imageCompress";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import type { BookingImportSelection } from "~/composables/usePlannerBookingImport";
import {
  flightPatchFromExtract,
  hotelBookingFromExtract,
  hotelStayDays,
  pickOutboundReturn,
  tripDatesFromExtract,
  type BookingExtract,
  type FlightSegment,
  mergeBookingExtracts,
} from "~/utils/bookingImport";

const props = defineProps<{
  open: boolean;
  applying: boolean;
  startDate?: string;
  daysCount: number;
  /** 建立新行程：天數跟著截圖改（規劃器裡是提醒到第一步改） */
  adjustDays?: boolean;
}>();
const emit = defineEmits<{
  close: [];
  apply: [selection: BookingImportSelection];
}>();

const MAX_FILES = 3;
const phase = ref<"pick" | "reading" | "result" | "error">("pick");
const errorMessage = ref("");
// 「再加截圖」那一次的訊息：只講這幾張的結果，不影響已經讀到的內容
const addMessage = ref("");
const addInput = ref<HTMLInputElement | null>(null);
const extract = ref<BookingExtract | null>(null);
const useOutbound = ref(true);
const useReturn = ref(true);
const useStartDate = ref(true);
const hotelChecked = ref<boolean[]>([]);

// 讀到的房型、金額、取消期限、飯店電話（套用後存進「訂房資料」）
function bookingPreview(h: BookingExtract["hotels"][number]): { detail: string; cancel: string; phone: string } | null {
  const b = hotelBookingFromExtract(h);
  if (!b) return null;
  const [, m, d] = (b.cancelDate || "").split("-").map(Number);
  return {
    detail: [b.roomType, b.amount].filter(Boolean).join("・"),
    cancel: b.cancelDate ? `免費取消至 ${m}/${d}${b.cancelTime ? ` ${b.cancelTime}` : ""}` : "",
    phone: b.phone || "",
  };
}
const fileInput = ref<HTMLInputElement | null>(null);

watch(
  () => props.open,
  (open) => {
    if (open) reset();
  },
);

function reset() {
  phase.value = "pick";
  errorMessage.value = "";
  addMessage.value = "";
  extract.value = null;
  if (fileInput.value) fileInput.value.value = "";
}

const ERROR_TEXT: Record<string, string> = {
  "no-key": "截圖辨識暫時無法使用，請手動填寫。",
  "rate-limited": "辨識次數太多了，請過一小時再試，或先手動填寫。",
  "ai-busy": "辨識服務目前人比較多，請等幾秒再試一次，或先手動填寫。",
  "too-many": `一次最多 ${MAX_FILES} 張截圖。`,
  "bad-image": "有截圖讀不出來，請換成 JPG 或 PNG 再試。",
};

// appending=true 代表「再加幾張」：跟已經讀到的合併，不是整批換掉。
// 一批最多 3 張，先丟訂房截圖的人本來沒辦法再補機票——只有「重新選截圖」
// 會把辨識結果全丟掉，看起來就像沒有地方可以繼續上傳。
async function onFiles(ev: Event, appending = false) {
  const files = Array.from((ev.target as HTMLInputElement).files || []).filter((f) => f.type.startsWith("image/"));
  const input = ev.target as HTMLInputElement;
  if (!files.length) return;
  const prev = appending ? extract.value : null;
  if (files.length > MAX_FILES) {
    phase.value = prev ? "result" : "error";
    errorMessage.value = ERROR_TEXT["too-many"];
    addMessage.value = prev ? ERROR_TEXT["too-many"] : "";
    input.value = "";
    return;
  }
  addMessage.value = "";
  phase.value = "reading";
  try {
    let images: string[];
    try {
      images = await Promise.all(files.map((f) => compressImageFile(f)));
    } catch {
      throw new Error("bad-image");
    }
    const res = await $fetch<{ extract: BookingExtract | null; source: string; status?: number }>("/api/parse-booking", {
      method: "POST",
      body: { images },
    });
    if (!props.open) return;
    if (!res?.extract) {
      const code =
        res?.source === "gemini-error" && (res?.status === 503 || res?.status === 429)
          ? "ai-busy"
          : res?.source || "gemini-error";
      throw new Error(code);
    }
    const ex = res.extract;
    if (!ex.flights.length && !ex.hotels.length) {
      // 補加時辨識不到就留著原本讀到的，只說這幾張沒讀到東西
      phase.value = prev ? "result" : "error";
      const msg = "沒在截圖裡找到航班或住宿。請用顯示班號、時間或飯店名稱與日期的畫面再試一次。";
      if (prev) addMessage.value = msg;
      else errorMessage.value = msg;
      input.value = "";
      return;
    }
    const hadSuggestedStart = Boolean(suggestedStartDate.value);
    const merged = prev ? mergeBookingExtracts([prev, ex]) : ex;
    // 已經勾好的住宿保持原樣，新讀到的預設打勾
    const wasChecked = new Map<string, boolean>();
    if (prev) prev.hotels.forEach((h, i) => wasChecked.set(h.name, hotelChecked.value[i] ?? true));
    extract.value = merged;
    if (!prev) {
      useOutbound.value = true;
      useReturn.value = true;
    }
    hotelChecked.value = merged.hotels.map((h) => wasChecked.get(h.name) ?? true);
    // 補加後才第一次出現建議出發日（例如先丟沒日期的訂房、後補機票）也要預設打勾
    if (!prev || !hadSuggestedStart) useStartDate.value = Boolean(suggestedStartDate.value);
    phase.value = "result";
    input.value = "";
  } catch (err: any) {
    if (!props.open) return;
    phase.value = prev ? "result" : "error";
    const code = err?.statusCode === 429 ? "rate-limited" : String(err?.message || "");
    const msg = ERROR_TEXT[code] || "辨識失敗了，請再試一次，或換一張更清楚的截圖。";
    if (prev) addMessage.value = msg;
    else errorMessage.value = msg;
    input.value = "";
  }
}

const legs = computed(() => (extract.value ? pickOutboundReturn(extract.value.flights) : {}));
const dates = computed(() => (extract.value ? tripDatesFromExtract(extract.value) : {}));
/** 截圖的出發日跟行程不同時才建議改 */
const suggestedStartDate = computed(() =>
  dates.value.startDate && dates.value.startDate !== props.startDate ? dates.value.startDate : "",
);
const effectiveStartDate = computed(() =>
  useStartDate.value && suggestedStartDate.value ? suggestedStartDate.value : props.startDate,
);
const daysMismatch = computed(() =>
  dates.value.days && dates.value.days !== props.daysCount ? dates.value.days : 0,
);
/** 入住第幾天用的行程天數：建立新行程時天數會跟著截圖改 */
const effectiveDays = computed(() => (props.adjustDays && daysMismatch.value ? daysMismatch.value : props.daysCount));

function legLabel(seg?: FlightSegment) {
  if (!seg) return "";
  const route = [seg.fromName || seg.fromCode, seg.toName || seg.toCode].filter(Boolean).join(" → ");
  const time = [seg.departTime, seg.arriveTime].filter(Boolean).join(" → ");
  return [seg.flightNo, seg.departDate?.slice(5).replace("-", "/"), route, time].filter(Boolean).join("　");
}

function stayLabel(i: number) {
  const h = extract.value?.hotels[i];
  if (!h) return "";
  const stay = hotelStayDays(h, effectiveStartDate.value, effectiveDays.value);
  const range = [h.checkInDate, h.checkOutDate].filter(Boolean).map((d) => d!.slice(5).replace("-", "/")).join(" – ");
  const days = stay
    ? `第 ${stay.checkInDay} 天入住、第 ${Math.min(stay.checkOutDay, effectiveDays.value + 1)} 天退房`
    : h.checkInDate
      ? "日期不在行程內，先當整趟都住這間"
      : "截圖沒寫日期，先當整趟都住這間";
  return [range, days].filter(Boolean).join("・");
}

const selection = computed<BookingImportSelection>(() => {
  const ex = extract.value;
  if (!ex) return { hotels: [] };
  const patch = flightPatchFromExtract(ex);
  for (const k of Object.keys(patch) as Array<keyof typeof patch>) {
    if (!useOutbound.value && (k.startsWith("outbound") || k === "arrivalTime")) delete patch[k];
    if (!useReturn.value && (k.startsWith("return") || k === "departureTime")) delete patch[k];
  }
  const anyLeg = (legs.value.outbound && useOutbound.value) || (legs.value.inbound && useReturn.value);
  if (!anyLeg) delete patch.baggageNote;
  return {
    flightPatch: Object.keys(patch).length ? patch : undefined,
    startDate: useStartDate.value ? suggestedStartDate.value || undefined : undefined,
    ...(props.adjustDays && daysMismatch.value ? { days: daysMismatch.value } : {}),
    hotels: ex.hotels.filter((_, i) => hotelChecked.value[i]),
  };
});

const canApply = computed(
  () => Boolean(selection.value.flightPatch || selection.value.startDate || selection.value.days || selection.value.hotels.length),
);
</script>

<template>
  <BottomSheet :open="open" label="用訂位截圖自動填" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
    <div class="space-y-4" data-scroll-lock-allow>
      <div>
        <h3 class="text-card font-bold text-[#3D2C24]">用訂位截圖自動填</h3>
        <p class="text-desc mt-0.5 text-[#736862]">
          選機票或訂房確認的截圖（最多 {{ MAX_FILES }} 張），自動讀出班號、時間、飯店與入住日期，確認後再填入。
        </p>
      </div>

      <div v-if="phase === 'pick' || phase === 'error'" class="space-y-3">
        <label class="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[#DDD3C4] px-4 py-6 text-center hover:border-[#4A6B5D]">
          <AppIcon name="camera" :size="24" class="text-[#736862]" />
          <span class="text-card font-semibold text-[#3D2C24]">選擇截圖</span>
          <span class="text-desc text-[#736862]">航空公司 App、訂房網站、確認信的畫面都可以</span>
          <input ref="fileInput" data-testid="booking-import-file" type="file" accept="image/*" multiple class="sr-only" @change="onFiles" />
        </label>
        <p v-if="phase === 'error'" role="alert" class="text-desc rounded-xl bg-[#FDF1EC] px-3 py-2 text-[#B84A27]">{{ errorMessage }}</p>
        <p class="text-desc flex items-start gap-1.5 text-[#736862]">
          <AppIcon name="lock" :size="14" class="mt-[0.2em]" />截圖只用來辨識，不會保存。姓名、訂位代號、護照號碼等個人資料不會被讀進行程。
        </p>
      </div>

      <div v-else-if="phase === 'reading'" class="text-desc flex flex-col items-center gap-2 py-8 text-[#736862]" aria-live="polite">
        <span class="h-6 w-6 animate-spin rounded-full border-2 border-[#DDD3C4] border-t-[#4A6B5D]" aria-hidden="true"></span>
        正在讀取截圖…
      </div>

      <div v-else-if="phase === 'result' && extract" class="text-desc space-y-3">
        <p class="text-desc text-[#736862]">讀到這些資料，勾選要填入的項目：</p>

        <label v-if="legs.outbound" class="flex items-start gap-2 rounded-xl border border-[#EDE6DA] p-3">
          <input v-model="useOutbound" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#3D2C24]">去程</span>
            <span class="text-desc block break-words text-[#736862]">{{ legLabel(legs.outbound) }}</span>
          </span>
        </label>
        <label v-if="legs.inbound" class="flex items-start gap-2 rounded-xl border border-[#EDE6DA] p-3">
          <input v-model="useReturn" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#3D2C24]">回程</span>
            <span class="text-desc block break-words text-[#736862]">{{ legLabel(legs.inbound) }}</span>
          </span>
        </label>
        <p v-if="extract.baggageNote && (legs.outbound || legs.inbound)" class="text-desc text-[#736862]">行李：{{ extract.baggageNote }}</p>

        <label v-if="suggestedStartDate" class="flex items-start gap-2 rounded-xl border border-[#EDE6DA] p-3">
          <input v-model="useStartDate" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#3D2C24]">出發日期改成 {{ suggestedStartDate }}</span>
            <span class="text-desc block text-[#736862]">{{ startDate ? `行程目前是 ${startDate}` : '行程還沒設定出發日期' }}</span>
          </span>
        </label>

        <label v-for="(h, i) in extract.hotels" :key="`${h.name}-${i}`" class="flex items-start gap-2 rounded-xl border border-[#EDE6DA] p-3">
          <input v-model="hotelChecked[i]" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block break-words font-semibold text-[#3D2C24]"><AppIcon name="hotel" :size="14" /> {{ h.name }}</span>
            <span class="text-desc block break-words text-[#736862]">{{ stayLabel(i) }}</span>
            <span v-if="bookingPreview(h)" data-testid="import-booking-preview" class="text-desc mt-1 block break-words text-[#385347]">
              <span class="flex flex-wrap gap-x-3">
                <span v-if="bookingPreview(h)!.detail"><AppIcon name="lock" :size="12" /> {{ bookingPreview(h)!.detail }}</span>
                <span v-if="bookingPreview(h)!.cancel">{{ bookingPreview(h)!.cancel }}</span>
                <span v-if="bookingPreview(h)!.phone" class="font-mono-num"><AppIcon name="phone" :size="12" /> {{ bookingPreview(h)!.phone }}</span>
              </span>
              <span class="block text-[#736862]">存進「訂房資料」，只有你和共編的人看得到</span>
            </span>
          </span>
        </label>

        <p v-if="daysMismatch" class="text-desc rounded-xl bg-[#FFF7E6] px-3 py-2 text-[#8A5A00]">
          <template v-if="adjustDays">截圖的旅程是 {{ daysMismatch }} 天，天數會跟著改成 {{ daysMismatch }} 天 {{ daysMismatch - 1 }} 夜。</template>
          <template v-else>截圖的旅程是 {{ daysMismatch }} 天，行程目前是 {{ daysCount }} 天；需要的話到第一步調整天數。</template>
        </p>

        <p v-if="addMessage" role="status" class="text-desc rounded-xl bg-[#FFF7E6] px-3 py-2 text-[#8A5A00]">{{ addMessage }}</p>

        <div class="flex flex-wrap items-center justify-end gap-2 border-t border-[#EDE6DA] pt-3">
          <label
            class="btn btn-quiet btn-sm btn-pill mr-auto cursor-pointer"
            :class="applying ? 'pointer-events-none opacity-50' : ''"
          >
            <AppIcon name="camera" :size="14" />再加截圖
            <input
              ref="addInput"
              data-testid="booking-import-add-file"
              type="file"
              accept="image/*"
              multiple
              class="sr-only"
              :disabled="applying"
              @change="onFiles($event, true)"
            />
          </label>
          <button type="button" class="btn btn-quiet btn-sm btn-pill" :disabled="applying" @click="reset">重新選截圖</button>
          <button
            type="button"
            class="btn btn-brand btn-sm btn-pill"
            :disabled="!canApply || applying"
            :aria-busy="applying ? 'true' : undefined"
            @click="emit('apply', selection)"
          >
            {{ applying ? '填入中…' : '填入行程' }}
          </button>
        </div>
      </div>
    </div>
  </BottomSheet>
</template>
