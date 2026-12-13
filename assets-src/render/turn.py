# Giro del frasco en Cycles, fondo transparente. Uso: blender -b selvatica.blend -P turn.py -- <salida> <capa: body|cap> <inicio> <fin> [muestras]
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
out, layer, first, last = args[0], args[1], int(args[2]), int(args[3])
samples = int(args[4]) if len(args) > 4 else 96
FRAMES = 48
s = bpy.context.scene
s.frame_set(0)
for o in s.objects:
    if o.animation_data: o.animation_data.action = None
rig = bpy.data.objects['BottleRig']
rig.location = (0, 0, 0); rig.rotation_euler = (0, 0, 0)
body = ['glass', 'liquid', 'label', 'collar', 'nozzle']
keep = set(body + ['cap'])
for o in s.objects:
    if o.type == 'MESH': o.hide_render = o.name not in keep
for name in keep:
    bpy.data.objects[name].hide_render = False
    bpy.data.objects[name].visible_camera = (name == 'cap') == (layer == 'cap')
bpy.data.objects['cap'].location.z = 2.12
bpy.data.objects['cap'].hide_render = layer == 'body'  # si no, sombrea el atomizador aunque no se vea
bpy.data.objects['key_softbox'].data.energy *= 0.6
# Entorno: el HDR de estudio del frasco (el mismo que usa la web)
w = s.world
env = next(n for n in w.node_tree.nodes if n.type == 'TEX_ENVIRONMENT')
env.image = bpy.data.images.load(bpy.path.abspath('//env/bottle_reflect.hdr'), check_existing=True)
next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs['Strength'].default_value = 1.5
bpy.data.objects['backlight'].data.energy *= 2.2
# Tubo del atomizador (no está modelado): plástico translúcido del atomizador al fondo
bpy.ops.mesh.primitive_cylinder_add(radius=0.016, depth=1.88, location=(0, 0, 1.06), vertices=24)
tube = bpy.context.active_object; tube.parent = rig; tube.visible_camera = layer == 'body'
tm = bpy.data.materials.new('Tube'); tm.use_nodes = True
bsdf = next(n for n in tm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = (0.85, 0.9, 0.85, 1); bsdf.inputs['Roughness'].default_value = 0.25
bsdf.inputs['Transmission Weight'].default_value = 0.6
tube.data.materials.append(tm)
s.render.film_transparent = True
cam_data = bpy.data.cameras.new('TurnCam'); cam_data.lens = 85; cam_data.sensor_fit = 'VERTICAL'; cam_data.sensor_height = 24
cam = bpy.data.objects.new('TurnCam', cam_data); s.collection.objects.link(cam)
cam.location = (0, -12, 1.5); cam.rotation_euler = (math.radians(90), 0, 0)
s.camera = cam
r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = 960, 1200, 100
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
s.cycles.samples = samples; s.cycles.use_denoising = True
s.cycles.max_bounces = 24; s.cycles.transmission_bounces = 24; s.cycles.transparent_max_bounces = 24; s.cycles.glossy_bounces = 8
try: s.view_settings.view_transform = 'AgX'
except TypeError: pass
for f in range(first, last + 1):
    rig.rotation_euler.z = f / FRAMES * 2 * math.pi
    r.filepath = f'{out}/{layer}_{f:02d}.png'
    bpy.ops.render.render(write_still=True)
    print('DONE', layer, f, flush=True)
