# bake-quaternius.py - đổi một cây Quaternius (.gltf + .bin, giấy phép CC0) thành module JS cho game, không cần GLTFLoader.
#   python3 dino/3d/tools/bake-quaternius.py <thư-mục-có-gltf> <tên-mẫu> <ra.js> [ô-gộp-thân=0.16] [giữ-lá=1.0]
#   Thân có ảnh vỏ cây (Bark_<...>.png cùng thư mục) thì lấy màu trung bình của ảnh tại UV từng đỉnh thay cho nâu trơn.
#   giữ-lá < 1: chỉ giữ một phần tấm lá (chọn cố định), tấm còn lại phóng to để tán không thưa.
# Mẫu chỉ có một phần (không có thân + lá):
#   - vật liệu có trong suốt (bụi lá, Plant_*): giữ nguyên mặt, cắt đúng vùng ảnh mẫu dùng ra một ảnh nhỏ <ra>.png (256 px),
#     UV đổi theo vùng cắt.
#   - vật liệu đặc (đá, RockPath_*): giảm mặt bằng gộp lưới, màu lấy từ ảnh tại UV thành màu đỉnh (gộp được như đá cũ).
# - Thân: giảm mặt bằng gộp đỉnh theo lưới (ô mặc định 16 cm), màu nâu nhân màu đỉnh của mẫu, lưu màu tuyến tính.
#   Thân đi vào mergeStatic của game như cây cũ (không thêm draw call).
# - Lá: giữ nguyên (tấm lá có ảnh trong suốt), lưu toạ độ, pháp tuyến, UV, độ sáng đỉnh. Ảnh lá trắng, game tô màu từng cây.
import json, os, sys, base64, numpy as np
from PIL import Image

CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
BARK = (0x6e / 255, 0x4f / 255, 0x36 / 255)  # sRGB, nâu ấm

