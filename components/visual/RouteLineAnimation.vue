<script setup lang="ts">
// 首頁主視覺：每個目的地一個專屬場景，色調、氛圍、天空元素、小人穿搭都不同：
// 釜山海藍清晨（海鷗・船・海面日光）、首爾暖色黃昏（月亮・星星・燈籠）、
// 京阪神櫻花粉（花瓣飄落）、東京夜色靛藍（月亮・窗燈・電車）、
// 沖繩熱帶亮色（大太陽・棕櫚・扶桑花・草帽）、四國霧綠山林（山霧・河川・登山包）、
// 其他國家世界地圖點陣＋虛線航線＋飛機＋定位點＋指南針＋行李箱。
// 同行成員小人沿路線走，人數即時連動。純 SVG + CSS；
// prefers-reduced-motion 時全部靜止、顯示完整線條。
import { computed } from 'vue'

export interface RouteMembers {
  adults: number
  seniors: number
  teens?: number
  kids: number
  toddlers: number
}

const props = withDefaults(
  defineProps<{ cityId?: string; members?: RouteMembers }>(),
  { cityId: '', members: () => ({ adults: 2, seniors: 0, teens: 0, kids: 0, toddlers: 0 }) }
)

const scene = computed(() =>
  ['busan', 'seoul', 'kansai', 'tokyo', 'okinawa', 'shikoku'].includes(props.cityId)
    ? props.cityId
    : 'other'
)

interface SceneTheme {
  bg: string // 背景層填色
  skyline: string // 地標線條
  ground: string // 地面虛線
  outfits: string[] // 小人上衣色（依人輪替）
  pants: string[]
  accessory: 'cap' | 'scarf' | 'camera' | 'headphones' | 'strawhat' | 'backpack' | 'explorer'
}

const THEMES: Record<string, SceneTheme> = {
  busan: {
    bg: '#D7E9F2', skyline: '#2E6E8E', ground: '#A9CBDD', accessory: 'cap',
    outfits: ['#2E6E8E', '#E8836B', '#F2C879', '#4A6B5D', '#7FB3C8'],
    pants: ['#1E3240', '#5D7485', '#8A5A44', '#2E4A5E', '#6B7F5E']
  },
  seoul: {
    bg: '#F6DFC8', skyline: '#7A4A3A', ground: '#E4B98F', accessory: 'scarf',
    outfits: ['#C65F45', '#2E7D74', '#E8A2B4', '#5B4A8A', '#D98E4A'],
    pants: ['#4A3226', '#2E4A44', '#6B4A5E', '#33284A', '#5E4632']
  },
  kansai: {
    bg: '#F9E3E8', skyline: '#9A5B6B', ground: '#EFC3CE', accessory: 'camera',
    outfits: ['#E88CA0', '#8FB8A8', '#F2C879', '#A8B8E0', '#E8836B'],
    pants: ['#6B4A5E', '#4A6B5D', '#8A6B44', '#4A5E8A', '#7A4A3A']
  },
  tokyo: {
    bg: '#CBD3E6', skyline: '#2C3550', ground: '#9AA6C4', accessory: 'headphones',
    outfits: ['#2C3550', '#E84A6B', '#3EC6B8', '#F2C879', '#7A6BD8'],
    pants: ['#1C2233', '#3A3F55', '#2E4A44', '#5E4632', '#33284A']
  },
  okinawa: {
    bg: '#D8F0E8', skyline: '#1F7A6D', ground: '#EAD28F', accessory: 'strawhat',
    outfits: ['#F2762E', '#2EB8A6', '#F2C94C', '#E84A6B', '#4A90D8'],
    pants: ['#F7F3E8', '#1F5E54', '#E8836B', '#2E6E8E', '#F2E3C8']
  },
  shikoku: {
    bg: '#DDE8D5', skyline: '#3F6248', ground: '#B5C9A4', accessory: 'backpack',
    outfits: ['#5E7A4A', '#B87A4A', '#7A9A8E', '#A85E4A', '#4A6B8A'],
    pants: ['#4A4232', '#5E5244', '#3F5248', '#6B4A3A', '#3A4A5E']
  },
  other: {
    bg: '#E4E7F2', skyline: '#5B6ABF', ground: '#B9C0DE', accessory: 'explorer',
    outfits: ['#D98E4A', '#5B6ABF', '#C65F45', '#2E7D74', '#8A6BD8'],
    pants: ['#6B5232', '#33284A', '#5E3A2E', '#2E4A44', '#4A3A6B']
  }
}
const theme = computed(() => THEMES[scene.value])

