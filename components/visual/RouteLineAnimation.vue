<script setup lang="ts">
// 首頁主視覺：依選到的目的地，線條自己畫出該城市的地標天際線，
// 之後輕輕循環：太陽/雲漂移、海浪流動、飛機飛過、小火車跑過、
// 地標呼吸脈動，同行成員小人沿路線走（人數即時連動，最多畫 8 個＋N）。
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

const SKYLINES: Record<string, string> = {
  // 釜山：釜山塔＋廣安大橋＋海浪
  busan:
    'M70 96 V52 M52 52 H88 L80 38 H60 Z M60 38 V26 H80 M300 96 C360 34 470 34 540 96 M330 74 V96 M420 52 V96 M510 74 V96 M300 82 H540 M40 106 q14 -8 28 0 t28 0 t28 0 M470 106 q14 -8 28 0 t28 0 t28 0',
  // 首爾：景福宮屋簷＋南山首爾塔
  seoul:
    'M60 96 V72 H190 V96 M44 72 Q125 48 206 72 M84 72 V58 H166 V72 M72 58 Q125 42 178 58 M125 96 V82 M430 96 Q480 62 530 96 M480 68 V22 M462 40 H498 M480 22 l-10 18 M480 22 l10 18 M250 96 V78 H290 V96 M310 96 V84 H344 V96',
  // 京阪神：大阪城天守閣＋鳥居
  kansai:
    'M250 96 L266 66 H374 L390 96 M272 66 V52 H368 V66 M258 52 Q320 34 382 52 M292 52 V40 H348 V52 M282 40 Q320 26 358 40 M320 96 V80 M110 96 V56 M160 96 V56 M96 56 H174 M104 70 H166 M470 96 V74 H520 V96 M540 96 V82 H580 V96',
  // 東京：東京鐵塔＋晴空塔
  tokyo:
    'M240 96 L292 22 L344 96 M262 66 H322 M276 44 H308 M292 22 V10 M240 96 L322 66 M344 96 L262 66 M470 96 L486 18 L502 96 M478 58 H494 M486 18 V8 M90 96 V76 H140 V96 M150 96 V84 H190 V96 M540 96 V80 H590 V96',
  // 沖繩：守禮門＋棕櫚＋海浪
  okinawa:
    'M230 96 V58 H410 V96 M214 58 Q320 36 426 58 M262 58 V44 H378 V58 M248 44 Q320 28 392 44 M320 96 V72 M296 96 V72 H344 V96 M110 96 Q104 62 84 48 M110 96 Q118 60 140 46 M84 48 Q64 40 52 50 M84 48 Q88 30 104 24 M140 46 Q158 34 172 42 M140 46 Q134 28 120 22 M430 106 q14 -8 28 0 t28 0 t28 0 M60 106 q14 -8 28 0 t28 0',
  // 四國：山＋五重塔＋橋
  shikoku:
    'M30 96 L130 44 L210 96 M150 96 L240 58 L320 96 M470 96 V78 H530 V96 M462 78 Q500 64 538 78 M478 78 V64 H522 V78 M470 64 Q500 52 530 64 M486 64 V52 H514 V64 M478 52 Q500 42 522 52 M500 52 V34 M360 96 C390 72 420 72 450 96 M405 80 V96'
}

