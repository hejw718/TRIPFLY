<script setup lang="ts">
import AppIcon from '~/components/ui/AppIcon.vue'
// 自訂目的地輸入：打字即時跳出城市建議，點選帶入；也可以自己打沒列出的城市
const props = defineProps<{ modelValue: string; inputId?: string; placeholder?: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void; (e: 'enter'): void; (e: 'pick', v: string): void }>()
const POPULAR = [
  '新加坡', '泰國曼谷', '泰國清邁', '越南河內', '越南胡志明市', '越南峴港', '越南富國島',
  '馬來西亞吉隆坡', '印尼巴厘島', '菲律賓宿霧', '日本北海道', '日本名古屋', '日本福岡',
  '日本沖繩', '韓國濟州島', '韓國大邱', '香港', '澳門', '法國巴黎', '英國倫敦',
  '義大利羅馬', '西班牙巴塞隆納', '澳洲雪梨', '紐西蘭', '美國紐約', '美國洛杉磯', '加拿大溫哥華'
]
const open = ref(false)
const suggestions = computed(() => {
  const q = props.modelValue.trim()
  if (!q) return POPULAR.slice(0, 8)
  return POPULAR.filter((c) => c.includes(q) && c !== q).slice(0, 8)
})
function pick(city: string) {
  emit('update:modelValue', city)
  emit('pick', city)
  open.value = false
}

// 失焦後稍等再收起，讓點選建議來得及觸發（模板裡不能直接呼叫 setTimeout）
let closeTimer: ReturnType<typeof setTimeout> | null = null
function closeLater() {
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = setTimeout(() => {
    open.value = false
    closeTimer = null
  }, 150)
}
onBeforeUnmount(() => {
  if (closeTimer) clearTimeout(closeTimer)
})
</script>

<template>
  <div class="relative">
    <input
      :id="inputId"
      :value="modelValue"
      type="text"
      :placeholder="placeholder || '例如：泰國曼谷、紐西蘭'"
      class="input input-md w-full text-body"
      autocomplete="off"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value); open = true"
      @focus="open = true"
      @blur="closeLater"
      @keydown.enter="emit('enter')"
    />
    <ul
      v-if="open && suggestions.length"
      class="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-2xl border border-[#DDD3C4] bg-white shadow-xl"
    >
      <li v-for="city in suggestions" :key="city">
        <button
          type="button"
          class="flex h-11 w-full items-center px-4 text-left text-sm text-[#3D2C24] hover:bg-[#FAF8F3]"
          @mousedown.prevent="pick(city)"
        >
          <AppIcon name="pin" :size="14" class="mr-1.5 text-[#736862]" />{{ city }}
        </button>
      </li>
    </ul>
  </div>
</template>
