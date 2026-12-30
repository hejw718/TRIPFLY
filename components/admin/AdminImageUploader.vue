<script setup lang="ts">
import { validateUploadImageMeta } from '~/utils/adminValidation'

const props = defineProps<{
  modelValue: string
  label: string
  description?: string
  recommendedSpec?: string
  error?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const dragging = ref(false)
const uploading = ref(false)
const localError = ref('')

async function handleFile(file: File | undefined) {
  if (!file) return
  localError.value = ''

  const err = validateUploadImageMeta({
    mimeType: file.type,
    sizeBytes: file.size,
    fileName: file.name
  })
  if (err) {
    localError.value = err
    return
  }

  uploading.value = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await $fetch<{ ok: boolean; url: string }>('/api/admin/upload', {
      method: 'POST',
      body: formData
    })
    emit('update:modelValue', res.url)
  } catch (e: unknown) {
    const errObj = e as { data?: { statusMessage?: string; message?: string }; statusMessage?: string }
    localError.value =
      errObj?.data?.statusMessage ||
      errObj?.statusMessage ||
      '圖片上傳失敗，請確認檔案未超過 5MB 並稍後再試。'
  } finally {
    uploading.value = false
    if (inputRef.value) inputRef.value.value = ''
  }
}

function onInputChange(event: Event) {
  const target = event.target as HTMLInputElement
  void handleFile(target.files?.[0])
}

function onDrop(event: DragEvent) {
  dragging.value = false
  void handleFile(event.dataTransfer?.files?.[0])
}
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-baseline justify-between gap-2">
      <label class="text-label font-semibold">{{ label }}</label>
      <span v-if="recommendedSpec" class="text-mini" style="color: var(--admin-muted);">
        {{ recommendedSpec }}
      </span>
    </div>

    <div
      class="rounded-xl border border-dashed p-4 transition-colors"
      :style="
        dragging
          ? 'border-color: var(--admin-accent); background-color: var(--admin-accent-soft);'
          : 'border-color: var(--admin-border-strong); background-color: var(--admin-surface-muted);'
      "
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <div class="flex flex-col sm:flex-row sm:items-center gap-4">
        <div
          v-if="modelValue"
          class="relative h-24 w-36 shrink-0 overflow-hidden rounded-lg border"
          style="border-color: var(--admin-border); background-color: var(--admin-surface);"
        >
          <img :src="modelValue" :alt="label" class="h-full w-full object-cover">
        </div>

        <div class="min-w-0 flex-1 space-y-2">
          <p class="text-desc" style="color: var(--admin-muted);">
            {{ description || '支援 JPG、PNG、WebP、SVG，上限 5MB。可點選按鈕或拖曳圖片至此。' }}
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="admin-btn-secondary px-3.5 py-2 text-desc"
              :disabled="uploading"
              @click="inputRef?.click()"
            >
              {{ uploading ? '上傳中…' : modelValue ? '更換圖片' : '選擇圖片上傳' }}
            </button>
            <button
              v-if="modelValue"
              type="button"
              class="admin-btn-secondary px-3 py-2 text-desc"
              style="color: var(--admin-danger);"
              :disabled="uploading"
              @click="emit('update:modelValue', '')"
            >
              移除圖片
            </button>
          </div>
        </div>
      </div>

      <input
        ref="inputRef"
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.svg,image/jpeg,image/png,image/webp,image/svg+xml"
        class="hidden"
        @change="onInputChange"
      >
    </div>

    <p v-if="localError || error" class="text-desc font-medium" style="color: var(--admin-danger);">
      {{ localError || error }}
    </p>
  </div>
</template>
