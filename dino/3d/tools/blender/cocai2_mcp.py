# Khủng long cổ dài thám hiểm, dựng LẠI TỪ ĐẦU theo ảnh mẫu (29/12), qua Blender MCP (execute_code).
# Cách dựng như mẫu: thân trứng to + 4 trụ chân bo đầu + cổ loe + đầu thuôn + đuôi chuỗi cầu nhỏ dần,
# gộp bằng voxel remesh thành một khối bóng; màu là vật liệu riêng, ranh giới sắc nét; miệng là hốc cắt thật.
import bpy, bmesh, math
from mathutils import Vector

def lin(h):
    h = h.lstrip('#'); return [(int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)] + [1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
sc = bpy.context.scene
def mat(name, color, rough=.45, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    try: b.inputs['Coat Weight'].default_value = coat
    except Exception: pass
    return m
def new_obj(name, bm_, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    from mathutils import Matrix, Euler
    mt = Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal(Vector((*scale, 1)))
    bm_.transform(mt)  # nướng vị trí/xoay/tỉ lệ vào lưới, vật thể giữ ma trận đơn vị
    m_ = bpy.data.meshes.new(name); bm_.to_mesh(m_); bm_.free()
    o = bpy.data.objects.new(name, m_); sc.collection.objects.link(o)
    for p in m_.polygons: p.use_smooth = smooth
    if material: o.data.materials.append(material)
    return o
def blob(name, loc, size, material=None, rot=(0, 0, 0), seg=32, ring=20):
    b_ = bmesh.new(); bmesh.ops.create_uvsphere(b_, u_segments=seg, v_segments=ring, radius=1)
    return new_obj(name, b_, material, loc, rot, size)
def torus(name, loc, major, minor, material, rot=(0, 0, 0), scale=(1, 1, 1), n=48, m=14):
    b_ = bmesh.new(); vs = []
    for i in range(n):
        row = []
        for j in range(m):
            u, v = 2*math.pi*i/n, 2*math.pi*j/m
            row.append(b_.verts.new(((major + minor*math.cos(v))*math.cos(u), (major + minor*math.cos(v))*math.sin(u), minor*math.sin(v))))
        vs.append(row)
    for i in range(n):
        for j in range(m): b_.faces.new((vs[i][j], vs[(i+1) % n][j], vs[(i+1) % n][(j+1) % m], vs[i][(j+1) % m]))
    return new_obj(name, b_, material, loc, rot, scale)
def cyl(name, loc, r, depth, material, rot=(0, 0, 0), scale=(1, 1, 1), seg=40, r2=None):
    b_ = bmesh.new(); bmesh.ops.create_cone(b_, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    return new_obj(name, b_, material, loc, rot, scale)
def box(name, loc, size, material, rot=(0, 0, 0), bevel=.05):
    b_ = bmesh.new(); bmesh.ops.create_cube(b_, size=1)
    o = new_obj(name, b_, material, loc, rot, size, smooth=False)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 4
    return o
def tube_rounded(name, pts, sides=32):
    """Ống thuôn có hai đầu tròn; pts = [(x,y,z,r)]."""
    b_ = bmesh.new(); P = [Vector(p[:3]) for p in pts]; rings = []
    for i, p in enumerate(pts):
        t = (P[min(i+1, len(P)-1)] - P[max(i-1, 0)]).normalized()
        up = Vector((0, 1, 0)); a = t.cross(up).normalized(); b2 = t.cross(a).normalized()
        rings.append([b_.verts.new(P[i] + (a*math.cos(2*math.pi*k/sides) + b2*math.sin(2*math.pi*k/sides)) * p[3]) for k in range(sides)])
    for i in range(len(rings)-1):
        for k in range(sides): b_.faces.new((rings[i][k], rings[i][(k+1) % sides], rings[i+1][(k+1) % sides], rings[i+1][k]))
    b_.faces.new(rings[0][::-1]); b_.faces.new(rings[-1])
    return new_obj(name, b_, None)

# =============================================================== KHỐI CHÍNH (gộp)
parts = []
parts.append(blob('than', (0, 0, 2.55), (2.05, 1.4, 1.3)))                       # thân trứng nằm ngang
for x, y, r, h in ((.95, .75, .5, 1.25), (.95, -.75, .5, 1.25), (-.95, .8, .55, 1.25), (-.95, -.8, .55, 1.25)):
    parts.append(blob('chan', (x, y, .75 + h/2 + .1), (r, r, h/2 + .15)))              # trụ chân bo đầu
parts.append(tube_rounded('co', [(1.05, 0, 3.0, .95), (1.45, 0, 3.55, .78), (1.85, 0, 4.1, .62), (2.2, 0, 4.55, .52)]))  # cổ to loe vào thân
parts.append(blob('dau', (2.75, 0, 4.85, ), (.78, .66, .62), rot=(0, -8, 0)))         # sọ
parts.append(blob('moom', (3.4, 0, 4.7), (.62, .5, .44), rot=(0, -8, 0)))            # mõm tròn
for (x, z, r) in ((-2.25, 2.8, .72), (-2.95, 3.1, .56), (-3.5, 3.6, .44), (-3.9, 4.2, .34), (-4.1, 4.85, .26)):
    parts.append(blob('duoi', (x, 0, z), (r*1.05, r, r)))                            # đuôi: chuỗi cầu nhỏ dần
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.active_object; body.name = 'cocai'
bpy.context.view_layer.update()
rm = body.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .05; rm.adaptivity = 0
sm = body.modifiers.new('sm', 'SMOOTH'); sm.factor = .6; sm.iterations = 8
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); body.modifiers.clear(); body.data = nm
# hốc miệng: cắt thật, nghiêng xuống phía trước
cut = blob('cut', (3.55, 0, 4.42), (.72, .36, .2), rot=(0, 18, 0))
bo = body.modifiers.new('bo', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cut; bo.solver = 'EXACT'
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); body.modifiers.clear(); body.data = nm
bpy.data.objects.remove(cut)
sb = body.modifiers.new('sub0', 'SUBSURF'); sb.levels = 1; sb.render_levels = 1
dg = bpy.context.evaluated_depsgraph_get()
nm = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); body.modifiers.clear(); body.data = nm
me = body.data
# ---- vật liệu theo vùng, ranh giới sắc nét (giá trị làm mượt rồi cắt ngưỡng)
M_TEAL, M_CREAM, M_PINK = mat('teal', '#20b6a8', .35, 0, .3), mat('cream', '#f0e0b0', .4, 0, .2), mat('pink', '#df6f80', .45)
for m_ in (M_TEAL, M_CREAM, M_PINK): me.materials.append(m_)
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.normal_update()
def cream_v(v):
    n, p = v.normal, v.co
    b = max(0.0, min(1.0, (-n.z - .02) / .25)) if (p.z > 1.75 and abs(p.y) < 1.2 and -1.5 < p.x < 2.4) else 0.0
    t = max(0.0, min(1.0, (n.x - .35) / .2)) if (2.5 < p.z < 4.6 and .6 < p.x < 2.45) else 0.0
    ch = max(0.0, min(1.0, (-n.z - .3) / .2)) if (p.x > 2.4 and p.z < 4.7) else 0.0
    return max(b, t, ch)
vals = [cream_v(v) for v in bm.verts]
adj = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
for _ in range(14): vals = [(vals[i] + sum(vals[j] for j in adj[i])) / (1 + len(adj[i])) for i in range(len(vals))]
cc, cs = Vector((3.55, 0, 4.42)), Vector((.72*1.18, .36*1.35, .2*1.7))
for f in bm.faces:
    c = f.calc_center_median(); k = sum(vals[v.index] for v in f.verts) / len(f.verts)
    d = Vector(((c.x - cc.x)/cs.x, (c.y - cc.y)/cs.y, (c.z - cc.z)/cs.z)).length
    f.material_index = 2 if d < 1.0 and c.x > 3.0 else (1 if k > .5 else 0)
    f.smooth = True
bm.to_mesh(me); bm.free()
bpy.context.view_layer.update()

def hit(x, y, z, d):
    ok, loc, nrm, _ = body.ray_cast(Vector((x + .0137, y + .0113, z + .0071)), Vector(d)); return (loc, nrm) if ok else (None, None)
def on_surface(o, loc, nrm, offset=.0):
    o.location = loc + nrm*offset; o.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler()

# =============================================================== ĐỐM, BI ĐỎ, MẮT, LƯỠI
white, black, navy = mat('w', '#ffffff', .15), mat('k', '#05060c', .08), mat('nv', '#0b1830', .06)
red, dspot = mat('red', '#d4322f', .3, 0, .4), mat('spot', '#0f8f86', .4, 0, .3)
for (x, y, z, r) in ((-.2, -1, 2.9, .38), (.5, -1, 2.0, .28), (-.9, -1, 3.1, .3), (.4, -1, 3.3, .2), (-1.5, -1, 2.4, .26), (.0, -1, 2.2, .18),
                     (-.4, 1, 2.7, .38), (.4, 1, 3.2, .26), (-1.2, 1, 2.8, .3), (.6, 1, 2.1, .24)):
    loc, nrm = hit(x, y*5, z, (0, -y, 0))
    if loc:
        d = blob('spot', (0, 0, 0), (r, r, .03), dspot, seg=28, ring=6); on_surface(d, loc, nrm, -.005)
for (x, r) in ((-1.0, .17), (-1.9, .17), (-2.45, .16), (-3.0, .15), (-3.5, .14), (-3.9, .13), (-4.1, .12)):
    loc, nrm = hit(x, 0, 12, (0, 0, -1))
    if loc: blob('bi', loc + nrm*(r*.3), (r, r, r), red)
topz = hit(2.8, 0, 12, (0, 0, -1))[0].z
for s in (1, -1):
    for k_ in range(18):
        loc, n = hit(2.95, s*4, topz - .22 - k_*.03, (0, -s, 0))
        if loc: break
    c = loc - n*.03
    blob('eye', c, (.36, .33, .4), white)
    d = Vector((.55, s*.8, .0)).normalized()
    blob('iris', c + d*.22, (.27, .13, .31), navy, (0, 0, -s*40))
    blob('pupil', c + d*.29, (.2, .1, .24), black, (0, 0, -s*40))
    blob('shine', c + d*.36 + Vector((0, 0, .13)), (.08, .045, .1), white)
    blob('shine2', c + d*.36 + Vector((-.03, 0, -.1)), (.04, .03, .05), white)
    loc, n = hit(3.9, s*.14, 12, (0, 0, -1))
    if loc: blob('mui', loc, (.05, .06, .025), dspot)
tong = blob('luoi', (3.5, 0, 4.2), (.48, .26, .12), mat('tg', '#f28b9b', .4), (0, 14, 0))
# khoé miệng cong lên (nụ cười)
for s in (1, -1):
    loc, nrm = hit(3.0, s*4, 4.3, (0, -s, 0))
    if loc:
        pts = [Vector((loc.x + k*.12, loc.y, loc.z + .0 + (k-.0)**2*.02 - .0)) for k in range(-1, 3)]
        b_ = bmesh.new(); rings = []
        for i, p in enumerate(pts):
            rings.append([b_.verts.new(p + Vector((math.cos(2*math.pi*k/8)*.0, s*.02, 0)) + Vector((0, s*.02, 0)) + Vector((0, math.cos(2*math.pi*k/8)*.025, math.sin(2*math.pi*k/8)*.025))) for k in range(8)])
        for i in range(len(rings)-1):
            for k in range(8): b_.faces.new((rings[i][k], rings[i][(k+1) % 8], rings[i+1][(k+1) % 8], rings[i+1][k]))
        new_obj('khoe', b_, mat('lip', '#0f8f86', .4))

# =============================================================== GIÀY
shoe_w, sole_b, lace = mat('shoe', '#f6f6f6', .25, 0, .5), mat('sole', '#2457b5', .5), mat('lace', '#2e63c4', .5)
for x, y, rr in ((.95, .75, .5), (.95, -.75, .5), (-.95, .8, .55), (-.95, -.8, .55)):
    blob('giay', (x + .1, y, .48), (rr + .22, rr + .06, .4), shoe_w)
    blob('de', (x + .1, y, .2), (rr + .27, rr + .11, .15), sole_b)
    for k in range(3): blob('day', (x + .02 + k*.17, y, .84 - k*.02), (.045, rr*.7, .04), lace, (0, 12, 0))
# =============================================================== NÓN CÓI + KÍNH
straw, red2, brown, gold, silver, glass = mat('straw', '#dcb36a', .85), mat('band', '#c42a2a', .45), mat('brown', '#7a4423', .5, 0, .3), mat('gold', '#eab524', .2, 1.0), mat('si', '#c4c8d0', .15, 1.0), mat('gl', '#16233b', .03)
hz = hit(2.7, 0, 12, (0, 0, -1))[0].z
H = Vector((2.5, 0, hz + .08))
hat_parts = [blob('crown', (0, 0, .28), (.9, .85, .7), straw), blob('brim', (0, 0, 0), (1.32, 1.27, .09), straw)]
hat_parts += [torus('rim', (0, 0, 0), 1.28, .08, straw), torus('band', (0, 0, .28), .88, .1, red2), torus('hstrap', (0, 0, .45), .86, .05, brown)]
for s in (1, -1):
    hat_parts += [torus('gring', (.84, s*.34, .55), .22, .05, silver, (0, 78, 0)), blob('glens', (.86, s*.34, .55), (.05, .19, .19), glass)]
hat_parts += [torus('gbridge', (.9, 0, .55), .08, .03, brown, (0, 80, 0))]
bpy.ops.object.select_all(action='DESELECT')
for o in hat_parts: o.select_set(True)
bpy.context.view_layer.objects.active = hat_parts[0]; bpy.ops.object.join()
hat = bpy.context.active_object; hat.name = 'non'
hat.location = H; hat.rotation_euler = [math.radians(a) for a in (6, -16, 0)]
# =============================================================== VÒNG CỔ DA + CHUÔNG, TÚI, CHĂN, CÁNH
def strap(name, center, phi, material, off=.03, half=.1, thick=.04, n=96, studs=None):
    u, v = Vector((0, 1, 0)), Vector((math.sin(math.radians(phi)), 0, math.cos(math.radians(phi))))
    pts = []
    for i in range(n):
        a = 2*math.pi*i/n; dd = u*math.cos(a) + v*math.sin(a)
        loc, nrm = hit(*(Vector(center) + dd*8), tuple(-dd))
        if loc: pts.append((loc + nrm*off, nrm))
    b_ = bmesh.new(); rings = []
    for i, (p, nr) in enumerate(pts):
        t = (pts[(i+1) % len(pts)][0] - pts[i-1][0]).normalized(); w2 = t.cross(nr).normalized()
        rings.append([b_.verts.new(p + nr*math.cos(2*math.pi*k/10)*thick + w2*math.sin(2*math.pi*k/10)*half) for k in range(10)])
    for i in range(len(rings)):
        for k in range(10): b_.faces.new((rings[i][k], rings[i][(k+1) % 10], rings[(i+1) % len(rings)][(k+1) % 10], rings[(i+1) % len(rings)][k]))
    new_obj(name, b_, material)
    if studs:
        for i in range(0, len(pts), 6): blob('dinh', pts[i][0] + pts[i][1]*.035, (.04, .04, .04), gold, seg=12, ring=8)
    return [p for p, _ in pts]
collar = strap('vongco', (1.35, 0, 3.4), -62, brown, studs=True)
front = max(collar, key=lambda p: p.x - abs(p.y)*2)
torus('bring', front + Vector((0, 0, -.12)), .07, .025, gold, (90, 0, 0))
blob('chuong', front + Vector((.04, 0, -.42)), (.26, .26, .24), gold)
blob('chuongbi', front + Vector((.04, 0, -.68)), (.08, .08, .08), gold)
strap('daytui', (-.1, 0, 3.4), -20, brown)
sz = 2.7
sat = (-.1, hit(-.1, -8, sz, (0, 1, 0))[0].y - .16, sz)
box('tui', sat, (1.3, .5, 1.0), brown, bevel=.12)
box('nap', (sat[0], sat[1] - .04, sat[2] + .32), (1.34, .54, .46), brown, bevel=.09)
for dx in (-.34, .34): box('khoa', (sat[0] + dx, sat[1] - .29, sat[2] + .12), (.14, .05, .24), gold, bevel=.012)
blob('huyhieu', (sat[0], sat[1] - .27, sat[2] - .22), (.26, .025, .22), white)
blob('nui', (sat[0], sat[1] - .3, sat[2] - .2), (.15, .02, .13), mat('pg', '#2e9a68', .5))
bz = hit(-.7, 0, 12, (0, 0, -1))[0].z + .28
cyl('chan', (-.7, 0, bz), .42, 1.7, mat('or', '#e8892b', .7), (90, 0, 0))
for sy in (-1, 1):
    torus('xoan', (-.7, sy*.86, bz), .2, .06, mat('o2', '#c9701c', .7), (90, 0, 0)); torus('xoan2', (-.7, sy*.86, bz), .1, .05, mat('o3', '#c9701c', .7), (90, 0, 0))
for dy in (-.5, .5): torus('daychan', (-.7, dy, bz), .43, .06, brown, (90, 0, 0))
wingm, stripe = mat('wg', '#f6f1e8', .3), mat('st', '#d8453a', .4)
for s in (1, -1):
    loc, nrm = hit(.65, s*.6, 12, (0, 0, -1))
    if loc:
        blob('canh', loc + Vector((0, s*.25, .16)), (.8, .36, .06), wingm, (s*30, -8, 0))
        blob('soc', loc + Vector((.0, s*.28, .2)), (.36, .1, .06), stripe, (s*30, -8, 12))

# =============================================================== CẢNH + RENDER
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#cfd6f0'); w.node_tree.nodes['Background'].inputs[1].default_value = .9
bm_ = bmesh.new(); bmesh.ops.create_grid(bm_, x_segments=1, y_segments=1, size=200)
new_obj('nen', bm_, mat('nen', '#cdd5f3', .3))
for loc, e, rot in (((5, -7, 9), 900, (50, 0, 35)), ((-7, 5, 6), 300, (60, 0, -130)), ((4, 7, 6), 250, (-50, 0, 20))):
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 9
    lo = bpy.data.objects.new('l', ld); lo.location = loc; lo.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(lo)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.device = 'CPU'
try: sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 1000, 900
sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.1
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
import os; os.makedirs('/tmp/dino_out', exist_ok=True)
def shot(name, az, el, dist=15, target=(.2, 0, 3.4)):
    a, e = math.radians(az - 90), math.radians(el); t = Vector(target)
    cam.location = t + Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/dino_out/cocai2-{name}.png'; bpy.ops.render.render(write_still=True)
shot('34', 38, 12); shot('ben', 0, 4, 17); shot('dau', 50, 6, 9, (2.9, 0, 4.9))
print('tris', sum(len(p.vertices)-2 for p in body.data.polygons), 'objs', len(bpy.data.objects))
