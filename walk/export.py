"""Выполняется только в фоновом Blender. Все изменения остаются в памяти."""
import sys
from pathlib import Path
import bpy

assert bpy.app.background
target, requested = sys.argv[sys.argv.index('--') + 1:]
scenes = bpy.data.scenes
scene = scenes.get(requested) if requested else next(
    (s for s in scenes if s.name.casefold() in ('tour', 'прогулка', 'день', '03 • день')),
    bpy.context.scene)
if scene is None:
    raise ValueError(f'Нет сцены {requested}. Доступны {list(scenes.keys())}')
bpy.context.window.scene = scene
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')

# В исходном проекте у внутренних дверей и входной двери одинаковые имена.
leaves = [o for o in scene.objects if o.name.startswith(('Полотно • закрыто','Балконная дверь'))]
doors = [o for o in leaves if min(o.dimensions.xy) < .055]
for obj in scene.objects:
    if obj.hide_render or not obj.visible_get() or obj.get('tour_hide') or obj in doors:
        continue
    if obj.name.startswith('Ручка') and any((obj.location - d.location).length < .51 for d in doors):
        continue
    if obj.type == 'CAMERA' and obj.data.type != 'PERSP':
        continue
    if obj.type in {'MESH','CURVE','SURFACE','FONT','CAMERA','EMPTY'}:
        obj.select_set(True)
assert any(o.type=='MESH' for o in bpy.context.selected_objects)
# У процедурных материалов проекта есть цвет образца, но нет растровой карты.
for m in bpy.data.materials:
    if not m.node_tree:
        continue
    nodes = m.node_tree.nodes
    if any(n.type == 'TEX_IMAGE' for n in nodes):
        continue
    for n in nodes:
        if n.type == 'BSDF_PRINCIPLED':
            base = n.inputs['Base Color']
            if base.is_linked:
                m.node_tree.links.remove(base.links[0])
                base.default_value = m.diffuse_color
            for edge in list(n.inputs['Normal'].links):
                m.node_tree.links.remove(edge)
assert bpy.ops.export_scene.gltf(filepath=target, export_format='GLB',use_selection=True,
    use_active_scene=True, export_apply=True, export_cameras=True, export_animations=False,
    export_lights=False, export_yup=True, export_extras=False)=={'FINISHED'}
assert Path(target).stat().st_size>100
print('Сцена:',scene.name,'объектов:',len(bpy.context.selected_objects))
