# T-Rex hoạt hình dựng qua Blender MCP (execute_code): khung xương "skin modifier" + subsurf cho khối liền,
# mắt/răng/vuốt là mảnh phụ. +X là hướng mũi, Z lên.
import bpy, bmesh, math
from mathutils import Vector

def lin(h):
    h = h.lstrip('#'); return [(int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)] + [1]

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene

def mat(name, color, rough=.7):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough
    return m

# ---- thân liền khối bằng skin
P = {}  # tên -> (x,y,z,r)
def mirror(n): return {k + n: v for k, v in {}.items()}
spine = [('t5', -3.7, 0, .95, .06), ('t4', -2.9, 0, 1.2, .16), ('t3', -2.1, 0, 1.45, .3), ('t2', -1.3, 0, 1.65, .5),
         ('hip', -.4, 0, 1.75, .78), ('belly', .5, 0, 1.65, .9), ('chest', 1.25, 0, 1.9, .72),
         ('neck', 1.75, 0, 2.4, .42), ('skull', 2.4, 0, 3.0, .75), ('snout', 3.2, 0, 2.95, .5), ('nose', 3.85, 0, 2.9, .3)]
K = 1.2
verts, radii, edges = [], [], []
idx = {}
def add(n, x, y, z, r):
    idx[n] = len(verts); verts.append((x, y, z)); radii.append(r)
for n, x, y, z, r in spine: add(n, x, y, z, r)
for a, b in zip(spine, spine[1:]): edges.append((idx[a[0]], idx[b[0]]))
for s, sn in ((1, 'L'), (-1, 'R')):
    leg = [('th', -.3, s*.7, 1.45, .46), ('kn', .25, s*.78, .95, .36), ('an', -.15, s*.74, .42, .24), ('ft', .3, s*.74, .14, .2)]
    prev = 'hip'
    for n, x, y, z, r in leg:
        add(n + sn, x, y, z, r); edges.append((idx[prev], idx[n + sn])); prev = n + sn
    arm = [('a1', 1.3, s*.5, 1.5, .16), ('a2', 1.6, s*.6, 1.1, .1), ('a3', 1.75, s*.6, .95, .11)]
    prev = 'chest'; K2 = 1
    for n, x, y, z, r in arm:
        add(n + sn, x, y, z, r); edges.append((idx[prev], idx[n + sn])); prev = n + sn

me = bpy.data.meshes.new('body'); me.from_pydata(verts, edges, [])
ob = bpy.data.objects.new('trex', me); sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
sk = ob.modifiers.new('skin', 'SKIN'); sk.use_smooth_shade = True
for i, r in enumerate(radii):
    sv = me.skin_vertices[0].data[i]; sv.radius = (r*K, r*K)
me.skin_vertices[0].data[idx['hip']].use_root = True
for n, ry in (('skull', .62), ('snout', .42), ('nose', .2), ('chest', .62), ('belly', .8), ('hip', .66)):
    me.skin_vertices[0].data[idx[n]].radius = (radii[idx[n]]*K, ry*K)
ss = ob.modifiers.new('sub', 'SUBSURF'); ss.levels = 2; ss.render_levels = 2
dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg)
nm = bpy.data.meshes.new_from_object(ev); ob.modifiers.clear(); ob.data = nm; me = nm
for p in me.polygons: p.use_smooth = True

# màu: lưng xanh, bụng nhạt theo pháp tuyến Z
m = bpy.data.materials.new('skin'); m.use_nodes = True
nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .65
g = nt.nodes.new('ShaderNodeNewGeometry'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(g.outputs['Normal'], sp.inputs[0]); nt.links.new(sp.outputs['Z'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Base Color'])
cr.color_ramp.elements[0].position = -.45; cr.color_ramp.elements[0].color = lin('#f3e7a6')
cr.color_ramp.elements[1].position = -.2; cr.color_ramp.elements[1].color = lin('#62b848')
ob.data.materials.append(m)

def blob(name, loc, size, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.shade_smooth(); o.data.materials.append(material); return o
def horn(name, base, tip, r, material, n=10):
    d = Vector(tip) - Vector(base)
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=0, depth=d.length, location=(Vector(base) + d/2))
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); bpy.ops.object.shade_smooth(); o.data.materials.append(material); return o

white, black, cream, dark, eyecol = mat('w', '#ffffff', .3), mat('k', '#15151f', .2), mat('c', '#fff3cf', .5), mat('d', '#3e8a2e'), mat('e', '#ff9b2f', .3)
for s in (1, -1):
    blob('eye', (2.95, s*.5, 3.4), (.26, .22, .28), white)
    blob('iris', (3.15, s*.63, 3.44), (.15, .1, .18), eyecol, (0, 0, s*10))
    blob('pupil', (3.26, s*.67, 3.45), (.08, .06, .12), black)
    blob('shine', (3.3, s*.69, 3.52), (.035, .03, .045), white)
    blob('nostril', (3.62, s*.12, 3.02), (.05, .05, .04), dark)
    for k in range(4):  # răng trên
        horn('tooth', (3.0 + k*.2, s*.27, 2.66), (3.0 + k*.2, s*.27, 2.5), .05, white, 8)
    for k, dy in enumerate((-.05, .05)):  # vuốt tay
        horn('claw', (1.74, s*.6 + dy, .95), (1.88, s*.6 + dy*1.8, .8), .035, cream, 6)
    for k in (-1, 0, 1):  # vuốt chân
        horn('toe', (.4, s*.74 + k*.14, .17), (.72, s*.74 + k*.2, .1), .07, cream, 8)
    blob('cheek', (2.9, s*.62, 2.85), (.2, .08, .13), mat('ch', '#ff9a8a', .8))
# hàm dưới
blob('jaw', (3.15, 0, 2.52), (.75, .3, .12), cream)
for i in range(7):  # gai lưng
    x = -2.4 + i * .55; z = 1.88 + .35 * (1 - abs(i - 3) / 4) - .1 * i / 6
    horn('spike', (x, 0, z - .1 + (0.0)), (x - .08, 0, z + .25), .1, dark, 8)
for o in [o for o in bpy.data.objects if o.name.startswith(('spike',))]:
    pass

# ---- cảnh + render
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#bfe3f5'); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
bpy.ops.mesh.primitive_plane_add(size=200); gr = bpy.context.active_object
gr.data.materials.append(mat('grass', '#f1e3b5', .9))
for loc, e, rot in (((4, -6, 8), 900, (50, 0, 35)), ((-6, 4, 5), 300, (60, 0, -130))):
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 8
    lo = bpy.data.objects.new('l', ld); lo.location = loc; lo.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(lo)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 900, 640; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 55

def shot(name, az, el, dist=17, target=(0, 0, 1.7)):
    a, e = math.radians(az - 90), math.radians(el); t = Vector(target)
    cam.location = t + Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/dino_out/mcp-{name}.png'; bpy.ops.render.render(write_still=True)
import os; os.makedirs('/tmp/dino_out', exist_ok=True)
shot('trex-ben', 0, 8); shot('trex-34', 38, 18); shot('trex-dau', 70, 10, 9, (2.6, 0, 2.7))
print('tris', sum(len(p.vertices)-2 for p in ob.data.polygons))
