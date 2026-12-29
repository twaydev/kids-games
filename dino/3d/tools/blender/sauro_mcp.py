# Khủng long cổ dài "thám hiểm" dựng qua Blender MCP (execute_code), theo ảnh mẫu Tung gửi 29/12:
# thân xanh ngọc liền khối (skin + subsurf), bụng kem, đốm tối, đuôi cong có bi đỏ, miệng mở cười,
# nón cói + kính, túi da, cuộn chăn, dây ngực có chuông, giày thể thao. +X là hướng mũi, Z lên.
import bpy, bmesh, math
from mathutils import Vector

def lin(h):
    h = h.lstrip('#'); return [(int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)] + [1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene
def mat(name, color, rough=.55, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m

# ---------------- khung skin
verts, edges, idx, rxy = [], [], {}, {}
def add(n, x, y, z, r, ry=None):
    idx[n] = len(verts); verts.append((x, y, z)); rxy[n] = (r, ry if ry else r)
def link(a, b): edges.append((idx[a], idx[b]))
spine = [('t6', -4.15, 0, 4.4, .07), ('t5', -3.85, 0, 3.9, .16), ('t4', -3.35, 0, 3.4, .3), ('t3', -2.6, 0, 2.95, .48),
         ('t2', -1.8, 0, 2.6, .7), ('hip', -.8, 0, 2.45, 1.0, .95), ('belly', .0, 0, 2.4, 1.1, 1.0), ('chest', .85, 0, 2.6, .95, .88),
         ('n1', 1.4, 0, 3.35, .56, .52), ('n2', 1.75, 0, 4.15, .46, .43), ('n3', 2.1, 0, 4.75, .42, .4),
         ('skull', 2.6, 0, 5.15, .74, .68), ('snout', 3.2, 0, 5.0, .46, .41), ('nose', 3.55, 0, 5.0, .22, .2)]
for s in spine: add(*s)
for a, b in zip(spine, spine[1:]): link(a[0], b[0])
add('j0', 2.55, 0, 4.6, .25, .4); add('j1', 3.05, 0, 4.25, .19, .32); add('j2', 3.4, 0, 4.2, .13, .23)
link('skull', 'j0'); link('j0', 'j1'); link('j1', 'j2')
for g, sn in ((1, 'L'), (-1, 'R')):
    add('sf'+sn, .75, g*.42, 2.0, .6); link('chest', 'sf'+sn)
    add('kf'+sn, .85, g*.72, 1.3, .42); link('sf'+sn, 'kf'+sn); add('af'+sn, .85, g*.74, .75, .4); link('kf'+sn, 'af'+sn)
    add('sr'+sn, -.8, g*.38, 2.0, .72); link('hip', 'sr'+sn)
    add('kr'+sn, -.8, g*.74, 1.3, .46); link('sr'+sn, 'kr'+sn); add('ar'+sn, -.8, g*.78, .75, .43); link('kr'+sn, 'ar'+sn)
# nâng cả thân lên .45 (trừ khớp gối và cổ chân) để lộ chân dài hơn
for n, i in idx.items():
    if not n.startswith(('kf', 'af', 'kr', 'ar')):
        x_, y_, z_ = verts[i]; verts[i] = (x_, y_, z_ + .45)
me = bpy.data.meshes.new('body'); me.from_pydata(verts, edges, [])
ob = bpy.data.objects.new('sauro', me); sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
sk = ob.modifiers.new('skin', 'SKIN'); sk.use_smooth_shade = True
K = 1.3
for n, i in idx.items():
    k = K if not n.startswith('t') or n in ('t2', 't3') else 1.1
    me.skin_vertices[0].data[i].radius = (rxy[n][0]*k, rxy[n][1]*k)
me.skin_vertices[0].data[idx['hip']].use_root = True
ss = ob.modifiers.new('sub', 'SUBSURF'); ss.levels = 2; ss.render_levels = 2
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = nm; me = nm
bm0 = bmesh.new(); bm0.from_mesh(me)
bmesh.ops.remove_doubles(bm0, verts=bm0.verts, dist=1e-4)
bd0 = [e for e in bm0.edges if e.is_boundary]
if bd0: bmesh.ops.holes_fill(bm0, edges=bd0, sides=64)
bmesh.ops.recalc_face_normals(bm0, faces=bm0.faces)
print('biên hở trước remesh:', len(bd0), 'non-manifold:', len([e for e in bm0.edges if not e.is_manifold]))
bm0.to_mesh(me); bm0.free()
# remesh voxel gộp lại thành một khối sạch (bỏ nếp gấp ở khớp), làm mịn rồi giảm mặt
rm = ob.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .055; rm.adaptivity = 0.0
sm = ob.modifiers.new('sm', 'SMOOTH'); sm.factor = .9; sm.iterations = 30
dc = ob.modifiers.new('dc', 'DECIMATE'); dc.ratio = .22
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = nm; me = nm
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bd = [e for e in bm.edges if e.is_boundary]
if bd: bmesh.ops.holes_fill(bm, edges=bd, sides=64)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for _ in range(3):
    new = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / max(1, len(v.link_edges)), .35) for v in bm.verts}
    for v, c in new.items(): v.co = c
