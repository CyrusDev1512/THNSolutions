"""Builds public/tai-nguyen/ for the download menu of the top bar (src/thn/shell.html #hof): the portfolios, the logos and
the system resources (theme, fonts, pictures, look CSS). Behind the sign-in like every Worker file (run_worker_first).

The sources sit outside this repository (the repository is public; these files are not committed): set THN_ASSETS to the
folder holding SpaceTHN.html, CyberTHN.html, THN-logo-moi/ and thn-portfolio-moi/. When it is missing (another machine),
the files already in public/tai-nguyen/ stay as they are.
"""
import os, shutil, sys, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = Path(os.environ.get('THN_ASSETS', r'C:\Users\PC\Desktop\AI LEARNING\.vscode\hoctap'))
APP = HERE.parent                      # THN-Solutions
OUT = HERE / 'public' / 'tai-nguyen'
LIMIT = 25 * 1024 * 1024               # Workers static asset: 25 MiB a file

def zip_dir(z, folder, arc, keep=lambda p: True):
    for p in sorted(Path(folder).rglob('*')):
        if p.is_file() and keep(p): z.write(p, f'{arc}/{p.relative_to(folder).as_posix()}')

def main():
    if not (SRC / 'SpaceTHN.html').exists():
        print(f'make_resources: {SRC} not found, keeping public/tai-nguyen as it is'); return
    # The moving backgrounds of the Vũ trụ / Cyberpunk looks (src/thn/look.ts loads /bg/space.js, /bg/city.js): ES modules
    # with three.js and the black-hole picture, made from the two portfolios in thn-bg/. Its demo page stays behind.
    bg = HERE / 'public' / 'bg'
    if (SRC / 'thn-bg' / 'space.js').exists():
        shutil.rmtree(bg, ignore_errors=True)
        shutil.copytree(SRC / 'thn-bg', bg, ignore=shutil.ignore_patterns('demo.html', '*.md'))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, dst in [('SpaceTHN.html', 'portfolio-vu-tru.html'), ('CyberTHN.html', 'portfolio-cyberpunk.html'),
                      ('thn-portfolio-moi/portfolio.html', 'portfolio-moi.html')]:
        shutil.copyfile(SRC / name, OUT / dst)
    logo = SRC / 'THN-logo-moi'
    pic = lambda p: p.suffix.lower() in {'.svg', '.png', '.webp', '.jpg'}
    with zipfile.ZipFile(OUT / 'thn-logo.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for f in ['public/brand/thn-logo.svg', 'public/brand/thn-mark.png', 'public/favicon.svg', 'cloud/public/kho/logo.png',
                  'cloud/public/kho/cube.svg', 'cloud/public/kho/cube-erp.svg']:
            if (APP / f).exists(): z.write(APP / f, f'1-logo-he-thong/{Path(f).name}')
        for kit in ['logo-chot', 'logo-v3', 'canh-buom-hoang-hon', 'canh-buom-v1', 'ba-mat-xich']:
            if (logo / kit).exists(): zip_dir(z, logo / kit, f'2-bo-logo/{kit}', pic)
        for board in sorted(logo.glob('*.png'), key=lambda p: int(p.name.split('-')[0]) if p.name.split('-')[0].isdigit() else 0)[-4:]:
            z.write(board, f'3-bang-moi-nhat/{board.name}')
    port = SRC / 'thn-portfolio-moi'
    with zipfile.ZipFile(OUT / 'thn-tai-nguyen.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for f in ['DESIGN.md', 'PRODUCT.md']:
            if (port / f).exists(): z.write(port / f, f'1-theme/{f}')
        if (port / 'theme').exists(): zip_dir(z, port / 'theme', '1-theme/theme')
        for f in ['src/thn/look.css', 'src/theme/thn.css']:
            z.write(APP / f, f'2-giao-dien/{Path(f).name}')
        if (logo / 'font').exists(): zip_dir(z, logo / 'font', '3-phong-chu/geist')
        if (APP / 'cloud/public/kho/fonts').exists(): zip_dir(z, APP / 'cloud/public/kho/fonts', '3-phong-chu/kho')
        for d in ['public/brand', 'public/decor']:
            if (APP / d).exists(): zip_dir(z, APP / d, f'4-anh/{Path(d).name}', pic)
    for p in OUT.iterdir():
        size = p.stat().st_size
        print(f'  {p.name:28} {size / 1048576:6.1f} MB')
        if size > LIMIT: sys.exit(f'make_resources: {p.name} is over the 25 MiB a Worker file may be')

if __name__ == '__main__':
    main()
