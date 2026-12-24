import { useAuth } from '~/composables/useAuth'
import { SPLIT_ME_STORAGE_PREFIX, type MySplitBookWithSummary } from '~/utils/mySplitBooks'

// ── 我的帳本（登入後存帳號）＋我是誰（沒登入記在這台裝置）──
// 分帳頁、建立頁、規劃器分帳面板共用。沒登入時帳號相關動作都靜默略過。
export function useMySplitBooks() {
  const { user, loaded: authLoaded, fetchMe } = useAuth()
  const books = useState<MySplitBookWithSummary[]>('tripfly_my_split_books', () => [])
  const booksLoaded = useState<boolean>('tripfly_my_split_books_loaded', () => false)

  // 新增／移除只回清單，原本抓到的狀態留著（不用為了列表再讀一次每本帳）
  const keepSummaries = (next: MySplitBookWithSummary[]) => {
    const prev = new Map(books.value.map((b) => [b.id, b.summary]))
    return next.map((b) => (b.summary === undefined && prev.has(b.id) ? { ...b, summary: prev.get(b.id) } : b))
  }

  async function ensureAuth() {
    if (!authLoaded.value) await fetchMe()
    return Boolean(user.value)
  }

  /** summary：連每本的狀態一起抓（分帳首頁列表用） */
  async function loadBooks(force = false, opts: { summary?: boolean } = {}) {
    if (!(await ensureAuth())) {
      books.value = []
      return books.value
    }
    if (booksLoaded.value && !force) return books.value
    try {
      books.value = (await $fetch<{ books: MySplitBookWithSummary[] }>('/api/auth/split-books', { query: opts.summary ? { summary: 1 } : undefined })).books || []
      booksLoaded.value = true
    } catch {
      // 讀不到就當沒有，不影響記帳
    }
    return books.value
  }

  /** 打開帳本時記進帳號；memberId 不帶表示不動原本的認領 */
  async function saveBook(input: { id: string; editKey: string; memberId?: string }) {
    if (!(await ensureAuth())) return
    try {
      const res = await $fetch<{ books: MySplitBookWithSummary[] }>('/api/auth/split-books', { method: 'POST', body: input })
      if (res.books) books.value = keepSummaries(res.books)
      booksLoaded.value = true
    } catch {
      // 靜默失敗：本機的認領照樣有效
    }
  }

  async function removeBook(id: string) {
    if (!user.value) return
    try {
      books.value = keepSummaries((await $fetch<{ books: MySplitBookWithSummary[] }>(`/api/auth/split-books/${encodeURIComponent(id)}`, { method: 'DELETE' })).books || [])
    } catch {
      // 略過
    }
  }

  function localMe(bookId: string): string {
    try { return localStorage.getItem(SPLIT_ME_STORAGE_PREFIX + bookId) || '' } catch { return '' }
  }
  function setLocalMe(bookId: string, memberId: string) {
    try {
      if (memberId) localStorage.setItem(SPLIT_ME_STORAGE_PREFIX + bookId, memberId)
      else localStorage.removeItem(SPLIT_ME_STORAGE_PREFIX + bookId)
    } catch { /* 無痕模式 */ }
  }

  return { user, books, loadBooks, saveBook, removeBook, localMe, setLocalMe }
}
