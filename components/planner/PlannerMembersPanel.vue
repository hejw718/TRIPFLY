<script setup lang="ts">
// STEP2 同行成員（家庭角色）：收合摘要，展開調整；影響步調與長輩階梯警告
const props = defineProps<{ members?: Record<string, number>; readonly?: boolean }>()
const emit = defineEmits<{ (e: 'adjust', key: string, delta: number): void }>()
const MEMBER_ROWS = [
  { key: 'adults', label: '大人' },
  { key: 'seniors', label: '阿公阿嬤' },
  { key: 'teens', label: '青少年' },
  { key: 'kids', label: '小朋友' },
  { key: 'toddlers', label: '小小孩' }
] as const
const summary = computed(() => {
  const m = props.members || {}
  const parts: string[] = []
  if (m.adults) parts.push(`${m.adults} 位大人`)
  if (m.seniors) parts.push(`阿公阿嬤 ${m.seniors} 位`)
  if (m.teens) parts.push(`青少年 ${m.teens} 位`)
  if (m.kids) parts.push(`小朋友 ${m.kids} 位`)
  if (m.toddlers) parts.push(`幼兒 ${m.toddlers} 位`)
  return parts.join('、') || '2 位大人'
})
const count = (key: string) => props.members?.[key] ?? (key === 'adults' ? 2 : 0)
</script>

<template>
  <div class="paper-panel p-3.5 space-y-2.5">
    <details>
      <summary class="cursor-pointer list-none text-sm font-bold text-[#1E3240]">
        同行成員 <span class="ml-1 text-xs font-normal text-[#7B91A1]">{{ summary }}・點此調整</span>
      </summary>
      <p class="mt-1 text-[11px] text-[#7B91A1]">影響步調；有阿公阿嬤會避開階梯多的站</p>
      <div class="divide-y divide-[#EDF2F5] overflow-hidden rounded-xl border border-[#DCE5EC] bg-white">
        <div v-for="row in MEMBER_ROWS" :key="row.key" class="flex h-11 items-center justify-between gap-3 px-3.5">
          <p class="whitespace-nowrap text-[13px] text-[#1E3240]">{{ row.label }}</p>
          <div class="flex shrink-0 items-center gap-1.5">
            <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num disabled:opacity-30" :disabled="readonly || count(row.key) === 0" :aria-label="`減少${row.label}`" @click="emit('adjust', row.key, -1)">−</button>
            <span class="font-mono-num w-5 text-center text-[13px] text-[#1E3240]">{{ count(row.key) }}</span>
            <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num disabled:opacity-30" :disabled="readonly" :aria-label="`增加${row.label}`" @click="emit('adjust', row.key, 1)">+</button>
          </div>
        </div>
      </div>
    </details>
  </div>
</template>