// 背景層：遠山／海平線／城市剪影（淡色填色，拉出深度）
const BACKGROUNDS: Record<string, string> = {
  busan: 'M0 158 L0 118 Q120 84 240 112 Q360 138 480 104 Q580 78 640 108 L640 158 Z',
  seoul: 'M0 158 L0 104 Q140 52 300 96 Q460 136 640 84 L640 158 Z',
  kansai: 'M0 158 L0 122 Q160 88 320 116 Q480 142 640 112 L640 158 Z',
  tokyo: 'M0 158 L0 126 L70 126 L70 104 L130 104 L130 126 L520 126 L520 100 L580 100 L580 126 L640 126 L640 158 Z',
  okinawa: 'M0 158 L0 132 Q200 116 400 130 Q540 140 640 128 L640 158 Z',
  shikoku: 'M0 158 L0 96 L120 40 L230 110 L330 58 L450 122 L560 74 L640 118 L640 158 Z',
  other: 'M0 158 L0 140 Q220 124 420 136 Q560 144 640 134 L640 158 Z'
}

// 中景層：地標線條（自己畫出來）；其他國家是航線弧線
const SKYLINES: Record<string, string> = {
  busan:
    'M96 158 V84 M70 84 H122 L110 62 H82 Z M82 62 V44 H110 M96 44 V30 M250 158 C330 66 480 66 570 158 M292 116 V158 M410 92 V158 M528 116 V158 M250 128 H570 M330 100 V128 M410 92 V128 M490 100 V128',
  seoul:
    'M70 158 V118 H250 V158 M48 118 Q160 82 272 118 M104 118 V96 H216 V118 M88 96 Q160 70 232 96 M160 158 V134 M140 158 V134 H180 V158 M452 158 Q510 104 568 158 M510 116 V40 M488 66 H532 M510 40 l-14 26 M510 40 l14 26 M510 40 V26',
  kansai:
    'M268 158 L292 104 H428 L452 158 M300 104 V84 H420 V104 M282 84 Q360 58 438 84 M322 84 V66 H398 V84 M308 66 Q360 44 412 66 M360 66 V50 M360 158 V132 M104 158 V92 M176 158 V92 M84 92 H196 M96 112 H184 M508 158 V128 H566 V158 M540 128 V112',
  tokyo:
    'M220 158 L292 34 L364 158 M250 108 H334 M268 72 H316 M292 34 V16 M220 158 L334 108 M364 158 L250 108 M484 158 L506 26 L528 158 M494 92 H518 M506 26 V12 M96 158 V126 H156 V158 M560 158 V132 H612 V158',
  okinawa:
    'M212 158 V96 H428 V158 M188 96 Q320 62 452 96 M252 96 V74 H388 V96 M230 74 Q320 48 410 74 M320 74 V58 M320 158 V122 M290 158 V122 H350 V158',
  shikoku:
    'M452 158 V128 H536 V158 M440 128 Q494 108 548 128 M462 128 V108 H526 V128 M450 108 Q494 90 538 108 M474 108 V90 H514 V108 M464 90 Q494 74 524 90 M494 90 V62 M494 62 V46 M120 158 C170 118 250 118 300 158 M210 134 V158',
  other: 'M52 128 C170 128 210 44 330 44 C450 44 500 104 596 78'
}

// 其他國家：世界地圖點陣（粗略大陸輪廓內的格點）
const CONTINENTS: Array<[number, number, number, number]> = [
  // cx, cy, rx, ry
  [110, 58, 62, 26], // 北美
  [152, 112, 30, 30], // 南美
  [330, 48, 44, 20], // 歐洲
  [348, 102, 42, 36], // 非洲
  [478, 54, 86, 30], // 亞洲
  [520, 122, 40, 20] // 大洋洲
]
const MAP_DOTS = (() => {
  const dots: Array<{ x: number; y: number }> = []
  for (let y = 18; y <= 146; y += 11) {
    for (let x = 24; x <= 624; x += 11) {
      const inside = CONTINENTS.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
      if (inside) dots.push({ x, y })
    }
  }
  return dots
})()

// 東京窗燈
const WINDOWS = [
  { x: 30, y: 136 }, { x: 92, y: 114 }, { x: 112, y: 136 }, { x: 540, y: 112 },
  { x: 560, y: 136 }, { x: 590, y: 142 }, { x: 118, y: 142 }, { x: 48, y: 144 }
]

