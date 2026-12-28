"""Явный список ресурсов виджета, общий для локального сервера и Pages."""
import json
from pathlib import Path

project = Path(__file__).resolve().parents[1]
widget = project / 'furniture-lib'
three = widget / 'node_modules/three'
entry = project / 'furniture/entry-wardrobe'

files = {name: widget/name for name in (
    'viewer.js', 'assembly.js', 'drawing.js', 'fastenings.js',
    'parametric/resolve.js', 'parametric/catalog-v1.json', 'parametric/examples/wardrobe.json',
)}
files.update({
    'steps.json': entry/'assembly-r02.json',
    'three.module.min.js': three/'build/three.module.min.js',
    'three.core.min.js': three/'build/three.core.min.js',
    'OrbitControls.js': three/'examples/jsm/controls/OrbitControls.js',
    'three.LICENSE': three/'LICENSE',
})

# Каждая карточка ссылается на конкретную редакцию, ранние версии остаются в Git.
for item in json.loads((project/'plan/products.json').read_text()):
    files['products/'+item['id']+'.json'] = project/'furniture'/item['file']
    if 'unfolded' in item:
        files['products/'+item['id']+'-open.json'] = project/'furniture'/item['unfolded']
