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
DZ = .35  # nâng toàn bộ phần trên thân
parts = []
parts.append(blob('than', (0, 0, 2.6 + DZ), (2.3, 1.55, 1.45)))                    # thân trứng nằm ngang, to hơn
for x, y, r, h in ((1.05, .85, .52, 1.75), (1.05, -.85, .52, 1.75), (-1.05, .9, .58, 1.75), (-1.05, -.9, .58, 1.75)):
    parts.append(blob('chan', (x, y, .6 + h/2 + .1), (r, r, h/2 + .2)))               # trụ chân thẳng, bo đầu
parts.append(tube_rounded('co', [(1.15, 0, 3.15 + DZ, 1.05), (1.55, 0, 3.7 + DZ, .92), (1.95, 0, 4.2 + DZ, .78), (2.4, 0, 4.7 + DZ, .7), (2.8, 0, 5.0 + DZ, .62)]))
parts.append(blob('dau', (3.0, 0, 4.98 + DZ), (.98, .74, .72), rot=(0, -8, 0)))
parts.append(blob('tran', (3.35, 0, 5.2 + DZ - .02), (.85, .62, .55), rot=(0, -10, 0)))   # lấp chỗ thắt giữa mắt và mũi        # sọ to
parts.append(blob('moom', (3.75, 0, 4.92 + DZ), (.92, .66, .55), rot=(0, -6, 0)))      # mõm dài, tròn
TAIL = ((-2.45, 2.85, .78), (-3.25, 3.25, .62), (-3.95, 3.8, .5), (-4.5, 4.4, .4), (-4.9, 5.05, .32))
for (x, z, r) in TAIL:
    parts.append(blob('duoi', (x, 0, z + DZ), (r*1.05, r, r)))                        # đuôi: cầu to dần đều về thân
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
CUT_C, CUT_S, CUT_A = Vector((4.0, 0, 5.0)), Vector((1.0, .46, .17)), 16
cut_parts = [blob('cut', CUT_C, CUT_S, rot=(0, CUT_A, 0))]
for sy in (1, -1): cut_parts.append(blob('cutc', (3.15, sy*.5, 5.15), (.3, .19, .1), rot=(0, 0, 0)))

bpy.ops.object.select_all(action='DESELECT')
for o in cut_parts: o.select_set(True)
bpy.context.view_layer.objects.active = cut_parts[0]; bpy.ops.object.join()
cut = bpy.context.active_object
bo = body.modifiers.new('bo', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cut; bo.solver = 'EXACT'; bo.use_self = True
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
# dải kem: khoảng cách tới đường giữa bụng (cằm -> cổ trước -> ngực -> bụng -> đuôi), cắt theo đường cong trơn
def _ray(o, d):
    ok, loc, nrm, _ = body.ray_cast(Vector(o), Vector(d)); return loc if ok else None
mid = []
for x in (3.9, 3.6, 3.3, 3.0, 2.7, 2.4):                       # cằm: bắn từ dưới lên
    l = _ray((x + .013, .011, -3), (0, 0, 1)); 
    if l and l.z > 3.5: mid.append((l, .62))
for z in (4.05, 3.9, 3.7, 3.5, 3.3, 3.1, 2.9, 2.7):             # cổ trước: bắn từ trước ra sau
    l = _ray((7, .011, z + DZ - .35), (-1, 0, 0))
    if l: mid.append((l, .62 + (3.0 - min(z, 3.0)) * .0))
for x in (1.35, 1.1, .8, .5, .2, -.1, -.4, -.7, -1.0, -1.3, -1.6, -1.9):  # bụng: bắn từ dưới lên
    l = _ray((x + .013, .011, -3), (0, 0, 1))
    if l and l.z > 1.5: mid.append((l, 1.05))
def seg_d(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.dot(ab)))); return (p - (a + ab*t)).length, t
def cream_v(v):
    if abs(v.co.y) > .6 and v.co.z < 2.0: return 0.0
    best = 9.0; wbest = .6
    for i in range(len(mid) - 1):
        a_, wa = mid[i]; b_, wb = mid[i+1]
        if (a_ - b_).length > 1.5: continue                       # bỏ đoạn nhảy giữa hai nhóm
        d, t = seg_d(v.co, a_, b_)
        w = wa + (wb - wa)*t
        if d - w < best - wbest: best, wbest = d, w
    return max(0.0, min(1.0, (wbest - best) / .12 + .5))
