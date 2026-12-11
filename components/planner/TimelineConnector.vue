<script setup lang="ts">
// 站間連接線：捲動時綠線跟著畫下來，畫到方式圖示圓圈時圓圈亮起。
// 全站共用一個 scroll 監聽（rAF 節流），每段只改 transform，不造成版面位移。
// prefers-reduced-motion 或無 JS 時直接顯示完整線條。
withDefaults(defineProps<{ strong?: boolean }>(), { strong: false })

const root = ref<HTMLElement | null>(null)
const progress = ref(1)
const reduced = ref(false)

type Entry = { el: HTMLElement; set: (p: number) => void }
const registry = ((globalThis as any).__timelineConnectors ??= {
  entries: new Set<Entry>(),
  listening: false,
  ticking: false
}) as { entries: Set<Entry>; listening: boolean; ticking: boolean }

function updateAll() {
  registry.ticking = false
  const lineY = window.innerHeight * 0.62
  for (const entry of registry.entries) {
    const rect = entry.el.getBoundingClientRect()
    if (rect.height <= 0) continue
    entry.set(Math.min(1, Math.max(0, (lineY - rect.top) / rect.height)))
  }
}

function schedule() {
  if (registry.ticking) return
  registry.ticking = true
  requestAnimationFrame(updateAll)
}

let entry: Entry | null = null

onMounted(() => {
  if (!root.value) return
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced.value) {
    progress.value = 1
    return
  }
  entry = {
    el: root.value,
    set: (p) => {
      if (Math.abs(p - progress.value) > 0.01) progress.value = p
    }
  }
  registry.entries.add(entry)
  if (!registry.listening) {
    registry.listening = true
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  }
  schedule()
})

onBeforeUnmount(() => {
  if (entry) registry.entries.delete(entry)
  if (registry.listening && registry.entries.size === 0) {
    registry.listening = false
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
  }
})

const lit = computed(() => progress.value > 0.35)
</script>

<template>
  <div ref="root" class="relative w-9 shrink-0 sm:w-10" aria-hidden="true">
    <!-- 底線 -->
    <span
      class="absolute bottom-0 left-1/2 top-0 -translate-x-1/2"
      :class="strong ? 'w-0.5 bg-[#C9D6DF]' : 'w-px bg-[#C9D6DF]'"
    />
    <!-- 捲動畫下來的綠線 -->
    <span
      class="absolute bottom-0 left-1/2 top-0 origin-top -translate-x-1/2 bg-[#4A6B5D] will-change-transform"
      :class="strong ? 'w-0.5' : 'w-[1.5px]'"
      :style="{ transform: `translateX(-50%) scaleY(${progress})` }"
    />
    <!-- 方式圖示圓圈：線畫到就亮起 -->
    <span
      class="absolute left-1/2 top-[22px] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[#4A6B5D] transition-colors duration-300"
      :class="lit ? 'border-[#4A6B5D] bg-[#E3ECE6]' : 'border-[#4A6B5D]/35 bg-white'"
    >
      <slot />
    </span>
  </div>
</template>
