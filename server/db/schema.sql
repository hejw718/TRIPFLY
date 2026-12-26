-- 社群投稿（旅人公開行程）：原本整份陣列塞在 KV 的 community-itineraries 單一 key，
-- 發布是「讀出整份→插到最前面→整份寫回」，兩人同時發布後寫的會蓋掉先寫的。
-- 改成一篇一列、以 slug upsert，單值上限與整份反序列化的問題也一起沒了。
-- 在 Cloudflare D1 執行一次即可（可重跑，語句都是 IF NOT EXISTS）。

CREATE TABLE IF NOT EXISTS community_itineraries (
  slug TEXT PRIMARY KEY,
  -- 下面這些是會拿來篩選或排序的欄位：留在 data 裡就得整表掃描，所以拉成獨立欄位
  hidden INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  source_planner_id TEXT,
  owner_user_id TEXT,
  author_name TEXT,
  -- 舊 slug 別名：JSON 陣列字串，查詢時用 json_each 展開
  slug_aliases TEXT NOT NULL DEFAULT '[]',
  -- 投稿本體（PublicItinerary 的完整 JSON），公開頁要的內容都在這裡
  data TEXT NOT NULL
);

-- 公開列表：先濾掉管理員隱藏的，再依更新時間新到舊
CREATE INDEX IF NOT EXISTS idx_community_public ON community_itineraries (hidden, updated_at DESC);
-- 重新投稿同一份行程要靠來源規劃器 id 找回原本那篇
CREATE INDEX IF NOT EXISTS idx_community_source ON community_itineraries (source_planner_id);
-- 「我發布的」依發布者帳號查
CREATE INDEX IF NOT EXISTS idx_community_owner ON community_itineraries (owner_user_id);
-- 封鎖暱稱時一併下架該暱稱的投稿
CREATE INDEX IF NOT EXISTS idx_community_author ON community_itineraries (author_name);
