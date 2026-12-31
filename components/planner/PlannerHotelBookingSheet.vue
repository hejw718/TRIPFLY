<script setup lang="ts">
// 住宿訂房私人資料：只有擁有者與共編者看得到（存在 privateNotes，不進公開頁、分享網址、唯讀手冊）
import { computed, reactive, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import type { HotelBookingPrivate } from "~/types/travel";
import {
  HOTEL_BOOKING_PHONE_MAX,
  HOTEL_BOOKING_TEXT_MAX,
  HOTEL_PAYMENT_OPTIONS,
  cancelDeadlineStatus,
  sanitizeHotelBooking,
} from "~/utils/hotelBooking";

const props = defineProps<{
  open: boolean;
  hotelName: string;
  booking?: HotelBookingPrivate;
}>();
const emit = defineEmits<{
  close: [];
  save: [booking: HotelBookingPrivate | undefined];
}>();

const draft = reactive({ roomType: "", amount: "", booker: "", payment: "", cancelDate: "", cancelTime: "", phone: "" });

// 每次打開都從目前存的值重來，取消不留半套草稿
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const b = props.booking || {};
    draft.roomType = b.roomType || "";
    draft.amount = b.amount || "";
    draft.booker = b.booker || "";
    draft.payment = b.payment || "";
    draft.cancelDate = b.cancelDate || "";
    draft.cancelTime = b.cancelTime || "";
    draft.phone = b.phone || "";
  },
  { immediate: true },
);

const cleaned = computed(() => sanitizeHotelBooking({ ...draft }));
const hasSaved = computed(() => !!sanitizeHotelBooking(props.booking));
const cancelHint = computed(() => cancelDeadlineStatus(cleaned.value));
const timeWithoutDate = computed(() => !!draft.cancelTime && !draft.cancelDate);
</script>

<template>
<BottomSheet :open="open" label="訂房資料" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="hotel-booking-sheet">
    <div>
      <h3 class="flex items-center gap-1.5 text-card font-bold text-[#3D2C24]"><AppIcon name="lock" :size="18" class="text-[#736862]" />訂房資料</h3>
      <p class="text-desc mt-0.5 break-words text-[#736862]">{{ hotelName }}</p>
      <p class="text-desc mt-1 text-[#4A6B5D]">只有你和共編的人看得到；公開攻略、分享連結、只能看的手冊都不會出現。</p>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#3D2C24]">房型</span>
        <input v-model="draft.roomType" type="text" class="text-body input w-full" :maxlength="HOTEL_BOOKING_TEXT_MAX" aria-label="房型" placeholder="例如：雙人房 2 小床" />
      </label>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#3D2C24]">金額</span>
        <input v-model="draft.amount" type="text" class="text-body input w-full" :maxlength="HOTEL_BOOKING_TEXT_MAX" aria-label="金額" placeholder="例如：¥32,000（含稅）" />
      </label>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#3D2C24]">訂房人</span>
        <input v-model="draft.booker" type="text" class="text-body input w-full" :maxlength="HOTEL_BOOKING_TEXT_MAX" aria-label="訂房人" placeholder="例如：小明" />
      </label>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#3D2C24]">飯店電話</span>
        <input v-model="draft.phone" type="tel" inputmode="tel" class="text-body input w-full font-mono-num" :maxlength="HOTEL_BOOKING_PHONE_MAX" aria-label="飯店電話" placeholder="例如：+81 6-1234-5678" />
      </label>
    </div>

    <div class="space-y-1.5">
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#3D2C24]">付款方式</span>
        <input v-model="draft.payment" type="text" class="text-body input w-full" :maxlength="HOTEL_BOOKING_TEXT_MAX" aria-label="付款方式" placeholder="例如：到店付款、信用卡已付" />
      </label>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="opt in HOTEL_PAYMENT_OPTIONS"
          :key="opt"
          type="button"
          class="text-desc rounded-full border px-3 py-1.5 transition-colors"
          :class="draft.payment.trim() === opt
            ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347]'
            : 'border-[#DDD3C4] text-[#736862] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'"
          @click="draft.payment = opt"
        >
          {{ opt }}
        </button>
      </div>
    </div>

    <div class="space-y-1">
      <span class="text-label block font-medium text-[#3D2C24]">免費取消期限</span>
      <div class="flex flex-wrap items-center gap-2">
        <input v-model="draft.cancelDate" type="date" class="text-body input w-44" aria-label="免費取消期限日期" />
        <Time24Input v-model="draft.cancelTime" aria-label="免費取消期限時間（24 小時制，選填）" placeholder="時間（選填）" class="text-body input w-32 font-mono-num" />
        <button
          v-if="draft.cancelDate || draft.cancelTime"
          type="button"
          class="text-desc text-[#736862] underline-offset-2 hover:underline"
          @click="draft.cancelDate = ''; draft.cancelTime = ''"
        >
          清除期限
        </button>
      </div>
      <p v-if="timeWithoutDate" role="status" class="text-desc text-[#8A5A00]">只填時間不會儲存，請一起選日期。</p>
      <p
        v-else-if="cancelHint"
        role="status"
        class="text-desc"
        :class="cancelHint.tone === 'past' ? 'text-[#736862]' : cancelHint.tone === 'soon' ? 'text-[#B84A27] font-semibold' : 'text-[#4A6B5D]'"
      >
        {{ cancelHint.text }}
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2 border-t border-[#EDE6DA] pt-3">
      <button
        v-if="hasSaved"
        type="button"
        class="text-desc rounded-full px-1 py-1.5 text-[#736862] underline-offset-2 hover:text-[#B5483B] hover:underline"
        @click="emit('save', undefined)"
      >
        清除這間的訂房資料
      </button>
      <span class="flex-1"></span>
      <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
      <button type="button" class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm" :disabled="!cleaned && !hasSaved" @click="emit('save', cleaned)">儲存</button>
    </div>
  </div>
</BottomSheet>
</template>
