-- Cấu hình kết nối: keys added on the page (sealed) and accounts taken off the reading list.
CREATE TABLE IF NOT EXISTS conn_key (team_id TEXT, platform TEXT, name TEXT, sealed TEXT, plain TEXT, mask TEXT, sees INTEGER, exp TEXT, off INTEGER DEFAULT 0, at TEXT, PRIMARY KEY (team_id, platform, name));
ALTER TABLE account ADD COLUMN off INTEGER DEFAULT 0;
