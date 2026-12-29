<script setup lang="ts">
// 景點餐廳頁「我要投稿」抽屜：免登入、預設帶入當下城市，審核通過後顯示在該城市清單頁。
import { ref, watch } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
import { compressImageFile } from '~/utils/imageCompress'

const props = defineProps<{
  open: boolean
  citySlug: string
  cityName: string
}>()
const emit = defineEmits<{ close: [] }>()

const name = ref('')
const kind = ref<'meal' | 'snack' | 'spot'>('meal')
const station = ref('')
const reason = ref('')
const authorName = ref('')
const photoDataUrl = ref('')
const compressingPhoto = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const submitting = ref(false)
const submitted = ref(false)
const errorText = ref('')

async function onPickPhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    errorText.value = '請選擇圖片檔案（JPG、PNG 或 WebP）。'
    return
  }
  compressingPhoto.value = true
  errorText.value = ''
  try {
    // 保留原長寬比、長邊縮至 720px，若仍偏大再降到 520px，確保輕量不超上限
    let compressed = await compressImageFile(file, 720)
    if (compressed.length > 260_000) {
      compressed = await compressImageFile(file, 520)
    }
    photoDataUrl.value = compressed
  } catch {
    errorText.value = '照片處理失敗，請換一張試試。'
  } finally {
    compressingPhoto.value = false
    input.value = ''
  }
}

function clearPhoto() {
  photoDataUrl.value = ''
  if (fileInputRef.value) fileInputRef.value.value = ''
}

const KIND_OPTIONS: Array<{ id: 'meal' | 'snack' | 'spot'; label: string }> = [
  { id: 'meal', label: '正餐' },
  { id: 'snack', label: '點心咖啡' },
  { id: 'spot', label: '景點' }
]

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      submitted.value = false
      errorText.value = ''
    }
  }
)

