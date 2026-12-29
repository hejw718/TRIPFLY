<script setup lang="ts">
// 5 款主打風格行程圖卡（匯出用，固定 390px 設計寬）：
//   editorial-line 極簡細線（炭棕細線＋淡彩＋無陰影大留白）
//   kawaii-craft   Q版文創（粗圓線條＋航空明信片）
//   papercut       立體剪紙（活頁孔洞＋微斜色紙標籤疊壓）
//   boarding-pass  登機票根（雙段式登機證＋撕票線＋條碼）
//   cinema         電影劇照（滿版貼頂寬銀幕劇照＋深色場記表）
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'
import type { Trinket } from '~/utils/tripTrinkets'
import { themeIllustrationUrl } from '~/utils/themeIllustration'

export type StyleCardTheme =
  | 'editorial-line' | 'kawaii-craft' | 'papercut' | 'boarding-pass' | 'cinema'

const props = defineProps<{
  theme: StyleCardTheme
  cityLabel: string
  title: string
  scopeLabel: string
  dateRangeLabel: string
  subLabel: string
  days: TripExportDay[]
  dense: number
  trinkets?: Trinket[]
  flightHint: (day: TripExportDay) => string
  segmentText: (stop: TripExportStop) => string
}>()

const nameSize = computed(() => (props.dense === 2 ? 'text-[13px]' : props.dense === 1 ? 'text-[14px]' : 'text-[15px]'))
const rowPad = computed(() => (props.dense === 2 ? 'py-1.5' : props.dense === 1 ? 'py-2' : 'py-2.5'))
const heroIllustration = computed(() => themeIllustrationUrl(props.theme, `${props.cityLabel} ${props.title}`))
</script>