type FigureKind = 'adult' | 'senior' | 'teen' | 'kid' | 'toddler'
const SKIN = ['#F6CFA8', '#E8B48C', '#C98A5E', '#F2D8B8', '#D89A6B']
const HAIR = ['#2E2A26', '#5E4632', '#8A6B44', '#3A3A3A', '#B87A4A']
const figures = computed(() => {
  const m = props.members
  const kinds: FigureKind[] = [
    ...Array<FigureKind>(Math.max(0, m.adults)).fill('adult'),
    ...Array<FigureKind>(Math.max(0, m.seniors)).fill('senior'),
    ...Array<FigureKind>(Math.max(0, m.teens || 0)).fill('teen'),
    ...Array<FigureKind>(Math.max(0, m.kids)).fill('kid'),
    ...Array<FigureKind>(Math.max(0, m.toddlers)).fill('toddler')
  ]
  const t = theme.value
  return kinds.slice(0, 8).map((kind, i) => ({
    kind,
    x: i * 19,
    scale: kind === 'teen' ? 0.88 : kind === 'kid' ? 0.72 : kind === 'toddler' ? 0.55 : 1,
    delay: (i % 4) * 0.12,
    outfit: t.outfits[i % t.outfits.length],
    pants: t.pants[i % t.pants.length],
    skin: SKIN[i % SKIN.length],
    hair: kind === 'senior' ? '#C9C9C9' : HAIR[i % HAIR.length]
  }))
})
const totalMembers = computed(
  () => props.members.adults + props.members.seniors + (props.members.teens || 0) + props.members.kids + props.members.toddlers
)
const overflowCount = computed(() => Math.max(0, totalMembers.value - 8))
</script>

