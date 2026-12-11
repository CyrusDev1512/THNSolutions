"""Builds seed/remote.sql from the local D1 (what was read on this machine), to load into the Cloudflare D1 once.
Only what the demo shows goes up: every setup table, all spend rows, and the counted orders from the first complete
day on (Workers Free allows 100,000 rows written a day, indexes included). Prints counts only."""
import glob, sqlite3, pathlib

FROM = '2026-12-01'
db = max(glob.glob('.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite'), key=lambda f: pathlib.Path(f).stat().st_size)
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
q = lambda v: 'NULL' if v is None else str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'"
out, counts = [], {}
def dump(table, where='1=1', args=()):
    rows = con.execute(f'SELECT * FROM {table} WHERE {where}', args).fetchall()
    counts[table] = len(rows)
    for i in range(0, len(rows), 50):  # 50 rows a statement keeps each well under D1's 100 KB statement limit
        out.append(f'INSERT OR REPLACE INTO {table} VALUES ' + ','.join('(' + ','.join(q(v) for v in r) + ')' for r in rows[i:i + 50]) + ';')
for t in ['team', 'person', 'fx', 'account', 'code_ref', 'code_fix', 'team_rate', 'pos_shop']: dump(t)
dump('cost_day')
dump('pos_order', 'counted = 1 AND date >= ?', (FROM,))
dump('state', "key = 'from' OR key LIKE 'pos:%'")
pathlib.Path('seed/remote.sql').write_text('\n'.join(out) + '\n', encoding='utf-8')
total = sum(counts.values())
print(counts, '| rows', total, '| with indexes about', total + counts['cost_day'] * 2 + counts['pos_order'], '| MB', round(pathlib.Path('seed/remote.sql').stat().st_size / 1e6, 1))
