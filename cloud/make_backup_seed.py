# Builds seed/backup-20261209.sql from seed/backup-20261209.json (the CRM settings of the 09/12/2026 backup, no keys):
# new Teams and people, Ads codes, rates, every Webcake/LadiPage page (table page) and, in conn_store, the ad accounts
# and POS shops of Teams that have no key in the Worker yet, the CPQC rules and page holders. Existing rows are kept
# (INSERT OR IGNORE); the crons only read accounts/shops that have a key. Prints counts only.
import json, pathlib
root = pathlib.Path(__file__).parent
j = json.loads((root/'seed/backup-20261209.json').read_text(encoding='utf-8'))
crm = json.loads((root/'seed/crm.json').read_text(encoding='utf-8'))
NEW_TEAMS = {'bceb814b-0cc8-4ab7-87e8-2b00da927d75': ('THAI', 'Thái Lan', 'THB'), '5a12c113-0e5d-4bf1-8f0d-816d65717b65': ('MALAY', 'Malaysia', 'MYR')}
q = lambda v: 'NULL' if v is None else str(int(v)) if isinstance(v, bool) else "'" + str(v).replace("'", "''") + "'"
out, n = [], {}
def add(kind, sql): out.append(sql); n[kind] = n.get(kind, 0) + 1
for tid, (code, name, cur) in NEW_TEAMS.items(): add('team', f"INSERT OR IGNORE INTO team VALUES ({q(tid)},{q(code)},{q(name)},{q(cur)});")
names = j.get('names') or {}
for p in j['people']:
    if not p['team_id']: continue
    add('person', f"INSERT OR IGNORE INTO person VALUES ({q(p['id'])},{q(p['team_id'])},{q(names.get(p['id']) or p['code'] or 'Nhân sự')},{q((p['code'] or '').upper() or None)},{q('Ads' if p['code'] else 'Nhân sự')});")
for a in j['alias'] or []: add('code_ref', f"INSERT OR IGNORE INTO code_ref VALUES ({q(a['team_id'])},{q(a['code'].upper())},{q(a['person_id'])});")
for f in j['fix'] or []: add('code_fix', f"INSERT OR IGNORE INTO code_fix VALUES ({q(f['team_id'])},{q(f['wrong'].upper())},{q(f['right'].upper())});")
for r in j['rates'] or []: add('team_rate', f"INSERT OR IGNORE INTO team_rate VALUES ({q(r['team_id'])},{q(r['month'])},{r['rate'] or 'NULL'},{r['usd_rate'] or 'NULL'});")
def page_key(link):  # host (no www) + path, lower case, no query or trailing slash: the same as pageKey() in src/attrib.ts
    from urllib.parse import urlsplit
    s = str(link or '').strip()
    if not s: return None
    u = urlsplit(s if s.lower().startswith(('http://', 'https://')) else 'https://' + s)
    host = (u.hostname or '').removeprefix('www.')
    return ((host + u.path.rstrip('/')).lower()) or None
for p in j['pages']:
    add('page', f"INSERT OR REPLACE INTO page (page_id, team_id, person_id, platform, name, location, enabled, last_received_at, key) VALUES ({q(p['page_id'])},{q(p['team_id'])},{q(p['person_id'])},{q(p['platform'] or 'webcake')},{q(p['name'])},{q(p['location'])},{q(bool(p['enabled']))},{q(p['last_received_at'])},{q(page_key(p['location']))});")
have = {('facebook', a['account_id']) for a in crm['fb']} | {('google', a['customer_id']) for a in crm['google']} | {('shop', s['shop_id']) for s in crm['pos']}
store = lambda kind, id, team, data: add('store:' + kind, f"INSERT OR REPLACE INTO conn_store VALUES ({q(kind)},{q(id)},{q(team)},{q(json.dumps(data, ensure_ascii=False, default=str))});")
spend = set(j['gg_spend'] or [])
for a in j['fb']:
    if ('facebook', a['account_id']) not in have: store('facebook', a['account_id'], a['team_id'], {k: a[k] for k in ('account_id', 'name', 'currency', 'available', 'source')})
for a in j['google']:
    if not a['manager'] and ('google', a['customer_id']) not in have: store('google', a['customer_id'], a['team_id'], {**{k: a[k] for k in ('customer_id', 'name', 'currency', 'status', 'available', 'mcc', 'login', 'source')}, 'had_spend': a['customer_id'] in spend})
for s in j['pos']:
    if ('shop', s['shop_id']) not in have: store('shop', s['shop_id'], s['team_id'], {k: s[k] for k in ('shop_id', 'name', 'currency', 'enabled', 'key_id', 'counts_from')})
for i, c in enumerate(j['cpqc'] or []): store('cpqc', f"{c['team_id']}:{c['from']}:{i}", c['team_id'], c)
for o in j['page_owner'] or []: store('page_owner', o['page_key'], o['team_id'], o)
(root/'seed/backup-20261209.sql').write_text('\n'.join(out) + '\n', encoding='utf-8')
print(n, '| statements', len(out))