<template>
  <div class="route-line" aria-hidden="true">
    <svg :key="scene" viewBox="0 0 640 204" fill="none" class="block h-auto w-full">
      <!-- ===== 天空層：每個場景不一樣 ===== -->
      <!-- 釜山：海面低太陽＋倒影 -->
      <g v-if="scene === 'busan'">
        <circle cx="572" cy="46" r="15" fill="#F6B95E" opacity="0.35" />
        <circle cx="572" cy="46" r="9" fill="#F6B95E" />
        <g class="route-line__glint" stroke="#F6B95E" stroke-width="2.5" stroke-linecap="round" opacity="0.7">
          <path d="M548 168 h48 M558 178 h28 M566 188 h16" />
        </g>
      </g>
      <!-- 首爾：黃昏彎月＋星星 -->
      <g v-else-if="scene === 'seoul'">
        <path d="M588 22 a15 15 0 1 0 12 26 a12 12 0 1 1 -12 -26 Z" fill="#F2C879" />
        <g fill="#D98E4A">
          <circle v-for="(s, i) in [{ x: 70, y: 30 }, { x: 150, y: 20 }, { x: 330, y: 28 }, { x: 440, y: 18 }, { x: 520, y: 40 }]" :key="i" class="route-line__twinkle" :cx="s.x" :cy="s.y" r="2.2" :style="{ animationDelay: `${i * 0.4}s` }" />
        </g>
      </g>
      <!-- 京阪神：柔粉雲 -->
      <g v-else-if="scene === 'kansai'">
        <g class="route-line__cloud" stroke="#E8B4C2" stroke-width="2" stroke-linecap="round">
          <path d="M96 36 q14 -14 30 -6 q16 -10 30 2 q14 0 14 8 H90 q-6 -2 6 -4 Z" fill="#FDF0F3" />
        </g>
        <circle cx="584" cy="38" r="12" fill="#F6C6D2" opacity="0.8" />
      </g>
      <!-- 東京：夜月＋星點 -->
      <g v-else-if="scene === 'tokyo'">
        <circle cx="80" cy="34" r="13" fill="#F2E8C8" />
        <circle cx="75" cy="30" r="3" fill="#E4D8B0" />
        <circle cx="85" cy="40" r="2.2" fill="#E4D8B0" />
        <g fill="#8A97BE">
          <circle v-for="(s, i) in [{ x: 180, y: 24 }, { x: 400, y: 18 }, { x: 560, y: 30 }, { x: 620, y: 52 }]" :key="i" class="route-line__twinkle" :cx="s.x" :cy="s.y" r="2" :style="{ animationDelay: `${i * 0.5}s` }" />
        </g>
      </g>
      <!-- 沖繩：大太陽 -->
      <g v-else-if="scene === 'okinawa'">
        <g class="route-line__sunrays" stroke="#F6B95E" stroke-width="3" stroke-linecap="round" style="transform-origin: 92px 42px">
          <path d="M92 8 v10 M92 66 v10 M58 42 h10 M116 42 h10 M68 18 l7 7 M109 59 l7 7 M116 18 l-7 7 M75 59 l-7 7" />
        </g>
        <circle cx="92" cy="42" r="19" fill="#F8C95E" />
        <circle cx="86" cy="40" r="2" fill="#8A5A1E" />
        <circle cx="98" cy="40" r="2" fill="#8A5A1E" />
        <path d="M85 48 q7 5 14 0" stroke="#8A5A1E" stroke-width="2" stroke-linecap="round" />
      </g>
      <!-- 四國：遠山小鳥 -->
      <g v-else-if="scene === 'shikoku'" stroke="#5E7A5E" stroke-width="2" stroke-linecap="round">
        <path class="route-line__bird" d="M120 34 q6 -6 12 0 q6 -6 12 0" />
        <path class="route-line__bird route-line__bird--b" d="M210 24 q5 -5 10 0 q5 -5 10 0" />
      </g>
      <!-- 其他國家：閃爍星點 -->
      <g v-else fill="#8A97D8">
        <path v-for="(s, i) in [{ x: 70, y: 26 }, { x: 300, y: 20 }, { x: 470, y: 30 }]" :key="i" class="route-line__twinkle" :d="`M${s.x} ${s.y - 6} l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 Z`" :style="{ animationDelay: `${i * 0.45}s` }" />
      </g>

      <!-- 其他國家：世界地圖點陣 -->
      <g v-if="scene === 'other'" fill="#A8B2D8" opacity="0.75">
        <circle v-for="(d, i) in MAP_DOTS" :key="i" :cx="d.x" :cy="d.y" r="2.1" />
      </g>

      <!-- 背景層 -->
      <path v-if="scene !== 'other'" :d="BACKGROUNDS[scene]" :fill="theme.bg" opacity="0.85" />
      <g v-if="scene === 'shikoku'" class="route-line__mist" fill="#FFFFFF" opacity="0.65">
        <ellipse cx="180" cy="104" rx="90" ry="10" />
        <ellipse cx="470" cy="122" rx="110" ry="11" />
      </g>
      <!-- 東京窗燈 -->
      <g v-if="scene === 'tokyo'" fill="#F8D98A">
        <rect v-for="(w, i) in WINDOWS" :key="i" class="route-line__twinkle" :x="w.x" :y="w.y" width="7" height="9" rx="1.5" :style="{ animationDelay: `${i * 0.35}s` }" />
      </g>

      <!-- 中景地標／航線 -->
      <path
        class="route-line__draw"
        :class="{ 'route-line__draw--dashed': scene === 'other' }"
        :d="SKYLINES[scene]"
        pathLength="100"
        :stroke="theme.skyline"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- 釜山：海鷗＋小船 -->
      <g v-if="scene === 'busan'">
        <g class="route-line__gull route-line__gull--a" stroke="#5D7485" stroke-width="2" stroke-linecap="round">
          <path d="M0 0 q7 -7 14 0 q7 -7 14 0" />
        </g>
        <g class="route-line__gull route-line__gull--b" stroke="#5D7485" stroke-width="2" stroke-linecap="round">
          <path d="M0 0 q6 -6 12 0 q6 -6 12 0" />
        </g>
        <g class="route-line__boat">
          <path d="M492 178 h44 l-7 10 h-30 Z" fill="#FFFFFF" stroke="#1E3240" stroke-width="2" stroke-linejoin="round" />
          <path d="M514 178 V158 M514 160 l14 14 h-14" stroke="#1E3240" stroke-width="2" stroke-linejoin="round" />
          <path d="M514 158 l12 3 l-12 3 Z" fill="#E8836B" />
        </g>
      </g>

      <!-- 首爾：燈籠搖晃＋塔頂燈 -->
      <g v-if="scene === 'seoul'">
        <g v-for="(x, i) in [96, 160, 224]" :key="x" class="route-line__lantern" :style="{ animationDelay: `${i * 0.5}s`, transformOrigin: `${x}px 118px` }">
          <path :d="`M${x} 118 v10`" stroke="#8A9BA6" stroke-width="1.6" />
          <ellipse :cx="x" cy="136" rx="7" ry="9" fill="#E8836B" opacity="0.95" />
          <path :d="`M${x - 7} 136 h14`" stroke="#C65F45" stroke-width="1.4" />
        </g>
        <circle class="route-line__blink" cx="510" cy="22" r="4" fill="#E8836B" />
      </g>

      <!-- 京阪神：櫻花瓣 -->
      <g v-if="scene === 'kansai'" fill="#F3A8BE">
        <ellipse v-for="(p, i) in [{ x: 120, d: 0 }, { x: 210, d: 1.6 }, { x: 330, d: 0.8 }, { x: 470, d: 2.4 }, { x: 560, d: 1.1 }, { x: 260, d: 3.2 }]" :key="i" class="route-line__petal" :cx="p.x" cy="30" rx="5" ry="3.4" :style="{ animationDelay: `${p.d}s` }" />
      </g>

      <!-- 東京：電車 -->
      <g v-if="scene === 'tokyo'">
        <path d="M0 146 H640" stroke="#9AA6C4" stroke-width="2" />
        <g class="route-line__train">
          <rect x="0" y="-22" width="86" height="20" rx="5" fill="#FFFFFF" stroke="#2C3550" stroke-width="2" />
          <rect x="4" y="-18" width="78" height="8" rx="2" fill="#F8D98A" opacity="0.9" />
          <path d="M14 -22 v20 M32 -22 v20 M50 -22 v20 M68 -22 v20" stroke="#9AA6C4" stroke-width="2" />
          <path d="M0 -6 h86" stroke="#E84A6B" stroke-width="3" />
        </g>
        <circle class="route-line__blink" cx="292" cy="12" r="3.5" fill="#E84A6B" />
      </g>

      <!-- 沖繩：棕櫚＋風獅爺＋扶桑花 -->
      <g v-if="scene === 'okinawa'">
        <g v-for="(x, i) in [110, 532]" :key="x" class="route-line__palm" :style="{ animationDelay: `${i * 0.7}s`, transformOrigin: `${x}px 158px` }" stroke="#1F7A6D" stroke-width="2.5" stroke-linecap="round">
          <path :d="`M${x} 158 Q${x - 6} 108 ${x - 26} 86`" />
          <path :d="`M${x - 26} 86 Q${x - 52} 74 ${x - 66} 88 M${x - 26} 86 Q${x - 30} 60 ${x - 10} 52 M${x - 26} 86 Q${x - 2} 70 ${x + 16} 80 M${x - 26} 86 Q${x - 44} 62 ${x - 60} 60`" />
          <circle :cx="x - 30" cy="92" r="3.4" fill="#B87A4A" stroke="none" />
          <circle :cx="x - 21" cy="93" r="3.4" fill="#B87A4A" stroke="none" />
        </g>
        <g class="route-line__shisa">
          <circle cx="596" cy="168" r="11" fill="#FFFFFF" stroke="#1E3240" stroke-width="2" />
          <circle cx="592" cy="165" r="1.8" fill="#1E3240" />
          <circle cx="600" cy="165" r="1.8" fill="#1E3240" />
          <path d="M590 174 q6 4 12 0 M588 158 l-4 -7 M604 158 l4 -7" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
          <path d="M586 186 h20 l-3 -8 h-14 Z" fill="#D8F0E8" stroke="#1E3240" stroke-width="2" stroke-linejoin="round" />
        </g>
        <g v-for="(x, i) in [52, 168, 452]" :key="x" class="route-line__hibiscus" :style="{ animationDelay: `${i * 0.6}s`, transformOrigin: `${x}px 186px` }">
          <g :transform="`translate(${x} 186)`" fill="#E84A6B">
            <ellipse cx="0" cy="-6" rx="3.6" ry="6" />
            <ellipse cx="6" cy="-2" rx="3.6" ry="6" transform="rotate(72)" />
            <ellipse cx="4" cy="5" rx="3.6" ry="6" transform="rotate(144)" />
            <ellipse cx="-4" cy="5" rx="3.6" ry="6" transform="rotate(216)" />
            <ellipse cx="-6" cy="-2" rx="3.6" ry="6" transform="rotate(288)" />
          </g>
          <circle :cx="x" cy="186" r="2.4" fill="#F8C95E" />
        </g>
      </g>

      <!-- 四國：河川 -->
      <path
        v-if="scene === 'shikoku'"
        class="route-line__river"
        d="M60 196 C170 172 280 196 390 178 C480 164 560 188 624 176"
        stroke="#8FB8C8"
        stroke-width="3"
        stroke-linecap="round"
        stroke-dasharray="2 9"
      />

      <!-- 其他國家：定位點＋飛機＋指南針＋行李箱 -->
      <g v-if="scene === 'other'">
        <g v-for="(p, i) in [{ x: 52, y: 128 }, { x: 330, y: 44 }, { x: 596, y: 78 }]" :key="i" class="route-line__pin" :style="{ animationDelay: `${i * 0.45}s` }">
          <path :d="`M${p.x} ${p.y} c-9 -13 -24 -7 -24 3 c0 9 12 18 12 18 s12 -9 12 -18 c0 -1 0 -2 0 -3 Z`" :transform="`translate(12 -22)`" :fill="['#E8836B', '#2E7D74', '#D98E4A'][i]" />
          <circle :cx="p.x" :cy="p.y - 19" r="4" fill="#FFFFFF" />
        </g>
        <g class="route-line__plane">
          <path d="M0 0 l20 4.5 l-20 4.5 l4.5 -4.5 Z M9 1 l-4 -9 M9 8 l-4 9" stroke="#33284A" stroke-width="2" stroke-linejoin="round" fill="#FFFFFF" />
          <path d="M4 4.5 h10" stroke="#E8836B" stroke-width="2.4" stroke-linecap="round" />
        </g>
        <g class="route-line__compass" style="transform-origin: 586px 150px">
          <circle cx="586" cy="150" r="17" fill="#FFFFFF" stroke="#5B6ABF" stroke-width="2" opacity="0.95" />
          <g class="route-line__needle" style="transform-origin: 586px 150px">
            <path d="M586 137 l4 13 l-4 -3 l-4 3 Z" fill="#E8836B" />
            <path d="M586 163 l4 -13 l-4 3 l-4 -3 Z" fill="#8A97D8" />
          </g>
          <circle cx="586" cy="150" r="2.2" fill="#33284A" />
        </g>
        <g class="route-line__suitcase">
          <rect x="500" y="166" width="34" height="26" rx="5" fill="#E8836B" stroke="#8A4A3A" stroke-width="2" />
          <path d="M510 166 v-6 a7 7 0 0 1 14 0 v6" stroke="#8A4A3A" stroke-width="2.4" />
          <path d="M500 178 h34" stroke="#C65F45" stroke-width="2.4" />
          <circle cx="509" cy="172" r="3" fill="#F8C95E" />
          <rect x="520" y="182" width="8" height="6" rx="1.5" fill="#2E7D74" />
          <circle cx="508" cy="196" r="3" fill="#33284A" />
          <circle cx="526" cy="196" r="3" fill="#33284A" />
        </g>
      </g>

      <!-- 前景地面／海浪 -->
      <path class="route-line__ground" d="M16 158 H624" :stroke="theme.ground" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 7" />
      <path
        v-if="scene === 'busan' || scene === 'okinawa'"
        class="route-line__waves"
        d="M24 182 q14 -8 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
        :stroke="scene === 'okinawa' ? '#3EC6B8' : '#7FB3C8'"
        stroke-width="2.5"
        stroke-linecap="round"
        opacity="0.85"
      />
      <path
        v-if="scene === 'busan' || scene === 'okinawa'"
        class="route-line__waves route-line__waves--slow"
        d="M24 194 q14 -8 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
        :stroke="scene === 'okinawa' ? '#9FE0D2' : '#B9D9E8'"
        stroke-width="2.5"
        stroke-linecap="round"
      />

      <!-- 同行成員小人：穿搭依目的地與個人不同 -->
      <g class="route-line__party">
        <g v-for="(fig, i) in figures" :key="`${fig.kind}-${i}`" :transform="`translate(${fig.x} 158) scale(${fig.scale})`">
          <g class="route-line__walker" :style="{ animationDelay: `${fig.delay}s` }">
            <!-- 背包（四國登山／小孩） -->
            <rect v-if="theme.accessory === 'backpack' || fig.kind === 'teen' || fig.kind === 'kid' || fig.kind === 'toddler'" x="-8" y="-17" width="5.5" height="8" rx="2" :fill="fig.kind === 'teen' ? '#5B6ABF' : fig.kind === 'kid' || fig.kind === 'toddler' ? '#F2C879' : fig.outfit" stroke="#1E3240" stroke-width="1.1" opacity="0.92" />
            <!-- 腿 -->
            <path class="route-line__leg route-line__leg--a" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L-3.5 0" :stroke="fig.pants" stroke-width="2.6" stroke-linecap="round" />
            <path class="route-line__leg route-line__leg--b" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L3.5 0" :stroke="fig.pants" stroke-width="2.6" stroke-linecap="round" />
            <!-- 上衣 -->
            <path d="M-3.4 -17.5 h6.8 l1 9.5 h-8.8 Z" :fill="fig.outfit" stroke="#1E3240" stroke-width="1.1" stroke-linejoin="round" />
            <!-- 手臂 -->
            <path class="route-line__arm" :style="{ animationDelay: `${fig.delay}s` }" d="M2.8 -16 L6 -10.5" :stroke="fig.outfit" stroke-width="2.4" stroke-linecap="round" />
            <!-- 頭 -->
            <circle cx="0" cy="-21.5" r="3.8" :fill="fig.skin" stroke="#1E3240" stroke-width="1.1" />
            <path d="M-3.8 -22.5 q3.8 -3.4 7.6 0 l0 -1.2 q-3.8 -2.6 -7.6 0 Z" :fill="fig.hair" />
            <!-- 配件依目的地 -->
            <g v-if="theme.accessory === 'cap'">
              <path d="M-4 -23.5 q4 -3.6 8 0 Z" :fill="fig.outfit" stroke="#1E3240" stroke-width="1" />
              <path d="M3.6 -23.2 h4.4" :stroke="fig.outfit" stroke-width="2.2" stroke-linecap="round" />
            </g>
            <rect v-else-if="theme.accessory === 'scarf'" x="-3.6" y="-18.6" width="7.2" height="2.6" rx="1.3" :fill="['#E8A2B4', '#F2C879', '#7FB3C8'][i % 3]" stroke="#1E3240" stroke-width="0.8" />
            <g v-else-if="theme.accessory === 'camera'">
              <rect x="-3" y="-14.5" width="6" height="4.6" rx="1.2" fill="#2E2A26" />
              <circle cx="0" cy="-12.2" r="1.6" fill="#B9D9E8" />
            </g>
            <g v-else-if="theme.accessory === 'headphones'" stroke="#2C3550" stroke-width="1.8" stroke-linecap="round">
              <path d="M-4 -21.5 a4.2 4.2 0 0 1 8 0" fill="none" />
              <rect x="-5.2" y="-22.5" width="2.6" height="4" rx="1.2" fill="#E84A6B" stroke="none" />
              <rect x="2.6" y="-22.5" width="2.6" height="4" rx="1.2" fill="#E84A6B" stroke="none" />
            </g>
            <g v-else-if="theme.accessory === 'strawhat'">
              <ellipse cx="0" cy="-24" rx="6.4" ry="1.9" fill="#F2D492" stroke="#C9A44A" stroke-width="1" />
              <path d="M-3.4 -24 q3.4 -3.4 6.8 0 Z" fill="#F8E3AC" stroke="#C9A44A" stroke-width="1" />
            </g>
            <g v-else-if="theme.accessory === 'explorer'">
              <ellipse cx="0" cy="-23.8" rx="5.6" ry="1.7" fill="#C9A44A" stroke="#8A6B2E" stroke-width="1" />
              <path d="M-3.2 -23.8 v-2.6 h6.4 v2.6 Z" fill="#D98E4A" stroke="#8A6B2E" stroke-width="1" />
            </g>
            <!-- 青少年耳機 -->
            <g v-if="fig.kind === 'teen' && theme.accessory !== 'headphones'" stroke="#2C3550" stroke-width="1.8" stroke-linecap="round">
              <path d="M-4 -21.5 a4.2 4.2 0 0 1 8 0" fill="none" />
              <rect x="-5.2" y="-22.5" width="2.6" height="4" rx="1.2" fill="#5B6ABF" stroke="none" />
              <rect x="2.6" y="-22.5" width="2.6" height="4" rx="1.2" fill="#5B6ABF" stroke="none" />
            </g>
            <!-- 長輩拐杖 -->
            <path v-if="fig.kind === 'senior'" d="M6.5 -11 V0 M6.5 -11 q3.2 -1 3.2 2" stroke="#8A6B44" stroke-width="1.8" stroke-linecap="round" />
          </g>
        </g>
        <text v-if="overflowCount > 0" :x="figures.length * 19 + 2" y="152" font-size="11" fill="#5D7485">+{{ overflowCount }}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.route-line__draw {
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: route-draw 2.6s ease-in-out forwards, route-breathe 5s ease-in-out 2.6s infinite;
}
.route-line__draw--dashed {
  stroke-dasharray: 1.5 3;
  animation: route-flow-dash 2.4s linear infinite;
}
@keyframes route-draw { to { stroke-dashoffset: 0; } }
@keyframes route-breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.74; } }
@keyframes route-flow-dash { to { stroke-dashoffset: -9; } }

