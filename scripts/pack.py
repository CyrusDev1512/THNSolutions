# Fold the built page, its JS, its CSS and every referenced public file (logo, gifts, backgrounds) into one HTML file.
import base64, mimetypes, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
dist, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
html = (dist / 'index.html').read_text(encoding='utf-8')
public = root / 'public'
assets = {}
for f in public.rglob('*'):
    if f.is_file():
        rel = '/' + f.relative_to(public).as_posix()
        mime = mimetypes.guess_type(f.name)[0] or ('image/svg+xml' if f.suffix == '.svg' else 'application/octet-stream')
        assets[rel] = (f, mime)
def inline_public(code):
    for rel, (f, mime) in assets.items():
        if rel in code:
            uri = f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode()
            code = re.sub(r'(?<=["\'`(])' + re.escape(rel) + r'(?=["\'`)])', uri, code)
    return code
read = lambda rel: (dist / rel).resolve().read_text(encoding='utf-8')
def js(m):
    code = inline_public(read(m.group(1)))
    return '<script type="module">' + code.replace('</script', '<' + chr(92) + '/script') + '</script>'
html = re.sub(r'<script type="module" crossorigin src="([^"]+)"></script>', js, html)
html = re.sub(r'<link rel="stylesheet" crossorigin href="([^"]+)">', lambda m: '<style>' + inline_public(read(m.group(1))) + '</style>', html)
html = inline_public(html.replace('href="./favicon.svg"', 'href="/favicon.svg"'))
# Run-time paths (/gifts/<id>.webp) cannot be rewritten in the code; embed them as a lookup map.
dynamic = {rel: f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode() for rel, (f, mime) in assets.items() if rel.startswith('/gifts/') and f.suffix == '.webp'}
import json
html = html.replace('<head>', '<head><script>window.__thnAssets=' + json.dumps(dynamic) + '</script>', 1)
assert not re.search(r'<(script|link)[^>]+(src|href)="\./', html), 'still links a local file'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, round(out.stat().st_size / 1e6, 2), 'MB')
