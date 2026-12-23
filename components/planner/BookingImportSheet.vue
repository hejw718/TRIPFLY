<script setup lang="ts">
// 訂位截圖匯入：選機票／訂房確認截圖 → 交給 /api/parse-booking 辨識 → 預覽勾選 → 套用。
// 截圖在瀏覽器先縮到長邊 1600px 的 JPEG 再上傳，只用來辨識，伺服器不保存。
import BottomSheet from "~/components/ui/BottomSheet.vue";
import type { BookingImportSelection } from "~/composables/usePlannerBookingImport";
import {
  flightPatchFromExtract,
  hotelBookingFromExtract,
  hotelStayDays,
  pickOutboundReturn,
  tripDatesFromExtract,
  type BookingExtract,
  type FlightSegment,
} from "~/utils/bookingImport";

const props = defineProps<{
  open: boolean;
  applying: boolean;
  startDate?: string;
  daysCount: number;
}>();
const emit = defineEmits<{
  close: [];
  apply: [selection: BookingImportSelection];
}>();

const MAX_FILES = 3;
const phase = ref<"pick" | "reading" | "result" | "error">("pick");
const errorMessage = ref("");
const extract = ref<BookingExtract | null>(null);
const useOutbound = ref(true);
const useReturn = ref(true);
const useStartDate = ref(true);
const hotelChecked = ref<boolean[]>([]);

// 讀到的房型、金額、取消期限、飯店電話（套用後存進「🔒 訂房資料」）
function bookingPreview(h: BookingExtract["hotels"][number]): string {
  const b = hotelBookingFromExtract(h);
  if (!b) return "";
  const [, m, d] = (b.cancelDate || "").split("-").map(Number);
  const cancel = b.cancelDate ? `免費取消至 ${m}/${d}${b.cancelTime ? ` ${b.cancelTime}` : ""}` : "";
  return ["🔒 " + [b.roomType, b.amount].filter(Boolean).join("・"), cancel, b.phone ? `📞 ${b.phone}` : ""]
    .filter((x) => x && x !== "🔒 ")
    .join("　");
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
  extract.value = null;
  if (fileInput.value) fileInput.value.value = "";
}

/** 縮圖：長邊 1600px、JPEG 0.82，截圖上的字還看得清楚，檔案約幾百 KB */
async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no-canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const ERROR_TEXT: Record<string, string> = {
  "no-key": "截圖辨識暫時無法使用，請手動填寫。",
  "rate-limited": "辨識次數太多了，請過一小時再試，或先手動填寫。",
  "too-many": `一次最多 ${MAX_FILES} 張截圖。`,
  "bad-image": "有截圖讀不出來，請換成 JPG 或 PNG 再試。",
};

async function onFiles(ev: Event) {
  const files = Array.from((ev.target as HTMLInputElement).files || []).filter((f) => f.type.startsWith("image/"));
  if (!files.length) return;
  if (files.length > MAX_FILES) {
    phase.value = "error";
    errorMessage.value = ERROR_TEXT["too-many"];
    return;
  }
  phase.value = "reading";
  try {
    let images: string[];
    try {
      images = await Promise.all(files.map(compressImage));
    } catch {
      throw new Error("bad-image");
    }
    const res = await $fetch<{ extract: BookingExtract | null; source: string }>("/api/parse-booking", {
      method: "POST",
      body: { images },
    });
    if (!props.open) return;
    if (!res?.extract) throw new Error(res?.source || "gemini-error");
    const ex = res.extract;
    if (!ex.flights.length && !ex.hotels.length) {
      phase.value = "error";
      errorMessage.value = "沒在截圖裡找到航班或住宿。請用顯示班號、時間或飯店名稱與日期的畫面再試一次。";
      return;
    }
    extract.value = ex;
    useOutbound.value = true;
    useReturn.value = true;
    hotelChecked.value = ex.hotels.map(() => true);
    useStartDate.value = Boolean(suggestedStartDate.value);
    phase.value = "result";
  } catch (err: any) {
    if (!props.open) return;
    phase.value = "error";
    const code = err?.statusCode === 429 ? "rate-limited" : String(err?.message || "");
    errorMessage.value = ERROR_TEXT[code] || "辨識失敗了，請再試一次，或換一張更清楚的截圖。";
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

function legLabel(seg?: FlightSegment) {
  if (!seg) return "";
  const route = [seg.fromName || seg.fromCode, seg.toName || seg.toCode].filter(Boolean).join(" → ");
  const time = [seg.departTime, seg.arriveTime].filter(Boolean).join(" → ");
  return [seg.flightNo, seg.departDate?.slice(5).replace("-", "/"), route, time].filter(Boolean).join("　");
}

function stayLabel(i: number) {
  const h = extract.value?.hotels[i];
  if (!h) return "";
  const stay = hotelStayDays(h, effectiveStartDate.value, props.daysCount);
  const range = [h.checkInDate, h.checkOutDate].filter(Boolean).map((d) => d!.slice(5).replace("-", "/")).join(" – ");
  const days = stay
    ? `第 ${stay.checkInDay} 天入住、第 ${Math.min(stay.checkOutDay, props.daysCount + 1)} 天退房`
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
    hotels: ex.hotels.filter((_, i) => hotelChecked.value[i]),
  };
});

