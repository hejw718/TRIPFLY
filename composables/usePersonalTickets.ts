import { ref, type Ref } from "vue";
import type { PlannerState } from "~/types/travel";
import {
  fetchAccountTickets,
  loadPersonalTickets,
  mergePersonalTickets,
  pushAccountTickets,
  savePersonalTickets,
  type PersonalTicket,
} from "~/utils/personalTickets";

export interface PersonalTicketsIo {
  load: (tripKey: string) => Record<string, PersonalTicket>;
  save: (tripKey: string, tickets: Record<string, PersonalTicket>) => void;
  fetchAccount: (tripKey: string) => Promise<Record<string, PersonalTicket> | null>;
  pushAccount: (tripKey: string, tickets: Record<string, PersonalTicket>) => unknown;
}

const defaultIo: PersonalTicketsIo = {
  load: loadPersonalTickets,
  save: savePersonalTickets,
  fetchAccount: fetchAccountTickets,
  pushAccount: pushAccountTickets,
};

// 購買來源與憑證連結是個人資訊，只存這台裝置（與登入帳號），不進雲端行程，
// 同行的人在自己手機貼自己的，手冊傳出去不會帶到作者的票。
// 呼叫端負責在 onMounted／行程 id 變動時呼叫 init()。
export function usePersonalTickets(options: {
  state: Ref<PlannerState>;
  tripKey: () => string;
  io?: Partial<PersonalTicketsIo>;
}) {
  const { state, tripKey } = options;
  const io: PersonalTicketsIo = { ...defaultIo, ...options.io };
  const personalTickets = ref<Record<string, PersonalTicket>>({});

  function init() {
    const loaded = io.load(tripKey());
    // 舊版存在行程裡的連結先搬到本機，之後雲端存檔會清掉行程內那份
    let migrated = false;
    for (const [passId, link] of Object.entries(state.value.ownedPassLinks || {})) {
      if (link && !loaded[passId]?.link) {
        loaded[passId] = { ...loaded[passId], link };
        migrated = true;
      }
    }
    for (const [passId, source] of Object.entries(state.value.ownedPassSources || {})) {
      if (source && !loaded[passId]?.source) {
        loaded[passId] = { ...loaded[passId], source };
        migrated = true;
      }
    }
    personalTickets.value = loaded;
    if (migrated) io.save(tripKey(), loaded);
    // 登入帳號有存的話合併進來（換裝置／無痕登入也還在），再把合併結果同步回去
    return io.fetchAccount(tripKey()).then((account) => {
      if (!account) return;
      const merged = mergePersonalTickets(personalTickets.value, account);
      personalTickets.value = merged;
      io.save(tripKey(), merged);
      io.pushAccount(tripKey(), merged);
    });
  }

  function persist() {
    io.save(tripKey(), personalTickets.value);
    io.pushAccount(tripKey(), personalTickets.value);
  }

  function getOwnedPassLink(passId: string): string {
    return personalTickets.value[passId]?.link || "";
  }

  function updateOwnedPassLink(passId: string, url: string) {
    personalTickets.value = {
      ...personalTickets.value,
      [passId]: { ...personalTickets.value[passId], link: url },
    };
    persist();
  }

  function getOwnedPassSource(passId: string): string {
    return personalTickets.value[passId]?.source || "";
  }

  function updateOwnedPassSource(passId: string, source: string) {
    personalTickets.value = {
      ...personalTickets.value,
      [passId]: { ...personalTickets.value[passId], source },
    };
    persist();
  }

  return {
    personalTickets,
    initPersonalTickets: init,
    getOwnedPassLink,
    updateOwnedPassLink,
    getOwnedPassSource,
    updateOwnedPassSource,
  };
}
