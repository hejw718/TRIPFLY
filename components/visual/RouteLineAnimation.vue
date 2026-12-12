<script setup lang="ts">
// 首頁主視覺：每個目的地一個專屬場景（背景山海／中景地標／前景小物），
// 地標線條自己畫出來，之後各自循環：釜山海鷗與船、首爾燈籠搖晃、
// 京阪神櫻花瓣、東京電車、沖繩棕櫚與海浪、四國河川與霧、
// 其他國家飛機沿虛線航線飛。同行成員小人沿路線走（人數即時連動）。
// 純 SVG + CSS；prefers-reduced-motion 時全部靜止、顯示完整線條。
import { computed } from 'vue'

export interface RouteMembers {
  adults: number
  seniors: number
  kids: number
  toddlers: number
}

const props = withDefaults(
  defineProps<{ cityId?: string; members?: RouteMembers }>(),
  { cityId: '', members: () => ({ adults: 2, seniors: 0, kids: 0, toddlers: 0 }) }
)

const scene = computed(() =>
  ['busan', 'seoul', 'kansai', 'tokyo', 'okinawa', 'shikoku'].includes(props.cityId)
    ? props.cityId
    : 'other'
)

// 背景層：遠山／海平線（淡色填色，拉出深度）
const BACKGROUNDS: Record<string, string> = {
  busan: 'M0 158 L0 118 Q120 84 240 112 Q360 138 480 104 Q580 78 640 108 L640 158 Z',
  seoul: 'M0 158 L0 104 Q140 52 300 96 Q460 136 640 84 L640 158 Z',
  kansai: 'M0 158 L0 122 Q160 88 320 116 Q480 142 640 112 L640 158 Z',
  tokyo: 'M0 158 L0 126 L70 126 L70 104 L130 104 L130 126 L520 126 L520 100 L580 100 L580 126 L640 126 L640 158 Z',
  okinawa: 'M0 158 L0 132 Q200 116 400 130 Q540 140 640 128 L640 158 Z',
  shikoku: 'M0 158 L0 96 L120 40 L230 110 L330 58 L450 122 L560 74 L640 118 L640 158 Z',
  other: 'M0 158 L0 128 Q180 104 360 124 Q520 140 640 120 L640 158 Z'
}

// 中景層：地標線條（自己畫出來）
const SKYLINES: Record<string, string> = {
  // 釜山：釜山塔＋廣安大橋
  busan:
    'M96 158 V84 M70 84 H122 L110 62 H82 Z M82 62 V44 H110 M96 44 V30 M250 158 C330 66 480 66 570 158 M292 116 V158 M410 92 V158 M528 116 V158 M250 128 H570 M330 100 V128 M410 92 V128 M490 100 V128',
  // 首爾：景福宮＋南山首爾塔
  seoul:
    'M70 158 V118 H250 V158 M48 118 Q160 82 272 118 M104 118 V96 H216 V118 M88 96 Q160 70 232 96 M160 158 V134 M140 158 V134 H180 V158 M452 158 Q510 104 568 158 M510 116 V40 M488 66 H532 M510 40 l-14 26 M510 40 l14 26 M510 40 V26',
  // 京阪神：大阪城天守閣＋鳥居
  kansai:
    'M268 158 L292 104 H428 L452 158 M300 104 V84 H420 V104 M282 84 Q360 58 438 84 M322 84 V66 H398 V84 M308 66 Q360 44 412 66 M360 66 V50 M360 158 V132 M104 158 V92 M176 158 V92 M84 92 H196 M96 112 H184 M508 158 V128 H566 V158 M540 128 V112',
  // 東京：東京鐵塔＋晴空塔
  tokyo:
    'M220 158 L292 34 L364 158 M250 108 H334 M268 72 H316 M292 34 V16 M220 158 L334 108 M364 158 L250 108 M484 158 L506 26 L528 158 M494 92 H518 M506 26 V12 M96 158 V126 H156 V158 M560 158 V132 H612 V158',
  // 沖繩：守禮門
  okinawa:
    'M212 158 V96 H428 V158 M188 96 Q320 62 452 96 M252 96 V74 H388 V96 M230 74 Q320 48 410 74 M320 74 V58 M320 158 V122 M290 158 V122 H350 V158',
  // 四國：五重塔＋橋
  shikoku:
    'M452 158 V128 H536 V158 M440 128 Q494 108 548 128 M462 128 V108 H526 V128 M450 108 Q494 90 538 108 M474 108 V90 H514 V108 M464 90 Q494 74 524 90 M494 90 V62 M494 62 V46 M120 158 C170 118 250 118 300 158 M210 134 V158',
  // 其他國家：虛線航線＋定位點
  other:
    'M40 142 C130 142 150 62 240 62 C330 62 360 128 450 128 C520 128 560 84 604 84'
}

