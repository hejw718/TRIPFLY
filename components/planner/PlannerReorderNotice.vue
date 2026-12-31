<script setup lang="ts">
import CloseIcon from '~/components/ui/CloseIcon.vue'
// 一鍵重排的提示：有指定開始時間的站先確認；已經最順（或排太滿）時直接告知。
// 從 pages/planner/[id].vue 拆出，行為不變。
defineProps<{
  confirming: boolean;
  fixedStartCount: number;
  notice: string;
}>();

const emit = defineEmits<{
  confirm: [];
  cancel: [];
  dismissNotice: [];
}>();
</script>

<template>
  <div v-if="confirming || notice">
    <div
      v-if="confirming"
      class="text-desc bg-[#FDF3E7] border border-[#B45309]/30 px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2"
    >
      <span class="text-[#7A4A12] font-medium">
        這天有 {{ fixedStartCount }} 站指定了開始時間（可能是已預約的行程）。重排後順序會變，指定時間會跟著站點一起移動，確定要重排嗎？
      </span>
      <button type="button" class="font-semibold text-[#3D2C24] underline underline-offset-4" @click="emit('confirm')">確定重排</button>
      <button type="button" class="text-[#736862] underline underline-offset-4" @click="emit('cancel')">取消</button>
    </div>
    <div
      v-else-if="notice"
      class="text-desc bg-[#DCEFE0] border border-[#4A6B5D]/25 px-4 py-2.5 flex items-center justify-between gap-3"
    >
      <span class="text-[#4A6B5D] font-medium">{{ notice }}</span>
      <button type="button" class="btn-icon-sm btn-remove" aria-label="關閉提示" @click="emit('dismissNotice')"><CloseIcon /></button>
    </div>
  </div>
</template>
