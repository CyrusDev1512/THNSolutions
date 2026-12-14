# The Kho pages (public/kho, a still picture written by stock-tool-thn's snapshot.ts) carry the real Team names. This
# puts the invented names of the D1 `alias` table in their place, the same ones the CRM screens show, and the company's
# short name in product names (MRE) becomes THN. Run it after every new snapshot:  python rename_kho.py public/kho/data
# Reads D1 (remote) for the names; prints counts only.
import json, pathlib, re, subprocess, sys
HERE = pathlib.Path(__file__).parent
out = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'thn-demo', '--remote', '--json', '--command',
                      "SELECT t.name real, a.name alias FROM team t JOIN alias a ON a.kind = 'team' AND a.id = t.id"],
                     cwd=HERE, capture_output=True, text=True, encoding='utf-8', shell=sys.platform == 'win32')
names = {r['real']: r['alias'] for r in json.loads(out.stdout)[0]['results'] if r['real'] != r['alias']}
if not names: print('cannot read D1'); sys.exit(1)
alt = '|'.join(map(re.escape, sorted(names, key=len, reverse=True)))
team = re.compile(rf'"({alt})"|(Team bán: )({alt})(?=[.\s"\\])')  # a whole Team value, or the Team in a news line
mre = re.compile(r'\bMRE(?=[A-Z]|\b)')
n = {'team': 0, 'mre': 0, 'files': 0}
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.json')):
    s = f.read_text(encoding='utf-8')
    def swap(m):
        n['team'] += 1
        return f'"{names[m.group(1)]}"' if m.group(1) else m.group(2) + names[m.group(3)]
    t = team.sub(swap, s)
    t, k = mre.subn('THN', t); n['mre'] += k
    if t != s:
        json.loads(t)  # still JSON
        tmp = f.with_suffix('.json.new'); tmp.write_text(t, encoding='utf-8'); tmp.replace(f); n['files'] += 1
left = sum(len(re.findall(rf'"({alt})"|Team bán: ({alt})\b', p.read_text(encoding='utf-8'))) for p in pathlib.Path(sys.argv[1]).glob('*.json'))
print(n, '| real Team names left:', left)