type FigureKind = 'adult' | 'senior' | 'kid' | 'toddler'
const figures = computed<Array<{ kind: FigureKind; x: number; scale: number; delay: number }>>(() => {
  const m = props.members
  const kinds: FigureKind[] = [
    ...Array<FigureKind>(Math.max(0, m.adults)).fill('adult'),
    ...Array<FigureKind>(Math.max(0, m.seniors)).fill('senior'),
    ...Array<FigureKind>(Math.max(0, m.kids)).fill('kid'),
    ...Array<FigureKind>(Math.max(0, m.toddlers)).fill('toddler')
  ]
  return kinds.slice(0, 8).map((kind, i) => ({
    kind,
    x: i * 17,
    scale: kind === 'kid' ? 0.72 : kind === 'toddler' ? 0.55 : 1,
    delay: (i % 4) * 0.12
  }))
})
const totalMembers = computed(
  () => props.members.adults + props.members.seniors + props.members.kids + props.members.toddlers
)
const overflowCount = computed(() => Math.max(0, totalMembers.value - 8))
</script>

<template>
  <div class="route-line" aria-hidden="true">
    <svg :key="scene" viewBox="0 0 640 204" fill="none" class="block h-auto w-full">
      <!-- 天空層：太陽＋雲（各場景位置略不同） -->
      <g class="route-line__sun">
        <circle :cx="scene === 'okinawa' ? 96 : 584" cy="34" :r="scene === 'okinawa' ? 26 : 17" fill="#F2C879" opacity="0.3" />
        <circle :cx="scene === 'okinawa' ? 96 : 584" cy="34" :r="scene === 'okinawa' ? 16 : 10" fill="#F2C879" />
      </g>
      <g class="route-line__cloud route-line__cloud--a" stroke="#B9CBD6" stroke-width="2" stroke-linecap="round">
        <path d="M70 34 q12 -12 26 -5 q14 -9 26 2 q12 0 12 7 H64 q-5 -2 6 -4 Z" fill="#EDF3F7" />
      </g>
      <g class="route-line__cloud route-line__cloud--b" stroke="#B9CBD6" stroke-width="2" stroke-linecap="round">
        <path d="M360 22 q10 -10 22 -4 q12 -7 22 2 q10 0 10 6 h-58 q-4 -2 4 -4 Z" fill="#EDF3F7" />
      </g>

      <!-- 背景層 -->
      <path :d="BACKGROUNDS[scene]" fill="#E3ECE6" opacity="0.75" />
      <!-- 四國：山間霧氣漂移 -->
      <g v-if="scene === 'shikoku'" class="route-line__mist" fill="#FFFFFF" opacity="0.65">
        <ellipse cx="180" cy="104" rx="90" ry="10" />
        <ellipse cx="470" cy="122" rx="110" ry="11" />
      </g>

      <!-- 中景地標 -->
      <path
        class="route-line__draw"
        :class="{ 'route-line__draw--dashed': scene === 'other' }"
        :d="SKYLINES[scene]"
        pathLength="100"
        stroke="#4A6B5D"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- 釜山：海鷗飛＋小船晃 -->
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
        </g>
      </g>

      <!-- 首爾：宮殿燈籠搖晃＋塔頂燈閃 -->
      <g v-if="scene === 'seoul'">
        <g v-for="(x, i) in [96, 160, 224]" :key="x" class="route-line__lantern" :style="{ animationDelay: `${i * 0.5}s`, transformOrigin: `${x}px 118px` }">
          <path :d="`M${x} 118 v10`" stroke="#8A9BA6" stroke-width="1.6" />
          <ellipse :cx="x" cy="136" rx="7" ry="9" fill="#E8836B" opacity="0.9" />
          <path :d="`M${x - 7} 136 h14`" stroke="#C65F45" stroke-width="1.4" />
        </g>
        <circle class="route-line__blink" cx="510" cy="22" r="4" fill="#E8836B" />
      </g>

      <!-- 京阪神：櫻花瓣飄落 -->
      <g v-if="scene === 'kansai'" fill="#F3B8C6">
        <circle v-for="(p, i) in [{ x: 120, d: 0 }, { x: 210, d: 1.6 }, { x: 330, d: 0.8 }, { x: 470, d: 2.4 }, { x: 560, d: 1.1 }]" :key="i" class="route-line__petal" :cx="p.x" cy="30" r="4" :style="{ animationDelay: `${p.d}s` }" />
      </g>

      <!-- 東京：高架電車駛過＋窗燈閃 -->
      <g v-if="scene === 'tokyo'">
        <path d="M0 146 H640" stroke="#C9D6DF" stroke-width="2" />
        <g class="route-line__train">
          <rect x="0" y="-22" width="86" height="20" rx="5" fill="#FFFFFF" stroke="#1E3240" stroke-width="2" />
          <path d="M14 -22 v20 M32 -22 v20 M50 -22 v20 M68 -22 v20" stroke="#C9D6DF" stroke-width="2" />
          <rect x="4" y="-18" width="78" height="7" rx="2" fill="#B9CBD6" opacity="0.7" />
        </g>
        <circle class="route-line__blink" cx="292" cy="12" r="3.5" fill="#E8836B" />
      </g>

      <!-- 沖繩：棕櫚搖曳＋風獅爺 -->
      <g v-if="scene === 'okinawa'">
        <g v-for="(x, i) in [110, 532]" :key="x" class="route-line__palm" :style="{ animationDelay: `${i * 0.7}s`, transformOrigin: `${x}px 158px` }" stroke="#4A6B5D" stroke-width="2.5" stroke-linecap="round">
          <path :d="`M${x} 158 Q${x - 6} 108 ${x - 26} 86`" />
          <path :d="`M${x - 26} 86 Q${x - 52} 74 ${x - 66} 88 M${x - 26} 86 Q${x - 30} 60 ${x - 10} 52 M${x - 26} 86 Q${x - 2} 70 ${x + 16} 80 M${x - 26} 86 Q${x - 44} 62 ${x - 60} 60`" />
        </g>
        <g class="route-line__shisa">
          <circle cx="596" cy="168" r="11" fill="#FFFFFF" stroke="#1E3240" stroke-width="2" />
          <circle cx="592" cy="165" r="1.8" fill="#1E3240" />
          <circle cx="600" cy="165" r="1.8" fill="#1E3240" />
          <path d="M590 174 q6 4 12 0 M588 158 l-4 -7 M604 158 l4 -7" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
          <path d="M586 186 h20 l-3 -8 h-14 Z" fill="#E3ECE6" stroke="#1E3240" stroke-width="2" stroke-linejoin="round" />
        </g>
      </g>

      <!-- 四國：河川流動 -->
      <path
        v-if="scene === 'shikoku'"
        class="route-line__river"
        d="M60 196 C170 172 280 196 390 178 C480 164 560 188 624 176"
        stroke="#9FC3D8"
        stroke-width="3"
        stroke-linecap="round"
        stroke-dasharray="2 9"
      />

      <!-- 其他國家：飛機沿航線飛＋定位點跳 -->
      <g v-if="scene === 'other'">
        <g class="route-line__pin">
          <path d="M604 84 c-10 -14 -26 -8 -26 3 c0 10 13 20 13 20 s13 -10 13 -20 c0 -1 0 -2 0 -3 Z" transform="translate(13 -24)" fill="#E8836B" />
          <circle cx="604" cy="60" r="4.5" fill="#FFFFFF" />
        </g>
        <g class="route-line__plane">
          <path d="M0 0 l18 4 l-18 4 l4 -4 Z M8 1 l-4 -8 M8 7 l-4 8" stroke="#1E3240" stroke-width="2" stroke-linejoin="round" fill="#FFFFFF" />
        </g>
      </g>

      <!-- 前景地面／海浪 -->
      <path class="route-line__ground" d="M16 158 H624" stroke="#C9D6DF" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 7" />
      <path
        v-if="scene === 'busan' || scene === 'okinawa'"
        class="route-line__waves"
        d="M24 182 q14 -8 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
        stroke="#9FC3D8"
        stroke-width="2.5"
        stroke-linecap="round"
        opacity="0.8"
      />
      <path
        v-if="scene === 'busan' || scene === 'okinawa'"
        class="route-line__waves route-line__waves--slow"
        d="M24 194 q14 -8 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
        stroke="#C4DCEA"
        stroke-width="2.5"
        stroke-linecap="round"
      />

      <!-- 同行成員小人 -->
      <g class="route-line__party">
        <g v-for="(fig, i) in figures" :key="`${fig.kind}-${i}`" :transform="`translate(${fig.x} 158) scale(${fig.scale})`">
          <g class="route-line__walker" :style="{ animationDelay: `${fig.delay}s` }">
            <circle cx="0" cy="-21" r="3.6" fill="#FFFFFF" :stroke="fig.kind === 'senior' ? '#8A9BA6' : '#1E3240'" stroke-width="1.8" />
            <path v-if="fig.kind === 'senior'" d="M-3.6 -23 q3.6 -3 7.2 0" stroke="#8A9BA6" stroke-width="2" stroke-linecap="round" />
            <path d="M0 -17.5 V-8" :stroke="fig.kind === 'senior' ? '#8A9BA6' : '#1E3240'" stroke-width="2.2" stroke-linecap="round" />
            <path class="route-line__leg route-line__leg--a" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L-3.5 0" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
            <path class="route-line__leg route-line__leg--b" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L3.5 0" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
            <path class="route-line__arm" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -15 L4 -10" stroke="#1E3240" stroke-width="1.8" stroke-linecap="round" />
            <path v-if="fig.kind === 'senior'" d="M5 -11 V0 M5 -11 q3 -1 3 2" stroke="#8A9BA6" stroke-width="1.8" stroke-linecap="round" />
            <rect v-if="fig.kind === 'kid' || fig.kind === 'toddler'" x="-6" y="-16" width="4.5" height="6" rx="1.5" fill="#F2C879" stroke="#1E3240" stroke-width="1.2" />
          </g>
        </g>
        <text v-if="overflowCount > 0" :x="figures.length * 17 + 2" y="152" font-size="11" fill="#5D7485">+{{ overflowCount }}</text>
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