.route-line__ground { animation: route-flow 1.6s linear infinite; }
@keyframes route-flow { to { stroke-dashoffset: -8; } }

.route-line__waves { animation: route-waves 3.6s ease-in-out infinite alternate; }
.route-line__waves--slow { animation-duration: 5.2s; animation-direction: alternate-reverse; }
@keyframes route-waves { from { transform: translateX(-8px); } to { transform: translateX(8px); } }

.route-line__twinkle { animation: route-twinkle 2.2s ease-in-out infinite; }
@keyframes route-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.2; } }
.route-line__glint { animation: route-twinkle 3s ease-in-out infinite; }
.route-line__cloud { animation: route-cloud 36s linear infinite; }
@keyframes route-cloud { from { transform: translateX(-60px); } to { transform: translateX(520px); } }
.route-line__sunrays { animation: route-spin 40s linear infinite; }
@keyframes route-spin { to { transform: rotate(360deg); } }
.route-line__bird { animation: route-bird 9s ease-in-out infinite alternate; }
.route-line__bird--b { animation-duration: 12s; animation-delay: -4s; }
@keyframes route-bird { from { transform: translate(0, 0); } to { transform: translate(180px, -8px); } }

/* 釜山 */
.route-line__gull--a { animation: route-gull 11s ease-in-out infinite; }
.route-line__gull--b { animation: route-gull 14s ease-in-out infinite; animation-delay: -6s; }
@keyframes route-gull {
  0% { transform: translate(60px, 52px); opacity: 0; }
  10%, 85% { opacity: 1; }
  50% { transform: translate(320px, 30px); }
  100% { transform: translate(600px, 48px); opacity: 0; }
}
.route-line__boat { transform-origin: 514px 182px; animation: route-boat 3.2s ease-in-out infinite alternate; }
@keyframes route-boat { from { transform: translateY(0) rotate(-2deg); } to { transform: translateY(-4px) rotate(2.5deg); } }

