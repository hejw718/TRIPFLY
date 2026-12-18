<script setup lang="ts">
// 代辦清單：出發前要辦的事。跟私人備註放在同一份 privateNotes，
// 雲端另存、只給擁有者與共編者；公開頁、手冊連結、分享網址都拿不到。
import { computed, onBeforeUnmount, ref } from "vue";
import type { PlannerState, TripTodoItem } from "~/types/travel";
import { resolveDestinationCountry } from "~/utils/destination";
import { TODO_MAX_CHARS, TODO_MAX_ITEMS, addTodo, applyTodoTemplate, prepTodoTemplate } from "~/utils/privateNotes";

const props = defineProps<{ state: PlannerState }>();

const todos = computed<TripTodoItem[]>(() => props.state.privateNotes?.todos || []);
const doneCount = computed(() => todos.value.filter((t) => t.done).length);
const draft = ref("");
const message = ref<{ text: string; tone: "ok" | "warn"; undo?: boolean } | null>(null);
const lastRemoved = ref<{ item: TripTodoItem; index: number } | null>(null);
let messageTimer: ReturnType<typeof setTimeout> | undefined;

function flash(text: string, tone: "ok" | "warn", undo = false) {
  message.value = { text, tone, undo };
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    message.value = null;
    lastRemoved.value = null;
  }, undo ? 8000 : 4000);
}
onBeforeUnmount(() => clearTimeout(messageTimer));

function save(next: TripTodoItem[]) {
  const { todos: _old, ...rest } = props.state.privateNotes || {};
  props.state.privateNotes = { ...rest, ...(next.length ? { todos: next } : {}), updatedAt: new Date().toISOString() };
}

function add() {
  const r = addTodo(todos.value, draft.value);
  if (r.ok) {
    save(r.todos);
    draft.value = "";
    message.value = null;
    return;
  }
  if (r.reason === "duplicate") flash("清單裡已經有這一項了", "warn");
  else if (r.reason === "full") flash(`清單最多 ${TODO_MAX_ITEMS} 項，先刪掉做完的再加`, "warn");
}

function onEnter(e: KeyboardEvent) {
  // 中文輸入法選字按的 Enter 不算送出
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  add();
}

function toggle(id: string) {
  save(todos.value.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
}

function remove(id: string) {
  const index = todos.value.findIndex((t) => t.id === id);
  if (index < 0) return;
  const item = todos.value[index];
  save(todos.value.filter((t) => t.id !== id));
  lastRemoved.value = { item, index };
  flash(`已刪除「${item.text}」`, "ok", true);
}

function undoRemove() {
  const removed = lastRemoved.value;
  if (!removed) return;
  if (!todos.value.some((t) => t.id === removed.item.id)) {
    const next = [...todos.value];
    next.splice(Math.min(removed.index, next.length), 0, removed.item);
    save(next);
  }
  lastRemoved.value = null;
  message.value = null;
}

function applyTemplate() {
  const country = resolveDestinationCountry(props.state.cityId, props.state.customDestination);
  const { todos: next, added } = applyTodoTemplate(todos.value, prepTodoTemplate(country));
  if (added) {
    save(next);
    flash(`已加入 ${added} 項出發前準備`, "ok");
  } else if (todos.value.length >= TODO_MAX_ITEMS) {
    flash(`清單最多 ${TODO_MAX_ITEMS} 項，先刪掉做完的再加`, "warn");
  } else {
    flash("範本的項目都已經在清單裡了", "ok");
  }
}
</script>

<template>
  <div id="trip-todos" class="paper-panel p-5 sm:p-6 space-y-3" data-testid="trip-todos">
    <div class="flex items-baseline justify-between gap-2">
      <h3 class="text-card font-bold text-[#1E3240]">🔒 代辦清單</h3>
      <span v-if="todos.length" class="text-desc font-mono-num text-[#7B91A1]">完成 {{ doneCount }}／{{ todos.length }}</span>
    </div>
    <p class="text-desc text-[#5D7485]">出發前要辦的事。跟私人備註一樣，只有你和共編旅伴看得到。</p>

    <ul v-if="todos.length" class="divide-y divide-[#E6EEF3]">
      <li v-for="t in todos" :key="t.id" class="flex items-center gap-2 py-1.5">
        <label class="flex min-h-[40px] min-w-0 flex-1 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            class="h-5 w-5 shrink-0 accent-[#4A6B5D]"
            :checked="t.done"
            @change="toggle(t.id)"
          />
          <span
            class="text-body min-w-0 break-words"
            :class="t.done ? 'text-[#9AA9B5] line-through' : 'text-[#1E3240]'"
          >{{ t.text }}</span>
        </label>
        <button
          type="button"
          class="btn-icon-sm text-desc text-[#7B91A1] hover:bg-[#F4F7F9] hover:text-[#B84A27]"
          :aria-label="`刪除「${t.text}」`"
          @click="remove(t.id)"
        >
          ✕
        </button>
      </li>
    </ul>

    <div class="flex gap-2">
      <input
        v-model="draft"
        type="text"
        class="text-body input min-w-0 flex-1"
        :maxlength="TODO_MAX_CHARS"
        enterkeyhint="done"
        aria-label="新增代辦"
        placeholder="例如：換日圓、預約 USJ 快速通關"
        @keydown.enter="onEnter"
      />
      <button
        type="button"
        class="text-desc shrink-0 bg-[#1E3240] px-4 font-semibold text-white disabled:opacity-40 btn-h-md"
        :disabled="!draft.trim()"
        @click="add"
      >
        加入
      </button>
    </div>

    <button
      type="button"
      class="text-desc font-medium text-[#385347] underline decoration-[#C5D8CC] underline-offset-4 hover:text-[#1E3240]"
      @click="applyTemplate"
    >
      ＋ 套用出發前準備範本
    </button>

    <p
      v-if="message"
      role="status"
      aria-live="polite"
      class="text-desc flex flex-wrap items-center gap-x-3"
      :class="message.tone === 'warn' ? 'text-[#B84A27]' : 'text-[#385347]'"
    >
      <span>{{ message.text }}</span>
      <button
        v-if="message.undo && lastRemoved"
        type="button"
        class="font-semibold underline underline-offset-4"
        @click="undoRemove"
      >
        復原
      </button>
    </p>
  </div>
</template>
