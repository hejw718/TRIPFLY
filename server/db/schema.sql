-- 旅跡排程 TripFly：日後從 MVP 升級至 Supabase / PostgreSQL 時可直接執行的資料表結構

-- 1. 標準化地點快取資料表（避免重複呼叫外部付費地圖 API）
CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city_id TEXT NOT NULL,
  city_name TEXT NOT NULL,
  country TEXT NOT NULL,
  category TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  stay_minutes INTEGER NOT NULL DEFAULT 90,
  open_hours TEXT,
  summary TEXT,
  estimated_cost_twd INTEGER NOT NULL DEFAULT 0,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  affiliate JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_places_city_id ON places (city_id);

-- 2. 公開行程誌資料表（同時存放站方精選與旅人自願公開分享）
CREATE TABLE IF NOT EXISTS itineraries (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  seo_title TEXT NOT NULL,
  seo_description TEXT NOT NULL,
  city_id TEXT NOT NULL,
  city_name TEXT NOT NULL,
  country TEXT NOT NULL,
  days_count INTEGER NOT NULL,
  travel_style TEXT NOT NULL,
  transport_mode TEXT NOT NULL,
  total_budget_twd TEXT NOT NULL,
  author_name TEXT,
  is_community BOOLEAN NOT NULL DEFAULT FALSE,
  recommended_passes JSONB NOT NULL DEFAULT '[]'::jsonb,
  days JSONB NOT NULL DEFAULT '[]'::jsonb,
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_itineraries_city_id ON itineraries (city_id);
CREATE INDEX IF NOT EXISTS idx_itineraries_community ON itineraries (is_community, created_at DESC);

-- 3. 唯讀分享短網址資料表（對應 /p/[code]）
CREATE TABLE IF NOT EXISTS shared_plans (
  code TEXT PRIMARY KEY,
  plan JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
