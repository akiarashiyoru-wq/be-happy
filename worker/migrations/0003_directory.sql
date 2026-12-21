-- 2026-12-21 中转站公开目录：区分正式上架（listed）与待核实（pending）/观察（watching）。
-- 跑路币大盘、老登指数、竞猜与状态记录只统计 listing_status='listed' 的站点。
ALTER TABLE relays ADD COLUMN listing_status TEXT NOT NULL DEFAULT 'listed' CHECK(listing_status IN ('listed','pending','watching'));
CREATE INDEX relays_listing_idx ON relays(listing_status);
