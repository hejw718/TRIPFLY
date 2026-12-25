<script setup lang="ts">
// 建立表單的收合區塊：圖示、標題、徽章、副標、收合時的現況小標籤、箭頭。
// 抽成元件是為了讓每一塊長得一模一樣，不要各寫各的。
//
// 為什麼要拆成兩塊：原本七樣東西（風格、類型、成員、必去、只排當地、飯店、班機）
// 全擠在一個叫「喜好設定」的收合區裡。使用者看到「喜好」兩個字，判斷自己沒什麼特別喜好，
// 整區跳過 —— 連帶把班機和飯店也跳過了，而那兩個不填，首尾日就排不準。
// tags 是收合時的現況，沒填的區塊請傳「未填」字樣，讓人不展開也知道缺什麼。
import ChevronIcon from '~/components/ui/ChevronIcon.vue'

defineProps<{
  title: string
  subtitle: string
  open: boolean
  /** 標題右邊的小徽章，例如「選填」 */
  badge?: string
  /** 收合時顯示的現況小標籤 */
  tags?: string[]
  testid?: string
}>()

const emit = defineEmits<{ (e: 'toggle'): void }>()
</script>

<template>
  <div class="overflow-hidden rounded-[20px] border border-[#CFE0D6] bg-gradient-to-br from-[#EFF6F1] via-[#F5FAF6] to-white text-left shadow-[0_2px_14px_rgba(74,107,93,0.07)]">
    <button
      type="button"
      class="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/50 sm:px-5"
      :aria-expanded="open"
      :data-testid="testid"
      @click="emit('toggle')"
    >
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4A6B5D]/10 text-[#4A6B5D]" aria-hidden="true">
        <slot name="icon" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="flex items-center gap-2">
          <span class="text-card font-semibold text-[#1E3240]">{{ title }}</span>
          <span v-if="badge" class="text-mini rounded-full bg-white/80 px-2 py-px font-medium text-[#4A6B5D] ring-1 ring-[#CFE0D6]">{{ badge }}</span>
        </span>
        <span class="text-desc mt-0.5 block text-[#6B8577]">{{ subtitle }}</span>
        <span v-if="!open && tags?.length" class="mt-2 flex max-h-[52px] flex-wrap gap-1 overflow-hidden">
          <span
            v-for="tag in tags"
            :key="tag"
            class="text-label rounded-full bg-white px-2 py-0.5 text-[#4A6B5D] ring-1 ring-[#D9E7DE]"
          >{{ tag }}</span>
        </span>
      </span>
      <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#4A6B5D] shadow-sm ring-1 ring-[#D9E7DE]">
        <ChevronIcon :open="open" />
      </span>
    </button>

    <div v-if="open" class="space-y-4 border-t border-[#DCE9E0] bg-white/60 px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
      <slot />
    </div>
  </div>
</template>
