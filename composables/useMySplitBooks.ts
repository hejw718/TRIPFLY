import { useAuth } from '~/composables/useAuth'
import { SPLIT_ME_STORAGE_PREFIX, type MySplitBook } from '~/utils/mySplitBooks'

// ── 我的帳本（登入後存帳號）＋我是誰（沒登入記在這台裝置）──
// 分帳頁、建立頁、規劃器分帳面板共用。沒登入時帳號相關動作都靜默略過。
export function useMySplitBooks() {
  const { user, loaded: authLoaded, fetchMe } = useAuth()
  const books = useState<MySplitBook[]>('tripfly_my_split_books', () => [])
  const booksLoaded = useState<boolean>('tripfly_my_split_books_loaded', () => false)

  async function ensureAuth() {
    if (!authLoaded.value) await fetchMe()
    return Boolean(user.value)
  }

  async function loadBooks(force = false) {
    if (!(await ensureAuth())) {
      books.value = []
      return books.value
    }
    if (booksLoaded.value && !force) return books.value
    try {
      books.value = (await $fetch<{ books: MySplitBook[] }>('/api/auth/split-books')).books || []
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
      books.value = (await $fetch<{ books: MySplitBook[] }>('/api/auth/split-books', { method: 'POST', body: input })).books || books.value
      booksLoaded.value = true
    } catch {
      // 靜默失敗：本機的認領照樣有效
    }
  }

  async function removeBook(id: string) {
    if (!user.value) return
    try {
      books.value = (await $fetch<{ books: MySplitBook[] }>(`/api/auth/split-books/${encodeURIComponent(id)}`, { method: 'DELETE' })).books || []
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
