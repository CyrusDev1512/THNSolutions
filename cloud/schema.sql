-- THN demo (Cloudflare D1). Only what Báo cáo chi phí and Copilot need.
CREATE TABLE IF NOT EXISTS team (id TEXT PRIMARY KEY, code TEXT, name TEXT, currency TEXT);
CREATE TABLE IF NOT EXISTS person (id TEXT PRIMARY KEY, team_id TEXT, name TEXT, ads_code TEXT, title TEXT);
CREATE TABLE IF NOT EXISTS fx (currency TEXT PRIMARY KEY, vnd REAL);
-- One ad account read by the cron. person_id may be null (cost then goes to the person named by the campaign code).
CREATE TABLE IF NOT EXISTS account (platform TEXT, account_id TEXT, team_id TEXT, person_id TEXT, name TEXT, currency TEXT, login TEXT, off INTEGER DEFAULT 0, PRIMARY KEY (platform, account_id));
-- Spend per account × campaign × day, overwritten on every read (today's row grows through the day).
CREATE TABLE IF NOT EXISTS cost_day (
  platform TEXT, account_id TEXT, date TEXT, campaign_id TEXT, campaign_name TEXT,
  spend REAL, currency TEXT, spend_vnd REAL, team_id TEXT, person_id TEXT, updated_at TEXT,
  PRIMARY KEY (platform, account_id, date, campaign_id));
CREATE INDEX IF NOT EXISTS cost_day_date ON cost_day (date);
CREATE INDEX IF NOT EXISTS cost_day_campaign ON cost_day (campaign_id);
CREATE TABLE IF NOT EXISTS pos_order (
  id TEXT PRIMARY KEY, shop_id TEXT, team_id TEXT, person_id TEXT, ads_code TEXT,
  created_at TEXT, date TEXT, status TEXT, counted INTEGER, value REAL, currency TEXT, value_vnd REAL, updated_at TEXT, campaign_ref TEXT, page_key TEXT);
CREATE INDEX IF NOT EXISTS pos_order_date ON pos_order (date);
CREATE TABLE IF NOT EXISTS sync_log (at TEXT, source TEXT, target TEXT, rows INTEGER, ok INTEGER, note TEXT);
CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT);
-- Who owns a code: people's ERP Ads codes plus CRM aliases; fixes rewrite a wrong code first.
CREATE TABLE IF NOT EXISTS code_ref (team_id TEXT, code TEXT, person_id TEXT, PRIMARY KEY (team_id, code));
CREATE TABLE IF NOT EXISTS code_fix (team_id TEXT, wrong TEXT, "right" TEXT, PRIMARY KEY (team_id, wrong));
CREATE TABLE IF NOT EXISTS team_rate (team_id TEXT, month TEXT, rate REAL, usd_rate REAL, PRIMARY KEY (team_id, month));
CREATE TABLE IF NOT EXISTS pos_shop (team_id TEXT, shop_id TEXT PRIMARY KEY, currency TEXT, counts_from TEXT);
-- The invented name of every Team, person, ad account and POS shop: the only names /api/live gives out (make_alias.py fills it).
CREATE TABLE IF NOT EXISTS alias (kind TEXT, id TEXT, name TEXT, code TEXT, extra TEXT, PRIMARY KEY (kind, id));
-- Webcake/LadiPage pages and every other connection setting brought over from the CRM backup of 09/12/2026
-- (make_backup_seed.py). page.location is the real link: only its alias (kind 'page') may leave the Worker.
CREATE TABLE IF NOT EXISTS page (page_id TEXT PRIMARY KEY, team_id TEXT, person_id TEXT, platform TEXT, name TEXT, location TEXT, enabled INTEGER, last_received_at TEXT, key TEXT);
CREATE INDEX IF NOT EXISTS page_key ON page (key);
-- Settings kept but not read by the crons yet (ad accounts and shops of a Team with no key, CPQC rules, page holders): kind, id, JSON.
-- Keys added on Cấu hình kết nối, sealed with the Worker secret SEAL_KEY (AES-GCM); off = 1 leaves out a key of the secrets.
CREATE TABLE IF NOT EXISTS conn_key (team_id TEXT, platform TEXT, name TEXT, sealed TEXT, plain TEXT, mask TEXT, sees INTEGER, exp TEXT, off INTEGER DEFAULT 0, at TEXT, PRIMARY KEY (team_id, platform, name));
CREATE TABLE IF NOT EXISTS conn_store (kind TEXT, id TEXT, team_id TEXT, data TEXT, PRIMARY KEY (kind, id));