bm.normal_update(); bm.verts.ensure_lookup_table()
# ---- màu: bụng + mặt trước cổ kem, đốm tối hai bên
teal, cream, spot = Vector(lin('#1fb3a6')[:3]), Vector(lin('#efdfae')[:3]), Vector(lin('#0c7a74')[:3])
dots = [(-.1, 1, 2.55, .42), (.5, 1, 2.0, .3), (-.8, 1, 2.8, .26), (.2, 1, 3.0, .2), (-1.5, 1, 2.6, .26), (1.1, 1, 2.6, .18)]
dots += [(x, -1, z, r) for x, _, z, r in [(-.1, 0, 2.1, .42), (.5, 0, 2.9, .28), (-.8, 0, 2.0, .3), (-1.6, 0, 2.7, .24)]]
def val(v):
    n = v.normal; p = v.co
    belly = max(0.0, min(1.0, (-n.z - .15) / .35))
    neckf = 0.0
    if 2.2 < p.z < 4.3: neckf = max(0.0, min(1.0, (n.x - .45) / .25))
    return max(belly, neckf)
vals = [val(v) for v in bm.verts]
adj = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
for _ in range(6): vals = [(vals[i] + sum(vals[j] for j in adj[i])) / (1 + len(adj[i])) for i in range(len(vals))]
cols = []
for i, v in enumerate(bm.verts):
    c = teal.lerp(cream, vals[i])
    for dx, sy, dz, r in dots:
        if v.co.y * sy > .3:
            d = math.hypot(v.co.x - dx, v.co.z - dz)
            if d < r: c = c.lerp(spot, max(0, min(1, (r - d) / (r * .18))) * (1 - vals[i]))
    cols.append(c)
bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = True
att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(cols): att.data[i].color = (c.x, c.y, c.z, 1)
m = bpy.data.materials.new('skin'); m.use_nodes = True
b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .45
vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
m.node_tree.links.new(vc.outputs['Color'], b.inputs['Base Color'])
ob.data.materials.append(m); bpy.context.view_layer.update()

