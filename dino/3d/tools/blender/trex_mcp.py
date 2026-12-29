# T-Rex hoạt hình dựng qua Blender MCP (execute_code), vòng 2.
# Thân/đuôi/cổ/đầu/hàm/chân là MỘT khối liền (skin modifier + subsurf); màu bụng làm bằng vertex color đã làm mượt.
# Mắt, gai, răng, vuốt đặt theo tia dò bề mặt (ray_cast) nên bám sát da, không lơ lửng. +X là hướng mũi, Z lên.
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

# ---------------------------------------------------------------- khung xương skin (x, y, z, bán kính)
K = 1.0
verts, radii, edges, idx, rxy = [], [], [], {}, {}
def add(n, x, y, z, r, ry=None):
    idx[n] = len(verts); verts.append((x, y, z)); radii.append(r); rxy[n] = (r, ry if ry else r)
def link(a, b): edges.append((idx[a], idx[b]))

spine = [('t6', -4.2, 0, 1.55, .05), ('t5', -3.5, 0, 1.75, .13), ('t4', -2.7, 0, 1.95, .27), ('t3', -1.9, 0, 2.1, .44),
         ('t2', -1.1, 0, 2.2, .66), ('hip', -.3, 0, 2.3, .95, .8), ('belly', .55, 0, 2.3, 1.0, .85),
         ('chest', 1.3, 0, 2.55, .82, .68), ('neck', 1.85, 0, 3.05, .55, .46),
         ('skull', 2.5, 0, 3.55, 1.1, .85), ('snout', 3.3, 0, 3.5, .62, .5), ('nose', 3.95, 0, 3.45, .34, .3)]
for s in spine: add(*s)
for a, b in zip(spine, spine[1:]): link(a[0], b[0])
# hàm dưới nối vào sọ
add('j0', 2.6, 0, 3.0, .3, .5); add('j1', 3.3, 0, 3.0, .2, .4); add('j2', 3.8, 0, 3.1, .12, .26)
link('skull', 'j0'); link('j0', 'j1'); link('j1', 'j2')
for sgn, sn in ((1, 'L'), (-1, 'R')):
    add('hp'+sn, -.3, sgn*.45, 2.25, .55); link('hip', 'hp'+sn)
    prev = 'hp'+sn
    for n, x, y, z, r in (('th', -.25, sgn*.8, 1.95, .62), ('kn', .4, sgn*.9, 1.35, .46), ('an', -.1, sgn*.82, .62, .27), ('ft', .35, sgn*.82, .2, .26), ('tz', .85, sgn*.84, .17, .2)):
        add(n+sn, x, y, z, r); link(prev, n+sn); prev = n+sn
    add('sh'+sn, 1.35, sgn*.38, 2.45, .3); link('chest', 'sh'+sn)
    prev = 'sh'+sn
    for n, x, y, z, r in (('a1', 1.45, sgn*.55, 2.15, .2), ('a2', 1.8, sgn*.62, 1.75, .13), ('a3', 1.95, sgn*.62, 1.5, .13)):
        add(n+sn, x, y, z, r); link(prev, n+sn); prev = n+sn

me = bpy.data.meshes.new('body'); me.from_pydata(verts, edges, [])
ob = bpy.data.objects.new('trex', me); sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
sk = ob.modifiers.new('skin', 'SKIN'); sk.use_smooth_shade = True
for n, i in idx.items():
    me.skin_vertices[0].data[i].radius = rxy[n]
me.skin_vertices[0].data[idx['hip']].use_root = True
ss = ob.modifiers.new('sub', 'SUBSURF'); ss.levels = 2; ss.render_levels = 2
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = nm; me = nm
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bd = [e for e in bm.edges if e.is_boundary]
if bd: bmesh.ops.holes_fill(bm, edges=bd, sides=64)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# làm mịn nhẹ thêm bằng Laplace để bỏ vết gấp ở chỗ nối chân/thân
for _ in range(3):
    new = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / max(1, len(v.link_edges)), .35) for v in bm.verts}
    for v, c in new.items(): v.co = c
bm.normal_update()
# màu bụng: độ "hướng xuống" của pháp tuyến, làm mượt 6 vòng
vals = {v: max(0.0, min(1.0, (-v.normal.z - .12) / .35)) for v in bm.verts}
for _ in range(6):
    vals = {v: (vals[v] + sum(vals[e.other_vert(v)] for e in v.link_edges)) / (1 + len(v.link_edges)) for v in bm.verts}
bm.to_mesh(me); bm.free()
green, cream = Vector(lin('#58b43e')[:3]), Vector(lin('#f1e0a2')[:3])
att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, v in enumerate(me.vertices):
    t = vals_i = None
bm2 = bmesh.new(); bm2.from_mesh(me); bm2.verts.ensure_lookup_table()
# (vals gắn theo vị trí; dựng lại bảng theo chỉ số đỉnh sau remove_doubles)
bm2.free()
for i, v in enumerate(me.vertices):
    pass
for p in me.polygons: p.use_smooth = True
ob.data = me

# màu theo pháp tuyến đã làm mượt: tính lại trên mesh cuối cùng
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
vals = [max(0.0, min(1.0, (-v.normal.z - .12) / .35)) for v in bm.verts]
adj = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
for _ in range(8):
    vals = [(vals[i] + sum(vals[j] for j in adj[i])) / (1 + len(adj[i])) for i in range(len(vals))]