.route-line__sun { animation: route-sun 9s ease-in-out infinite alternate; }
@keyframes route-sun { from { transform: translate(0, 0); } to { transform: translate(-24px, 8px); } }
.route-line__cloud--a { animation: route-cloud 30s linear infinite; }
.route-line__cloud--b { animation: route-cloud 44s linear infinite; animation-delay: -16s; }
@keyframes route-cloud { from { transform: translateX(-40px); } to { transform: translateX(580px); } }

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

/* 四國 */
.route-line__mist { animation: route-mist 12s ease-in-out infinite alternate; }
@keyframes route-mist { from { transform: translateX(-26px); } to { transform: translateX(26px); } }
.route-line__river { animation: route-river 1.8s linear infinite; }
@keyframes route-river { to { stroke-dashoffset: -11; } }

/* 其他國家 */
.route-line__plane { animation: route-plane 8s ease-in-out infinite; }
@keyframes route-plane {
  0% { transform: translate(28px, 134px) rotate(-18deg); opacity: 0; }
  10% { opacity: 1; }
  32% { transform: translate(228px, 54px) rotate(4deg); }
  58% { transform: translate(438px, 120px) rotate(-10deg); }
  82%, 100% { transform: translate(596px, 76px) rotate(-6deg); opacity: 0; }
}
.route-line__pin { transform-origin: 604px 84px; animation: route-pin 2s ease-in-out infinite alternate; }
@keyframes route-pin { from { transform: translateY(0); } to { transform: translateY(-6px); } }

