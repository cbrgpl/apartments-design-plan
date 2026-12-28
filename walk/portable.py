"""Печатает автономную HTML-копию готовой прогулки без запуска Blender."""
import base64
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text()
snapshot = json.loads((root / 'model.js').read_text().removeprefix('window.tourSnapshot=').rstrip(';\n'))
data = json.dumps(snapshot, ensure_ascii=False).replace('<', r'\u003c')
hashes = []


def inline(match):
    script = (root / match[1]).read_text()
    if match[1] == 'vendor/three.js':
        script = '/*\n' + (root / 'vendor/three.LICENSE').read_text() + '*/\n' + script
    if '</script' in script.lower():
        raise ValueError(f'Не удалось встроить {match[1]}')
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    hashes.append(f"'sha256-{digest}'")
    return '<script>' + script + '</script>'


html = html.replace('<link rel="stylesheet" href="project.css">', '')
html = html.replace('<link rel="stylesheet" href="../plan/language.css">', '')
for name in ('english','language'):
    html = html.replace(f'<script src="../plan/{name}.js"></script>', '')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + (root / 'style.css').read_text() + '</style>')
html = html.replace('<script src="vendor/three.js">', '<script type="application/json" id="snapshot">' + data + '</script>\n<script src="vendor/three.js">')
html = re.sub(r'<script src="([\w./-]+\.js)"></script>', inline, html)
html = html.replace("script-src 'self'", 'script-src ' + ' '.join(hashes))
assert 'id="snapshot"' in html and hashes and '<script src=' not in html
print(html)
