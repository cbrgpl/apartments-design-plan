"""Явный список ресурсов виджета, общий для локального сервера и Pages."""
import json
import os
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

def products():
    result = {}
    for item in json.loads((project/'plan/products.json').read_text()):
        key = 'products/' + item['id']
        result[key+'.json'] = project/'furniture'/item['file']
        if 'unfolded' in item:
            result[key+'-open.json'] = project/'furniture'/item['unfolded']
    return result


files.update(products())


if __name__ == '__main__':
    # http.server обслуживает только plan/. Ссылаемся на файлы по одному, без доступа к соседним каталогам.
    for name, source in files.items():
        link = project/'plan/modules'/name
        link.parent.mkdir(parents=True, exist_ok=True)
        if link.is_symlink() and link.resolve() == source.resolve():
            continue
        if link.is_symlink():
            link.unlink()
        link.symlink_to(os.path.relpath(source, link.parent))
