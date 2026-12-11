# Folds shared.js + the Nova mascot into each mockup page, giving one self-contained HTML per direction.
import io, os, sys
here = os.path.dirname(os.path.abspath(__file__))
read = lambda n: io.open(os.path.join(here, n), encoding='utf-8').read()
shared, mjs, mcss = read('shared.js'), read('mascot.js'), read('mascot.css')
for page, out in [('quy-dao.html', 'thn-a-quy-dao.html'), ('quy-dao-2.html', 'thn-a2-quy-dao.html'), ('ban-tin.html', 'thn-b-ban-tin.html')]:
    if not os.path.exists(os.path.join(here, page)):
        continue
    s = read(page).replace('/*SHARED*/', shared).replace('/*MASCOT_JS*/', mjs).replace('/*MASCOT_CSS*/', mcss)
    io.open(os.path.join(here, '..', out), 'w', encoding='utf-8', newline='\n').write(s)
    print(out, len(s))
