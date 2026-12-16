# Builds public/handoff/thn-worker.zip before each deploy: every file of the THN repo that Git tracks (the Worker in
# cloud/, the page source, the built page) plus HANDOFF.md at the top, so the Worker can hand itself over (16/12/2026).
# Tracked files and new ones Git does not ignore: secrets/, .dev.vars, seed/ (real data) and *.sqlite are ignored by Git and never go in.
import pathlib, subprocess, zipfile
cloud = pathlib.Path(__file__).resolve().parent
root = cloud.parent
files = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=root, capture_output=True, check=True).stdout.decode('utf-8').split('\0')
out = cloud / 'public' / 'handoff' / 'thn-worker.zip'
out.parent.mkdir(exist_ok=True)
skip = ('cloud/public/handoff/', 'THN-Solutions-demo.html')  # the zip itself; the single-file copy duplicates cloud/public/index.html
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(cloud / 'HANDOFF.md', 'HANDOFF.md')
    n = 0
    for f in files:
        if not f or f.startswith(skip) or not (root / f).is_file(): continue
        z.write(root / f, 'THN-Solutions/' + f); n += 1
(out.parent / 'HANDOFF.md').write_bytes((cloud / 'HANDOFF.md').read_bytes())  # readable on its own too
print(f'{out.relative_to(root)}: {n} files, {out.stat().st_size // 1024} KB')
