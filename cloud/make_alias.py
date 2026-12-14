# The demo shows real figures under invented names. This writes seed/alias.sql: one invented name for every Team,
# person, ad account and POS shop in D1 (table `alias`), which the Worker puts in /api/live instead of the real one.
# The real names stay inside D1 (the Worker needs them to match campaigns to people) and never reach the page.
#
#   python make_alias.py [--local <persist dir>]      reads D1 (remote by default), writes seed/alias.sql
#   npx wrangler d1 execute thn-demo --remote --file seed/alias.sql
#
# Run it again after adding people, accounts or pages. Names already given are kept (read back from the alias table).
# Prints counts only.
import hashlib, json, pathlib, subprocess, sys, unicodedata

HERE = pathlib.Path(__file__).parent
WHERE = ['--local', '--persist-to', sys.argv[2]] if len(sys.argv) > 2 and sys.argv[1] == '--local' else ['--remote']

# Real Team code → (invented code, name, currency), from seed/alias-map.json (seed/ is not in git). The invented company
# has three Teams: Việt Nam, Thái Lan, Malaysia (the screens with sample content use the same three).
try:
    TEAMS = {k: tuple(v) for k, v in json.loads((HERE / 'seed/alias-map.json').read_text(encoding='utf-8')).items()}
except Exception:
    print('need seed/alias-map.json'); sys.exit(1)
SPARE_TEAMS = [('SG', 'Singapore', 'SGD'), ('ID', 'Indonesia', 'IDR'), ('PH', 'Philippines', 'PHP')]
# The people the sample screens already name, per Team (name, Ads code); the busiest real people get these first.
KNOWN = {
    'VN': [('Nguyễn Đức Long', 'LONG'), ('Võ Thị Mai', 'MAI01'), ('Đặng Quốc Bảo', 'BAO02'), ('Hoàng Gia Huy', 'HUY03'), ('Bùi Thanh Tâm', 'TAM'), ('Đỗ Khánh Vy', 'VY05'), ('Tạ Quỳnh Anh', 'ANH06')],
    'TH': [('Lý Bảo Ngọc', 'NGOC'), ('Ngô Phương Linh', 'LINH07'), ('Cao Minh Đức', 'DUC08'), ('Trịnh Hải Nam', 'NAM09'), ('Vũ Thu Hà', 'HA10')],
    'MY': [('Phan Hải Yến', 'YEN'), ('Đinh Quang Huy', 'QHUY11'), ('Mai Thanh Tùng', 'TUNG12'), ('Dương Mỹ Linh', 'MLINH13')],
}
# People without an Ads code (office staff), per Team.
OFFICE = {'VN': ['Lê Thu Hà', 'Phạm Văn Hùng', 'Lâm Ngọc Trâm', 'Trần Thị Hoa', 'Nguyễn Minh Khôi']}
POOL = ['Trần Minh Khoa', 'Lê Hoàng Anh', 'Phạm Thuỳ Dung', 'Nguyễn Gia Bảo', 'Vũ Đức Thịnh', 'Đoàn Thanh Hương', 'Hồ Nhật Minh', 'Trương Bảo Trâm',
        'Lưu Quốc Việt', 'Phùng Khánh Ly', 'Tô Minh Quân', 'Châu Ngọc Hân', 'Kiều Anh Thư', 'Quách Tuấn Kiệt', 'La Thị Bích', 'Thái Hoàng Phúc',
        'Từ Mỹ Duyên', 'Giang Văn Lộc', 'Tăng Thu Trang', 'Văn Đình Phong', 'Khúc Hải Đăng', 'Ông Thị Yên', 'Lục Minh Trí', 'Diệp Bảo Châu',
        'Mạc Thành Nhân', 'Viên Ngọc Ánh', 'Nghiêm Quang Vũ', 'Âu Thị Hạnh', 'Cù Đức Toàn', 'Bế Thị Thơm', 'Doãn Minh Nhật', 'Hứa Kim Ngân',
        'Lương Thế Vinh', 'Ninh Thị Hoà', 'Phí Đình Khang', 'Tiêu Mỹ Lệ', 'Ung Văn Sang', 'Yên Thị Nhàn', 'Kha Tuấn Tài', 'Lò Thị Xuân']


SURNAME = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương']
MIDDLE = ['Văn', 'Thị', 'Minh', 'Thanh', 'Quốc', 'Ngọc', 'Hữu', 'Thu']
GIVEN = ['An', 'Bình', 'Cường', 'Dũng', 'Giang', 'Hải', 'Hiếu', 'Hưng', 'Khánh', 'Lâm', 'Loan', 'Nga', 'Nhung', 'Oanh', 'Quang', 'Sơn', 'Thảo', 'Tuấn', 'Uyên', 'Yến']


def q(sql, must=True):
    out = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'thn-demo', *WHERE, '--json', '--command', ' '.join(sql.split())], cwd=HERE, capture_output=True, text=True, encoding='utf-8', shell=sys.platform == 'win32')
    try:
        return [s['results'] for s in json.loads(out.stdout)]
    except Exception:
        if not must: return None
        print('cannot read D1'); sys.exit(1)


def plain(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.replace('Đ', 'D').replace('đ', 'd')) if unicodedata.category(c) != 'Mn')


def digits(real, n):
    return str(int(hashlib.sha256(('thn-demo:' + real).encode()).hexdigest(), 16))[-n:].rjust(n, '0')


