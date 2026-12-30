"""Extract two display models from their pinned SimReady packages using USD 25.11."""
from pathlib import Path
from math import sin,cos,pi
import struct, json, shutil, argparse
import numpy as np
from pxr import Usd, UsdGeom, UsdShade

colors = dict(
    PlasticWhite=('e7e9ed',.04,.36), PlasticGray=('363f48',.16,.41),
    Aluminum=('939ea8',.52,.33), PlasticBlack=('11161b',0,.42),
    RubberWhite=('f4f4f4',0,.55), RubberGray=('252930',0,.63), RubberRed=('ee362e',0,.46),
    RubberGreen=('24ac72',0,.46), RubberLightGray=('636e79',0,.55), EmissiveBlue=('31baff',.12,.28),
    LensGlass=('10324b',.26,.15), LensHighlight=('8ac8f7',.18,.25),
    Graphite=('1e2935',.29,.34), Bezel=('0f151c',.19,.25), StatusLED=('1de5b3',0,.23))

class GLB:
    def __init__(self,src):
        self.obj={'asset':{'version':'2.0','generator':'Physical AI · OpenUSD mesh extraction',
                           'copyright':src}, 'scene':0,'scenes':[{'nodes':[0]}],
                 'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
        self.bin=bytearray()
        self.materialMap={}
    def append(self,name,obj):
        a=self.obj[name]
        a.append(obj)
        return len(a)-1
    def material(self,name):
        if name in self.materialMap: return self.materialMap[name]
        col,metal,rough=colors[name]
        rgb=[round((int(col[i:i+2],16)/255)**2.2,6) for i in [0,2,4]]
        mat={'name':name,'pbrMetallicRoughness':{'baseColorFactor':rgb+[1],'metallicFactor':metal,'roughnessFactor':rough}}
        if name in ['EmissiveBlue','StatusLED']:mat['emissiveFactor']=[.6*x for x in rgb]
        idx=self.append('materials',mat)
        self.materialMap[name]=idx
        return idx
    def data(self,arr,attr):
        idx=attr=='index'
        arr=np.ascontiguousarray(arr,dtype='<u2' if idx else '<f4')
        assert np.isfinite(arr).all()
        view=self.append('bufferViews',dict(buffer=0,byteOffset=len(self.bin),byteLength=arr.nbytes,target=34963 if idx else 34962))
        self.bin.extend(arr.tobytes())
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        spec=dict(bufferView=view,componentType=5123 if idx else 5126,type='SCALAR' if idx else 'VEC3',count=len(arr))
        if attr=='position':spec.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        return self.append('accessors',spec)
    def node(self,name,groups,children=None,translation=None,rotation=None,extra=None):
        primitives=[]
        for mat,sets in groups.items():
            faces=np.concatenate(sets,axis=0).reshape((-1,6))
            f=faces.reshape((-1,3,6)).round(6).astype('f4')
            f=f[np.all(np.isfinite(f),axis=(1,2))]
            cross=np.cross(f[:,1,:3]-f[:,0,:3],f[:,2,:3]-f[:,0,:3])
            dots=(cross[:,None,:]*f[:,:,3:]).sum(axis=2)
            faces=f[(dots>0).sum(axis=1)>=2].reshape((-1,6))
            verts,indices=np.unique(faces,axis=0,return_inverse=True)
            assert len(verts)<65536
            idx=self.data(indices.reshape(-1),'index')
            pos=self.data(verts[:,:3],'position')
            norm=self.data(verts[:,3:],'normal')
            primitives.append(dict(attributes=dict(POSITION=pos,NORMAL=norm),indices=idx,material=self.material(mat)))
        mesh=self.append('meshes',dict(name=name+'_mesh',primitives=primitives))
        obj=dict(name=name,mesh=mesh)
        if children:obj['children']=children
        if translation:obj['translation']=translation
        if rotation:obj['rotation']=rotation
        if extra:obj['extras']=extra
        return self.append('nodes',obj)
    def save(self,name):
        self.obj['buffers']=[dict(byteLength=len(self.bin))]
        meta=json.dumps(self.obj,separators=(',',':'),ensure_ascii=False).encode()
        meta+=b' '*(-len(meta)%4)
        content=struct.pack('<I4s',len(meta),b'JSON')+meta+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin
        (out/name).write_bytes(struct.pack('<4sII',b'glTF',2,len(content)+12)+content)
        print(name,len(content)+12, 'bytes;',len(self.obj['nodes']),'nodes')

def extract(x,m):
    mesh=UsdGeom.Mesh(x)
    assert set(mesh.GetFaceVertexCountsAttr().Get())=={3}
    tri=np.asarray(mesh.GetFaceVertexIndicesAttr().Get()).reshape((-1,3))
    pts=np.asarray(mesh.GetPointsAttr().Get())@m[:3,:3]+m[3,:3]
    ns=np.asarray(mesh.GetNormalsAttr().Get() or UsdGeom.PrimvarsAPI(x).GetPrimvar("normals").ComputeFlattened())
    ns=ns@np.linalg.inv(m[:3,:3]).T
    with np.errstate(divide='ignore',invalid='ignore'):
        ns/=np.linalg.norm(ns,axis=1,keepdims=True)
    if len(ns)==len(tri): ns=np.repeat(ns,3,axis=0)
    assert len(ns)==tri.size
    return np.concatenate([pts[tri],ns.reshape(-1,3,3)],axis=2)

def convert_panda():
    stage=Usd.Stage.Open(str(panda/'franka.usda'))
    cache=UsdGeom.XformCache()
    root=stage.GetDefaultPrim()
    assert root.GetVariantSet("Gripper").GetVariantSelection()=='default'
    assert root.GetVariantSet("Mesh").GetVariantSelection()=='performance'
    links={}
    for x in Usd.PrimRange(root,Usd.TraverseInstanceProxies()):
        if not x.IsA(UsdGeom.Mesh): continue
        name=str(x.GetPath()).split('/')[2]
        frame=stage.GetPrimAtPath('/panda/'+name)
        faces=extract(x,np.asarray(cache.ComputeRelativeTransform(x,frame)[0]))
        groups={}
        total=0
        for subset in x.GetChildren():
            material=UsdShade.MaterialBindingAPI(subset).ComputeBoundMaterial()[0]
            matName=str(material.GetPath()).split('/')[-1]
            indices=np.asarray(subset.GetAttribute('indices').Get())
            total+=len(indices)
            groups.setdefault(matName,[]).append(faces[indices])
        assert total==len(faces)
        links[name]=groups
    glb=GLB("NVIDIA Isaac Sim · Franka Panda / Apache-2.0 · adapted meshes and materials; see NOTICE.md")
    # Local URDF frames. All nodes at zero, add actuator angles about local +Z.
    frames=[[0,0,0,0],[0,0,.333,0],[0,0,0,-1],[0,-.316,0,1],[.0825,0,0,1],[-.0825,.384,0,-1],[0,0,0,1],[.088,0,0,1]]
    for i,(x,y,z,rx) in enumerate(frames):
        name='panda_link'+str(i)
        glb.node(name,links[name],[i+1],[x,y,z],[sin(rx*pi/4),0,0,cos(rx*pi/4)])
    glb.node('panda_hand',links['panda_hand'],[9,10],[0,0,.107],[0,0,-sin(pi/8),cos(pi/8)],{'tcp':[0,0,.1034]})
    for name in ['panda_leftfinger','panda_rightfinger']:
        glb.node(name,links[name],None,[0,0,.0584])
    glb.save('panda.glb')

def disc(x,y,z,r):
    # Thin cosmetic accents on the simplified, single-material D405 housing.
    angles=np.linspace(0,2*pi,41)
    ring=np.column_stack((x+r*np.cos(angles),y+r*np.sin(angles),np.full(41,z)))
    center=np.tile([x,y,z],[40,1])
    pos=np.stack([center,ring[:-1],ring[1:]],axis=1)/1000
    return np.concatenate([pos,np.broadcast_to([0,0,1],pos.shape)],axis=2)

def convert_cam():
    stage=Usd.Stage.Open(str(kit/'simready_usd/fr3_duo_vision_manipulation_kit.usda'))
    x=next(x for x in Usd.PrimRange(stage.GetDefaultPrim(),Usd.TraverseInstanceProxies()) if x.GetName()=='d405' and x.IsA(UsdGeom.Mesh) and 'left__wrist_camera_link' in str(x.GetPath()))
    faces=extract(x,np.diag([-.001,-.001,.001,1]))
    print('camera bounds:',faces[:,:,:3].min(axis=(0,1)),faces[:,:,:3].max(axis=(0,1)))
    zz=faces[:,:,2].mean(axis=1)
    front=zz>-.00101
    body=zz<-.009
    groups={'Bezel':[faces[front]],'Graphite':[faces[~front&~body]],'Aluminum':[faces[body]]}
    for x in [-9,9]:
        for mat,z,r in [('Graphite',.02,6.65),('Aluminum',.05,5.75),('PlasticBlack',.08,5.45),('LensGlass',.11,4.0),('Bezel',.14,2.4)]:
            groups.setdefault(mat,[]).append(disc(x,0,z,r))
        groups.setdefault('LensHighlight',[]).append(disc(x-1.6,-1.7,.17,1))
    groups['StatusLED']=[disc(0,-11,.1,1.15)]
    glb=GLB('Franka Robotics / FR3 Duo Vision Manipulation Kit · D405 / CC BY 4.0 · adapted display mesh, original lens accents; see NOTICE.md')
    glb.node('d405',groups,extra={'sourceSensor':'NativeSensor__left_wrist_d405_rgb','focalLength':2.9553065,'verticalAperture':3.6,'horizontalAperture':4.8,'resolution':[640,480],'clippingRange':[.04,10],'focusDistance':.35,'tickRate':24})
    glb.save('d405.glb')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Directory containing the two unpacked packages in NOTICE.md')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parent)
    args = parser.parse_args()
    out = args.out
    out.mkdir(exist_ok=True, parents=True)
    panda = args.source / 'frankarobotics_frankapanda_franka'
    kit = args.source / 'fr3_duo_vision_manipulation_kit'
    shutil.copyfile(panda/'.metadata/license.txt', out/'Apache-2.0.txt')
    convert_panda()
    convert_cam()