/* 首爾 */
.route-line__lantern { animation: route-sway 2.8s ease-in-out infinite alternate; }
@keyframes route-sway { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
.route-line__blink { animation: route-blink 1.8s ease-in-out infinite; }
@keyframes route-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.15; } }

/* 京阪神 */
.route-line__petal { animation: route-petal 6s ease-in infinite; opacity: 0; }
@keyframes route-petal {
  0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
  12% { opacity: 0.95; }
  55% { transform: translate(-26px, 70px) rotate(140deg); }
  100% { transform: translate(10px, 128px) rotate(300deg); opacity: 0; }
}

/* 東京 */
.route-line__train { animation: route-train 9s ease-in-out infinite; }
@keyframes route-train {
  0%, 10% { transform: translate(-110px, 146px); }
  55%, 65% { transform: translate(300px, 146px); }
  100% { transform: translate(680px, 146px); }
}

/* 沖繩 */
.route-line__palm { animation: route-palm 3.6s ease-in-out infinite alternate; }
@keyframes route-palm { from { transform: rotate(-1.6deg); } to { transform: rotate(2.2deg); } }
.route-line__shisa { animation: route-bob 1.4s ease-in-out infinite alternate; }
.route-line__hibiscus { animation: route-sway 3s ease-in-out infinite alternate; }

