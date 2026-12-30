<script setup lang="ts">
import BottomSheet from '~/components/ui/BottomSheet.vue'

defineProps<{
  open: boolean
  title: string
  itemName: string
  consequence: string
  suggestUnpublish?: boolean
  busy?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()
</script>

<template>
  <BottomSheet
    :open="open"
    :label="title"
    panel-class="sm:max-w-md"
    @close="emit('close')"
  >
    <div data-scroll-lock-allow class="space-y-4 px-5 py-3 overscroll-contain">
      <div class="space-y-1.5">
        <h3 class="text-section font-bold" style="color: var(--admin-text);">{{ title }}</h3>
        <p class="text-body">
          即將永久刪除「<strong>{{ itemName }}</strong>」。
        </p>
        <p class="text-desc" style="color: var(--admin-muted);">
          {{ consequence }}
        </p>
      </div>

      <div
        v-if="suggestUnpublish"
        class="rounded-xl border px-3.5 py-2.5 text-desc"
        style="background-color: var(--admin-warning-soft); border-color: var(--admin-border); color: var(--admin-warning);"
      >
        若僅想暫時讓前台不顯示，建議改用「下架」功能，資料可完整保留並隨時重新上架。
      </div>

      <div class="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          class="admin-btn-secondary px-4 py-2 text-desc"
          :disabled="busy"
          @click="emit('close')"
        >
          取消
        </button>
        <button
          type="button"
          class="admin-btn-danger px-4 py-2 text-desc"
          :disabled="busy"
          @click="emit('confirm')"
        >
          {{ busy ? '刪除中…' : '確認永久刪除' }}
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