const GENERIC_ROUTE =
  'M24 86 C90 86 110 40 170 40 C230 40 260 78 320 78 C380 78 410 36 470 36 C530 36 560 64 598 64'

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
    <svg :key="props.cityId || 'generic'" viewBox="0 0 640 116" fill="none" class="block h-auto w-full">
      <!-- 太陽：慢慢漂移＋光暈呼吸 -->
      <g class="route-line__sun">
        <circle cx="588" cy="24" r="13" fill="#F2C879" opacity="0.35" />
        <circle cx="588" cy="24" r="8" fill="#F2C879" />
      </g>
      <!-- 雲：兩朵不同速度漂過 -->
      <g class="route-line__cloud route-line__cloud--a" stroke="#B9CBD6" stroke-width="2" stroke-linecap="round">
        <path d="M70 26 q10 -10 22 -4 q12 -8 22 2 q10 0 10 6 H66 q-4 -2 4 -4 Z" fill="#EDF3F7" />
      </g>
      <g class="route-line__cloud route-line__cloud--b" stroke="#B9CBD6" stroke-width="2" stroke-linecap="round">
        <path d="M380 16 q8 -8 18 -3 q10 -6 18 2 q8 0 8 5 h-48 q-3 -2 4 -4 Z" fill="#EDF3F7" />
      </g>

      <!-- 地面淡淡虛線，虛線往前流動像路線在走 -->
      <path
        class="route-line__ground"
        d="M16 96 H624"
        stroke="#C9D6DF"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray="1 7"
      />
      <!-- 海浪：底部波浪線左右輕晃 -->
      <path
        class="route-line__waves"
        d="M24 109 q14 -7 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
        stroke="#9FC3D8"
        stroke-width="2"
        stroke-linecap="round"
        opacity="0.7"
      />

      <!-- 自己畫出來的地標線條（切換目的地重播，畫完輕輕呼吸） -->
      <path
        class="route-line__draw"
        :d="SKYLINES[props.cityId] || GENERIC_ROUTE"
        pathLength="100"
        stroke="#4A6B5D"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- 小飛機：沿弧線飛過天空，留一條淡淡尾跡 -->
      <g class="route-line__plane">
        <path d="M-34 6 q17 4 34 0" stroke="#B9CBD6" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round" />
        <path
          d="M0 0 l14 3 l-14 3 l3 -3 Z M6 1 l-3 -6 M6 5 l-3 6"
          stroke="#1E3240"
          stroke-width="1.8"
          stroke-linejoin="round"
          fill="#FFFFFF"
        />
      </g>

      <!-- 小火車：沿地面路線跑，車輪轉 -->
      <g class="route-line__train">
        <rect x="0" y="-14" width="30" height="11" rx="3" fill="#FFFFFF" stroke="#1E3240" stroke-width="1.8" />
        <path d="M6 -14 v11 M14 -14 v11 M22 -14 v11" stroke="#C9D6DF" stroke-width="1.5" />
        <circle class="route-line__wheel" cx="7" cy="-1" r="2.6" fill="#1E3240" />
        <circle class="route-line__wheel" cx="23" cy="-1" r="2.6" fill="#1E3240" />
      </g>

      <!-- 同行成員小人：人數即時連動，沿路線走走停停 -->
      <g class="route-line__party">
        <g
          v-for="(fig, i) in figures"
          :key="`${fig.kind}-${i}`"
          :transform="`translate(${fig.x} 96) scale(${fig.scale})`"
        >
          <g class="route-line__walker" :style="{ animationDelay: `${fig.delay}s` }">
            <circle cx="0" cy="-21" r="3.6" fill="#FFFFFF" :stroke="fig.kind === 'senior' ? '#8A9BA6' : '#1E3240'" stroke-width="1.8" />
            <path v-if="fig.kind === 'senior'" d="M-3.6 -23 q3.6 -3 7.2 0" stroke="#8A9BA6" stroke-width="2" stroke-linecap="round" />
            <path d="M0 -17.5 V-8" :stroke="fig.kind === 'senior' ? '#8A9BA6' : '#1E3240'" stroke-width="2.2" stroke-linecap="round" />
            <path class="route-line__leg route-line__leg--a" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L-3.5 0" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
            <path class="route-line__leg route-line__leg--b" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -8 L3.5 0" stroke="#1E3240" stroke-width="2" stroke-linecap="round" />
            <path class="route-line__arm" :style="{ animationDelay: `${fig.delay}s` }" d="M0 -15 L4 -10" stroke="#1E3240" stroke-width="1.8" stroke-linecap="round" />
            <!-- 長輩拐杖 -->
            <path v-if="fig.kind === 'senior'" d="M5 -11 V0 M5 -11 q3 -1 3 2" stroke="#8A9BA6" stroke-width="1.8" stroke-linecap="round" />
            <!-- 小孩小背包 -->
            <rect v-if="fig.kind === 'kid' || fig.kind === 'toddler'" x="-6" y="-16" width="4.5" height="6" rx="1.5" fill="#F2C879" stroke="#1E3240" stroke-width="1.2" />
          </g>
        </g>
        <text
          v-if="overflowCount > 0"
          :x="figures.length * 17 + 2"
          y="90"
          font-size="11"
          fill="#5D7485"
        >+{{ overflowCount }}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* 地標：2.8 秒畫完，之後透明度輕輕呼吸循環 */