/* 四國 */
.route-line__mist { animation: route-mist 12s ease-in-out infinite alternate; }
@keyframes route-mist { from { transform: translateX(-26px); } to { transform: translateX(26px); } }
.route-line__river { animation: route-river 1.8s linear infinite; }
@keyframes route-river { to { stroke-dashoffset: -11; } }

/* 其他國家 */
.route-line__plane { animation: route-plane 8s ease-in-out infinite; }
@keyframes route-plane {
  0% { transform: translate(40px, 120px) rotate(-22deg); opacity: 0; }
  10% { opacity: 1; }
  38% { transform: translate(316px, 36px) rotate(2deg); }
  70% { transform: translate(500px, 84px) rotate(-8deg); }
  88%, 100% { transform: translate(588px, 70px) rotate(-6deg); opacity: 0; }
}
.route-line__pin { animation: route-pin 2s ease-in-out infinite alternate; }
@keyframes route-pin { from { transform: translateY(0); } to { transform: translateY(-6px); } }
.route-line__needle { animation: route-needle 7s ease-in-out infinite alternate; }
@keyframes route-needle { from { transform: rotate(-38deg); } to { transform: rotate(42deg); } }
.route-line__suitcase { animation: route-bob 1.8s ease-in-out infinite alternate; }

/* 小人隊伍 */
.route-line__party { animation: route-party 22s ease-in-out infinite; }
@keyframes route-party {
  0%, 10% { transform: translateX(46px); }
  45%, 60% { transform: translateX(400px); }
  95%, 100% { transform: translateX(46px); }
}
.route-line__walker { animation: route-bob 0.55s ease-in-out infinite alternate; }
@keyframes route-bob { from { transform: translateY(0); } to { transform: translateY(-1.6px); } }
.route-line__leg { transform-origin: 0 -8px; }
.route-line__leg--a { animation: route-leg-a 0.55s ease-in-out infinite alternate; }
.route-line__leg--b { animation: route-leg-b 0.55s ease-in-out infinite alternate; }
@keyframes route-leg-a { from { transform: rotate(16deg); } to { transform: rotate(-16deg); } }
@keyframes route-leg-b { from { transform: rotate(-16deg); } to { transform: rotate(16deg); } }
.route-line__arm { transform-origin: 2.8px -16px; animation: route-leg-b 0.55s ease-in-out infinite alternate; }

@media (prefers-reduced-motion: reduce) {
  .route-line * { animation: none !important; }
  .route-line__draw { stroke-dashoffset: 0; }
  .route-line__party { transform: translateX(46px); }
  .route-line__train { transform: translate(300px, 146px); }
  .route-line__plane, .route-line__gull, .route-line__petal { opacity: 0; }
}
</style>