const canApply = computed(
  () => Boolean(selection.value.flightPatch || selection.value.startDate || selection.value.hotels.length),
);
</script>

<template>
  <BottomSheet :open="open" label="用訂位截圖自動填" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
    <div class="space-y-4" data-scroll-lock-allow>
      <div>
        <h3 class="text-card font-bold text-[#1E3240]">用訂位截圖自動填</h3>
        <p class="text-desc mt-0.5 text-[#566C7C]">
          選機票或訂房確認的截圖（最多 {{ MAX_FILES }} 張），自動讀出班號、時間、飯店與入住日期，確認後再填入。
        </p>
      </div>

      <div v-if="phase === 'pick' || phase === 'error'" class="space-y-3">
        <label class="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[#D7E1E8] px-4 py-6 text-center hover:border-[#4A6B5D]">
          <span class="text-2xl" aria-hidden="true">📷</span>
          <span class="text-card font-semibold text-[#1E3240]">選擇截圖</span>
          <span class="text-desc text-[#566C7C]">航空公司 App、訂房網站、確認信的畫面都可以</span>
          <input ref="fileInput" data-testid="booking-import-file" type="file" accept="image/*" multiple class="sr-only" @change="onFiles" />
        </label>
        <p v-if="phase === 'error'" role="alert" class="text-desc rounded-xl bg-[#FDF1EC] px-3 py-2 text-[#B84A27]">{{ errorMessage }}</p>
        <p class="text-desc text-[#566C7C]">
          🔒 截圖只用來辨識，不會保存。姓名、訂位代號、護照號碼等個人資料不會被讀進行程。
        </p>
      </div>

      <div v-else-if="phase === 'reading'" class="text-desc flex flex-col items-center gap-2 py-8 text-[#566C7C]" aria-live="polite">
        <span class="h-6 w-6 animate-spin rounded-full border-2 border-[#D7E1E8] border-t-[#4A6B5D]" aria-hidden="true"></span>
        正在讀取截圖…
      </div>

      <div v-else-if="phase === 'result' && extract" class="text-desc space-y-3">
        <p class="text-desc text-[#566C7C]">讀到這些資料，勾選要填入的項目：</p>

        <label v-if="legs.outbound" class="flex items-start gap-2 rounded-xl border border-[#E6EEF3] p-3">
          <input v-model="useOutbound" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#1E3240]">去程</span>
            <span class="text-desc block break-words text-[#566C7C]">{{ legLabel(legs.outbound) }}</span>
          </span>
        </label>
        <label v-if="legs.inbound" class="flex items-start gap-2 rounded-xl border border-[#E6EEF3] p-3">
          <input v-model="useReturn" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#1E3240]">回程</span>
            <span class="text-desc block break-words text-[#566C7C]">{{ legLabel(legs.inbound) }}</span>
          </span>
        </label>
        <p v-if="extract.baggageNote && (legs.outbound || legs.inbound)" class="text-desc text-[#566C7C]">行李：{{ extract.baggageNote }}</p>

        <label v-if="suggestedStartDate" class="flex items-start gap-2 rounded-xl border border-[#E6EEF3] p-3">
          <input v-model="useStartDate" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block font-semibold text-[#1E3240]">出發日期改成 {{ suggestedStartDate }}</span>
            <span class="text-desc block text-[#566C7C]">{{ startDate ? `行程目前是 ${startDate}` : '行程還沒設定出發日期' }}</span>
          </span>
        </label>

        <label v-for="(h, i) in extract.hotels" :key="`${h.name}-${i}`" class="flex items-start gap-2 rounded-xl border border-[#E6EEF3] p-3">
          <input v-model="hotelChecked[i]" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#4A6B5D]" />
          <span class="min-w-0">
            <span class="block break-words font-semibold text-[#1E3240]">🏨 {{ h.name }}</span>
            <span class="text-desc block break-words text-[#566C7C]">{{ stayLabel(i) }}</span>
            <span v-if="bookingPreview(h)" data-testid="import-booking-preview" class="text-desc mt-1 block break-words text-[#385347]">
              {{ bookingPreview(h) }}
              <span class="block text-[#566C7C]">存進「🔒 訂房資料」，只有你和共編的人看得到</span>
            </span>
          </span>
        </label>

        <p v-if="daysMismatch" class="text-desc rounded-xl bg-[#FFF7E6] px-3 py-2 text-[#8A5A00]">
          截圖的旅程是 {{ daysMismatch }} 天，行程目前是 {{ daysCount }} 天；需要的話到第一步調整天數。
        </p>

        <div class="flex flex-wrap justify-end gap-2 border-t border-[#E6EEF3] pt-3">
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