<template>
  <!-- ================= 極簡細線（日系手繪炭棕細線＋淡彩＋無陰影大留白） ================= -->
  <div v-if="theme === 'editorial-line'" class="style-card bg-[#FAF8F3] p-6 text-[#3D2C24]" data-style-card="editorial-line">
    <header class="flex items-start justify-between gap-3 border-b border-[#3D2C24]/20 pb-4">
      <div class="min-w-0 space-y-1">
        <p class="text-[11px] font-medium tracking-[0.16em] text-[#4A6B5D]">
          {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="font-editorial text-[22px] font-bold leading-snug break-words">{{ title }}</h2>
        <p class="text-[11px] text-[#736862]">{{ subLabel }}</p>
      </div>
      <p class="st-vertical font-editorial shrink-0 border-l border-[#3D2C24]/20 pl-2 text-[11px] text-[#736862]">{{ cityLabel }}紀行</p>
    </header>

    <div class="my-3 overflow-hidden">
      <img v-if="heroIllustration" :src="heroIllustration" alt="" aria-hidden="true" class="h-40 w-full object-contain mix-blend-multiply" />
    </div>

    <section v-for="day in days" :key="`ed-day-${day.dayNumber}`" class="mt-4 border-t border-[#3D2C24]/15 pt-3">
      <h3 class="flex items-baseline justify-between gap-2">
        <span class="font-editorial text-[14px] font-bold">第 {{ day.dayNumber }} 日<template v-if="day.dateLabel">・{{ day.dateLabel }}</template></span>
        <span class="font-mono-num text-[10px] text-[#736862]">{{ day.exportStops.length }} 站</span>
      </h3>
      <p v-if="flightHint(day)" class="mt-1.5 text-[11px] text-[#4A6B5D]">✈ {{ flightHint(day) }}</p>
      <ol v-if="day.exportStops.length" class="mt-1.5 divide-y divide-[#3D2C24]/12">
        <li v-for="(stop, idx) in day.exportStops" :key="`ed-${day.dayNumber}-${idx}`" class="grid grid-cols-[64px_1fr] gap-2.5" :class="rowPad">
          <div class="leading-none">
            <p class="font-editorial text-[17px] font-bold text-[#3D2C24]">{{ stop.time.arrivalTime }}</p>
            <p v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime" class="mt-1 font-mono-num text-[10px] text-[#736862]">– {{ stop.time.departTime }}</p>
          </div>
          <div class="min-w-0">
            <p class="font-bold leading-snug break-words" :class="nameSize">
              {{ stop.displayName }}
              <span v-if="stop.badge" class="ml-1 inline-block rounded-full bg-[#DCEFE0] px-1.5 py-0.5 text-[10px] font-medium text-[#4A6B5D]">{{ stop.badge }}</span>
            </p>
            <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#736862] break-words">{{ stop.note }}</p>
            <p v-if="stop.segmentToNext" class="mt-1 text-[10px] text-[#736862]">↓ {{ segmentText(stop) }}</p>
          </div>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="mt-2 rounded-lg bg-[#F2EFE9] px-3 py-1.5 text-[11px] break-words">
        <span class="text-[#736862]">今晚住這裡：</span><span class="font-medium">{{ day.nightHotel.place.name }}</span>
      </p>
    </section>

    <footer class="mt-5 flex items-center justify-between border-t border-[#3D2C24]/15 pt-3 text-[10px] text-[#736862]">
      <span class="font-editorial font-bold text-[#3D2C24]">直直走 SmoothWay</span><span>時間為估算參考</span>
    </footer>
  </div>

  <!-- ================= Q版文創（粗圓線條＋航空明信片雙欄背面感） ================= -->
  <div v-else-if="theme === 'kawaii-craft'" class="style-card bg-[#FFFDF7] text-[#3D2C24]" data-style-card="kawaii-craft">
    <div class="kw-airmail" aria-hidden="true" />
    <div class="p-4 space-y-3.5">
      <div class="overflow-hidden rounded-2xl border-2 border-[#3D2C24] bg-[#FFFDF7] p-1.5 shadow-[3px_3px_0_#3D2C24]">
        <img v-if="heroIllustration" :src="heroIllustration" alt="" aria-hidden="true" class="block h-44 w-full object-contain" />
      </div>

      <header class="grid grid-cols-12 items-start gap-2.5 border-b border-dashed border-[#3D2C24]/25 pb-3">
        <div class="col-span-8 min-w-0 space-y-1">
          <span class="inline-block rounded-full border-[1.5px] border-[#3D2C24] bg-[#D7F3F8] px-2 py-0.5 text-[10px] font-extrabold text-[#0E6D80]">{{ cityLabel }}・{{ scopeLabel }}</span>
          <h2 class="text-[18px] font-black leading-snug break-words">{{ title }}</h2>
          <p class="text-[11px] text-[#736862]">{{ subLabel }}</p>
        </div>
        <div class="col-span-4 flex justify-end">
          <div class="kw-stamp rotate-2 px-2 py-1.5 text-center">
            <p class="font-mono-num text-[9px] font-black leading-none">{{ cityLabel }}</p>
            <p class="mt-1 font-mono-num text-[11px] font-black text-[#F27457]">{{ dateRangeLabel || scopeLabel }}</p>
          </div>
        </div>
      </header>

      <section v-for="day in days" :key="`kw-day-${day.dayNumber}`" class="space-y-1.5">
        <h3 class="flex items-center justify-between text-[12px] font-black">
          <span class="text-[#0E8FA8]">第 {{ day.dayNumber }} 天<template v-if="day.dateLabel">・{{ day.dateLabel }}</template></span>
          <span class="font-mono-num text-[10px] text-[#736862]">{{ day.exportStops.length }} 站</span>
        </h3>
        <p v-if="flightHint(day)" class="text-[11px] font-bold text-[#0E6D80]">✈ {{ flightHint(day) }}</p>
        <ol v-if="day.exportStops.length" class="divide-y divide-[#3D2C24]/18 border-y border-[#3D2C24]/25">
          <li v-for="(stop, idx) in day.exportStops" :key="`kw-${day.dayNumber}-${idx}`" class="flex items-start gap-2.5" :class="rowPad">
            <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-mono-num font-black text-white" :class="idx % 2 === 0 ? 'bg-[#0E8FA8]' : 'bg-[#F27457]'">{{ idx + 1 }}</span>
            <div class="min-w-0 flex-1">
              <p class="font-black leading-snug break-words" :class="nameSize">
                <span class="font-mono-num mr-1.5 text-[11px] text-[#0E6D80]">{{ stop.time.arrivalTime }}<template v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime">–{{ stop.time.departTime }}</template></span>{{ stop.displayName }}
              </p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] text-[#736862] break-words">{{ stop.note }}</p>
              <p v-if="stop.segmentToNext" class="mt-0.5 text-[10px] text-[#736862]">↓ {{ segmentText(stop) }}</p>
            </div>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="rounded-xl bg-[#F6F1E7] px-3 py-1.5 text-[11px] break-words">
          <span class="font-bold text-[#736862]">今晚住這裡：</span><span class="font-extrabold">{{ day.nightHotel.place.name }}</span>
        </p>
      </section>

      <footer class="flex items-center justify-between pt-1 text-[10px] font-bold text-[#736862]">
        <span class="text-[#3D2C24]">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>
    <div class="kw-airmail" aria-hidden="true" />
  </div>

  <!-- ================= 立體剪紙（活頁孔洞＋微斜色紙標籤疊壓） ================= -->
  <div v-else-if="theme === 'papercut'" class="style-card bg-[#F3EFE6] text-[#2F3530]" data-style-card="papercut">
    <div class="pc-holes" aria-hidden="true">
      <span v-for="n in 8" :key="`ph-${n}`" class="pc-hole" />
    </div>
    <div class="p-4 pt-2 space-y-3.5">
      <div class="relative pb-9">
        <span class="absolute -top-1 left-12 z-10 h-4 w-16 -rotate-6 bg-[#E6C88B]/85 shadow-sm" aria-hidden="true" />
        <div class="rounded-xl bg-white p-1.5 shadow-md -rotate-[0.6deg]">
          <img v-if="heroIllustration" :src="heroIllustration" alt="" aria-hidden="true" class="h-44 w-full rounded-lg object-cover" />
        </div>
        <div class="absolute bottom-0 right-1 z-10 w-[86%] rotate-[0.6deg] rounded-xl bg-[#2E5244] px-3.5 py-2.5 text-[#FAF8F3] shadow-lg">
          <p class="font-mono-num text-[10px] text-[#E6C88B]">{{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template></p>
          <h2 class="mt-0.5 text-[15px] font-extrabold leading-snug break-words">{{ title }}</h2>
        </div>
      </div>

      <section v-for="day in days" :key="`pc-day-${day.dayNumber}`" class="space-y-2">
        <h3 class="flex items-center justify-between text-[12px] font-extrabold text-[#2E5244]">
          <span>第 {{ day.dayNumber }} 天<template v-if="day.dateLabel">・{{ day.dateLabel }}</template></span>
          <span class="font-mono-num text-[10px] text-[#737A74]">{{ day.exportStops.length }} 站</span>
        </h3>
        <p v-if="flightHint(day)" class="text-[11px] font-bold text-[#B8503C]">✈ {{ flightHint(day) }}</p>
        <ol v-if="day.exportStops.length" class="space-y-1.5">
          <li v-for="(stop, idx) in day.exportStops" :key="`pc-${day.dayNumber}-${idx}`">
            <div class="rounded-xl px-3.5 shadow-sm" :class="[rowPad, idx % 2 === 0 ? 'bg-white -rotate-[0.4deg]' : 'bg-[#FBF4E4] rotate-[0.4deg]']">
              <p class="font-mono-num text-[11px] font-bold" :class="idx % 2 === 0 ? 'text-[#2E5244]' : 'text-[#B8503C]'">
                {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
                <span v-if="stop.badge" class="ml-1 rounded-full bg-[#DFE7E2] px-1.5 py-0.5 text-[10px] text-[#2E5244]">{{ stop.badge }}</span>
              </p>
              <p class="mt-0.5 font-extrabold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] text-[#737A74] break-words">{{ stop.note }}</p>
            </div>
            <p v-if="stop.segmentToNext" class="py-0.5 pl-3 text-[10px] text-[#737A74]">↓ {{ segmentText(stop) }}</p>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="rounded-xl bg-[#DFE7E2] px-3 py-1.5 text-[11px] break-words">
          <span class="font-bold text-[#2E5244]">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="flex items-center justify-between pt-1 text-[10px] text-[#737A74]">
        <span class="font-bold text-[#2F3530]">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>
  </div>

  <!-- ================= 登機票根（雙段式登機證＋半圓撕票虛線＋底部條碼） ================= -->
  <div v-else-if="theme === 'boarding-pass'" class="style-card bg-[#DDE4EC] p-4 text-[#142E4C]" data-style-card="boarding-pass">
    <div class="overflow-hidden rounded-2xl border border-[#142E4C]/15 bg-white shadow-md">
      <div class="flex items-center justify-between bg-[#142E4C] px-4 py-3 text-white">
        <span class="font-mono-num text-[11px] font-bold tracking-[0.16em]">SMOOTHWAY AIR</span>
        <span class="font-mono-num text-[11px] font-bold text-[#F59E0B]">{{ scopeLabel }}</span>
      </div>

      <div class="space-y-3 px-4 py-3.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <p class="font-mono-num text-[9px] text-[#64748B]">FROM</p>
            <p class="font-mono-num text-[22px] font-black leading-none">TPE</p>
          </div>
          <div class="flex flex-1 flex-col items-center px-2">
            <span class="text-sm text-[#E85D2A]">✈</span>
            <div class="my-1 w-full border-t border-dashed border-[#94A3B8]" />
            <span class="font-mono-num text-[10px] text-[#64748B]">{{ dateRangeLabel || scopeLabel }}</span>
          </div>
          <div class="text-right">
            <p class="font-mono-num text-[9px] text-[#64748B]">DESTINATION</p>
            <p class="text-[18px] font-black leading-none">{{ cityLabel }}</p>
          </div>
        </div>
        <h2 class="text-[16px] font-extrabold leading-snug break-words">{{ title }}</h2>
        <p class="text-[11px] text-[#64748B]">{{ subLabel }}</p>
      </div>

      <div class="bp-tear-line space-y-3 px-4 py-3.5">
        <section v-for="day in days" :key="`bp2-day-${day.dayNumber}`" class="space-y-1.5">
          <h3 class="flex items-center justify-between font-mono-num text-[11px] font-extrabold">
            <span class="rounded bg-[#142E4C] px-2 py-0.5 text-white">DAY {{ day.dayNumber }}<template v-if="day.dateLabel"> · {{ day.dateLabel }}</template></span>
            <span class="text-[#64748B]">{{ day.exportStops.length }} 站</span>
          </h3>
          <p v-if="flightHint(day)" class="text-[11px] font-semibold text-[#E85D2A]">✈ {{ flightHint(day) }}</p>
          <ol v-if="day.exportStops.length" class="divide-y divide-dashed divide-[#CBD5E1]">
            <li v-for="(stop, idx) in day.exportStops" :key="`bp2-${day.dayNumber}-${idx}`" class="flex items-start gap-2.5" :class="rowPad">
              <div class="w-11 shrink-0 pt-0.5 font-mono-num leading-tight">
                <p class="text-[11px] font-black" :class="idx % 2 ? 'text-[#E85D2A]' : 'text-[#142E4C]'">{{ stop.time.arrivalTime }}</p>
                <p v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime" class="mt-0.5 text-[10px] text-[#64748B]">–{{ stop.time.departTime }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <p class="font-extrabold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
                <p v-if="stop.note" class="mt-0.5 text-[11px] text-[#64748B] break-words">{{ stop.note }}</p>
                <p v-if="stop.segmentToNext" class="mt-0.5 text-[10px] text-[#64748B]">↓ {{ segmentText(stop) }}</p>
              </div>
            </li>
          </ol>
          <p v-if="day.nightHotel" class="rounded-lg bg-[#F8FAFC] px-3 py-1.5 text-[11px] break-words">
            <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
          </p>
        </section>

        <div class="pt-2 space-y-1">
          <svg viewBox="0 0 180 24" class="h-6 w-full" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="0" width="4" height="24" fill="#142E4C" /><rect x="7" y="0" width="2" height="24" fill="#142E4C" /><rect x="13" y="0" width="6" height="24" fill="#142E4C" />
            <rect x="23" y="0" width="2" height="24" fill="#142E4C" /><rect x="28" y="0" width="4" height="24" fill="#142E4C" /><rect x="36" y="0" width="6" height="24" fill="#142E4C" />
            <rect x="46" y="0" width="2" height="24" fill="#142E4C" /><rect x="52" y="0" width="4" height="24" fill="#142E4C" /><rect x="60" y="0" width="2" height="24" fill="#142E4C" />
            <rect x="66" y="0" width="6" height="24" fill="#142E4C" /><rect x="76" y="0" width="4" height="24" fill="#142E4C" /><rect x="84" y="0" width="2" height="24" fill="#142E4C" />
            <rect x="90" y="0" width="5" height="24" fill="#142E4C" /><rect x="99" y="0" width="2" height="24" fill="#142E4C" /><rect x="105" y="0" width="6" height="24" fill="#142E4C" />
            <rect x="115" y="0" width="3" height="24" fill="#142E4C" /><rect x="122" y="0" width="2" height="24" fill="#142E4C" /><rect x="128" y="0" width="5" height="24" fill="#142E4C" />
            <rect x="137" y="0" width="4" height="24" fill="#142E4C" /><rect x="145" y="0" width="2" height="24" fill="#142E4C" /><rect x="151" y="0" width="6" height="24" fill="#142E4C" />
            <rect x="161" y="0" width="3" height="24" fill="#142E4C" /><rect x="168" y="0" width="2" height="24" fill="#142E4C" /><rect x="174" y="0" width="6" height="24" fill="#142E4C" />
          </svg>
          <div class="flex items-center justify-between font-mono-num text-[10px] text-[#64748B]">
            <span>直直走 SmoothWay</span><span>時間為估算參考</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ================= 電影劇照（滿版貼頂寬銀幕劇照＋白色字幕＋深色場記表） ================= -->
  <div v-else class="style-card bg-[#111113] text-[#F5F2EB]" data-style-card="cinema">
    <div class="relative">
      <img v-if="heroIllustration" :src="heroIllustration" alt="" aria-hidden="true" class="block h-56 w-full object-cover" />
      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#111113] via-black/60 to-transparent px-4 pb-3 pt-14">
        <p class="font-mono-num text-[10px] tracking-[0.18em] text-[#E59A4B]">{{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template></p>
        <h2 class="font-editorial mt-0.5 text-[20px] font-bold leading-snug text-white break-words">{{ title }}</h2>
        <p class="mt-0.5 text-[11px] text-white/75">{{ subLabel }}</p>
      </div>
    </div>

    <div class="space-y-4 px-4 pb-5 pt-2">
      <section v-for="day in days" :key="`cn-day-${day.dayNumber}`" class="space-y-1.5">
        <h3 class="flex items-center justify-between font-mono-num text-[11px] font-bold text-[#E59A4B]">
          <span>SCENE 0{{ day.dayNumber }}<template v-if="day.dateLabel"> · {{ day.dateLabel }}</template></span>
          <span class="text-[#8A847C]">{{ day.exportStops.length }} 站</span>
        </h3>
        <p v-if="flightHint(day)" class="text-[11px] text-[#E59A4B]">✈ {{ flightHint(day) }}</p>
        <ol v-if="day.exportStops.length" class="divide-y divide-white/10 border-y border-white/15">
          <li v-for="(stop, idx) in day.exportStops" :key="`cn-${day.dayNumber}-${idx}`" class="flex items-start gap-3" :class="rowPad">
            <div class="w-11 shrink-0 pt-0.5 font-mono-num leading-tight">
              <p class="text-[11px] text-[#E59A4B]">{{ stop.time.arrivalTime }}</p>
              <p v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime" class="mt-0.5 text-[10px] text-[#8A847C]">–{{ stop.time.departTime }}</p>
            </div>
            <div class="min-w-0 flex-1">
              <p class="font-editorial font-bold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] text-[#A19B92] break-words">{{ stop.note }}</p>
              <p v-if="stop.segmentToNext" class="mt-0.5 text-[10px] text-[#8A847C]">↓ {{ segmentText(stop) }}</p>
            </div>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="rounded-lg bg-[#1D1C20] px-3 py-1.5 text-[11px] text-[#A19B92] break-words">
          <span class="font-bold text-[#E59A4B]">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="flex items-center justify-between pt-1 font-mono-num text-[10px] text-[#8A847C]">
        <span>直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/* 5 款主打版型專屬樣式 */
.font-editorial {
  font-family: "Noto Serif TC", "Songti TC", "PMingLiU", Georgia, serif;
}
.st-vertical {
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: 0.2em;
}
.kw-airmail {
  height: 7px;
  background: repeating-linear-gradient(
    -45deg,
    #0e8fa8 0 12px,
    #fffdf7 12px 20px,
    #f27457 20px 32px,
    #fffdf7 32px 40px
  );
}
.kw-stamp {
  border: 2px dashed #3d2c24;
  background: #f5e6c4;
  box-shadow: 2px 2px 0 #3d2c24;
}
.pc-holes {
  display: flex;
  justify-content: space-between;
  padding: 10px 18px 4px;
}
.pc-hole {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: #d8d1c4;
  box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.22);
}
.bp-tear-line {
  position: relative;
  border-top: 2px dashed #cbd5e1;
}
.bp-tear-line::before,
.bp-tear-line::after {
  content: "";
  position: absolute;
  top: -10px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #dde4ec;
}
.bp-tear-line::before { left: -9px; }
.bp-tear-line::after { right: -9px; }
</style>