vals = [cream_v(v) for v in bm.verts]
from mathutils import Euler
rot_inv = Euler((0, math.radians(CUT_A), 0)).to_matrix().inverted()
for f in bm.faces:
    c = f.calc_center_median(); k = sum(vals[v.index] for v in f.verts) / len(f.verts)
    q = rot_inv @ (c - CUT_C); d = Vector((q.x/CUT_S.x, q.y/CUT_S.y, q.z/CUT_S.z)).length
    f.material_index = 2 if (.94 < d < 1.06 and c.x > 3.4) else (1 if k > .5 else 0)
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
for (x, y, z, r) in ((-.5, -1, 3.35, .42), (.5, -1, 2.55, .3), (-1.3, -1, 3.45, .32), (.5, -1, 3.75, .22), (-1.9, -1, 3.0, .26),
                     (-.4, 1, 3.1, .42), (.4, 1, 3.55, .28), (-1.3, 1, 3.2, .32), (.7, 1, 2.5, .26)):
    loc, nrm = hit(x, y*5, z, (0, -y, 0))
    if loc:
        d = blob('spot', (0, 0, 0), (r, r, .03), dspot, seg=28, ring=6); on_surface(d, loc, nrm, -.005)
for (x, r) in [(-.8, .19), (-1.6, .18)] + [(t[0], .12 + t[2]*.1) for t in TAIL]:
    loc, nrm = hit(x, 0, 14, (0, 0, -1))
    if loc: blob('bi', loc + Vector((0, 0, r*.45)), (r, r, r), red)
topz = hit(2.95, 0, 14, (0, 0, -1))[0].z
for s in (1, -1):
    for k_ in range(18):
        loc, n = hit(3.05, s*4, topz - .22 - k_*.03, (0, -s, 0))
        if loc: break
    c = loc - n*.03
    blob('eye', c, (.29, .27, .33), white)
    d = Vector((.55, s*.8, .0)).normalized()
    blob('iris', c + d*.18, (.22, .11, .26), navy, (0, 0, -s*40))
    blob('pupil', c + d*.24, (.16, .08, .2), black, (0, 0, -s*40))
    blob('shine', c + d*.3 + Vector((0, 0, .1)), (.065, .04, .08), white)
    blob('shine2', c + d*.3 + Vector((-.03, 0, -.08)), (.035, .025, .04), white)
    loc, n = hit(4.35, s*.16, 14, (0, 0, -1))
    if loc: blob('mui', loc, (.05, .06, .025), dspot)
tong = blob('luoi', (4.05, 0, 4.9), (.55, .3, .09), mat('tg', '#f28b9b', .4), (0, 16, 0))
# =============================================================== GIÀY
shoe_w, sole_b, lace = mat('shoe', '#f6f6f6', .25, 0, .5), mat('sole', '#2457b5', .5), mat('lace', '#2e63c4', .5)
def shoe(x, y, rr, sx):
    blob('de', (x + .2, y, .17), (rr + .4, rr + .05, .16), sole_b, seg=40, ring=14)               # đế xanh
    blob('mui', (x + .45, y, .42), (rr + .42, rr + .02, .3), shoe_w)                               # mũi giày tròn
    blob('got', (x - .05, y, .62), (rr + .02, rr, .45), shoe_w)                                     # cổ giày
    torus('vien', (x - .05, y, .98), rr - .06, .06, sole_b)                                         # viền cổ giày xanh
    for k in range(3): blob('day', (x + .22 + k*.17, y, .73 - k*.0 + .07*(2-k)*0 ), (.05, rr*.62, .045), lace, (0, 32, 0))
for x, y, rr in ((1.05, .85, .52), (1.05, -.85, .52), (-1.05, .9, .58), (-1.05, -.9, .58)): shoe(x, y, rr, 1)
# =============================================================== NÓN CÓI + KÍNH
straw, red2, brown, gold, silver, glass = mat('straw', '#dcb36a', .85), mat('band', '#c42a2a', .45), mat('brown', '#7a4423', .5, 0, .3), mat('gold', '#eab524', .2, 1.0), mat('si', '#c4c8d0', .15, 1.0), mat('gl', '#16233b', .03)
hz = hit(2.95, 0, 14, (0, 0, -1))[0].z
H = Vector((2.7, 0, hz - .12))
hat_parts = [blob('crown', (0, 0, .28), (.9, .85, .7), straw), blob('brim', (0, 0, 0), (1.32, 1.27, .09), straw)]
hat_parts += [torus('rim', (0, 0, 0), 1.28, .08, straw), torus('band', (0, 0, .28), .88, .1, red2), torus('hstrap', (0, 0, .45), .86, .05, brown)]
for s in (1, -1):
    hat_parts += [torus('gring', (.84, s*.34, .55), .22, .05, silver, (0, 78, 0)), blob('glens', (.86, s*.34, .55), (.05, .19, .19), glass)]
