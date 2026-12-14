-- 14/12/2026: page.key (host + path of the page link) and pos_order.page_key (the same from the order's link), so
-- Cấu hình kết nối can count each page's orders. Run once on a D1 made before this date, then make_backup_seed.py's SQL.
ALTER TABLE page ADD COLUMN key TEXT;
ALTER TABLE pos_order ADD COLUMN page_key TEXT;
CREATE INDEX IF NOT EXISTS page_key ON page (key);
