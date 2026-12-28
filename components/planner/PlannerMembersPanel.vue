<script setup lang="ts">
// STEP2 同行成員（家庭角色）：直接攤開調整（2026-12-28 拿掉收合）；影響步調與長輩階梯警告
import { FAMILY_MEMBER_ROWS } from '~/utils/familyRecommender'
const props = defineProps<{ members?: Record<string, number>; readonly?: boolean }>()
const emit = defineEmits<{ (e: 'adjust', key: string, delta: number): void }>()
// 稱呼與年紀跟建立表單同一份
const MEMBER_ROWS = FAMILY_MEMBER_ROWS
const count = (key: string) => props.members?.[key] ?? (key === 'adults' ? 2 : 0)
</script>

<template>
  <div class="space-y-2" data-testid="members-panel">
      <h3 class="text-card font-bold text-[#3D2C24]">同行成員 <span class="text-desc font-normal text-[#736862]">影響步調；有阿公阿嬤會避開階梯多的站</span></h3>
      <div class="divide-y divide-[#EDF2F5] overflow-hidden rounded-xl border border-[#E3DACB] bg-white">
        <div v-for="row in MEMBER_ROWS" :key="row.key" class="flex h-11 items-center justify-between gap-3 px-3.5">
          <p class="text-desc whitespace-nowrap text-[#3D2C24]">{{ row.label }} <span class="text-mini text-[#736862]">{{ row.ages }}</span></p>
          <div class="flex shrink-0 items-center gap-1.5">
            <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#DDD3C4] bg-[#FAF8F3] font-mono-num disabled:opacity-30" :disabled="readonly || count(row.key) === 0" :aria-label="`減少${row.label}`" @click="emit('adjust', row.key, -1)">−</button>
            <span class="text-desc font-mono-num w-5 text-center text-[#3D2C24]">{{ count(row.key) }}</span>
            <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#DDD3C4] bg-[#FAF8F3] font-mono-num disabled:opacity-30" :disabled="readonly" :aria-label="`增加${row.label}`" @click="emit('adjust', row.key, 1)">+</button>
          </div>
        </div>
      </div>
  </div>
</template>
