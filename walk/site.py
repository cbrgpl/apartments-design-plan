"""Собрать статический сайт из планировки, без Blender и локального снимка."""
import shutil
import sys
from pathlib import Path

walk = Path(__file__).resolve().parent
plan = walk.parent / 'plan'
site = Path(sys.argv[1])
site.mkdir()


def copy(source, target, patterns):
    target.mkdir(parents=True, exist_ok=True)
    for pattern in patterns:
        for path in source.glob(pattern):
            if path.name not in {'vendor-entry.js', 'model.js'} or source == plan:
                shutil.copyfile(path, target / path.name)


copy(plan, site, ['*.html', '*.css', '*.js'])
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
voxel.write_text(voxel.read_text().replace('src="../plan/', 'src="../'))
page = app/'index.html'
sources = ['../model.js', '../proposal.js', '../rooms.js', '../game/apartment/blocks.js', 'plan-scene.js']
scripts = ''.join(f'<script src="{name}"></script>\n' for name in sources)
page.write_text(page.read_text().replace('<script src="app.js">', scripts+'<script src="app.js">'))
assert 'plan-scene.js' in page.read_text() and not (app/'model.js').exists()