/* 小人隊伍 */
.route-line__party { animation: route-party 22s ease-in-out infinite; }
@keyframes route-party {
  0%, 10% { transform: translateX(46px); }
  45%, 60% { transform: translateX(420px); }
  95%, 100% { transform: translateX(46px); }
}
.route-line__walker { animation: route-bob 0.55s ease-in-out infinite alternate; }
@keyframes route-bob { from { transform: translateY(0); } to { transform: translateY(-1.6px); } }
.route-line__leg { transform-origin: 0 -8px; }
.route-line__leg--a { animation: route-leg-a 0.55s ease-in-out infinite alternate; }
.route-line__leg--b { animation: route-leg-b 0.55s ease-in-out infinite alternate; }
@keyframes route-leg-a { from { transform: rotate(16deg); } to { transform: rotate(-16deg); } }
@keyframes route-leg-b { from { transform: rotate(-16deg); } to { transform: rotate(16deg); } }
.route-line__arm { transform-origin: 0 -15px; animation: route-leg-b 0.55s ease-in-out infinite alternate; }

@media (prefers-reduced-motion: reduce) {
  .route-line * { animation: none !important; }
  .route-line__draw { stroke-dashoffset: 0; }
  .route-line__party { transform: translateX(46px); }
  .route-line__train { transform: translate(300px, 146px); }
  .route-line__plane, .route-line__gull, .route-line__petal { opacity: 0; }
}
</style>