hat_parts += [torus('gbridge', (.9, 0, .55), .08, .03, brown, (0, 80, 0))]
bpy.ops.object.select_all(action='DESELECT')
for o in hat_parts: o.select_set(True)
bpy.context.view_layer.objects.active = hat_parts[0]; bpy.ops.object.join()
hat = bpy.context.active_object; hat.name = 'non'
hat.location = H; hat.rotation_euler = [math.radians(a) for a in (4, -22, 0)]
# =============================================================== VÒNG CỔ DA + CHUÔNG, TÚI, CHĂN, CÁNH
def strap(name, center, phi, material, off=.03, half=.1, thick=.04, n=96, studs=None, zmin=None):
    u, v = Vector((0, 1, 0)), Vector((math.sin(math.radians(phi)), 0, math.cos(math.radians(phi))))
    pts = []
    for i in range(n):
        a = 2*math.pi*i/n; dd = u*math.cos(a) + v*math.sin(a)
        loc, nrm = hit(*(Vector(center) + dd*8), tuple(-dd))
        if loc and (zmin is None or loc.z > zmin): pts.append((loc + nrm*off, nrm))
    b_ = bmesh.new(); rings = []
    for i, (p, nr) in enumerate(pts):
        t = (pts[(i+1) % len(pts)][0] - pts[i-1][0]).normalized(); w2 = t.cross(nr).normalized()
        rings.append([b_.verts.new(p + nr*math.cos(2*math.pi*k/10)*thick + w2*math.sin(2*math.pi*k/10)*half) for k in range(10)])
    for i in range(len(rings) if zmin is None else len(rings) - 1):
        for k in range(10): b_.faces.new((rings[i][k], rings[i][(k+1) % 10], rings[(i+1) % len(rings)][(k+1) % 10], rings[(i+1) % len(rings)][k]))
    new_obj(name, b_, material)
    if studs:
        for i in range(0, len(pts), 6): blob('dinh', pts[i][0] + pts[i][1]*.035, (.04, .04, .04), gold, seg=12, ring=8)
    return [p for p, _ in pts]
collar = strap('vongco', (1.45, 0, 3.75 + .0), -62, brown, studs=True)
front = max(collar, key=lambda p: p.x - abs(p.y)*2)
torus('bring', front + Vector((0, 0, -.1)), .07, .025, gold, (90, 0, 0))
bc = front + Vector((.04, 0, -.55))
cyl('chuong', bc, .3, .34, gold, r2=.17, seg=40)                      # thân chuông loe ra phía dưới
blob('chuongdinh', bc + Vector((0, 0, .17)), (.17, .17, .12), gold)
torus('chuongmep', bc + Vector((0, 0, -.17)), .3, .035, gold)
blob('chuongbi', bc + Vector((0, 0, -.25)), (.09, .09, .09), gold)
strap('daytui', (-.1, 0, 3.7), -14, brown, zmin=3.0)
sz = 3.05
sat = (-.1, hit(-.1, -8, sz, (0, 1, 0))[0].y - .16, sz)
box('tui', sat, (1.3, .5, 1.0), brown, bevel=.12)
box('nap', (sat[0], sat[1] - .04, sat[2] + .32), (1.34, .54, .46), brown, bevel=.09)
for dx in (-.34, .34): box('khoa', (sat[0] + dx, sat[1] - .29, sat[2] + .12), (.14, .05, .24), gold, bevel=.012)
blob('huyhieu', (sat[0], sat[1] - .27, sat[2] - .2), (.27, .025, .24), white)
cyl('nui', (sat[0] - .06, sat[1] - .3, sat[2] - .24), .17, .03, mat('pg', '#2e9a68', .5), (90, 0, 0), seg=3)
cyl('nui2', (sat[0] + .08, sat[1] - .3, sat[2] - .27), .11, .03, mat('pg2', '#1f7a52', .5), (90, 0, 0), seg=3)
bz = hit(-.7, 0, 14, (0, 0, -1))[0].z + .3
cyl('chan', (-.7, 0, bz), .42, 1.7, mat('or', '#e8892b', .7), (90, 0, 0))
for sy in (-1, 1):
    torus('xoan', (-.7, sy*.86, bz), .2, .06, mat('o2', '#c9701c', .7), (90, 0, 0)); torus('xoan2', (-.7, sy*.86, bz), .1, .05, mat('o3', '#c9701c', .7), (90, 0, 0))
for dy in (-.5, .5): torus('daychan', (-.7, dy, bz), .43, .06, brown, (90, 0, 0))
wingm, stripe = mat('wg', '#f6f1e8', .3), mat('st', '#d8453a', .4)
for s in (1, -1):
    loc, nrm = hit(.55, s*.6, 14, (0, 0, -1))
    if loc:
        blob('canh', loc + Vector((0, s*.35, .45)), (.55, .07, .62), wingm, (s*-35, 0, 0))
        blob('soc', loc + Vector((.02, s*.38, .52)), (.3, .08, .12), stripe, (s*-35, 0, 22))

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
def shot(name, az, el, dist=16, target=(.2, 0, 3.7)):
    a, e = math.radians(az - 90), math.radians(el); t = Vector(target)
    cam.location = t + Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/dino_out/cocai2-{name}.png'; bpy.ops.render.render(write_still=True)
shot('34', 38, 12); shot('ben', 0, 4, 17); shot('dau', 38, 8, 8, (3.0, 0, 5.2))
print('tris', sum(len(p.vertices)-2 for p in body.data.polygons), 'objs', len(bpy.data.objects))
