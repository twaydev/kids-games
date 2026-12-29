# Dựng khủng long mới hoàn toàn bằng Blender (bpy), không dùng lại mẫu của Gobkit hay Quaternius.
# Chạy: python3 dino/3d/tools/blender/build_dinos.py <thư mục ra>
# Mỗi loài là MỘT mesh, màu nằm trong vertex color (một vật liệu => 1 draw call khi đưa vào game).
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix

OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '/tmp/dino_out'
os.makedirs(OUT, exist_ok=True)


def rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x ** 2.2 for x in c] + [1]  # sang không gian tuyến tính


def new_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def paint(ob, color):
    me = ob.data
    att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(me.vertices)):
        att.data[i].color = color
    for p in me.polygons:
        p.use_smooth = True


def blob(name, loc, size, color, rot=(0, 0, 0), seg=14, ring=10):
    """Hình trứng (cầu kéo giãn)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    bm.transform(Matrix.LocRotScale(Vector(loc), None, None) @ Matrix.Identity(4)) if False else None
    ob = new_obj(name, bm)
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.view_layer.update()
    paint(ob, color)
    return ob


def tube(name, pts, color, sides=10, cap_end=True):
    """Ống thuôn theo đường gấp khúc; pts = [(x,y,z,bán kính)]."""
    bm = bmesh.new()
    rings = []
    P = [Vector(p[:3]) for p in pts]
    for i, p in enumerate(pts):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        a = t.cross(up).normalized(); b = t.cross(a).normalized()
        ring = []
        for k in range(sides):
            th = 2 * math.pi * k / sides
            ring.append(bm.verts.new(P[i] + (a * math.cos(th) + b * math.sin(th)) * p[3]))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(sides):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1])
    if cap_end:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm)
    paint(ob, color)
    return ob


def cone(name, base, tip, r, color, sides=8):
    return tube(name, [(*base, r), (*tip, 0.001)], color, sides)


def eyes(side_y, x, z, r=0.16, col='#1b1b2a'):
    out = []
    for s in (-1, 1):
        out.append(blob('eye', (x, s * side_y, z), (r, r * .8, r), rgb('#ffffff'), seg=10, ring=8))
        out.append(blob('pupil', (x + r * .35, s * (side_y + r * .45), z), (r * .55, r * .4, r * .6), rgb(col), seg=8, ring=6))
    return out


def leg(prefix, x, y, hip_z, foot_x, r, col, claw=None, toes=3):
    ob = [tube(prefix, [(x, y, hip_z, r), (x + (foot_x - x) * .4, y * 1.05, hip_z * .5, r * .85), (foot_x, y * 1.08, 0.16, r * .75)], col, 8)]
    ob.append(blob(prefix + 'f', (foot_x + .15, y * 1.08, .1), (.34, r * 1.0, .14), col, seg=10, ring=6))
    return ob


def finish(name, objs, clear_after=True):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    # bù: đặt chân chạm y=0
    bpy.context.view_layer.update()
    zmin = min((ob.matrix_world @ v.co).z for v in ob.data.vertices)
    ob.location.z -= zmin
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.data.materials.append(MAT)
    return ob


def make_mat():
    m = bpy.data.materials.new('Dino')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    col = nt.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Col'
    nt.links.new(col.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.75
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m


# ---------------------------------------------------------------- các loài
# Trục: +X là hướng mũi, Z lên. Đơn vị ~ mét, kích thước theo kiểu hoạt hình đầu to.

def trex():
    g, b, d = rgb('#7bbf4e'), rgb('#e8e0a0'), rgb('#4f8f34')
    o = [blob('body', (0, 0, 1.55), (1.25, .75, .95), g, (0, -8, 0), 18, 12),
         blob('belly', (.15, 0, 1.25), (1.0, .6, .6), b, (0, -8, 0), 14, 10),
         tube('tail', [(-.9, 0, 1.6, .55), (-1.8, 0, 1.45, .4), (-2.7, 0, 1.2, .25), (-3.5, 0, 1.0, .1)], g, 10),
         tube('neck', [(.9, 0, 1.9, .5), (1.25, 0, 2.3, .45)], g, 10, False),
         blob('head', (1.85, 0, 2.55), (.85, .6, .6), g, (0, 6, 0), 18, 12),
         blob('jaw', (1.95, 0, 2.18), (.7, .45, .22), b, (0, -4, 0), 14, 8),
         blob('nose', (2.5, 0, 2.62), (.25, .3, .22), g)]
    o += eyes(.4, 2.1, 2.9, .17)
    for s in (-1, 1):
        o.append(tube('arm', [(1.0, s * .55, 1.5, .1), (1.3, s * .62, 1.25, .08), (1.42, s * .6, 1.1, .07)], d, 6))
        for k, ang in enumerate((-.06, .06)):
            o.append(cone('ac', (1.42, s * .6, 1.1), (1.55, s * .6 + ang, .98), .035, b, 5))
        o.append(tube('thigh', [(-.1, s * .7, 1.5, .55), (.0, s * .78, .9, .42), (.2, s * .8, .25, .32)], g, 10))
        o.append(blob('foot', (.45, s * .8, .12), (.5, .3, .13), d, seg=12, ring=6))
        for k in (-1, 0, 1):
            o.append(cone('claw', (.85, s * .8 + k * .12, .1), (1.02, s * .8 + k * .13, .08), .06, b, 5))
        for k in range(5):  # răng
            o.append(cone('tooth', (1.65 + k * .22, s * .3, 2.22), (1.65 + k * .22, s * .3, 2.08), .04, rgb('#ffffff'), 5))
    for i in range(6):  # gai lưng
        o.append(cone('spike', (-.7 + i * .35, 0, 2.4 - i * .06 - abs(i - 2) * .03), (-.7 + i * .35 - .08, 0, 2.62 - abs(i - 2) * .05), .09, d, 6))
    return finish('trex', o)


def tri():
    g, b, d, h = rgb('#e59a52'), rgb('#f6dfae'), rgb('#b9702f'), rgb('#6a8fd6')
    o = [blob('body', (0, 0, 1.0), (1.35, .95, .8), g, (0, 0, 0), 18, 12),
         blob('belly', (.1, 0, .8), (1.15, .75, .55), b),
         tube('tail', [(-1.2, 0, 1.0, .45), (-2.0, 0, .85, .3), (-2.7, 0, .7, .1)], g, 10),
         blob('head', (1.65, 0, .95), (.7, .5, .5), g, (0, 10, 0), 16, 10),
         blob('beak', (2.2, 0, .85), (.28, .26, .22), d),
         blob('frill', (1.15, 0, 1.3), (.2, 1.0, .9), h, (0, 20, 0), 18, 12)]
    for k in range(9):  # viền đầu
        a = math.radians(-70 + k * 17.5)
        o.append(blob('fr', (1.15 - .05, math.sin(a) * 1.0, 1.3 + math.cos(a) * .9), (.1, .1, .1), rgb('#f6dfae'), seg=8, ring=6))
    o += eyes(.4, 1.9, 1.2, .15)
    for s in (-1, 1):
        o.append(cone('horn', (2.0, s * .22, 1.3), (2.65, s * .32, 1.75), .1, rgb('#fff4d4'), 8))
        o.append(cone('hn', (2.3, 0, 1.0), (2.45, 0, 1.18), .09, rgb('#fff4d4'), 8))
        for fx, fy in ((.85, .65), (-.85, .65)):
            o.append(tube('leg', [(fx, s * fy, .9, .3), (fx + .05, s * (fy + .05), .45, .26), (fx + .08, s * (fy + .05), .14, .27)], g, 8))
            o.append(blob('ft', (fx + .22, s * (fy + .05), .09), (.33, .27, .1), d, seg=10, ring=6))
    return finish('triceratops', o)


def apato():
    g, b, d = rgb('#6fc7b4'), rgb('#e9f3d2'), rgb('#3f9d8c')
    o = [blob('body', (0, 0, 1.5), (1.4, .9, .95), g, (0, 0, 0), 18, 12),
         blob('belly', (.0, 0, 1.2), (1.2, .75, .55), b),
         tube('tail', [(-1.2, 0, 1.55, .5), (-2.2, 0, 1.3, .38), (-3.2, 0, 1.0, .25), (-4.1, 0, .8, .1)], g, 10),
         tube('neck', [(1.0, 0, 1.9, .5), (1.6, 0, 2.7, .38), (2.0, 0, 3.6, .3), (2.35, 0, 4.2, .26)], g, 10, False),
         blob('head', (2.7, 0, 4.35), (.5, .33, .3), g, (0, -8, 0), 14, 10),
         blob('snout', (3.05, 0, 4.25), (.2, .26, .2), g)]
    o += eyes(.26, 2.78, 4.5, .1)
    for s in (-1, 1):
        for fx in (.85, -.8):
            o.append(tube('leg', [(fx, s * .65, 1.3, .38), (fx, s * .72, .6, .3), (fx, s * .72, .2, .3)], g, 8))
            o.append(blob('ft', (fx + .12, s * .72, .12), (.34, .3, .12), d, seg=10, ring=6))
    for i in range(7):
        o.append(blob('sp', (-.8 + i * .35, 0, 2.38 - abs(i - 3) * .07), (.12, .07, .1), d, seg=8, ring=6))
    return finish('apatosaurus', o)


def para():
    g, b, d, c = rgb('#b78ae0'), rgb('#f2e6fa'), rgb('#8a5cb8'), rgb('#ffb347')
    o = [blob('body', (0, 0, 1.45), (1.05, .62, .78), g, (0, -10, 0), 18, 12),
         blob('belly', (.1, 0, 1.2), (.85, .5, .5), b, (0, -10, 0)),
         tube('tail', [(-.85, 0, 1.55, .45), (-1.7, 0, 1.4, .32), (-2.6, 0, 1.15, .2), (-3.3, 0, 1.0, .08)], g, 10),
         tube('neck', [(.75, 0, 1.85, .38), (1.1, 0, 2.3, .3)], g, 10, False),
         blob('head', (1.45, 0, 2.55), (.55, .33, .33), g, (0, 14, 0), 16, 10),
         blob('bill', (2.0, 0, 2.45), (.34, .34, .15), b, (0, 8, 0), 14, 8)]
    o += eyes(.3, 1.55, 2.75, .12)
    # mào cong ra sau
    o.append(tube('crest', [(1.5, 0, 2.85, .09), (1.2, 0, 3.2, .09), (.7, 0, 3.4, .08), (.3, 0, 3.3, .06)], c, 8))
    for s in (-1, 1):
        o.append(tube('arm', [(.8, s * .5, 1.55, .09), (1.0, s * .6, 1.1, .08), (1.1, s * .62, .9, .07)], d, 6))
        o.append(tube('thigh', [(-.1, s * .6, 1.4, .45), (.0, s * .68, .8, .33), (.15, s * .7, .22, .25)], g, 10))
        o.append(blob('ft', (.38, s * .7, .1), (.42, .26, .11), d, seg=12, ring=6))
    return finish('parasaurolophus', o)


# ---------------------------------------------------------------- cảnh, render
def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = rgb('#cfe9f7')
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    # nền cỏ
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=200)
    g = new_obj('ground', bm)
    gm = bpy.data.materials.new('g'); gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = rgb('#ecdcae')
    g.data.materials.append(gm)
    for loc, e, rot in (((4, -5, 8), 700, (50, 0, 40)), ((-5, 4, 5), 250, (60, 0, -130))):
        ld = bpy.data.lights.new('sun', 'AREA'); ld.energy = e; ld.size = 8
        lo = bpy.data.objects.new('sun', ld); lo.location = loc
        lo.rotation_euler = [math.radians(a) for a in rot]
        bpy.context.collection.objects.link(lo)
    return sc


MAT = None


def build_all():
    global MAT
    out = {}
    for fn in (trex, tri, apato, para):
        sc = setup_scene()
        MAT = make_mat()
        ob = fn()
        out[ob.name] = ob
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        dims = ob.dimensions
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        bpy.context.collection.objects.link(cam); sc.camera = cam
        R = max(dims.x, dims.z) * 1.35
        mid = Vector((0, 0, dims.z * .42))
        cam.data.lens = 60
        views = {'ben': (35, 15, .0), 'ba-phan-tu': (50, 22, 0)}
        for vn, (az, el, _) in views.items():
            a, e = math.radians(-90 + az), math.radians(el)
            cam.location = mid + Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * R * 1.55
            d = mid - cam.location
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(OUT, f'{ob.name}-{vn}.png')
            bpy.ops.render.render(write_still=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{ob.name}.glb'), use_selection=False,
                                  export_format='GLB', export_yup=True, export_vertex_color='ACTIVE',
                                  export_materials='EXPORT') if False else None
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
        try:
            bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{ob.name}.glb'), use_selection=True, export_format='GLB')
        except Exception as ex:
            print('glb lỗi', ex)
        print(f'{ob.name}: {tris} tam giác, {dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f} m')


build_all()
