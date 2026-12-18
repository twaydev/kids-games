# bake-pack.py - "nướng" vài mẫu glTF của một bộ asset có sẵn thành MỘT module JS: geometry có chỉ số, màu đỉnh
# (màu lấy từ ảnh texture tại toạ độ UV của từng đỉnh), không còn ảnh nào phải tải. kitdecor.js/packdecor.js dùng nó.
#   python3 dino/3d/tools/bake-pack.py <spec.json> <thư-mục-bộ-asset-đã-giải-nén> <ra.js>
# Cần numpy và Pillow. spec.json: dir/textures là đường dẫn tương đối trong thư mục bộ asset; kinds: loại -> các biến thể,
# mỗi biến thể là một mẫu hoặc danh sách mẫu ghép lại ({m: tên, h: cao, w: rộng, ground, sink, ry, at}).
import sys, json, base64, numpy as np, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gltfread import load, colors
spec = json.load(open(sys.argv[1])); root = sys.argv[2]; out = sys.argv[3]
G = os.path.join(root, spec['dir']); texroot = os.path.join(root, spec['textures']) if spec.get('textures') else None
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def model(name):
    prims = load(os.path.join(G, name + spec.get('suffix', '') + '.gltf'))
    P, N, C, I, off = [], [], [], [], 0
    for p in prims:
        P.append(p['pos']); N.append(p['nor']); C.append(colors(p, texroot)); I.append(p['idx'] + off); off += len(p['pos'])
    return np.vstack(P), np.vstack(N), np.vstack(C), np.concatenate(I)
def part(entry):
    pos, nor, col, idx = model(entry['m'])
    mn, mx = pos.min(0), pos.max(0)
    if entry.get('ground'): pos[:, 1] -= mn[1]  # base to y=0
    mn, mx = pos.min(0), pos.max(0)
    sw = entry['w'] / max(mx[0] - mn[0], mx[2] - mn[2]) if 'w' in entry else None
    sh = entry['h'] / mx[1] if 'h' in entry else None
    if sw and sh: s = np.array([sw, sh, sw])      # rộng và cao riêng (bụi quả: cao hơn mẫu)
    else: s = np.array([sw or sh or entry.get('s', 1)] * 3)
    pos = pos * s
    nor = nor / s; nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
    pos[:, 1] -= entry.get('sink', 0) * (pos[:, 1].max())
    a = entry.get('ry', 0); R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    pos = pos @ R.T + np.array(entry.get('at', [0, 0, 0])); nor = nor @ R.T
    return pos, nor, col, idx
geos, names = [], {}
def geo(parts):
    key = json.dumps(parts, sort_keys=True)
    if key in names: return names[key]
    P, N, C, I, off = [], [], [], [], 0
    for e in parts:
        p, n, c, i = part(e); P.append(p); N.append(n); C.append(c); I.append(i + off); off += len(p)
    P, N, C, I = np.vstack(P), np.vstack(N), np.vstack(C), np.concatenate(I)
    assert len(P) < 65536
    q = np.clip(np.round(N * 127), -127, 127).astype(np.int8)
    c8 = np.clip(np.round(C * 255), 0, 255).astype(np.uint8)
    geos.append({'p': b64(P.astype(np.float32)), 'n': b64(q), 'c': b64(c8), 'i': b64(I.astype(np.uint16)), 't': int(len(I) // 3)})
    names[key] = len(geos) - 1
    return names[key]
kinds = {}
for kind, variants in spec['kinds'].items():
    kinds[kind] = [geo(v if isinstance(v, list) else [v]) for v in variants]
js = ('// ' + spec['header'] + '\n// Sinh bằng dino/3d/tools/bake-pack.py từ ' + spec['source'] + '. Không sửa tay.\n'
      'export default ' + json.dumps({'name': spec['name'], 'kinds': kinds, 'geos': geos}, separators=(',', ':')) + ';\n')
open(out, 'w').write(js)
print(out, os.path.getsize(out), 'bytes', {k: [geos[i]['t'] for i in v] for k, v in kinds.items()})