async function handleSubmit() {
  if (submitting.value) return
  const cleanName = name.value.trim()
  const cleanReason = reason.value.trim()
  if (!cleanName || !cleanReason) {
    errorText.value = '請填寫店名或景點名，以及一句推薦原因。'
    return
  }
  submitting.value = true
  errorText.value = ''
  try {
    await $fetch('/api/pool-submissions', {
      method: 'POST',
      body: {
        citySlug: props.citySlug,
        cityName: props.cityName,
        name: cleanName,
        kind: kind.value,
        station: station.value.trim(),
        reason: cleanReason,
        authorName: authorName.value.trim(),
        photoDataUrl: photoDataUrl.value || undefined
      }
    })
    submitted.value = true
    name.value = ''
    station.value = ''
    reason.value = ''
    clearPhoto()
  } catch (err: any) {
    errorText.value = err?.data?.statusMessage || err?.statusMessage || '送出失敗，請稍後再試。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <BottomSheet
    :open="open"
    :label="`投稿${cityName}口袋名單`"
    panel-class="sm:max-w-md"
    @close="emit('close')"
  >
    <div class="flex items-center justify-between border-b border-[#EDE6DA] px-5 pt-2 pb-3.5">
      <div>
        <h2 class="text-card font-bold text-[#3D2C24]">推一間{{ cityName }}私藏愛店</h2>
        <p class="mt-0.5 text-mini text-[#736862]">免登入 30 秒，確認上架後會掛上你的 @Threads 帳號，幫下個旅人不踩雷</p>
      </div>
      <button
        type="button"
        aria-label="關閉投稿視窗"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D9CFC0] bg-white text-label font-bold text-[#3D2C24] hover:border-[#3D2C24]"
        @click="emit('close')"
      >
        ✕
      </button>
    </div>

    <div
      v-if="submitted"
      class="space-y-3 px-5 py-8 text-center"
    >
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEFE0] text-section font-bold text-[#3D2C24]">
        ✓
      </div>
      <h3 class="text-card font-bold text-[#3D2C24]">收到你的口袋名單！</h3>
      <p class="text-desc text-[#54473F]">
        我們會確認營業資訊與地點，通過後就會顯示在{{ cityName }}清單裡。
      </p>
      <button
        type="button"
        class="btn-line mt-1 h-10 px-6 text-label font-semibold"
        @click="emit('close')"
      >
        回清單繼續逛
      </button>
    </div>

    <form
      v-else
      data-scroll-lock-allow
      class="max-h-[75vh] space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4"
      @submit.prevent="handleSubmit"
    >
      <div>
        <label for="pool-sub-name" class="block text-label font-bold text-[#3D2C24]">
          店名或景點名 <span class="text-[#E26D5C]">*</span>
        </label>
        <input
          id="pool-sub-name"
          v-model="name"
          type="text"
          maxlength="80"
          required
          placeholder="請輸入店名或景點名稱"
          class="mt-1 h-11 w-full rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-3.5 text-base text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
        >
      </div>

      <div>
        <span class="block text-label font-bold text-[#3D2C24]">種類</span>
        <div role="radiogroup" aria-label="投稿種類" class="mt-1.5 flex flex-wrap gap-2">
          <button
            v-for="opt in KIND_OPTIONS"
            :key="opt.id"
            type="button"
            role="radio"
            :aria-checked="kind === opt.id"
            class="chip-filter"
            :class="kind === opt.id ? 'chip-filter-active' : ''"
            @click="kind = opt.id"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div>
        <label for="pool-sub-station" class="block text-label font-bold text-[#3D2C24]">
          最近車站或 Google Maps 連結 <span class="font-normal text-[#736862]">（選填）</span>
        </label>
        <input
          id="pool-sub-station"
          v-model="station"
          type="text"
          maxlength="240"
          placeholder="車站名或貼地圖連結"
          class="mt-1 h-11 w-full rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-3.5 text-base text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
        >
      </div>

      <div>
        <label for="pool-sub-reason" class="block text-label font-bold text-[#3D2C24]">
          推薦原因或必點什麼 <span class="text-[#E26D5C]">*</span>
        </label>
        <textarea
          id="pool-sub-reason"
          v-model="reason"
          rows="3"
          maxlength="280"
          required
          placeholder="一句話分享為什麼推、必點品項或排隊提醒"
          class="mt-1 w-full rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-3.5 py-2.5 text-base text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
        />
      </div>

      <div>
        <span class="block text-label font-bold text-[#3D2C24]">
          附上實景照 <span class="font-normal text-[#736862]">（選填，1 張，直照橫照都會自動置中不變形）</span>
        </span>
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="sr-only"
          @change="onPickPhoto"
        >
        <div v-if="photoDataUrl" class="mt-1.5 space-y-2">
          <div class="relative overflow-hidden rounded-xl border-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
            <img
              :src="photoDataUrl"
              alt="投稿照片預覽"
              class="h-36 w-full object-cover object-center"
            >
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="btn-line h-8 px-3 text-mini font-semibold"
              @click="fileInputRef?.click()"
            >
              換一張
            </button>
            <button
              type="button"
              class="h-8 px-2 text-mini font-semibold text-[#736862] hover:text-[#B84A27]"
              @click="clearPhoto"
            >
              移除照片
            </button>
          </div>
        </div>
        <button
          v-else
          type="button"
          :disabled="compressingPhoto"
          class="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#CFC3B1] bg-white text-label font-semibold text-[#54473F] transition-colors hover:border-[#3D2C24] hover:text-[#3D2C24] disabled:opacity-50"
          @click="fileInputRef?.click()"
        >
          <span aria-hidden="true">📷</span>
          <span>{{ compressingPhoto ? '處理照片中…' : '從相簿選一張食物或店面照' }}</span>
        </button>
      </div>

      <div>
        <label for="pool-sub-author" class="block text-label font-bold text-[#3D2C24]">
          你的暱稱或 Threads 帳號 <span class="font-normal text-[#736862]">（選填，入庫可署名）</span>
        </label>
        <input
          id="pool-sub-author"
          v-model="authorName"
          type="text"
          maxlength="40"
          placeholder="不填就匿名顯示"
          class="mt-1 h-11 w-full rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-3.5 text-base text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
        >
      </div>

      <p v-if="errorText" class="rounded-xl bg-[#FCECE8] px-3 py-2 text-mini font-medium text-[#9A3E20]">
        {{ errorText }}
      </p>

      <button
        type="submit"
        :disabled="submitting"
        class="btn-ink doodle-press h-11 w-full text-label disabled:opacity-50"
      >
        {{ submitting ? '送出中…' : '送出投稿' }}
      </button>
    </form>
  </BottomSheet>
</template>
