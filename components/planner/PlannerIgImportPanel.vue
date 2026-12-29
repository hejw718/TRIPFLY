<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import type { CityId } from "~/types/travel";

export interface IgImportCandidate {
  name: string;
  note?: string;
  sourceUrl?: string;
  lat?: number;
  lng?: number;
  located: boolean;
  displayAddress?: string;
  selected: boolean;
}

const props = defineProps<{
  cityId: CityId;
  customDestination?: string;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: "import-candidates", items: IgImportCandidate[], onImported: () => void): void;
}>();

const showPanel = ref(false);
const rawText = ref("");
const loading = ref(false);
const message = ref("");
const candidates = ref<IgImportCandidate[]>([]);

async function parseText() {
  if (props.readonly || !rawText.value.trim()) return;
  loading.value = true;
  message.value = "";
  candidates.value = [];
  try {
    const res = await $fetch<{
      items?: Array<Omit<IgImportCandidate, "selected">>;
      igFetchBlocked?: boolean;
    }>("/api/parse-ig", {
      method: "POST",
      body: {
        text: rawText.value,
        cityId: props.cityId,
        customCity: props.customDestination?.trim() || "",
      },
    });
    const list = (res?.items || []).map((item) => ({ ...item, selected: true }));
    candidates.value = list;
    if (list.length === 0) {
      message.value = res?.igFetchBlocked
        ? "這篇 IG 連結因權限限制無法直接讀取內文，請直接複製該篇貼文文字或店名清單貼上再解析。"
        : "沒有解析出地點名稱，請每行貼一個店名（例如：1. 濟州家 西面店）再試一次。";
    }
  } catch {
    message.value = "解析連線逾時，請稍後再試一次。";
  } finally {
    loading.value = false;
  }
}

function submitSelected() {
  if (props.readonly) return;
  const chosen = candidates.value.filter((c) => c.selected && c.name.trim());
  if (chosen.length === 0) return;
  // 真的加入後才清空收起；遠站確認按「先不要」時保留清單，方便取消勾選再送
  emit("import-candidates", chosen, () => {
    rawText.value = "";
    candidates.value = [];
    message.value = "";
    showPanel.value = false;
  });
}
</script>

<template>
  <div class="text-desc rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] p-3.5 space-y-2.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-label font-bold text-[#3D2C24]">
        從 IG 貼文／店名清單一次加到今天
      </span>
      <button
        type="button"
        data-testid="ig-import-toggle"
        class="text-mini font-semibold text-[#4A6B5D] hover:text-[#3D2C24] underline underline-offset-4"
        @click="showPanel = !showPanel"
      >
        {{ showPanel ? "收合" : "展開貼上" }} <ChevronIcon :open="showPanel" />
      </button>
    </div>

    <div v-if="showPanel" class="space-y-2.5">
      <textarea
        v-model="rawText"
        rows="4"
        aria-label="貼上 IG 貼文連結或複製的攻略文字"
        placeholder="直接貼上 IG 貼文／Reels 連結，或複製貼文裡的多行店名清單，例如：&#10;1. 濟州家 西面店（鮑魚粥）&#10;2. 松亭三代豬肉湯飯&#10;3. 朝鮮的韓牛 本店"
        class="text-body input w-full resize-y"
      />
      <button
        type="button"
        :disabled="loading || !rawText.trim()"
        class="btn-h-md btn-h-rect w-full bg-[#233034] hover:bg-[#314A5C] text-white font-medium transition-colors disabled:opacity-40"
        @click="parseText"
      >
        {{ loading ? "正在解析並比對座標…" : "解析成口袋站點" }}
      </button>
      <p v-if="message" class="text-desc text-[#9A3E20]">
        {{ message }}
      </p>

      <div v-if="candidates.length > 0" class="space-y-2 pt-1 border-t border-[#EDE6DA]">
        <ul class="space-y-1.5 max-h-52 overflow-y-auto pr-1">
          <li
            v-for="(cand, cIdx) in candidates"
            :key="`ig-cand-${cIdx}`"
            class="flex items-start gap-2 bg-white border border-[#EDE6DA] p-2"
          >
            <input
              v-model="cand.selected"
              type="checkbox"
              class="mt-1 accent-[#4A6B5D]"
            />
            <div class="flex-1 min-w-0 space-y-0.5">
              <input
                v-model="cand.name"
                type="text"
                class="text-body w-full font-medium text-[#3D2C24] bg-transparent border-b border-transparent focus:border-[#4A6B5D] focus:outline-none"
              />
              <p v-if="cand.note" class="text-desc text-[#736862] min-w-0 break-words">
                {{ cand.note }}
              </p>
              <p
                class="text-desc"
                :class="cand.located ? 'text-[#4A6B5D]' : 'text-[#A89C90]'"
              >
                {{ cand.located ? "已取得座標" : "加入後可補 Google Maps 連結" }}
              </p>
            </div>
          </li>
        </ul>
        <button
          type="button"
          :disabled="!candidates.some((c) => c.selected)"
          class="btn-h-md btn-h-rect w-full bg-[#4A6B5D] hover:bg-[#3A574B] text-white font-medium transition-colors disabled:opacity-40"
          @click="submitSelected"
        >
          加入本日行程（{{ candidates.filter((c) => c.selected).length }} 站）
        </button>
      </div>
    </div>
  </div>
</template>
