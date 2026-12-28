"""Явный список ресурсов виджета, общий для локального сервера и Pages."""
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
    'entry.json': entry/'r02.json',
    'steps.json': entry/'assembly-r02.json',
    'three.module.min.js': three/'build/three.module.min.js',
    'three.core.min.js': three/'build/three.core.min.js',
    'OrbitControls.js': three/'examples/jsm/controls/OrbitControls.js',
    'three.LICENSE': three/'LICENSE',
})
