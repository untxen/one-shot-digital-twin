"""Display mesh of the NVIDIA Isaac Sim Robotiq Hand-E, with two movable jaws."""
from pathlib import Path
import argparse
from collections import defaultdict
import numpy as np
from pxr import Usd, UsdGeom, UsdShade
import convert

def extract(source, dest):
    stage = Usd.Stage.Open(str(source / 'Robotiq_Hand_E_base.usda'))
    cache = UsdGeom.XformCache()
    links = defaultdict(lambda: defaultdict(list))
    for prim in Usd.PrimRange(stage.GetDefaultPrim(), Usd.TraverseInstanceProxies()):
        if not prim.IsA(UsdGeom.Mesh):
            continue
        link = str(prim.GetPath()).split('/')[2]
        mat = np.array(cache.GetLocalToWorldTransform(prim))
        # TCP local +Z towards flange, centre fingers around Y=0, pad tips z=0.
        mat[3,:3] -= [0,.0601,.15]
        mat[:,:3] = mat[:,:3] @ np.array([[1,0,0],[0,0,-1],[0,1,0]])
        faces = convert.extract(prim,mat)
        def name(x):
            return UsdShade.MaterialBindingAPI(x).ComputeBoundMaterial()[0].GetPrim().GetName()
        subsets = list(prim.GetChildren())
        if subsets:
            for subset in subsets:
                indices = np.array(UsdGeom.Subset(subset).GetIndicesAttr().Get())
                links[link][name(subset)].append(faces[indices])
        else:
            links[link][name(prim)].append(faces)
    convert.colors.update(Nobel=('929ca5',.57,.32), Cod_Gray=('18202b',.36,.40),
                          Celeste=('bbc4ce',.65,.3), Mercury=('e3e7ec',.42,.3),
                          Cadet_Blue=('6a7c92',.63,.32))
    glb = convert.GLB('Robotiq Hand-E / NVIDIA Isaac Sim assets / CC BY 4.0 / adapted from USD, see NOTICE.md')
    glb.node('base_link',links['base_link'],children=[1,2])
    for link in ['left_gripper','right_gripper']:
        glb.node(link,links[link])
    convert.out=dest
    glb.save('hand-e.glb')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    extract(parser.parse_args().source,Path(__file__).resolve().parent)
