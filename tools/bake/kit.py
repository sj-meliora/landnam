"""장면을 만드는 데 쓰는 도구: 여러 도형을 한 메시로 모으는 MeshBuilder와 재질."""
import math
import random

import bpy
from mathutils import Euler, Matrix, Vector


def srgb(hex_color):
    h = hex_color.lstrip('#')
    return tuple(pow(int(h[i:i + 2], 16) / 255, 2.2) for i in (0, 2, 4))


_materials = {}


def material(name, color=None, rough=0.9, vary=0.12, scale=3.0, bump=0.0, metallic=0.0, emit=0.0):
    """밝기가 조금씩 다른 재질을 만든다. 같은 이름은 한 번만 만든다."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    rgb = srgb(color)
    if vary > 0:
        tex = nt.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = scale
        tex.inputs['Detail'].default_value = 4
        coord = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(coord.outputs['Object'], tex.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.3
        ramp.color_ramp.elements[1].position = 0.7
        ramp.color_ramp.elements[0].color = (*[c * (1 - vary * 2.2) for c in rgb], 1)
        ramp.color_ramp.elements[1].color = (*[min(1, c * (1 + vary * 1.6)) for c in rgb], 1)
        nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
        if bump > 0:
            b = nt.nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value = bump
            nt.links.new(tex.outputs['Fac'], b.inputs['Height'])
            nt.links.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    else:
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
        bsdf.inputs['Emission Strength'].default_value = emit
    _materials[name] = m
    return m


class MeshBuilder:
    """도형을 쌓아서 물체 하나로 만든다. bpy.ops를 쓰지 않아서 빠르다."""

    def __init__(self, seed=1):
        self.v, self.f, self.fm, self.fs = [], [], [], []
        self.mats = []
        self.stack = [Matrix.Identity(4)]
        self.rng = random.Random(seed)

    # -- 좌표계
    def push(self, loc=(0, 0, 0), rz=0.0, rx=0.0, ry=0.0, scale=1.0):
        m = Matrix.Translation(loc) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ Matrix.Scale(scale, 4)
        self.stack.append(self.stack[-1] @ m)
        return self

    def pop(self):
        self.stack.pop()

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.pop()

    def _mi(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def add(self, verts, faces, mat, smooth=False, local=None):
        m = self.stack[-1] if local is None else self.stack[-1] @ local
        base = len(self.v)
        for p in verts:
            self.v.append(tuple(m @ Vector(p)))
        mi = self._mi(mat)
        for face in faces:
            self.f.append(tuple(base + i for i in face))
            self.fm.append(mi)
            self.fs.append(smooth)

    # -- 도형
    def box(self, c, size, mat, rz=0.0, rx=0.0, ry=0.0, taper=1.0):
        x, y, z = size[0] / 2, size[1] / 2, size[2] / 2
        t = taper
        v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(v, f, mat, local=Matrix.Translation(c) @ Euler((rx, ry, rz)).to_matrix().to_4x4())

    def cyl(self, base, r, h, mat, n=8, r2=None, rx=0.0, ry=0.0, rz=0.0, smooth=True):
        """base에서 z쪽으로 h만큼 솟은 원기둥. r2를 주면 위쪽 반지름이 달라진다(0이면 원뿔)."""
        r2 = r if r2 is None else r2
        v, f = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((r * math.cos(a), r * math.sin(a), 0))
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((r2 * math.cos(a), r2 * math.sin(a), h))
        for i in range(n):
            j = (i + 1) % n
            f.append((i, j, n + j, n + i))
        f.append(tuple(reversed(range(n))))
        f.append(tuple(range(n, 2 * n)))
        self.add(v, f, mat, smooth=smooth, local=Matrix.Translation(base) @ Euler((rx, ry, rz)).to_matrix().to_4x4())

    def sph(self, c, r, mat, n=10, m=6, smooth=True, jitter=0.0, rz=0.0, rx=0.0, ry=0.0):
        r = (r, r, r) if isinstance(r, (int, float)) else r
        v, f = [(0, 0, r[2])], []
        for j in range(1, m):
            t = math.pi * j / m
            for i in range(n):
                a = 2 * math.pi * i / n
                k = 1 + (self.rng.uniform(-jitter, jitter) if jitter else 0)
                v.append((r[0] * math.sin(t) * math.cos(a) * k, r[1] * math.sin(t) * math.sin(a) * k, r[2] * math.cos(t) * k))
        v.append((0, 0, -r[2]))
        last = len(v) - 1
        for i in range(n):
            f.append((0, 1 + i, 1 + (i + 1) % n))
        for j in range(m - 2):
            for i in range(n):
                a = 1 + j * n + i
                b = 1 + j * n + (i + 1) % n
                f.append((a, a + n, b + n, b))
        for i in range(n):
            a = 1 + (m - 2) * n + i
            b = 1 + (m - 2) * n + (i + 1) % n
            f.append((a, last, b))
        self.add(v, f, mat, smooth=smooth, local=Matrix.Translation(c) @ Euler((rx, ry, rz)).to_matrix().to_4x4())

    def slab(self, a, b, c, d, th, mat):
        """네 점 a, b, c, d로 된 판에 두께 th를 준다(z쪽으로)."""
        v = [a, b, c, d] + [(p[0], p[1], p[2] + th) for p in (a, b, c, d)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(v, f, mat)

    def beam(self, p, q, w, mat, n=6):
        """두 점을 잇는 둥근 막대."""
        p, q = Vector(p), Vector(q)
        d = q - p
        length = d.length
        if length < 1e-6:
            return
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        v, f = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((w * math.cos(a), w * math.sin(a), 0))
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((w * math.cos(a), w * math.sin(a), length))
        for i in range(n):
            j = (i + 1) % n
            f.append((i, j, n + j, n + i))
        f.append(tuple(reversed(range(n))))
        f.append(tuple(range(n, 2 * n)))
        self.add(v, f, mat, smooth=True, local=Matrix.Translation(p) @ rot)

    def build(self, name, collection=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for mname in self.mats:
            me.materials.append(_materials[mname])
        me.polygons.foreach_set('material_index', self.fm)
        me.polygons.foreach_set('use_smooth', self.fs)
        me.update()
        o = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(o)
        return o
