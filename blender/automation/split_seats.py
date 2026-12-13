"""Optional: export a copy of the model with every chair as its own object.
Run: blender -b -P blender/automation/split_seats.py"""
import bpy, bmesh
from pathlib import Path
models = Path(__file__).resolve().parents[2] / "public" / "models"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(models / "theater-auditorium.glb"))
for o in bpy.context.scene.objects:
    o.select_set(o.type == "MESH")
    if o.type == "MESH": bpy.context.view_layer.objects.active = o
bpy.ops.mesh.separate(type="MATERIAL")
seat = next(o for o in bpy.context.scene.objects if o.type == "MESH" and o.active_material.name == "Seat_Red")
bm = bmesh.new(); bm.from_mesh(seat.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
bm.to_mesh(seat.data); bm.free()
bpy.ops.object.select_all(action="DESELECT")
seat.select_set(True); bpy.context.view_layer.objects.active = seat
bpy.ops.mesh.separate(type="LOOSE")
chairs = list(bpy.context.selected_objects)
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
# Blender is Z-up: the front row has the highest Y
chairs.sort(key=lambda o: (-round(o.location.y, 1), o.location.x))
for i, o in enumerate(chairs):
    o.name = f"Seat_{'ABCDEFGHIJKL'[i // 28]}{i % 28 + 1:02d}"
bpy.ops.export_scene.gltf(filepath=str(models / "theater-auditorium-split.glb"))
print(f"Exported {len(chairs)} chairs")
