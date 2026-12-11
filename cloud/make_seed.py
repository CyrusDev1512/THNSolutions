# Builds seed/seed.sql (Teams, people, codes, accounts, rates, shops) and .dev.vars (secrets) from the prod export.
# Secrets are read from secrets/ and written only to .dev.vars; nothing is printed.
import json, pathlib, secrets as rnd
root = pathlib.Path(__file__).parent
erp = json.loads((root/'seed/erp.json').read_text(encoding='utf-8')); crm = json.loads((root/'seed/crm.json').read_text(encoding='utf-8'))
q = lambda v: 'NULL' if v is None else "'" + str(v).replace("'", "''") + "'"
# Optional seed/seed-rules.json: {"borrow_rate": {"<Team code without rates>": "<Team code to copy them from>"}}
rules = json.loads((root/'seed/seed-rules.json').read_text(encoding='utf-8')) if (root/'seed/seed-rules.json').exists() else {}
out = ['DELETE FROM team; DELETE FROM person; DELETE FROM code_ref; DELETE FROM code_fix; DELETE FROM account; DELETE FROM team_rate; DELETE FROM pos_shop;']
for t in erp['teams']: out.append(f"INSERT INTO team VALUES ({q(t['id'])},{q(t['code'])},{q(t['name'])},{q(t.get('currency') or 'PHP')});")
for p in erp['people']:
    out.append(f"INSERT INTO person VALUES ({q(p['id'])},{q(p['team_id'])},{q(p['name'])},{q(p['ads_code'])},{q('Ads' if p['ads_code'] else 'Nhân sự')});")
    if p['ads_code']: out.append(f"INSERT OR REPLACE INTO code_ref VALUES ({q(p['team_id'])},{q(p['ads_code'].upper())},{q(p['id'])});")
for a in crm['alias'] or []: out.append(f"INSERT OR IGNORE INTO code_ref VALUES ({q(a['team_id'])},{q(a['code'].upper())},{q(a['person_id'])});")
for f in crm['fix'] or []: out.append(f"INSERT OR REPLACE INTO code_fix VALUES ({q(f['team_id'])},{q(f['wrong'].upper())},{q(f['right'].upper())});")
for a in crm['fb'] or []: out.append(f"INSERT OR REPLACE INTO account VALUES ('facebook',{q(a['account_id'])},{q(a['team_id'])},NULL,{q(a['name'])},{q(a['currency'])},NULL);")
gm = json.loads((root/'seed/google-mcc.json').read_text(encoding='utf-8'))
for a in crm['google'] or []:
    if a['status'] in ('CANCELED', 'CLOSED'): continue
    out.append(f"INSERT OR REPLACE INTO account VALUES ('google',{q(a['customer_id'])},{q(a['team_id'])},NULL,{q(a['name'])},{q(a['currency'])},{q(gm.get(a['customer_id']))});")
for r in crm['rates'] or []: out.append(f"INSERT OR REPLACE INTO team_rate VALUES ({q(r['team_id'])},{q(r['month'])},{r['rate'] or 'NULL'},{r['usd_rate'] or 'NULL'});")
# A Team with no rate row of its own borrows another Team's.
team_id = {t['code']: t['id'] for t in erp['teams']}
for to, src in (rules.get('borrow_rate') or {}).items():
    out.append(f"INSERT OR IGNORE INTO team_rate SELECT {q(team_id[to])}, month, rate, usd_rate FROM team_rate WHERE team_id = {q(team_id[src])};")
for s in crm['pos'] or []: out.append(f"INSERT OR REPLACE INTO pos_shop VALUES ({q(s['team_id'])},{q(s['shop_id'])},{q(s['currency'])},{q(s['counts_from'])});")
(root/'seed/seed.sql').write_text('\n'.join(out), encoding='utf-8')
# Secrets -> .dev.vars
src_team = {a['source']: a['team_id'] for a in crm['fb'] or []}
fb = {}
for f in (root/'secrets').glob('fb.*'): fb.setdefault(src_team[f.name[3:]], []).append(f.read_text(encoding='utf-8').strip())
g = {}
gsrc = {a['source']: (a['team_id'], a['mcc']) for a in crm['google'] or []}
for f in (root/'secrets').glob('google.gteam-*'):
    team, mcc = gsrc[f.name[7:]]; j = json.loads(f.read_text(encoding='utf-8')); g[team] = {'mcc': j.get('mcc') or mcc, 'key': j['key']}
pos = []
for s in crm['pos'] or []:
    k = json.loads((root/f"secrets/pos.{s['key_id']}.json").read_text(encoding='utf-8'))['key']
    pos.append({'team_id': s['team_id'], 'shop_id': s['shop_id'], 'api_key': k})
sk = root/'secrets/sync-key'
sync = sk.read_text().strip() if sk.exists() else rnd.token_urlsafe(24)
sk.write_text(sync)
lines = [f"FB_TOKENS='{json.dumps(fb)}'", f"GOOGLE_CREDS='{json.dumps(g)}'", f"POS_KEYS='{json.dumps(pos)}'", f"SYNC_KEY={sync}", "OPEN=1"]  # OPEN=1: this machine only, no access code
(root/'.dev.vars').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print('seed lines', len(out), '| fb teams', len(fb), 'tokens', sum(map(len, fb.values())), '| google teams', len(g), '| pos shops', len(pos))