bm.free()
for k in range(len(me.color_attributes)): pass
att = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i in range(len(me.vertices)):
    t = vals[i]; c = green.lerp(cream, t)
    att.data[i].color = (c.x, c.y, c.z, 1)
m = bpy.data.materials.new('skin'); m.use_nodes = True
b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .62
vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
m.node_tree.links.new(vc.outputs['Color'], b.inputs['Base Color'])
ob.data.materials.append(m)
bpy.context.view_layer.update()

# ---------------------------------------------------------------- phụ kiện bám da
def hit(x, y, z, d):
    ok, loc, nrm, _ = ob.ray_cast(Vector((x, y, z)), Vector(d))
    return (loc, nrm) if ok else (None, None)
def blob(name, loc, size, material, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1)
    m_ = bpy.data.meshes.new(name); bm.to_mesh(m_); bm.free()
    o = bpy.data.objects.new(name, m_); sc.collection.objects.link(o)
    o.location = loc; o.scale = size; o.rotation_euler = [math.radians(a) for a in rot]
    for p in m_.polygons: p.use_smooth = True
    o.data.materials.append(material); return o
def horn(name, base, tip, r, material, n=10):
    base, tip = Vector(base), Vector(tip); d = tip - base
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=0, depth=d.length)
    m_ = bpy.data.meshes.new(name); bm.to_mesh(m_); bm.free()
    o = bpy.data.objects.new(name, m_); sc.collection.objects.link(o)
    o.location = base + d/2; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    for p in m_.polygons: p.use_smooth = True
    o.data.materials.append(material); return o

white, black, cream_m, dark = mat('w', '#ffffff', .25), mat('k', '#15151f', .15), mat('c', '#fff6dc', .5), mat('d', '#2f7d2a')
iris_m, pink = mat('e', '#ff9d2e', .25), mat('ch', '#ff9a8a', .8)
for s in (1, -1):
    # mắt: tâm nằm NGAY trên bề mặt (ray từ ngoài vào), chỉ nửa trước nhô ra
    for z0 in (4.05, 3.95, 3.85, 3.75, 3.65, 3.55, 3.45):
        loc, n = hit(3.05, s*3, z0, (0, -s, 0))
        if loc: break
    c = loc - n * .06
    blob('eye', c, (.24, .21, .25), white)
    d = Vector((.55, s*.8, .1)).normalized()
    blob('iris', c + d * .17, (.13, .07, .15), iris_m, (0, 0, s*-40))
    blob('pupil', c + d * .22, (.075, .045, .1), black, (0, 0, s*-40))
    blob('shine', c + d * .24 + Vector((0, 0, .06)), (.03, .02, .035), white)
    # lông mày hơi nhíu cho dữ dằn dễ thương
    loc, n = hit(3.95, s*.5, 3.5, (-.3, -s*.2, 0)); 
    if loc: blob('nostril', loc + n*(-.01), (.05, .05, .04), dark)
    loc, n = hit(2.95, s*3, 3.4, (0, -s, 0))
    if loc: blob('cheek', loc - n*.01, (.17, .05, .12), pink)
    for k in range(5):  # răng trên, mọc từ môi trên xuống
        x = 2.95 + k*.24
        loc, _ = hit(x, s*.3, 3.0, (0, 0, 1))
        if loc: horn('tooth', loc + Vector((0, 0, -.02)), loc + Vector((.0, 0, -.2)), .06, white, 8)
    for k, dy in enumerate((-.05, .05)):
        horn('claw', (1.95, s*.62 + dy, 1.5), (2.08, s*.62 + dy*2, 1.32), .04, cream_m, 6)
    for k in (-1, 0, 1):
        horn('toe', (1.0, s*.84 + k*.12, .17), (1.3, s*.84 + k*.2, .09), .08, cream_m, 8)
# gai lưng dọc lưng và đuôi: chân gai chìm 0.1 vào da
for i in range(11):
    x = -3.2 + i * .45 if i < 8 else -3.2 + i*.45
    loc, nrm = hit(x, 0, 6, (0, 0, -1))
    if loc:
        sz = .3 * (1 - abs(i - 5) / 9) + .1
        horn('spike', loc - nrm*.12, loc + nrm*sz + Vector((-.06, 0, 0)), .12 * (sz/.4 + .5), dark, 8)

# ---------------------------------------------------------------- cảnh + render
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#cfe6f5'); w.node_tree.nodes['Background'].inputs[1].default_value = .55
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=200)
gm_ = bpy.data.meshes.new('g'); bm.to_mesh(gm_); bm.free()
gr = bpy.data.objects.new('ground', gm_); sc.collection.objects.link(gr)
gr.data.materials.append(mat('grass', '#cfc8b0', .95))
for loc, e, rot in (((5, -6, 9), 450, (50, 0, 35)), ((-7, 5, 5), 140, (60, 0, -130))):
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 8
    lo = bpy.data.objects.new('l', ld); lo.location = loc; lo.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(lo)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 900, 640
sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.3
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 55
import os; os.makedirs('/tmp/dino_out', exist_ok=True)
def shot(name, az, el, dist=19, target=(0, 0, 2.1)):
    a, e = math.radians(az - 90), math.radians(el); t = Vector(target)
    cam.location = t + Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/dino_out/mcp-trex-{name}.png'; bpy.ops.render.render(write_still=True)
shot('ben', 0, 6); shot('34', 38, 16); shot('dau', 62, 8, 9.5, (2.8, 0, 3.3))
print('tris', sum(len(p.vertices)-2 for p in ob.data.polygons))