# ---------------- hàm dựng phụ kiện
def link_obj(name, bm_, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    m_ = bpy.data.meshes.new(name); bm_.to_mesh(m_); bm_.free()
    o = bpy.data.objects.new(name, m_); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; o.scale = scale
    for p in m_.polygons: p.use_smooth = smooth
    o.data.materials.append(material); return o
def blob(name, loc, size, material, rot=(0, 0, 0)):
    b_ = bmesh.new(); bmesh.ops.create_uvsphere(b_, u_segments=28, v_segments=18, radius=1)
    return link_obj(name, b_, material, loc, rot, size)
def torus(name, loc, major, minor, material, rot=(0, 0, 0), scale=(1, 1, 1), n=40, m=12):
    b_ = bmesh.new(); vs = []
    for i in range(n):
        row = []
        for j in range(m):
            u, v = 2*math.pi*i/n, 2*math.pi*j/m
            row.append(b_.verts.new(((major + minor*math.cos(v))*math.cos(u), (major + minor*math.cos(v))*math.sin(u), minor*math.sin(v))))
        vs.append(row)
    for i in range(n):
        for j in range(m): b_.faces.new((vs[i][j], vs[(i+1) % n][j], vs[(i+1) % n][(j+1) % m], vs[i][(j+1) % m]))
    return link_obj(name, b_, material, loc, rot, scale)
def cyl(name, loc, r, depth, material, rot=(0, 0, 0), scale=(1, 1, 1), seg=32, r2=None):
    b_ = bmesh.new(); bmesh.ops.create_cone(b_, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    return link_obj(name, b_, material, loc, rot, scale)
def box(name, loc, size, material, rot=(0, 0, 0), bevel=.03):
    b_ = bmesh.new(); bmesh.ops.create_cube(b_, size=1)
    o = link_obj(name, b_, material, loc, rot, size, smooth=False)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel / max(size); bv.segments = 3
    return o
def hit(x, y, z, d):
    # lệch nhẹ để tia không trượt đúng lưới voxel
    ok, loc, nrm, _ = ob.ray_cast(Vector((x + .0137, y + .0113, z + .0071)), Vector(d)); return (loc, nrm) if ok else (None, None)

white, black = mat('w', '#ffffff', .2), mat('k', '#0d0d16', .1)
straw, red, brown, gold = mat('straw', '#d9b46a', .9), mat('red', '#c9302c', .5), mat('brown', '#6b3d1f', .6), mat('gold', '#e6b422', .25, 1.0)
blue, orange, silver, glass = mat('blue', '#2a5db0', .6), mat('or', '#e8892b', .8), mat('si', '#b8bcc4', .25, 1.0), mat('gl', '#18233a', .05)
pink, tong = mat('pk', '#e2687a', .5), mat('tg', '#f08a98', .5)

# ---- giày
for s in (1, -1):
    for x in (.9, -.75):
        y = s * (.74 if x > 0 else .78)
        blob('shoe', (x + .13, y, .27), (.62, .46, .3), white)
        blob('sole', (x + .13, y, .08), (.66, .5, .1), blue)
        for k in range(3): blob('lace', (x + .0 + k*.13, y, .54 - k*.01), (.035, .32, .03), blue, (0, 15, 0))
# ---- bi đỏ trên đuôi
for i in range(11):
    x = -4.0 + i * .32 if False else None
for t in (-.3, -1.2, -1.9, -2.5, -3.0, -3.45, -3.8, -4.05):
    # rơi tia từ trên xuống ở x cho trước (đuôi cong lên nên dùng tia chéo từ phía sau-trên)
    loc, nrm = hit(t, 0, 8, (0, 0, -1))
    if loc: blob('ball', loc + nrm*.02, (.14 + max(0, .06*(1 + t/2.5)) * .3,)*3, red)
# ---- mắt, mũi, miệng
navy, shine_b = mat('nv', '#0a1530', .08), mat('sb', '#5aa0ff', .1)
for s in (1, -1):
    topz = hit(2.8, 0, 12, (0, 0, -1))[0].z
    for k_ in range(14):
        loc, n = hit(2.95, s*3, topz - .32 - k_*.04, (0, -s, 0))
        if loc: break
    c = loc - n*.02
    blob('eye', c, (.31, .3, .34), white)
    d = Vector((.62, s*.78, .0)).normalized()
    blob('iris', c + d*.2, (.23, .12, .25), navy, (0, 0, -s*40))
    blob('pupil', c + d*.26, (.17, .09, .2), black, (0, 0, -s*40))
    blob('shine', c + d*.33 + Vector((.0, 0, .11)), (.07, .04, .08), white)
    blob('shine2', c + d*.33 + Vector((-.02, 0, -.1)), (.04, .025, .045), white)
    blob('shine3', c + d*.31 + Vector((.0, 0, -.14)), (.12, .03, .04), shine_b)
    loc, n = hit(3.5, s*.12, 12, (0, 0, -1))
    if loc: blob('nostril', loc, (.04, .05, .02), mat('nn', '#0c7a74', .5))
# miệng mở cười: lòng miệng hồng, lưỡi
blob('mouth', (3.0, 0, 5.15), (.62, .4, .22), pink, (0, 22, 0))
blob('tongue', (3.08, 0, 5.0), (.4, .24, .1), tong, (0, 22, 0))
# ---- nón cói + kính
hat = (2.45, 0, hit(2.55, 0, 12, (0, 0, -1))[0].z + .1)
blob('crown', (hat[0], 0, hat[2] + .12), (.66, .64, .5), straw)
blob('brim', (hat[0], 0, hat[2] + .0), (.95, .93, .07), straw)
torus('brimrim', (hat[0], 0, hat[2]), .95, .06, straw)
torus('band', (hat[0], 0, hat[2] + .17), .65, .075, red)
torus('strap', (hat[0], 0, hat[2] + .3), .62, .04, brown)
for s in (1, -1):
    torus('gring', (hat[0] + .58, s*.22, hat[2] + .36), .15, .035, silver, (0, 80, 0))
    blob('glens', (hat[0] + .6, s*.22, hat[2] + .36), (.04, .13, .13), glass)

def strap(name, center, phi, material, off=.035, half=.085, thick=.035, n=72):
    """Dây da ôm sát thân: dò bề mặt theo vòng nghiêng phi độ quanh center rồi kéo ống dẹt."""
    u, v = Vector((0, 1, 0)), Vector((math.sin(math.radians(phi)), 0, math.cos(math.radians(phi))))
    pts = []
    for i in range(n):
        a = 2*math.pi*i/n; dd = u*math.cos(a) + v*math.sin(a)
        loc, nrm = hit(*(Vector(center) + dd*7), tuple(-dd))
        pts.append((loc + nrm*off, nrm) if loc else None)
    pts = [p for p in pts if p]
    b_ = bmesh.new(); rings = []
    for i, (p, nr) in enumerate(pts):
        t = (pts[(i+1) % len(pts)][0] - pts[i-1][0]).normalized(); w2 = t.cross(nr).normalized()
        ring = []
        for k in range(8):
            th = 2*math.pi*k/8
            ring.append(b_.verts.new(p + nr*math.cos(th)*thick + w2*math.sin(th)*half))
        rings.append(ring)
    for i in range(len(rings)):
        for k in range(8): b_.faces.new((rings[i][k], rings[i][(k+1) % 8], rings[(i+1) % len(rings)][(k+1) % 8], rings[(i+1) % len(rings)][k]))
    link_obj(name, b_, material)
    return [p for p, _ in pts]
chest_pts = strap('chest', (.85, 0, 3.05), 14, brown)
strap('sstrap', (-.3, 0, 3.15), -22, brown)
# ---- túi da ở bên -y (phía camera)
sz = 2.5
sat = (-.1, hit(-.1, -6, sz, (0, 1, 0))[0].y - .13, sz)
box('satchel', sat, (1.0, .38, .8), brown, bevel=.1)
box('flap', (sat[0], sat[1] - .03, sat[2] + .26), (1.02, .4, .36), brown, bevel=.07)
for dx in (-.28, .28): box('buckle', (sat[0] + dx, sat[1] - .22, sat[2] + .1), (.11, .04, .18), gold, bevel=.01)
blob('patch', (sat[0], sat[1] - .2, sat[2] - .17), (.19, .02, .17), white)
blob('patch2', (sat[0], sat[1] - .22, sat[2] - .15), (.11, .015, .1), mat('pg', '#2e9a68', .6))
# ---- cuộn chăn trên lưng
bz = hit(-.6, 0, 12, (0, 0, -1))[0].z + .22
cyl('bedroll', (-.6, 0, bz), .34, 1.3, orange, (90, 0, 0))
torus('roll1', (-.6, -.66, bz), .17, .05, mat('o2', '#c9701c', .8), (90, 0, 0))
torus('roll2', (-.6, -.66, bz), .08, .04, mat('o3', '#c9701c', .8), (90, 0, 0))
for dy in (-.4, .4): torus('rstrap', (-.6, dy, bz), .34, .045, brown, (90, 0, 0))
# ---- cánh trắng nhỏ trên lưng
wingm, stripe = mat('wg', '#f6f1e8', .35), mat('st', '#d8453a', .4)
for s in (1, -1):
    loc, nrm = hit(.55, s*.45, 12, (0, 0, -1))
    if loc:
        blob('wing', loc + Vector((0, s*.22, .12)), (.62, .3, .05), wingm, (s*28, -8, 0))
        blob('wstripe', loc + Vector((.0, s*.24, .16)), (.3, .08, .05), stripe, (s*28, -8, 12))
# ---- chuông treo dưới dây ngực
front = [p for p in chest_pts if abs(p.y) < .3]
bp = max(front, key=lambda p: p.x) if front else Vector((1.5, -.1, 2.3))
torus('bring', bp + Vector((.0, 0, -.04)), .05, .02, gold, (90, 0, 0))
blob('bell', bp + Vector((.04, 0, -.27)), (.2, .2, .18), gold)
blob('bellball', bp + Vector((.04, 0, -.47)), (.06, .06, .06), gold)

# ---------------- cảnh + render
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#c9d3ee'); w.node_tree.nodes['Background'].inputs[1].default_value = .7
bm_ = bmesh.new(); bmesh.ops.create_grid(bm_, x_segments=1, y_segments=1, size=200)
gr = link_obj('ground', bm_, mat('gr', '#c5ccea', .35)); 
for loc, e, rot in (((5, -6, 9), 600, (50, 0, 35)), ((-7, 5, 5), 200, (60, 0, -130)), ((3, 6, 6), 150, (-50, 0, 20))):
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 8
    lo = bpy.data.objects.new('l', ld); lo.location = loc; lo.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(lo)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 900, 760
sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.2
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
import os; os.makedirs('/tmp/dino_out', exist_ok=True)
def shot(name, az, el, dist=18, target=(.3, 0, 3.3)):
    a, e = math.radians(az - 90), math.radians(el); t = Vector(target)
    cam.location = t + Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/dino_out/mcp-cocai-{name}.png'; bpy.ops.render.render(write_still=True)
shot('34', 38, 14); shot('ben', 0, 5); shot('dau', 55, 8, 8, (2.6, 0, 5.45))
print('tris', sum(len(p.vertices)-2 for p in ob.data.polygons), 'objs', len(bpy.data.objects))
