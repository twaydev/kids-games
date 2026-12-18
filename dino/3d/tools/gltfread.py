# gltfread.py - đọc glTF (.gltf + .bin) và lấy màu đỉnh từ texture, dùng cho bake-pack.py.
import json, struct, numpy as np, os
from PIL import Image
CT={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(path):
    j=json.load(open(path)); d=os.path.dirname(path)
    bufs=[open(os.path.join(d,b['uri']),'rb').read() for b in j['buffers']]
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
        off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        dt=np.dtype(CT[a['componentType']]); n=NC[a['type']]
        stride=bv.get('byteStride',0)
        raw=bufs[bv['buffer']]
        if stride and stride!=dt.itemsize*n:
            arr=np.ndarray((a['count'],n),dtype=dt,buffer=raw,offset=off,strides=(stride,dt.itemsize)).copy()
        else:
            arr=np.frombuffer(raw,dtype=dt,count=a['count']*n,offset=off).reshape(a['count'],n).copy()
        return arr
    out=[]
    # assume one node, maybe with transform
    for node in j['nodes']:
        if 'mesh' not in node: continue
        M=np.eye(4)
        if 'matrix' in node: M=np.array(node['matrix']).reshape(4,4).T
        else:
            t=node.get('translation',[0,0,0]); r=node.get('rotation',[0,0,0,1]); s=node.get('scale',[1,1,1])
            x,y,z,w=r
            R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
            M[:3,:3]=R*np.array(s); M[:3,3]=t
        for p in j['meshes'][node['mesh']]['primitives']:
            pos=acc(p['attributes']['POSITION']).astype(np.float64); nor=acc(p['attributes']['NORMAL']).astype(np.float64)
            uv=acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else None
            idx=acc(p['indices']).reshape(-1) if 'indices' in p else np.arange(len(pos))
            pos=(np.c_[pos,np.ones(len(pos))]@M.T)[:,:3]; nor=nor@M[:3,:3].T
            nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-9
            mat=j['materials'][p['material']] if 'material' in p else {}
            base=mat.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1])
            tex=None
            ti=mat.get('pbrMetallicRoughness',{}).get('baseColorTexture')
            if ti is not None:
                img=j['images'][j['textures'][ti['index']]['source']]
                tex=os.path.join(d,img['uri'])
            out.append(dict(pos=pos,nor=nor,uv=uv,idx=idx,base=base,tex=tex,matname=mat.get('name')))
    return out
_tc={}
def colors(prim, texroot=None):
    n=len(prim['pos']); base=np.array(prim['base'][:3])
    if prim['tex'] and prim['uv'] is not None:
        t=prim['tex']
        if not os.path.exists(t) and texroot: t=os.path.join(texroot,os.path.basename(t))
        if t not in _tc: _tc[t]=np.asarray(Image.open(t).convert('RGB'),dtype=np.float64)/255
        im=_tc[t]; h,w,_=im.shape
        u=np.clip((prim['uv'][:,0]%1.0)*w,0,w-1).astype(int); v=np.clip((prim['uv'][:,1]%1.0)*h,0,h-1).astype(int)
        c=im[v,u]*base
    else: c=np.tile(base,(n,1))
    return c  # sRGB 0..1