def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def load(path):
    j = json.load(open(path)); d = os.path.dirname(path)
    bufs = [open(os.path.join(d, b['uri']), 'rb').read() for b in j['buffers']]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
        st = bv.get('byteStride', 0)
        if st and st != dt.itemsize * n:
            return np.ndarray((a['count'], n), dtype=dt, buffer=bufs[bv['buffer']], offset=off, strides=(st, dt.itemsize)).copy()
        return np.frombuffer(bufs[bv['buffer']], dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n).copy()
    out = {}
    for p in j['meshes'][0]['primitives']:
        A = p['attributes']
        out[j['materials'][p['material']]['name']] = dict(
            pos=acc(A['POSITION']).astype(np.float64), nor=acc(A['NORMAL']).astype(np.float64),
            uv=acc(A['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in A else None,
            col=acc(A['COLOR_0'])[:, :3].astype(np.float64) if 'COLOR_0' in A else None,
            idx=acc(p['indices']).reshape(-1).astype(np.int64),
            tex=(lambda t: os.path.join(d, j['images'][j['textures'][t['index']]['source']]['uri']))(
                j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']))
    return out

def cluster(pr, cell):
    key = np.floor(pr['pos'] / cell).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); n = inv.max() + 1
    def mean(a):
        s = np.zeros((n, a.shape[1])); np.add.at(s, inv, a); c = np.bincount(inv, minlength=n)[:, None]; return s / c
    pos, nor = mean(pr['pos']), mean(pr['nor']); nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
    c0 = pr['col'] if pr['col'] is not None else np.ones((len(pr['pos']), 3))
    col = mean(lin(np.clip(c0, 0, 1)) * pr['albedo'])
    tri = inv[pr['idx']].reshape(-1, 3)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    _, keep = np.unique(np.sort(tri, axis=1), axis=0, return_index=True)
    return pos, nor, col, tri[np.sort(keep)]

def albedo(pr):
    """Màu vỏ cây (tuyến tính) tại từng đỉnh: lấy từ ảnh vỏ nếu có (làm mờ để chỉ còn màu chung), không thì nâu trơn."""
    if not os.path.exists(pr['tex']) or pr['uv'] is None: return np.tile(lin(np.array(BARK)), (len(pr['pos']), 1))
    im = Image.open(pr['tex']).convert('RGB').resize((64, 64), Image.BOX)
    a = lin(np.asarray(im, dtype=np.float64) / 255); h, w = a.shape[:2]
    u = (pr['uv'][:, 0] % 1) * (w - 1); v = (pr['uv'][:, 1] % 1) * (h - 1)  # UV glTF: gốc ở góc trên
    return a[v.round().astype(int), u.round().astype(int)]

def thin(leaf, keep):
    """Giữ một phần tấm lá (mỗi tấm là các đỉnh nối nhau qua chỉ số), phóng to tấm giữ lại quanh tâm của nó."""
    t = leaf['idx'].reshape(-1, 3); n = len(leaf['pos']); par = np.arange(n)
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for a, b, c in t:
        ra, rb, rc = f(a), f(b), f(c); par[rb] = ra; par[f(rc)] = ra
    root = np.array([f(i) for i in range(n)]); ids, card = np.unique(root, return_inverse=True)
    rng = np.random.default_rng(7); kept = rng.random(len(ids)) < keep
    grow = 1 / np.sqrt(keep)
    for k in np.nonzero(kept)[0]:
        vs = card == k; c = leaf['pos'][vs].mean(0); leaf['pos'][vs] = c + (leaf['pos'][vs] - c) * grow
    tk = kept[card[t[:, 0]]]; t = t[tk]
    used = np.unique(t); remap = -np.ones(n, dtype=np.int64); remap[used] = np.arange(len(used))
    for k in ('pos', 'nor', 'uv', 'col'):
        if leaf[k] is not None: leaf[k] = leaf[k][used]
    leaf['idx'] = remap[t].reshape(-1)

def single(src, name, out, cell, m):
    (mat, pr), = m.items(); j = json.load(open(os.path.join(src, name + '.gltf')))
    alpha = next(x for x in j['materials'] if x['name'] == mat).get('alphaMode') == 'MASK'
    if alpha:
        lo, hi = pr['uv'].min(0), pr['uv'].max(0); im = Image.open(pr['tex']).convert('RGBA'); W, H = im.size
        box = (int(lo[0] * W) - 2, int(lo[1] * H) - 2, int(np.ceil(hi[0] * W)) + 2, int(np.ceil(hi[1] * H)) + 2)
        im.crop(box).resize((256, 256), Image.LANCZOS).save(out[:-3] + '.png', optimize=True)
        uv = (pr['uv'] * [W, H] - box[:2]) / [box[2] - box[0], box[3] - box[1]]
        body = f"pos: '{b64(pr['pos'], np.float32)}', nor: '{b64(pr['nor'], np.float32)}', uv: '{b64(uv, np.float32)}', idx: '{b64(pr['idx'], np.uint16)}'"
        info = dict(tris=len(pr['idx']) // 3, png=os.path.basename(out[:-3] + '.png'))
    else:
        # đá lát nằm trên đất: bỏ mặt úp xuống (không ai thấy), để khi gộp lưới mặt trên không dính với mặt dưới
        t3 = pr['idx'].reshape(-1, 3); pr['idx'] = t3[pr['nor'][t3][:, :, 1].mean(1) > -0.3].reshape(-1)
        pr['albedo'] = albedo(pr); p, n, c, t = cluster(pr, np.array([cell, 0.04, cell]))
        body = f"pos: '{b64(p, np.float32)}', nor: '{b64(n, np.float32)}', col: '{b64(c, np.float32)}', idx: '{b64(t.reshape(-1), np.uint16)}'"
        info = dict(tris=len(t), trisSrc=len(pr['idx']) // 3)
    js = f"""// {name} - mẫu Quaternius (Stylized Nature, CC0), sinh bằng tools/bake-quaternius.py. Không sửa tay.
// {info}
export const {name.upper()} = {{ {body} }};
"""
    open(out, 'w').write(js); print(info, os.path.getsize(out), 'bytes')

def b64(a, dt): return base64.b64encode(np.ascontiguousarray(a, dtype=dt).tobytes()).decode()

def main():
    src, name, out = sys.argv[1], sys.argv[2], sys.argv[3]; cell = float(sys.argv[4]) if len(sys.argv) > 4 else 0.16
    m = load(os.path.join(src, name + '.gltf'))
    keep = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
    if len(m) == 1: return single(src, name, out, cell, m)
    bark = next(v for k, v in m.items() if k.startswith('Bark')); leaf = next(v for k, v in m.items() if k.startswith('Leaves'))
    bark['albedo'] = albedo(bark)
    bp, bn, bcol, bt = cluster(bark, cell)
    if keep < 1: thin(leaf, keep)
    # Lá của mẫu đều trắng (ảnh lá trắng, màu đỉnh trắng): tự đổ bóng như tán cây vẽ tay - dưới và trong tán tối, ngọn sáng,
    # pháp tuyến nghiêng về phía ngoài tán (tâm tán hạ thấp một chút) để tán đọc thành một khối tròn mềm chứ không lấm tấm.
    lp = leaf['pos']; lo, hi = lp.min(0), lp.max(0); c = (lo + hi) / 2; c[1] -= (hi[1] - lo[1]) * 0.15
    dv = lp - c; r = np.linalg.norm(dv, axis=1, keepdims=True) + 1e-9; rr = r[:, 0] / r.max()
    up = np.clip((lp[:, 1] - lo[1]) / (hi[1] - lo[1]), 0, 1)
    lsh = (0.42 + 0.38 * up + 0.28 * rr).clip(0.35, 1.0)
    n = leaf['nor'] * 0.25 + (dv / r) * 0.75; leaf['nor'] = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
    info = dict(barkTris=len(bt), barkTrisSrc=len(bark['idx']) // 3, leafTris=len(leaf['idx']) // 3,
                height=float(max(bp[:, 1].max(), leaf['pos'][:, 1].max())))
    js = f"""// {name} - cây Quaternius (Stylized Nature, CC0), sinh bằng tools/bake-quaternius.py. Không sửa tay.
// thân {info['barkTrisSrc']} -> {info['barkTris']} mặt (gộp lưới {cell} m), lá {info['leafTris']} mặt, cao {info['height']:.2f} m.
export const {name.upper()} = {{
  height: {info['height']:.4f},
  bark: {{ pos: '{b64(bp, np.float32)}', nor: '{b64(bn, np.float32)}', col: '{b64(bcol, np.float32)}', idx: '{b64(bt.reshape(-1), np.uint16)}' }},
  leaf: {{ pos: '{b64(leaf['pos'], np.float32)}', nor: '{b64(leaf['nor'], np.float32)}', uv: '{b64(leaf['uv'], np.float32)}', shade: '{b64(lsh, np.float32)}', idx: '{b64(leaf['idx'], np.uint16)}' }},
}};
"""
    open(out, 'w').write(js); print(info, os.path.getsize(out), 'bytes')

main()
