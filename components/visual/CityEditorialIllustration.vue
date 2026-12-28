<script setup lang="ts">
import type { CityId } from '~/types/travel'

// 日系簡約奶油色系原創當地特色 SVG 向量插畫（細緻深咖啡線條＋奶油藍／米色／燕麥色淡雅填色）
defineProps<{
  cityId: CityId
  variant?: 'hero' | 'mini'
}>()
</script>

<template>
  <div
    class="relative w-full h-full overflow-hidden select-none bg-[#E6EEF3]"
    aria-hidden="true"
  >
    <!-- ==================== 東京：富士山、東京鐵塔、淺草燈籠與晴空流雲 ==================== -->
    <svg
      v-if="cityId === 'tokyo'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- 奶油藍天與留白雲層 -->
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect y="0" width="400" height="156" fill="#DCE6EC" fill-opacity="0.58" />
      <circle cx="318" cy="56" r="22" fill="#E6EEF3" stroke="#7B91A1" stroke-width="1.2" />
      <path d="M52 54H112M70 64H134M246 84H294" stroke="#7B91A1" stroke-width="1.1" stroke-linecap="round" opacity="0.65" />

      <!-- 遠景富士山 -->
      <path d="M18 166L116 86C124 80 134 80 142 86L240 166H18Z" fill="#D7E1E8" stroke="#4A6B5D" stroke-width="1.3" stroke-linejoin="round" />
      <path d="M106 94L116 86C124 80 134 80 142 86L152 94L141 100L133 95L125 101L116 95L106 94Z" fill="#FFFFFF" stroke="#4A6B5D" stroke-width="1.1" stroke-linejoin="round" />

      <!-- 細緻線條東京鐵塔 -->
      <g stroke="#1E3240" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M276 42V58" />
        <path d="M276 58L252 178M276 58L300 178" />
        <path d="M262 126H290M257 148H295M268 94H284" />
        <rect x="264" y="114" width="24" height="8" rx="1.5" fill="#FFFFFF" />
        <path d="M260 178C264 162 288 162 292 178" fill="#F4F7F9" />
        <path d="M265 104L287 114M287 104L265 114M260 136L292 148M292 136L260 148" stroke-width="0.9" opacity="0.7" />
      </g>

      <!-- 淺草雷門剪影與小燈籠 -->
      <g>
        <path d="M62 178V140H134V178" fill="#FFFFFF" stroke="#1E3240" stroke-width="1.3" />
        <path d="M52 140C72 134 124 134 144 140L138 148H58L52 140Z" fill="#DCE6EC" stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round" />
        <ellipse cx="98" cy="158" rx="13" ry="15" fill="#E6EEF3" stroke="#1E3240" stroke-width="1.3" />
        <path d="M87 154H109M87 162H109" stroke="#7B91A1" stroke-width="1" />
      </g>

      <!-- 地平線與電車微線條 -->
      <path d="M24 178H376" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M40 198H210M240 206H356" stroke="#7B91A1" stroke-width="1" stroke-dasharray="3 4" stroke-linecap="round" />

      <!-- 手帳郵戳（僅 hero 顯示） -->
      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="344" cy="196" r="22" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="344" y="194" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">TYO</text>
        <text x="344" y="204" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">JAPAN</text>
      </g>
    </svg>

    <!-- ==================== 京阪神：五重塔、千本鳥居、鴨川拱橋與飄葉 ==================== -->
    <svg
      v-else-if="cityId === 'kansai'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="148" fill="#DCE6EC" fill-opacity="0.48" />
      <circle cx="96" cy="54" r="20" fill="#FFFFFF" stroke="#7B91A1" stroke-width="1.1" />

      <!-- 遠山柔線 -->
      <path d="M0 156C64 114 146 118 220 152C280 124 344 126 400 154V180H0V156Z" fill="#D7E1E8" fill-opacity="0.65" />

      <!-- 京都五重塔剪影 -->
      <g stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round">
        <path d="M126 44V58" stroke-linecap="round" />
        <path d="M108 70L126 58L144 70H108Z" fill="#FFFFFF" />
        <path d="M103 88L126 76L149 88H103Z" fill="#FFFFFF" />
        <path d="M98 108L126 95L154 108H98Z" fill="#FFFFFF" />
        <path d="M93 130L126 116L159 130H93Z" fill="#FFFFFF" />
        <path d="M88 152L126 138L164 152H88Z" fill="#FFFFFF" />
        <rect x="112" y="152" width="28" height="26" fill="#E6EEF3" />
      </g>

      <!-- 伏見鳥居群（透視感） -->
      <g stroke="#4A6B5D" stroke-width="1.3" stroke-linecap="round">
        <path d="M232 104C254 109 294 109 316 104" stroke-width="2.2" stroke="#1E3240" />
        <path d="M242 117H306" stroke="#1E3240" />
        <path d="M250 108V178M298 108V178" stroke="#1E3240" stroke-width="1.8" />
        <path d="M254 126C268 129 292 129 306 126" opacity="0.6" />
        <path d="M262 128V178M298 128V178" opacity="0.45" />
      </g>

      <!-- 鴨川水波與細線 -->
      <path d="M20 178H380" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M48 194C74 188 102 200 132 194C162 188 190 200 220 194" stroke="#587283" stroke-width="1.1" stroke-linecap="round" />
      <path d="M180 208C206 202 234 214 264 208C294 202 322 214 352 208" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.7" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="344" cy="54" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="344" y="52" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">KIX</text>
        <text x="344" y="62" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">KYOTO</text>
      </g>
    </svg>

    <!-- ==================== 釜山：廣安大橋、海雲台天空膠囊列車與海浪 ==================== -->
    <svg
      v-else-if="cityId === 'busan'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="144" fill="#DCE6EC" fill-opacity="0.65" />

      <!-- 廣安大橋斜張雙塔 -->
      <g stroke="#587283" stroke-width="1.2" stroke-linecap="round">
        <path d="M120 62V156M134 62V156M120 82H134M120 112H134" stroke="#1E3240" />
        <path d="M270 62V156M284 62V156M270 82H284M270 112H284" stroke="#1E3240" />
        <path d="M20 132Q72 128 127 66Q202 140 277 66Q332 128 380 132" stroke-width="1.2" />
        <path d="M150 116V154M176 124V154M202 127V154M228 124V154M254 116V154" opacity="0.55" />
        <path d="M20 154H380" stroke="#1E3240" stroke-width="1.4" />
      </g>

      <!-- 海雲台天空膠囊小車廂（奶油米色＋細線） -->
      <g>
        <path d="M38 176H220" stroke="#7B91A1" stroke-width="1.2" stroke-linecap="round" />
        <path d="M72 176V194M142 176V194M200 176V194" stroke="#7B91A1" stroke-width="1.1" />
        <rect x="84" y="144" width="54" height="30" rx="8" fill="#FFFFFF" stroke="#1E3240" stroke-width="1.4" />
        <rect x="92" y="150" width="16" height="11" rx="2.5" fill="#DCE6EC" stroke="#1E3240" stroke-width="1" />
        <rect x="114" y="150" width="16" height="11" rx="2.5" fill="#DCE6EC" stroke="#1E3240" stroke-width="1" />
      </g>

      <!-- 海鷗與海波 -->
      <path d="M210 56C214 51 220 51 224 56C228 51 234 51 238 56" stroke="#4A6B5D" stroke-width="1.2" stroke-linecap="round" />
      <path d="M248 44C251 40 255 40 258 44C261 40 265 40 268 44" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" />
      <path d="M36 198C66 190 96 206 126 198C156 190 186 206 216 198C246 190 276 206 306 198C336 190 356 202 374 198" stroke="#587283" stroke-width="1.2" stroke-linecap="round" />
      <path d="M84 212C114 206 144 218 174 212C204 206 234 218 264 212" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.65" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="342" cy="52" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="342" y="50" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">PUS</text>
        <text x="342" y="60" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">BUSAN</text>
      </g>
    </svg>

    <!-- ==================== 首爾：南山塔、北村韓屋飛簷與漢江波紋 ==================== -->
    <svg
      v-else-if="cityId === 'seoul'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="148" fill="#DCE6EC" fill-opacity="0.52" />

      <!-- 南山山丘與 N 首爾塔 -->
      <path d="M180 176C214 128 278 118 358 176H180Z" fill="#D7E1E8" stroke="#4A6B5D" stroke-width="1.2" />
      <g stroke="#1E3240" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M268 42V66" />
        <rect x="256" y="66" width="24" height="16" rx="4" fill="#FFFFFF" />
        <path d="M264 82V132M272 82V132" />
      </g>

      <!-- 北村韓屋飛簷與木格窗 -->
      <g>
        <path d="M46 132C82 126 142 126 178 132L170 144H54L46 132Z" fill="#DCE6EC" stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round" />
        <rect x="62" y="144" width="100" height="34" fill="#FFFFFF" stroke="#1E3240" stroke-width="1.3" />
        <rect x="78" y="152" width="24" height="26" fill="#E6EEF3" stroke="#4A6B5D" stroke-width="1.1" />
        <path d="M90 152V178M78 165H102" stroke="#7B91A1" stroke-width="0.9" />
        <rect x="118" y="154" width="28" height="16" fill="#DCE6EC" fill-opacity="0.7" stroke="#4A6B5D" stroke-width="1.1" />
        <path d="M132 154V170" stroke="#4A6B5D" stroke-width="0.9" />
      </g>

      <path d="M24 178H376" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M60 198H198M228 206H342" stroke="#7B91A1" stroke-width="1" stroke-dasharray="3 4" stroke-linecap="round" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="72" cy="54" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="72" y="52" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">SEL</text>
        <text x="72" y="62" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">SEOUL</text>
      </g>
    </svg>

    <!-- ==================== 沖繩：古宇利大橋、帆影、椰子樹與柔和海灣 ==================== -->
    <svg
      v-else-if="cityId === 'okinawa'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="136" fill="#DCE6EC" fill-opacity="0.72" />
      <circle cx="308" cy="56" r="22" fill="#FFFFFF" stroke="#7B91A1" stroke-width="1.2" />

      <!-- 遠島與古宇利大橋柔美長弧 -->
      <path d="M238 138C258 116 306 114 334 138H238Z" fill="#D7E1E8" stroke="#4A6B5D" stroke-width="1.2" />
      <path d="M26 164Q148 118 264 138" stroke="#1E3240" stroke-width="1.4" stroke-linecap="round" />
      <path d="M84 148V166M134 139V166M184 135V166M230 137V166" stroke="#7B91A1" stroke-width="1.1" />

      <!-- 帆船剪影 -->
      <g stroke="#1E3240" stroke-width="1.2" stroke-linejoin="round">
        <path d="M162 172L176 146L182 172H162Z" fill="#FFFFFF" />
        <path d="M156 172H190L184 180H162L156 172Z" fill="#D7E1E8" />
      </g>

      <!-- 左側椰影線條 -->
      <g stroke="#4A6B5D" stroke-width="1.3" stroke-linecap="round">
        <path d="M56 184C58 152 64 130 74 106" />
        <path d="M74 106C56 98 42 104 34 114" />
        <path d="M74 106C62 90 48 88 38 92" />
        <path d="M74 106C88 94 104 98 112 110" />
        <path d="M74 106C92 104 104 114 108 126" />
      </g>

      <!-- 海灣波紋 -->
      <path d="M24 184C64 176 104 192 144 184C184 176 224 192 264 184C304 176 344 192 380 184" stroke="#587283" stroke-width="1.2" stroke-linecap="round" />
      <path d="M72 204C112 198 152 210 192 204C232 198 272 210 312 204" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.65" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="344" cy="198" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="344" y="196" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">OKA</text>
        <text x="344" y="206" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">OKINAWA</text>
      </g>
    </svg>

    <!-- ==================== 濟州：城山日出峰、石頭爺爺、油菜花田與海浪 ==================== -->
    <svg
      v-else-if="cityId === 'jeju'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="150" fill="#DCE6EC" fill-opacity="0.62" />
      <circle cx="176" cy="54" r="18" fill="#FFFFFF" stroke="#7B91A1" stroke-width="1.2" />

      <!-- 城山日出峰：平頂火山口 -->
      <path d="M214 152C232 124 246 102 268 98H324C346 102 360 124 378 152H214Z" fill="#D7E1E8" stroke="#4A6B5D" stroke-width="1.2" stroke-linejoin="round" />
      <path d="M270 106Q296 116 322 106" stroke="#4A6B5D" stroke-width="1" stroke-linecap="round" />
      <path d="M246 130L254 118M300 126V112M344 130L336 118" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.7" />

      <!-- 石頭爺爺 -->
      <g stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round">
        <path d="M68 92C68 76 100 76 100 92H68Z" fill="#DCE6EC" />
        <path d="M64 92H104" stroke-linecap="round" />
        <ellipse cx="84" cy="109" rx="14" ry="16" fill="#FFFFFF" />
        <path d="M66 126Q84 121 102 126L106 176H62L66 126Z" fill="#E6EEF3" />
        <path d="M74 142Q84 148 94 142M72 156Q84 160 96 154" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" />
      </g>
      <circle cx="79" cy="106" r="1.6" fill="#1E3240" />
      <circle cx="89" cy="106" r="1.6" fill="#1E3240" />

      <!-- 油菜花田 -->
      <path d="M120 176C150 166 190 166 220 176H120Z" fill="#EADFB8" fill-opacity="0.75" stroke="#4A6B5D" stroke-width="1" />
      <g fill="#D9C88C">
        <circle cx="140" cy="172" r="2" /><circle cx="156" cy="169" r="2" /><circle cx="172" cy="168" r="2" />
        <circle cx="188" cy="169" r="2" /><circle cx="204" cy="172" r="2" /><circle cx="164" cy="174" r="1.6" /><circle cx="196" cy="174" r="1.6" />
      </g>

      <path d="M20 176H380" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M28 194C68 186 108 202 148 194C188 186 228 202 268 194C308 186 348 202 380 194" stroke="#587283" stroke-width="1.2" stroke-linecap="round" />
      <path d="M80 212C120 206 160 218 200 212C240 206 280 218 320 212" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.65" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="344" cy="54" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="344" y="52" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">CJU</text>
        <text x="344" y="62" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">JEJU</text>
      </g>
    </svg>

    <!-- ==================== 北海道：雪山、小樽運河倉庫、煤氣燈與雪花 ==================== -->
    <svg
      v-else-if="cityId === 'hokkaido'"
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="150" fill="#DCE6EC" fill-opacity="0.7" />

      <!-- 雪山 -->
      <path d="M40 150L108 82L176 150H40Z" fill="#E6EEF3" stroke="#7B91A1" stroke-width="1.1" stroke-linejoin="round" />
      <path d="M120 150L200 66L280 150H120Z" fill="#D7E1E8" stroke="#4A6B5D" stroke-width="1.2" stroke-linejoin="round" />
      <path d="M182 85L200 66L218 85L210 81L202 89L194 81L182 85Z" fill="#FFFFFF" stroke="#4A6B5D" stroke-width="1" stroke-linejoin="round" />
      <path d="M95 95L108 82L121 95L114 92L108 98L102 92L95 95Z" fill="#FFFFFF" stroke="#7B91A1" stroke-width="1" stroke-linejoin="round" />

      <!-- 小樽運河石造倉庫 -->
      <g stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round">
        <path d="M262 124L298 104L334 124H262Z" fill="#DCE6EC" />
        <rect x="268" y="124" width="60" height="52" fill="#FFFFFF" />
        <path d="M334 132L360 118L386 132V176H334V132Z" fill="#E6EEF3" />
      </g>
      <path d="M280 138H292V150H280ZM304 138H316V150H304ZM350 142H368V154H350Z" stroke="#7B91A1" stroke-width="1" />

      <!-- 煤氣燈 -->
      <g stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M232 176V122" />
        <path d="M224 122H240L236 110H228L224 122Z" fill="#FFFFFF" />
      </g>

      <!-- 運河水面 -->
      <path d="M20 176H380" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M40 196C80 190 120 202 160 196C200 190 240 202 280 196C320 190 350 200 376 196" stroke="#587283" stroke-width="1.1" stroke-linecap="round" />

      <!-- 雪花 -->
      <g stroke="#7B91A1" stroke-width="1" stroke-linecap="round" opacity="0.8">
        <path d="M60 46V58M54 52H66M56 48L64 56M64 48L56 56" />
        <path d="M150 34V42M146 38H154" />
        <path d="M246 48V58M241 53H251M243 50L249 56M249 50L243 56" />
        <path d="M322 70V78M318 74H326" />
      </g>

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="352" cy="46" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="352" y="44" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">CTS</text>
        <text x="352" y="54" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">HOKKAIDO</text>
      </g>
    </svg>

    <!-- ==================== 四國：道後溫泉湯屋、栗林拱橋、瀨戶內海與微煙 ==================== -->
    <svg
      v-else
      viewBox="0 0 400 240"
      class="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="240" fill="#F4F7F9" />
      <rect width="400" height="146" fill="#DCE6EC" fill-opacity="0.52" />

      <!-- 瀨戶內海小島遠影 -->
      <path d="M22 152C64 128 118 130 156 152H22Z" fill="#D7E1E8" stroke="#7B91A1" stroke-width="1.1" />

      <!-- 道後溫泉本館湯屋屋頂剪影 -->
      <g stroke="#1E3240" stroke-width="1.3" stroke-linejoin="round">
        <path d="M244 76L266 64L288 76H244Z" fill="#FFFFFF" />
        <rect x="252" y="76" width="28" height="18" fill="#DCE6EC" fill-opacity="0.65" />
        <path d="M214 108L266 94L318 108H214Z" fill="#DCE6EC" />
        <rect x="224" y="108" width="84" height="68" fill="#FFFFFF" />
        <path d="M244 176V146H288V176" fill="#E6EEF3" />
        <path d="M236 126H296" stroke="#7B91A1" stroke-width="1" />
      </g>

      <!-- 溫泉暖霧微煙 -->
      <path d="M180 124C174 114 186 106 180 96M194 118C188 108 200 100 194 90" stroke="#7B91A1" stroke-width="1.1" stroke-linecap="round" opacity="0.75" />

      <!-- 栗林公園偃月橋 -->
      <path d="M54 176C78 152 132 152 156 176" stroke="#1E3240" stroke-width="1.4" stroke-linecap="round" />
      <path d="M62 176C84 158 126 158 148 176" stroke="#7B91A1" stroke-width="1" stroke-linecap="round" />

      <path d="M20 176H380" stroke="#1E3240" stroke-width="1.3" stroke-linecap="round" />
      <path d="M46 196C80 190 114 202 148 196C182 190 216 202 250 196" stroke="#587283" stroke-width="1.1" stroke-linecap="round" />

      <g v-if="variant !== 'mini'" opacity="0.72">
        <circle cx="68" cy="54" r="20" stroke="#7B91A1" stroke-width="1" stroke-dasharray="2 2" />
        <text x="68" y="52" text-anchor="middle" fill="#4A6B5D" font-size="7" letter-spacing="1.5" font-family="Google Sans Flex, sans-serif">TAK</text>
        <text x="68" y="62" text-anchor="middle" fill="#7B91A1" font-size="6" font-family="Google Sans Flex, sans-serif">SHIKOKU</text>
      </g>
    </svg>
  </div>
</template>