.route-line__draw {
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation:
    route-draw 2.8s ease-in-out forwards,
    route-breathe 5s ease-in-out 2.8s infinite;
}
@keyframes route-draw {
  to { stroke-dashoffset: 0; }
}
@keyframes route-breathe {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.72; }
}

/* 地面虛線往前流 */
.route-line__ground {
  animation: route-flow 1.6s linear infinite;
}
@keyframes route-flow {
  to { stroke-dashoffset: -8; }
}

/* 海浪左右輕晃 */
.route-line__waves {
  animation: route-waves 4s ease-in-out infinite alternate;
}
@keyframes route-waves {
  from { transform: translateX(-7px); }
  to { transform: translateX(7px); }
}

/* 太陽漂移＋雲漂過 */
.route-line__sun {
  animation: route-sun 9s ease-in-out infinite alternate;
}
@keyframes route-sun {
  from { transform: translate(0, 0); }
  to { transform: translate(-26px, 7px); }
}
.route-line__cloud--a {
  animation: route-cloud 26s linear infinite;
}
.route-line__cloud--b {
  animation: route-cloud 38s linear infinite;
  animation-delay: -14s;
}
@keyframes route-cloud {
  from { transform: translateX(-30px); }
  to { transform: translateX(560px); }
}

/* 飛機飛過天空（弧線起伏），飛完停一會再來 */
.route-line__plane {
  animation: route-plane 14s ease-in-out infinite;
}
@keyframes route-plane {
  0% { transform: translate(-50px, 44px) rotate(-6deg); opacity: 0; }
  6% { opacity: 1; }
  38% { transform: translate(300px, 14px) rotate(2deg); opacity: 1; }
  62% { transform: translate(660px, 34px) rotate(7deg); opacity: 1; }
  68%, 100% { transform: translate(700px, 38px) rotate(7deg); opacity: 0; }
}

/* 小火車沿地面跑來回 */
.route-line__train {
  animation: route-train 18s ease-in-out infinite;
}
@keyframes route-train {
  0%, 8% { transform: translate(596px, 96px) scaleX(-1); }
  44%, 56% { transform: translate(30px, 96px) scaleX(-1); }
  58% { transform: translate(30px, 96px) scaleX(1); }
  94%, 100% { transform: translate(596px, 96px) scaleX(1); }
}

/* 小人隊伍沿路線走走停停（來回） */
.route-line__party {
  animation: route-party 22s ease-in-out infinite;
}
@keyframes route-party {
  0%, 10% { transform: translateX(46px); }
  45%, 60% { transform: translateX(430px); }
  95%, 100% { transform: translateX(46px); }
}
.route-line__walker {
  animation: route-bob 0.55s ease-in-out infinite alternate;
}
@keyframes route-bob {
  from { transform: translateY(0); }
  to { transform: translateY(-1.6px); }
}
.route-line__leg {
  transform-origin: 0 -8px;
}
.route-line__leg--a {
  animation: route-leg-a 0.55s ease-in-out infinite alternate;
}
.route-line__leg--b {
  animation: route-leg-b 0.55s ease-in-out infinite alternate;
}
@keyframes route-leg-a {
  from { transform: rotate(16deg); }
  to { transform: rotate(-16deg); }
}
@keyframes route-leg-b {
  from { transform: rotate(-16deg); }
  to { transform: rotate(16deg); }
}
.route-line__arm {
  transform-origin: 0 -15px;
  animation: route-leg-b 0.55s ease-in-out infinite alternate;
}

@media (prefers-reduced-motion: reduce) {
  .route-line__draw,
  .route-line__ground,
  .route-line__waves,
  .route-line__sun,
  .route-line__cloud,
  .route-line__plane,
  .route-line__train,
  .route-line__party,
  .route-line__walker,
  .route-line__leg,
  .route-line__arm {
    animation: none;
  }
  .route-line__draw {
    stroke-dashoffset: 0;
  }
  .route-line__party {
    transform: translateX(46px);
  }
  .route-line__train {
    transform: translate(596px, 96px) scaleX(-1);
  }
  .route-line__plane {
    opacity: 0;
  }
}
</style>