def main():
    teams, people, accounts, shops = q('''SELECT id, code FROM team ORDER BY code;
        SELECT p.id, p.team_id, p.name, COALESCE(p.ads_code, '') code,
          COALESCE(o.v, 0) + COALESCE(c.v, 0) busy FROM person p LEFT JOIN (SELECT person_id, SUM(value_vnd) v FROM pos_order WHERE counted = 1 GROUP BY 1) o ON o.person_id = p.id LEFT JOIN (SELECT person_id, SUM(spend_vnd) v FROM cost_day GROUP BY 1) c ON c.person_id = p.id;
        SELECT platform, account_id, team_id FROM account ORDER BY platform, account_id;
        SELECT shop_id, team_id FROM pos_shop ORDER BY shop_id''')
    pages = (q("SELECT page_id, team_id, platform FROM page ORDER BY team_id, platform, page_id", must=False) or [[]])[0]
    old = q('SELECT kind, id, name, code, extra FROM alias', must=False)  # None on the first run: the table is not there yet
    kept = {(r['kind'], r['id']): r for r in old[0]} if old else {}
    rows, spare = [], list(SPARE_TEAMS)
    put = lambda kind, id, name, code='', extra='': rows.append((kind, id, *(lambda k: (k['name'], k['code'], k['extra']) if k else (name, code, extra))(kept.get((kind, id)))))
    team_code = {}
    for t in teams:
        code, name, cur = TEAMS.get(t['code']) or spare.pop(0)
        put('team', t['id'], name, code, cur); team_code[t['id']] = rows[-1][3]

    real_names = {plain(p['name']).lower() for p in people}
    used = {r[2] for r in rows} | {k['name'] for k in kept.values()}
    # The hand-picked names first, then made-up ones (surname + middle + given) once a Team has more people than that.
    made = [f'{a} {b} {c}' for c in GIVEN for a in SURNAME for b in MIDDLE]
    pool = [n for n in POOL + made if plain(n).lower() not in real_names]
    number = 14
    for tid in team_code:
        known, office = list(KNOWN.get(team_code[tid], [])), list(OFFICE.get(team_code[tid], []))
        for p in sorted((p for p in people if p['team_id'] == tid), key=lambda p: (not p['code'], -p['busy'], p['id'])):
            if ('person', p['id']) in kept:
                put('person', p['id'], ''); continue
            if not p['code'] and office and plain(office[0]).lower() not in real_names and office[0] not in used:
                name, code = office.pop(0), ''
            elif p['code'] and known and plain(known[0][0]).lower() not in real_names and known[0][0] not in used:
                name, code = known.pop(0)
            elif not p['code'] and not OFFICE.get(team_code[tid]) and known and plain(known[0][0]).lower() not in real_names and known[0][0] not in used:
                name, code = known.pop(0)  # a Team nobody runs ads in yet: its people still take the Team's known names
            else:
                name = next(n for n in pool if n not in used)
                code = f'{plain(name.split()[-1]).upper()}{number}'; number += 1
            used.add(name)
            put('person', p['id'], name, code if p['code'] else '')
    count = {}
    for a in accounts:
        tc, fb = team_code.get(a['team_id'], 'X'), a['platform'] == 'facebook'
        n = count[(tc, fb)] = count.get((tc, fb), 0) + 1
        d = digits(a['platform'] + a['account_id'], 10)
        put('account', f"{a['platform']}:{a['account_id']}", f"{tc}-{'FB' if fb else 'GG'}-{n:02d}", f'act_10200{d[:8]}' if fb else f'{d[:3]}-{d[3:6]}-{d[6:]}')
    taken = {k['code'] for (kind, _), k in kept.items() if kind == 'shop'}
    for s in shops:  # a new shop takes the first number no kept shop has
        if ('shop', s['shop_id']) not in kept:
            i = next(i for i in range(1, 999) if str(i) not in taken); taken.add(str(i))
        put('shop', s['shop_id'], f'Shop {i}' if ('shop', s['shop_id']) not in kept else '', str(i) if ('shop', s['shop_id']) not in kept else '')
    # Webcake/LadiPage pages: an invented name and host; the real link (page.location) never leaves the Worker.
    for pg in pages:
        tc, lp = team_code.get(pg['team_id'], 'X'), pg['platform'] == 'ladipage'
        k = count[(tc, 'LP' if lp else 'WC')] = count.get((tc, 'LP' if lp else 'WC'), 0) + 1
        put('page', pg['page_id'], f"{tc}-{'LP' if lp else 'WC'}-{k:03d}", f"{tc.lower()}-{'lp' if lp else 'wc'}{k:03d}.thn-shop.vn", 'ladipage' if lp else 'webcake')

    esc = lambda v: "'" + str(v).replace("'", "''") + "'"
    sql = ['CREATE TABLE IF NOT EXISTS alias (kind TEXT, id TEXT, name TEXT, code TEXT, extra TEXT, PRIMARY KEY (kind, id));', 'DELETE FROM alias;']
    for i in range(0, len(rows), 40):
        sql.append('INSERT INTO alias VALUES ' + ', '.join('(' + ', '.join(esc(v) for v in r) + ')' for r in rows[i:i + 40]) + ';')
    (HERE / 'seed').mkdir(exist_ok=True)
    tmp = HERE / 'seed/alias.sql.new'  # write then swap: Windows refuses to open a hidden file for writing
    tmp.write_text('\n'.join(sql) + '\n', encoding='utf-8'); tmp.replace(HERE / 'seed/alias.sql')
    kinds = {}
    for r in rows: kinds[r[0]] = kinds.get(r[0], 0) + 1
    clash = sum(1 for r in rows if r[0] == 'person' and plain(r[2]).lower() in real_names)
    print('alias rows', kinds, '| kept from before', sum(1 for r in rows if (r[0], r[1]) in kept), '| invented names equal to a real name:', clash)
    return 1 if clash or len({r[2] for r in rows if r[0] == 'person'}) != kinds.get('person', 0) else 0


sys.exit(main())
