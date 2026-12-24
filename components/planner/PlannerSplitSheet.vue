<script setup lang="ts">
// 規劃器裡的分帳面板：行程掛一本分帳本（共編的人都看得到），嵌同一個 SplitBillPanel。
// 帳本本身是獨立的，也能在 /split/[id] 單獨打開。
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import SplitBillPanel from "~/components/split/SplitBillPanel.vue";
import SplitShareButton from "~/components/split/SplitShareButton.vue";
import { savedWishNickname } from "~/composables/useTripWishes";
import { useMySplitBooks } from "~/composables/useMySplitBooks";
import { tripReadHeaders } from "~/utils/privateNotes";
import { parseMemberNames, type SplitBook } from "~/utils/splitBill";
import { SPLIT_KEY_STORAGE_PREFIX, splitShareUrl } from "~/utils/splitLinks";

const props = defineProps<{
  open: boolean;
  tripId: string | null | undefined;
  tripEditKey: string | null | undefined;
  /** 雲端行程還沒建就先建（共編金鑰才拿得到） */
  ensureCloud: () => Promise<unknown>;
  /** 開新帳本的預設值：行程名稱、當地幣別與匯率 */
  defaults: { title: string; localCode?: string; localLabel?: string; rateToTwd?: number };
}>();
const emit = defineEmits<{ close: [] }>();

type Link = { id: string; editKey: string };
const link = ref<Link | null>(null);
const loading = ref(false);
const error = ref("");

// 開帳本前先帶入成員：自己（許願池暱稱或帳號暱稱）＋許願池留過名字的旅伴，可以再改
const { nickname: accountNickname } = useAuth();
const mine = useMySplitBooks();
const names = ref("");
const suggested = ref(0);
const myName = () => parseMemberNames(savedWishNickname() || accountNickname.value || "")[0] || "";
const memberList = computed(() => parseMemberNames(names.value));

const messageOf = (e: unknown) =>
  (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "連不上伺服器，稍後再試一次。";
const url = () => `/api/trips/${encodeURIComponent(props.tripId || "")}/split`;

function remember(l: Link) {
  try { localStorage.setItem(SPLIT_KEY_STORAGE_PREFIX + l.id, l.editKey); } catch { /* 無痕模式 */ }
}

async function load() {
  error.value = "";
  loading.value = true;
  try {
    await props.ensureCloud();
    if (!props.tripId || !props.tripEditKey) {
      error.value = "行程還沒存到雲端，存好才能跟旅伴一起分帳。";
      return;
    }
    const res = await $fetch<{ link: Link | null; suggestedMembers?: string[] }>(url(), { headers: tripReadHeaders(props.tripEditKey) });
    link.value = res.link;
    if (res.link) remember(res.link);
    else if (!names.value) {
      const list = parseMemberNames([myName(), ...(res.suggestedMembers || [])].join(" "));
      suggested.value = list.filter((n) => n !== myName()).length;
      names.value = list.join(" ");
    }
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    loading.value = false;
  }
}

async function createBook() {
  loading.value = true;
  error.value = "";
  try {
    const res = await $fetch<{ link: Link; book?: SplitBook }>(url(), {
      method: "POST",
      body: { ...props.defaults, members: memberList.value },
      headers: tripReadHeaders(props.tripEditKey),
    });
    // 名單裡有自己就直接認領，總覽卡馬上告訴你要給／收多少
    const meMember = myName() && res.book?.members.find((m) => m.name === myName());
    if (meMember) mine.setLocalMe(res.link.id, meMember.id);
    remember(res.link);
    link.value = res.link;
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.open, (open) => { if (open && !link.value) void load(); }, { immediate: true });

const shareUrl = computed(() => (link.value && import.meta.client ? splitShareUrl(window.location.origin, link.value.id, link.value.editKey) : ""));
</script>

<template>
<BottomSheet :open="open" label="分帳" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="split-sheet">
    <p v-if="loading && !link" class="text-body text-[#566C7C]">準備分帳本…</p>
    <p v-if="error" class="text-desc rounded-xl border border-[#C97355]/40 bg-[#FDF6F3] px-3 py-2 text-[#9A3E20]" role="alert">{{ error }}</p>

    <div v-if="!link && !loading && !error" class="space-y-3">
      <h3 class="text-card font-bold text-[#1E3240]">分帳</h3>
      <p class="text-body text-[#566C7C]">開一本這趟的分帳本，旅伴用共編連結打開就能一起記帳，自動算出誰該給誰多少。</p>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">一起分帳的人<span class="font-normal text-[#566C7C]">（之後也能加）</span></span>
        <input v-model="names" type="text" class="text-body input w-full" placeholder="名字用空白或逗號分開，例如：小明 阿花" data-testid="split-trip-names" />
        <span class="text-desc block text-[#566C7C]">
          <template v-if="memberList.length">{{ memberList.length }} 人：{{ memberList.join("、") }}</template>
          <template v-if="suggested">{{ memberList.length ? "・" : "" }}從許願池帶入，可以再改</template>
        </span>
      </label>
      <button type="button" class="btn btn-brand btn-pill btn-sm btn-h-sm font-medium" data-testid="split-create-for-trip" @click="createBook">開始分帳</button>
    </div>

    <template v-if="link">
      <SplitBillPanel :book-id="link.id" :edit-key="link.editKey" />
      <div class="flex flex-wrap items-center gap-2 border-t border-[#E6EEF3] pt-3">
        <SplitShareButton :url="shareUrl" />
        <a :href="shareUrl" target="_blank" rel="noopener" class="text-desc text-[#566C7C] underline-offset-2 hover:text-[#1E3240] hover:underline">在新分頁打開</a>
      </div>
    </template>
  </div>
</BottomSheet>
</template>
