"""Собрать статический сайт из планировки, без Blender и локального снимка."""
import hashlib
import shutil
import sys
import modules
from pathlib import Path

walk = Path(__file__).resolve().parent
plan = walk.parent / 'plan'
site = Path(sys.argv[1])
if not all(path.is_file() for path in modules.files.values()):
    sys.exit('Нужны зависимости виджета. Выполните npm ci --prefix furniture-lib')
site.mkdir()
for name, source in modules.files.items():
    target = site/'modules'/name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def copy(source, target, patterns):
    target.mkdir(parents=True, exist_ok=True)
    for pattern in patterns:
        for path in source.glob(pattern):
            if path.name not in {'vendor-entry.js', 'model.js', 'plan-scene.js'} or source == plan:
                shutil.copyfile(path, target / path.name)


copy(plan, site, ['products.json', '*.html', '*.css', '*.js'])
copy(plan/'history', site/'history', ['*.html', '*.js', '*.css', '*.svg', '*.webp'])
copy(plan/'covers', site/'covers', ['*.webp'])
for variant in plan.glob('e[0-9][0-9]'):
    copy(variant, site/variant.name, ['index.html', '*.webp'])

app = site/'walk'
copy(walk, app, ['*.js', '*.html', '*.css'])
copy(walk/'vendor', app/'vendor', ['three.js', 'three.LICENSE'])
for folder in ('apartment', 'core', 'voxel', 'ui'):
    copy(walk.parent/'game'/folder, site/'game'/folder, ['*.js','*.css'])
# В Pages корень plan/ совпадает с корнем сайта.
voxel = app/'voxel.html'
voxel.write_text(voxel.read_text().replace('href="../plan/', 'href="../').replace('src="../plan/', 'src="../'))
page = app/'index.html'
model = app/'apartment.glb'
shutil.copyfile(walk/model.name, model)
version = hashlib.sha256(model.read_bytes()).hexdigest()[:12]
loader = hashlib.sha256((app/'app.js').read_bytes()).hexdigest()[:12]
html = page.read_text().replace('../plan/', '../')
html = html.replace('<script src="app.js">', f'<script src="app.js?v={loader}" data-model="{model.name}?v={version}">')
assert 'data-model="apartment.glb?' in html and not (app/'model.js').exists()
page.write_text(html)

# Обновляем словарь, интерфейс и его загрузчики одновременно, даже при тёплом кеше.
for file in [*site.glob('*.html'),app/'index.html',app/'voxel.html']:
    html = file.read_text()
    for src in ('english.js','language.js','home.js','home-link.js','../english.js','../language.js','../game/ui/viewer.js'):
        tag = f'src="{src}"'
        if tag in html:
            digest = hashlib.sha256((file.parent/src).read_bytes()).hexdigest()[:12]
            html = html.replace(tag, f'src="{src}?v={digest}"')
    file.write_text(html)
