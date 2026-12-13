"""바닷가 바이킹 농장을 만들어서 배경과 조각 그림으로 굽는다 (DP-1).

쓰는 법: python farm.py <mode> <season> <out_dir> [scale]
  mode: preview(작게 한 장), bg(배경 한 장), sprites(상태에 따라 바뀌는 조각 그림과 manifest.json),
        actors(사람과 짐승만 다시 구워서 이미 있는 manifest.json에 더한다)
  season: autumn, winter, spring
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import MeshBuilder, material, srgb  # noqa: E402

MODE, SEASON, OUT = sys.argv[-4], sys.argv[-3], sys.argv[-2]
SCALE = float(sys.argv[-1])
W, H = int(4096 * SCALE), int(2304 * SCALE)
VIEW_W = 30.0  # 화면 너비에 담기는 거리
CX, CY, CZ = 0.0, 2.0, 0.6
ELEV = math.radians(30)
WINTER, SPRING, AUTUMN = SEASON == 'winter', SEASON == 'spring', SEASON == 'autumn'
rng = random.Random(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


STATIC = collection('static')

# ---------------------------------------------------------------- 재질
P = {
    'autumn': dict(grassA='#6f7f3a', grassB='#8c8a3f', dry='#a8974d', leafA='#c9862b', leafB='#d9a531', leafC='#a8482a',
                   pine1='#2f5a35', pine2='#3c6a3a', sun=(1.0, 0.86, 0.68), sunE=4.2, sky=(0.62, 0.74, 0.95), skyE=0.7),
    'winter': dict(grassA='#7b8463', grassB='#8a8d6c', dry='#9a936f', leafA='#6b5a48', leafB='#6b5a48', leafC='#6b5a48',
                   pine1='#2c4f38', pine2='#365c40', sun=(1.0, 0.9, 0.82), sunE=3.2, sky=(0.72, 0.8, 0.95), skyE=0.75),
    'spring': dict(grassA='#5f9440', grassB='#79a548', dry='#8fae52', leafA='#7fb850', leafB='#9cc95a', leafC='#6aa646',
                   pine1='#2f6238', pine2='#3d7340', sun=(1.0, 0.93, 0.8), sunE=4.0, sky=(0.6, 0.76, 1.0), skyE=0.6),
}[SEASON]

for name, args in {
    'wood': ('#6f4c30', 0.85, 0.16, 6, 0.3), 'woodD': ('#4d3421', 0.85, 0.16, 6, 0.3), 'woodL': ('#a17b50', 0.8, 0.14, 6, 0.3),
    'plank': ('#84603c', 0.8, 0.2, 9, 0.4), 'bark': ('#4a3828', 0.95, 0.2, 8, 0.5), 'birch': ('#d9d4c4', 0.8, 0.25, 14, 0.2),
    'thatch': ('#b99a52', 0.95, 0.18, 12, 0.6), 'turf': (P['grassA'], 1.0, 0.25, 5, 0.6), 'stone': ('#84817a', 0.9, 0.2, 4, 0.5),
    'rock': ('#77756f', 0.9, 0.22, 2.5, 0.6), 'soil': ('#5b432c', 1.0, 0.15, 8, 0.5), 'soil2': ('#4a3524', 1.0, 0.15, 8, 0.5),
    'wheat': ('#d9ae45', 0.8, 0.15, 5, 0), 'wheatH': ('#c79a3a', 0.8, 0.12, 5, 0), 'stubble': ('#b79a56', 0.9, 0.1, 5, 0),
    'sprout': ('#6fae3e', 0.8, 0.1, 5, 0), 'fish': ('#b8c4cb', 0.45, 0.12, 20, 0), 'fishD': ('#8f9aa3', 0.5, 0.1, 20, 0),
    'meat': ('#8c3b2e', 0.6, 0.15, 12, 0), 'meatF': ('#d9b68f', 0.6, 0.1, 12, 0), 'sack': ('#c4b182', 0.95, 0.12, 14, 0.4),
    'pig': ('#dea09c', 0.7, 0.08, 6, 0), 'pigD': ('#c27f7c', 0.7, 0.08, 6, 0), 'skin': ('#dfb48d', 0.7, 0, 1, 0),
    'tunic': ('#7d3a2c', 0.9, 0.1, 10, 0), 'trouser': ('#4b4a3a', 0.9, 0.1, 10, 0), 'hair': ('#b8893a', 0.8, 0.1, 10, 0),
    'leather': ('#5b3d26', 0.8, 0.1, 10, 0), 'iron': ('#9aa0a6', 0.35, 0.05, 10, 0), 'cloak': ('#3d5a6b', 0.9, 0.1, 10, 0),
    'red': ('#9c3327', 0.7, 0.08, 10, 0), 'blue': ('#2f5f86', 0.7, 0.08, 10, 0), 'yellow': ('#d1a637', 0.7, 0.08, 10, 0),
    'sail': ('#b8a98a', 0.95, 0.1, 10, 0.3), 'rope': ('#a8905e', 0.9, 0.1, 10, 0), 'dark': ('#1d1510', 1.0, 0, 1, 0),
    'pine1': (P['pine1'], 0.9, 0.2, 3, 0.4), 'pine2': (P['pine2'], 0.9, 0.2, 3, 0.4),
    'leafA': (P['leafA'], 0.9, 0.18, 3, 0.4), 'leafB': (P['leafB'], 0.9, 0.18, 3, 0.4), 'leafC': (P['leafC'], 0.9, 0.18, 3, 0.4),
    'bush': ('#4c6b38' if not AUTUMN else '#7a6a34', 0.9, 0.2, 3, 0.4), 'heather': ('#8a5a8c', 0.9, 0.2, 6, 0.3),
    'reed': ('#a39a55', 0.9, 0.15, 6, 0), 'blade': (P['grassB'], 0.9, 0.2, 1.5, 0), 'blade2': (P['dry'], 0.9, 0.2, 1.5, 0),
    'dog': ('#5d5444', 0.9, 0.2, 12, 0), 'dogD': ('#2e2923', 0.9, 0.1, 12, 0),
    'hen': ('#b9773a', 0.8, 0.15, 14, 0), 'henL': ('#e3c08a', 0.8, 0.1, 14, 0), 'dress': ('#3f6f6a', 0.9, 0.1, 10, 0),
    'apron': ('#d8ccae', 0.9, 0.08, 10, 0), 'hairD': ('#6e4424', 0.8, 0.1, 10, 0),
    'snow': ('#eef2f6', 0.75, 0.03, 3, 0.25), 'hay': ('#c9aa55', 0.95, 0.15, 10, 0.5), 'ember': ('#ff8a2a', 0.5, 0, 1, 0),
}.items():
    material(name, args[0], rough=args[1], vary=args[2], scale=args[3], bump=args[4])
material('ember', '#ff8a2a', vary=0, emit=6.0) if 'ember' not in bpy.data.materials else None
bpy.data.materials['ember'].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (*srgb('#ff7a1a'), 1)
bpy.data.materials['ember'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 8.0


# ---------------------------------------------------------------- 땅의 모양
def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shore(x):
    return -6.0 + 1.3 * np.sin(x * 0.21 + 0.4) + 0.5 * np.sin(x * 0.63 + 2.0) - 0.9 * np.exp(-((x - 1.0) / 3.0) ** 2)


def fbm(x, y):
    return (np.sin(x * 0.45 + 1.3) * np.cos(y * 0.38 - 0.4) * 0.5 + np.sin(x * 0.93 + y * 0.71 + 2.1) * 0.27
            + np.sin(x * 1.9 - y * 1.6 + 0.3) * 0.13 + np.sin(x * 3.7 + y * 4.1) * 0.06)


def height(x, y):
    d = y - shore(x)
    sea = np.clip(d * 0.28, -2.0, 0)
    land = (np.clip(d, 0, 2.4) * 0.07 + smooth(d, 2.2, 6.5) * 0.55 + np.maximum(d - 16, 0) ** 1.3 * 0.2
            + smooth(np.abs(x), 12.5, 17) * smooth(d, 4, 10) * 1.6
            + fbm(x, y) * (0.05 + smooth(d, 13, 24) * 1.1 + smooth(np.abs(x), 12, 17) * 0.6))
    land = np.maximum(land, np.clip(d, 0, 4) * 0.06)
    return np.where(d < 0, sea, land)


def hz(x, y):
    return float(height(np.float64(x), np.float64(y)))


def seg_dist(x, y, pts):
    """점 (x, y)에서 꺾은선 pts까지의 거리."""
    best = np.full(np.shape(x), 1e9)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        best = np.minimum(best, np.hypot(x - (ax + t * dx), y - (ay + t * dy)))
    return best


# 농장의 배치. x는 화면의 오른쪽, y는 화면의 안쪽(뭍)이고, 바다는 y가 작은 쪽이다.
HOUSE = dict(x=-0.5, y=7.2, rz=math.radians(14), L=8.4, Wd=3.4)
FIELD = dict(x=-8.6, y=1.2, rz=math.radians(-8), L=7.6, Wd=5.0)
PEN = dict(x=8.2, y=4.4, rz=math.radians(-10), L=4.6, Wd=3.4)
YARD = dict(x=4.4, y=0.6, r=1.9)
STORE = dict(x=5.6, y=9.4, rz=math.radians(-18))
SMOKE = dict(x=-6.6, y=7.6, rz=math.radians(30))
RACKS = [dict(x=4.6, y=-3.6, rz=math.radians(6)), dict(x=7.3, y=-3.9, rz=math.radians(-12))]
JETTY = dict(x=1.0, y0=-5.6, y1=-11.2)
SHIP = dict(x=-5.2, y=-6.3, rz=math.radians(62))
FIRE = dict(x=1.6, y=3.6)
WELL = dict(x=3.4, y=6.0)
DOOR = (HOUSE['x'] - 0.6 * math.cos(HOUSE['rz']) + 1.9 * math.sin(HOUSE['rz']),
        HOUSE['y'] - 0.6 * math.sin(HOUSE['rz']) - 1.9 * math.cos(HOUSE['rz']))
PATHS = [
    [DOOR, (0.4, 3.6), (1.0, 0.0), (1.2, -3.0), (1.0, -5.4)],
    [(0.4, 3.6), (-2.6, 2.6), (-4.6, 2.0)],
    [(0.6, 2.4), (3.0, 1.2), (4.4, 0.6)],
    [(0.4, 3.9), (3.6, 4.4), (5.8, 4.6)],
    [(1.2, -2.8), (3.4, -3.3), (7.0, -3.6)],
    [DOOR, (-3.6, 5.6), (-5.6, 6.6)],
    [(3.6, 4.4), (4.6, 7.0), (5.2, 8.4)],
]


def rect_mask(x, y, r, grow=0.0):
    c, s = math.cos(-r['rz']), math.sin(-r['rz'])
    lx = (x - r['x']) * c - (y - r['y']) * s
    ly = (x - r['x']) * s + (y - r['y']) * c
    return 1 - smooth(np.maximum(np.abs(lx) - r['L'] / 2, np.abs(ly) - r['Wd'] / 2), grow, grow + 0.35)


def build_terrain():
    step = 0.16
    xs = np.arange(-19, 19 + step, step)
    ys = np.arange(-18, 27 + step, step)
    X, Y = np.meshgrid(xs, ys)
    Z = height(X, Y)
    nx, ny = len(xs), len(ys)
    verts = np.stack([X.ravel(), Y.ravel(), Z.ravel()], axis=1)
    idx = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()], axis=1)
    me = bpy.data.meshes.new('terrain')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))

    d = Y - shore(X)
    path = np.full(X.shape, 1e9)
    for p in PATHS:
        path = np.minimum(path, seg_dist(X, Y, p))
    wob = fbm(X * 3.1, Y * 2.7) * 0.25
    dirt = np.maximum.reduce([
        1 - smooth(path + wob, 0.28, 0.62),
        (1 - smooth(np.hypot(X - YARD['x'], Y - YARD['y']) + wob, YARD['r'] - 0.3, YARD['r'] + 0.3)) * 0.9,
        rect_mask(X, Y, PEN, 0.0),
        (1 - smooth(np.hypot(X - FIRE['x'], Y - FIRE['y']) + wob, 0.9, 1.5)) * 0.9,
        (1 - smooth(np.hypot(X - DOOR[0], Y - DOOR[1] + 0.3) + wob, 0.8, 1.6)) * 0.9,
    ])
    sand = 1 - smooth(d + wob * 2, 1.7, 2.7)
    gy, gx = np.gradient(Z, step)
    slope = np.hypot(gx, gy)
    rock = np.clip(smooth(slope, 0.55, 0.9) + smooth(fbm(X * 1.7 + 5, Y * 1.9) + (d > 14) * 0.25, 0.55, 0.7) * (d > 3), 0, 1)
    soil = rect_mask(X, Y, FIELD, 0.0)
    drymix = smooth(fbm(X * 0.8 + 9, Y * 0.7 - 4), -0.1, 0.5)
    snow = np.zeros_like(X)
    if WINTER:
        snow = np.clip(0.88 + fbm(X * 2.3, Y * 2.1) * 0.25 - dirt * 0.55 - (1 - smooth(d, 0.2, 1.2)), 0, 1)
        soil = soil * 0.25
    mask = np.stack([dirt, sand, rock, np.ones_like(X)], axis=-1).reshape(-1, 4)
    mask2 = np.stack([snow, drymix, soil, np.ones_like(X)], axis=-1).reshape(-1, 4)
    for name, data in (('mask', mask), ('mask2', mask2)):
        attr = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
        attr.data.foreach_set('color', data.ravel().astype(np.float32))

    m = bpy.data.materials.new('terrain')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 1.0

    def attr_rgb(name):
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = name
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(a.outputs['Color'], sep.inputs['Color'])
        return sep.outputs

    def mix(fac, a, b):
        n = nt.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        for sock, val in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(val, (tuple, float, int)):
                sock.default_value = val if not isinstance(val, tuple) else (*val, 1)
            else:
                nt.links.new(val, sock)
        return n.outputs[2]

    def noise(scale, detail=5):
        t = nt.nodes.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        co = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(co.outputs['Object'], t.inputs['Vector'])
        return t.outputs['Fac']

    def ramp(sock, lo, hi):
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position = lo
        r.color_ramp.elements[1].position = hi
        nt.links.new(sock, r.inputs['Fac'])
        return r.outputs['Color']

    m1, m2 = attr_rgb('mask'), attr_rgb('mask2')
    fine = noise(9.0)
    col = mix(ramp(noise(1.3), 0.35, 0.65), srgb(P['grassA']), srgb(P['grassB']))
    col = mix(m2[1], col, srgb(P['dry']))
    col = mix(ramp(fine, 0.3, 0.75), col, tuple(c * 0.7 for c in srgb(P['grassA'])))
    col = mix(m1[0], col, mix(ramp(fine, 0.3, 0.7), srgb('#6b5238'), srgb('#8a6d4a')))
    col = mix(m2[2], col, mix(ramp(noise(14.0), 0.35, 0.65), srgb('#4a3524'), srgb('#5f452d')))
    col = mix(m1[1], col, mix(ramp(fine, 0.3, 0.7), srgb('#c9b78a'), srgb('#b5a276')))
    col = mix(m1[2], col, mix(ramp(noise(3.0), 0.3, 0.7), srgb('#6e6c66'), srgb('#8d8a83')))
    col = mix(m2[0], col, srgb('#eef2f6'))
    nt.links.new(col, bsdf.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.5
    bump.inputs['Distance'].default_value = 0.08
    nt.links.new(fine, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    me.materials.append(m)
    o = bpy.data.objects.new('terrain', me)
    STATIC.objects.link(o)
    return o


def build_sea():
    step = 0.25
    xs = np.arange(-19, 19 + step, step)
    ys = np.arange(-18, 0 + step, step)
    X, Y = np.meshgrid(xs, ys)
    nx, ny = len(xs), len(ys)
    verts = np.stack([X.ravel(), Y.ravel(), np.full(X.size, 0.02)], axis=1)
    idx = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()], axis=1)
    me = bpy.data.meshes.new('sea')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    d = Y - shore(X)
    shallow = smooth(d, -5.5, -0.2)
    foam = np.clip(smooth(d + fbm(X * 4, Y * 4) * 0.12, -0.5, -0.05) * (1 - smooth(d, 0.25, 0.5)) * 0.75 + smooth(fbm(X * 2.2 + 3, Y * 5.0) - 0.42, 0, 0.1) * smooth(d, -4, -0.5) * 0.5, 0, 1)
    ice = np.zeros_like(X)
    if WINTER:
        ice = np.clip(smooth(d + fbm(X * 1.1, Y * 1.3) * 2.2, -5.0, -3.0) * smooth(fbm(X * 2.9 + 1, Y * 3.1) + 0.55, 0.0, 0.12), 0, 1)
    attr = me.color_attributes.new('sea', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', np.stack([shallow, foam, ice, np.ones_like(X)], axis=-1).ravel().astype(np.float32))
    m = bpy.data.materials.new('sea')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'sea'
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(a.outputs['Color'], sep.inputs['Color'])

    def mix(fac, c1, c2):
        n = nt.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        nt.links.new(fac, n.inputs[0])
        for sock, val in ((n.inputs[6], c1), (n.inputs[7], c2)):
            if isinstance(val, tuple):
                sock.default_value = (*val, 1)
            else:
                nt.links.new(val, sock)
        return n.outputs[2]

    deep, shal = ('#1d4a63', '#3f8f9a') if not WINTER else ('#27485a', '#4f8792')
    col = mix(sep.outputs[0], srgb(deep), srgb(shal))
    col = mix(sep.outputs[1], col, srgb('#e8f1f2'))
    col = mix(sep.outputs[2], col, srgb('#dfe9ee'))
    nt.links.new(col, bsdf.inputs['Base Color'])
    rough = nt.nodes.new('ShaderNodeMapRange')
    rough.inputs[3].default_value = 0.1
    rough.inputs[4].default_value = 0.7
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MAXIMUM'
    nt.links.new(sep.outputs[1], mx.inputs[0])
    nt.links.new(sep.outputs[2], mx.inputs[1])
    nt.links.new(mx.outputs[0], rough.inputs[0])
    nt.links.new(rough.outputs[0], bsdf.inputs['Roughness'])
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 1.6
    tex.inputs['Detail'].default_value = 6
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 2.6, 1.0)
    co = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(co.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    bump.inputs['Distance'].default_value = 0.15
    nt.links.new(tex.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    me.materials.append(m)
    o = bpy.data.objects.new('sea', me)
    STATIC.objects.link(o)
    return o


# ---------------------------------------------------------------- 풀과 나무, 바위
CLEAR = [(HOUSE['x'], HOUSE['y'], 5.4), (FIELD['x'], FIELD['y'], 5.0), (PEN['x'], PEN['y'], 3.4), (YARD['x'], YARD['y'], 2.6),
         (STORE['x'], STORE['y'], 2.2), (SMOKE['x'], SMOKE['y'], 2.2), (FIRE['x'], FIRE['y'], 2.0), (WELL['x'], WELL['y'], 1.2),
         (RACKS[0]['x'], RACKS[0]['y'], 1.8), (RACKS[1]['x'], RACKS[1]['y'], 1.8), (SHIP['x'], SHIP['y'], 3.6), (-4.2, 4.6, 1.6)]


def is_clear(x, y, pad=0.0, paths=0.7):
    if any(math.hypot(x - cx, y - cy) < r + pad for cx, cy, r in CLEAR):
        return False
    return all(float(seg_dist(np.float64(x), np.float64(y), p)) > paths for p in PATHS)


def pine(mb, x, y, s):
    z = hz(x, y)
    with mb.push((x, y, z), rz=rng.uniform(0, 6.28), scale=s):
        mb.cyl((0, 0, -0.1), 0.09, 0.9, 'bark', n=6, r2=0.05)
        layers = 6
        for k in range(layers):
            t = k / (layers - 1)
            r = 0.62 * (1 - t * 0.78)
            zz = 0.45 + k * 0.36
            ox, oy = rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03)
            mb.cyl((ox, oy, zz), r, 0.62, 'pine1' if k % 2 else 'pine2', n=8, r2=0.0, rz=rng.uniform(0, 1), smooth=False)
            if WINTER:
                mb.cyl((ox, oy, zz + 0.2), r * 0.72, 0.44, 'snow', n=8, r2=0.0, rz=rng.uniform(0, 1), smooth=False)


def birch(mb, x, y, s):
    z = hz(x, y)
    with mb.push((x, y, z), rz=rng.uniform(0, 6.28), scale=s):
        lean = rng.uniform(-0.12, 0.12)
        mb.cyl((0, 0, -0.1), 0.075, 1.7, 'birch', n=6, r2=0.04, rx=lean)
        top = (0, -math.sin(lean) * 1.6, 1.55)
        for k in range(4):
            a = k * 1.7 + rng.uniform(0, 0.5)
            q = (top[0] + math.cos(a) * 0.5, top[1] + math.sin(a) * 0.5, top[2] + rng.uniform(0.1, 0.5))
            mb.beam((0, top[1] * 0.6, 1.0 + k * 0.12), q, 0.022, 'birch', n=4)
            if not WINTER:
                mb.sph(q, (rng.uniform(.34, .48), rng.uniform(.34, .48), rng.uniform(.28, .38)), rng.choice(['leafA', 'leafB', 'leafC']), n=7, m=5, smooth=False, jitter=0.18)
            else:
                mb.sph(q, (0.16, 0.16, 0.05), 'snow', n=6, m=3, smooth=False)
        if not WINTER:
            mb.sph((top[0], top[1], top[2] + 0.3), (0.5, 0.5, 0.42), rng.choice(['leafA', 'leafB']), n=7, m=5, smooth=False, jitter=0.18)


def build_nature():
    trees, small = MeshBuilder(3), MeshBuilder(4)
    count = 0
    for _ in range(6000):
        x, y = rng.uniform(-18.5, 18.5), rng.uniform(-8, 26.5)
        d = y - float(shore(np.float64(x)))
        if d < 2.6 or not is_clear(x, y, 0.6):
            continue
        dens = 0.02 + smooth(d, 12.5, 16.5) * 0.75 + smooth(abs(x), 11.5, 14.5) * 0.6 * smooth(d, 3.5, 7)
        dens *= 0.6 + 0.6 * smooth(fbm(x * 0.9, y * 0.9), -0.3, 0.3)
        if rng.random() > dens:
            continue
        if rng.random() < (0.16 if d < 16 else 0.08):
            birch(trees, x, y, rng.uniform(0.9, 1.35))
        else:
            pine(trees, x, y, rng.uniform(0.85, 1.6))
        count += 1
    # 농장 가까이에 선 나무 몇 그루
    for x, y, kind, s in [(-5.2, 10.4, 'b', 1.3), (4.6, 11.6, 'p', 1.4), (-10.6, 5.6, 'b', 1.2), (10.9, 1.2, 'b', 1.15),
                          (-3.6, -1.6, 'b', 1.1), (7.4, 7.6, 'p', 1.2), (-12.2, -2.4, 'p', 1.3), (11.6, 7.0, 'p', 1.5),
                          (2.6, 10.6, 'b', 1.25), (-9.4, 9.6, 'p', 1.5), (9.6, -1.6, 'p', 1.0)]:
        (birch if kind == 'b' else pine)(trees, x, y, s)
    trees.build('trees', STATIC)

    for _ in range(420):  # 바위
        x, y = rng.uniform(-18.5, 18.5), rng.uniform(-9, 26)
        d = y - float(shore(np.float64(x)))
        if not is_clear(x, y, 0.2, 0.9) or (0.5 < d < 13 and abs(x) < 11 and rng.random() < 0.82) or d < -1.6:
            continue
        s = rng.uniform(0.12, 0.5) * (1.6 if d > 14 or d < 1 else 1)
        small.sph((x, y, hz(x, y) + s * 0.2), (s, s * rng.uniform(0.7, 1.1), s * rng.uniform(0.5, 0.8)), 'rock', n=7, m=5, smooth=False, jitter=0.22, rz=rng.uniform(0, 3))
        if WINTER and d > 0.5:
            small.sph((x, y, hz(x, y) + s * 0.55), (s * 0.8, s * 0.7, s * 0.3), 'snow', n=7, m=4, smooth=False)
    for _ in range(260):  # 덤불과 헤더
        x, y = rng.uniform(-18.5, 18.5), rng.uniform(-3, 26)
        d = y - float(shore(np.float64(x)))
        if d < 3 or not is_clear(x, y, 0.2):
            continue
        s = rng.uniform(0.18, 0.42)
        kind = 'heather' if (AUTUMN and rng.random() < 0.45) else 'bush'
        for k in range(3):
            small.sph((x + rng.uniform(-s, s), y + rng.uniform(-s, s), hz(x, y) + s * 0.5), (s, s, s * 0.75), 'snow' if WINTER and k == 0 else kind, n=7, m=4, smooth=False, jitter=0.2)
    for _ in range(500):  # 물가의 갈대
        x = rng.uniform(-18.5, 18.5)
        y = float(shore(np.float64(x))) + rng.uniform(-0.25, 0.9)
        if not is_clear(x, y, -0.4, 1.0) or abs(fbm(x * 0.7, 0.3)) < 0.18:
            continue
        hgt = rng.uniform(0.35, 0.7)
        small.cyl((x, y, hz(x, y) - 0.05), 0.012, hgt, 'reed', n=3, r2=0.004, rx=rng.uniform(-0.2, 0.2), ry=rng.uniform(-0.2, 0.2))
    small.build('small', STATIC)

    grass = MeshBuilder(5)
    n_tufts = 5000 if WINTER else 26000
    for _ in range(n_tufts):
        x, y = rng.uniform(-18.5, 18.5), rng.uniform(-6, 26.5)
        d = y - float(shore(np.float64(x)))
        if d < 2.2 or float(rect_mask(np.float64(x), np.float64(y), FIELD)) > 0.3 or float(rect_mask(np.float64(x), np.float64(y), PEN)) > 0.3:
            continue
        if any(float(seg_dist(np.float64(x), np.float64(y), p)) < 0.45 for p in PATHS[:3]) or math.hypot(x - YARD['x'], y - YARD['y']) < YARD['r']:
            continue
        z = hz(x, y)
        mat = 'blade' if rng.random() < 0.6 else 'blade2'
        for _b in range(3):
            a = rng.uniform(0, 6.28)
            hgt = rng.uniform(0.1, 0.22) * (0.8 if WINTER else 1)
            w = 0.035
            ox, oy = rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08)
            tip = (x + ox + math.cos(a) * 0.06, y + oy + math.sin(a) * 0.06, z + hgt)
            grass.add([(x + ox - math.sin(a) * w, y + oy + math.cos(a) * w, z - 0.02), (x + ox + math.sin(a) * w, y + oy - math.cos(a) * w, z - 0.02), tip], [(0, 1, 2)], mat)
    grass.build('grass', STATIC)
    return count


# ---------------------------------------------------------------- 건물과 살림살이
def roof(mb, L, half, eave_z, ridge_z, over, mat, layers=7, th=0.12, edge='thatch'):
    """양쪽으로 흘러내리는 지붕. 겹겹이 쌓은 판으로 만든다."""
    for side in (-1, 1):
        for k in range(layers):
            t0, t1 = k / layers, min(1.0, (k + 1.3) / layers)
            ya, za = side * (half + over) * (1 - t0), eave_z - 0.15 + (ridge_z - eave_z + 0.15) * t0
            yb, zb = side * (half + over) * (1 - t1), eave_z - 0.15 + (ridge_z - eave_z + 0.15) * t1
            xa, xb = -L / 2 - 0.3, L / 2 + 0.3
            m = edge if k == 0 else mat
            if WINTER and k > 0:
                m = 'snow'
            pts = [(xa, ya, za), (xb, ya, za), (xb, yb, zb), (xa, yb, zb)]
            mb.slab(*(pts if side == -1 else pts[::-1]), th + (0.03 if k % 2 else 0), m)
    mb.beam((-L / 2 - 0.45, 0, ridge_z + 0.12), (L / 2 + 0.45, 0, ridge_z + 0.12), 0.09, 'woodD')


def gable_planks(mb, x, half, base_z, eave_z, ridge_z, n=11):
    for i in range(n):
        y = -half + (i + 0.5) * 2 * half / n
        t = 1 - abs(y) / half
        hgt = eave_z + (ridge_z - eave_z) * t - base_z - 0.05
        mb.box((x, y, base_z + hgt / 2), (0.1, 2 * half / n * 0.94, hgt), 'plank' if i % 2 else 'wood')


def longhouse(mb):
    L, Wd = HOUSE['L'], HOUSE['Wd']
    half, base, eave, ridge = Wd / 2, 0.22, 1.35, 3.25
    for i in range(46):  # 돌 기단
        t = i / 46 * 2 * (L + Wd)
        if t < L:
            p = (-L / 2 + t, -half - 0.05)
        elif t < L + Wd:
            p = (L / 2 + 0.05, -half + (t - L))
        elif t < 2 * L + Wd:
            p = (L / 2 - (t - L - Wd), half + 0.05)
        else:
            p = (-L / 2 - 0.05, half - (t - 2 * L - Wd))
        mb.sph((p[0], p[1], 0.12), (0.26, 0.2, 0.17), 'stone', n=6, m=4, smooth=False, jitter=0.2, rz=mb.rng.uniform(0, 3))
    n = 36
    for i in range(n):  # 긴 벽의 널빤지
        x = -L / 2 + (i + 0.5) * L / n
        for side in (-1, 1):
            if side == -1 and abs(x + 0.6) < 0.5:
                continue
            mb.box((x, side * half, base + (eave - base) / 2), (L / n * 0.94, 0.1, eave - base + mb.rng.uniform(-0.03, 0.03)), 'plank' if i % 3 else 'wood')
    for i in range(7):  # 벽 밖의 버팀 기둥
        x = -L / 2 + 0.5 + i * (L - 1) / 6
        for side in (-1, 1):
            mb.beam((x, side * (half + 0.55), 0.0), (x, side * (half + 0.08), eave - 0.05), 0.07, 'woodD')
    for end in (-1, 1):
        gable_planks(mb, end * L / 2, half, base, eave, ridge)
    roof(mb, L, half, eave, ridge, 0.55, 'turf')
    for end in (-1, 1):  # 박공의 용머리 장식
        x = end * (L / 2 + 0.36)
        for side in (-1, 1):
            mb.beam((x, side * (half + 0.6), eave - 0.2), (x, -side * 0.5, ridge + 0.75), 0.07, 'woodL')
            mb.sph((x, -side * 0.56, ridge + 0.85), (0.1, 0.16, 0.1), 'woodL', n=6, m=4, smooth=False)
    # 문과 차양
    mb.box((-0.6, -half - 0.06, base + 0.75), (0.8, 0.08, 1.5), 'dark')
    for s in (-1, 1):
        mb.box((-0.6 + s * 0.48, -half - 0.1, base + 0.8), (0.14, 0.14, 1.65), 'woodL')
    mb.box((-0.6, -half - 0.1, base + 1.62), (1.2, 0.16, 0.16), 'woodL')
    mb.slab((-1.4, -half - 1.0, 1.55), (0.2, -half - 1.0, 1.55), (0.2, -half + 0.1, 2.0), (-1.4, -half + 0.1, 2.0), 0.1, 'snow' if WINTER else 'thatch')
    for s in (-1.3, 0.1):
        mb.beam((s, -half - 0.9, 0), (s, -half - 0.9, 1.58), 0.06, 'woodD')
    # 벽에 건 방패
    for i, c in enumerate(['red', 'blue', 'yellow', 'red']):
        x = 1.0 + i * 0.85
        mb.cyl((x, -half - 0.1, 0.9), 0.33, 0.05, c, n=14, rx=math.pi / 2)
        mb.sph((x, -half - 0.16, 0.9), 0.08, 'iron', n=8, m=4)
    # 연기 구멍
    mb.box((1.2, 0, ridge + 0.16), (0.6, 0.42, 0.22), 'dark')
    # 벤치와 통
    mb.box((-2.6, -half - 0.5, 0.3), (1.3, 0.3, 0.08), 'woodL')
    for s in (-0.5, 0.5):
        mb.box((-2.6 + s, -half - 0.5, 0.15), (0.1, 0.26, 0.3), 'woodD')
    barrel(mb, 3.6, -half - 0.5)
    barrel(mb, 3.95, -half - 0.85, 0.85)


def barrel(mb, x, y, s=1.0):
    mb.cyl((x, y, 0), 0.2 * s, 0.28 * s, 'wood', n=10, r2=0.25 * s)
    mb.cyl((x, y, 0.28 * s), 0.25 * s, 0.28 * s, 'wood', n=10, r2=0.2 * s)
    for zz in (0.1, 0.46):
        mb.cyl((x, y, zz * s), 0.245 * s, 0.03, 'iron', n=10)


def storehouse(mb):
    for sx in (-0.9, 0.9):
        for sy in (-0.7, 0.7):
            mb.cyl((sx, sy, -0.1), 0.09, 0.6, 'woodD', n=6)
            mb.sph((sx, sy, 0.02), (0.2, 0.2, 0.12), 'stone', n=6, m=4, smooth=False)
    mb.box((0, 0, 0.55), (2.5, 2.0, 0.12), 'woodD')
    for i in range(12):
        x = -1.1 + (i + 0.5) * 2.2 / 12
        for side in (-1, 1):
            if side == -1 and abs(x) < 0.3:
                continue
            mb.box((x, side * 0.85, 1.05), (0.17, 0.09, 0.9), 'plank' if i % 2 else 'wood')
    for end in (-1, 1):
        gable_planks(mb, end * 1.1, 0.85, 0.6, 1.5, 2.3, n=7)
    mb.box((0, -0.9, 0.98), (0.5, 0.06, 0.8), 'dark')
    roof(mb, 2.2, 0.85, 1.5, 2.3, 0.35, 'thatch', layers=5, th=0.1)
    mb.box((0, -1.35, 0.3), (0.6, 0.5, 0.1), 'woodL')
    mb.box((0, -1.65, 0.12), (0.6, 0.4, 0.1), 'woodL')


def smokehouse(mb):
    for side in (-1, 1):
        for k in range(5):
            t0, t1 = k / 5, min(1, (k + 1.3) / 5)
            pts = [(-1.0, side * 1.0 * (1 - t0), 1.9 * t0), (1.0, side * 1.0 * (1 - t0), 1.9 * t0),
                   (1.0, side * 1.0 * (1 - t1), 1.9 * t1), (-1.0, side * 1.0 * (1 - t1), 1.9 * t1)]
            mb.slab(*(pts if side == -1 else pts[::-1]), 0.12, 'snow' if WINTER and k > 0 else 'turf')
    for end in (-1, 1):
        for i in range(7):
            y = -0.8 + (i + 0.5) * 1.6 / 7
            hgt = 1.75 * (1 - abs(y) / 0.9)
            if end == -1 and abs(y) < 0.25:
                mb.box((end * 0.95, y, hgt / 2), (0.08, 0.22, hgt), 'dark')
            else:
                mb.box((end * 0.95, y, hgt / 2), (0.08, 0.22, hgt), 'plank' if i % 2 else 'wood')
    mb.beam((-1.2, 0, 1.95), (1.2, 0, 1.95), 0.07, 'woodD')


def fence(mb, pts, rails=(0.32, 0.6), post_h=0.8, gap=0.9, local_h=None):
    """꺾은선을 따라 울타리를 친다. pts는 월드 좌표다."""
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        length = math.hypot(bx - ax, by - ay)
        n = max(1, round(length / gap))
        prev = None
        for i in range(n + 1):
            t = i / n
            x, y = ax + (bx - ax) * t, ay + (by - ay) * t
            z = hz(x, y)
            mb.cyl((x, y, z - 0.1), 0.055, post_h + 0.1 + mb.rng.uniform(-0.04, 0.04), 'woodD', n=5, rx=mb.rng.uniform(-0.05, 0.05))
            if prev:
                for r in rails:
                    mb.beam((prev[0], prev[1], prev[2] + r), (x, y, z + r + mb.rng.uniform(-0.03, 0.03)), 0.035, 'woodL', n=4)
            prev = (x, y, z)


def rect_corners(r, grow=0.0):
    c, s = math.cos(r['rz']), math.sin(r['rz'])
    out = []
    for lx, ly in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        px, py = lx * (r['L'] / 2 + grow), ly * (r['Wd'] / 2 + grow)
        out.append((r['x'] + px * c - py * s, r['y'] + px * s + py * c))
    return out


def local_to_world(r, lx, ly):
    c, s = math.cos(r['rz']), math.sin(r['rz'])
    return (r['x'] + lx * c - ly * s, r['y'] + lx * s + ly * c)


def hull(mb, L, beam_w, depth, mat='wood', ribs=True, n=14):
    """앞뒤가 솟은 배의 선체."""
    secs = []
    for i in range(n + 1):
        t = -1 + 2 * i / n
        w = beam_w * (1 - abs(t) ** 2.6) + 0.02
        sheer = depth + abs(t) ** 3 * depth * 1.5
        keel = abs(t) ** 4 * depth * 1.1
        x = t * L / 2
        secs.append([(x, -w, sheer), (x, -w * 0.82, keel + (sheer - keel) * 0.45), (x, 0, keel), (x, w * 0.82, keel + (sheer - keel) * 0.45), (x, w, sheer)])
    for a, b in zip(secs[:-1], secs[1:]):
        for k in range(4):
            mb.add([a[k], a[k + 1], b[k + 1], b[k]], [(0, 1, 2, 3), (3, 2, 1, 0)], mat if k in (0, 3) else 'woodD', smooth=True)
    for end in (-1, 1):  # 뱃머리의 솟은 장식
        base = (end * L / 2, 0, depth * 2.4)
        mid = (end * (L / 2 + 0.12 * L / 9), 0, depth * 3.6)
        tip = (end * (L / 2 - 0.02 * L), 0, depth * 4.3)
        mb.beam((end * L / 2 * 0.96, 0, depth * 1.6), base, 0.05 * L / 9 + 0.02, 'woodD')
        mb.beam(base, mid, 0.045 * L / 9 + 0.02, 'woodD')
        mb.beam(mid, tip, 0.04 * L / 9 + 0.015, 'woodD')
    if ribs:
        for i in range(2, n - 1):
            t = -1 + 2 * i / n
            w = beam_w * (1 - abs(t) ** 2.6)
            mb.box((t * L / 2, 0, depth * 0.95), (0.09, w * 1.9, 0.05), 'woodL')


def longship(mb):
    hull(mb, 9.0, 0.95, 0.5)
    mb.cyl((0.2, 0, 0.3), 0.09, 4.2, 'woodD', n=7, r2=0.06)
    mb.beam((0.2, -2.1, 4.1), (0.2, 2.1, 4.1), 0.06, 'woodL')
    for i in range(9):
        y = -1.9 + i * 0.475
        mb.sph((0.2, y, 3.95), (0.17, 0.26, 0.17), 'sail', n=7, m=4, smooth=True)
    for i in range(8):  # 뱃전의 방패
        x = -3.0 + i * 0.86
        for side in (-1, 1):
            w = 0.95 * (1 - abs(x / 4.5) ** 2.6)
            mb.cyl((x, side * (w + 0.04), 0.62 + abs(x / 4.5) ** 3 * 0.75), 0.3, 0.05, ['red', 'yellow', 'blue'][i % 3], n=12, rx=math.pi / 2)
    mb.beam((0.2, 0, 4.3), (4.4, 0, 1.6), 0.012, 'rope', n=3)
    mb.beam((0.2, 0, 4.3), (-4.4, 0, 1.6), 0.012, 'rope', n=3)


def sailing_ship(mb):
    """돛을 올리고 앞바다를 지나가는 롱십. 물에 잠긴 만큼 아래로 내려서 굽는다."""
    with mb.push((0, 0, -0.22)):
        hull(mb, 9.0, 0.95, 0.5)
        mb.cyl((0.2, 0, 0.3), 0.09, 4.6, 'woodD', n=7, r2=0.06)
        # 바람을 비스듬히 받도록 돛을 틀어서, 옆에서 보아도 줄무늬가 보이게 한다.
        with mb.push((0.2, 0, 0), rz=-0.95):
            mb.beam((0, -2.0, 4.5), (0, 2.0, 4.5), 0.06, 'woodL')
            for i in range(8):  # 바람을 받아서 부푼 줄무늬 돛
                y = -1.75 + i * 0.5
                bulge = 0.45 * math.cos(y / 2.0 * math.pi / 2)
                for j in range(6):
                    z = 1.75 + j * 0.5
                    swell = bulge * math.sin((j + 0.5) / 6 * math.pi)
                    mb.box((0.08 + swell, y, z), (0.05, 0.52, 0.52), 'red' if i % 2 else 'sail')
        for i in range(8):  # 뱃전의 방패
            x = -3.0 + i * 0.86
            for side in (-1, 1):
                w = 0.95 * (1 - abs(x / 4.5) ** 2.6)
                mb.cyl((x, side * (w + 0.04), 0.62 + abs(x / 4.5) ** 3 * 0.75), 0.3, 0.05, ['red', 'yellow', 'blue'][i % 3], n=12, rx=math.pi / 2)
        for i, x in enumerate((-3.4, -2.2, -1.0, 1.4, 2.6)):  # 노잡이들
            mb.sph((x, 0.25 * (-1) ** i, 0.95), (0.2, 0.24, 0.3), ['tunic', 'trouser', 'leather'][i % 3], n=7, m=5)
            mb.sph((x + 0.03, 0.25 * (-1) ** i, 1.33), 0.14, 'skin', n=7, m=5)
        mb.beam((0.2, 0, 4.7), (4.4, 0, 1.6), 0.012, 'rope', n=3)
        mb.beam((0.2, 0, 4.7), (-4.4, 0, 1.6), 0.012, 'rope', n=3)


def drying_rack(mb, fish_level=None):
    """덕장. fish_level이 None이면 틀만, 숫자면 그만큼의 생선만 만든다."""
    rows = [(-0.55, 1.5), (0.0, 1.62), (0.55, 1.5)]
    if fish_level is None:
        for x in (-1.3, 1.3):
            for y in (-0.6, 0.6):
                mb.beam((x * 1.08, y * 1.25, -0.1), (x, y * 0.2, 1.72), 0.05, 'woodD', n=5)
            mb.beam((x, -0.6, 1.5), (x, 0.6, 1.5), 0.04, 'woodL', n=5)
        for y, z in rows:
            mb.beam((-1.45, y, z), (1.45, y, z), 0.035, 'woodL', n=5)
        return
    k = 0
    for y, z in rows:
        for i in range(8):
            if k >= fish_level:
                return
            k += 1
            x = -1.15 + i * 0.33 + mb.rng.uniform(-0.03, 0.03)
            sway = mb.rng.uniform(-0.12, 0.12)
            with mb.push((x, y, z - 0.03), rx=sway, rz=mb.rng.uniform(-0.4, 0.4)):
                mb.sph((0, 0, -0.26), (0.06, 0.028, 0.21), 'fish' if i % 2 else 'fishD', n=6, m=5)
                mb.cyl((0, 0, -0.56), 0.065, 0.1, 'fishD', n=3, r2=0.012)
                mb.beam((0, 0, 0), (0, 0, -0.08), 0.008, 'rope', n=3)


def well(mb):
    for i in range(12):
        a = i / 12 * 6.283
        mb.sph((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.15), (0.2, 0.16, 0.16), 'stone', n=6, m=4, smooth=False, jitter=0.2, rz=a)
        mb.sph((math.cos(a + 0.26) * 0.5, math.sin(a + 0.26) * 0.5, 0.42), (0.19, 0.15, 0.14), 'stone', n=6, m=4, smooth=False, jitter=0.2, rz=a)
    mb.cyl((0, 0, 0.1), 0.4, 0.05, 'dark', n=10)
    for s in (-1, 1):
        mb.beam((s * 0.62, 0, 0), (s * 0.62, 0, 1.5), 0.05, 'woodD')
    mb.beam((-0.75, 0, 1.4), (0.75, 0, 1.4), 0.05, 'woodL')
    mb.beam((0, 0, 1.4), (0, 0, 0.75), 0.012, 'rope', n=3)
    mb.cyl((0, 0, 0.58), 0.11, 0.18, 'wood', n=8, r2=0.13)


def woodpile(mb):
    for row in range(4):
        for i in range(9 - row):
            mb.cyl((-0.9 + i * 0.22 + row * 0.11, -0.3, 0.1 + row * 0.19), 0.1, 0.62, 'woodL' if (i + row) % 3 else 'wood', n=7, rx=-math.pi / 2)
    mb.cyl((1.6, 0.2, 0), 0.26, 0.42, 'wood', n=9)
    mb.beam((1.6, 0.2, 0.42), (1.95, 0.3, 0.95), 0.025, 'woodL')
    mb.box((1.62, 0.2, 0.47), (0.2, 0.04, 0.16), 'iron', ry=0.5)
    for i in range(6):
        mb.cyl((1.1 + mb.rng.uniform(-0.4, 0.5), 0.8 + mb.rng.uniform(-0.3, 0.3), 0.06), 0.08, 0.3, 'woodL', n=5, rx=math.pi / 2, rz=mb.rng.uniform(0, 3))


def campfire(mb):
    for i in range(9):
        a = i / 9 * 6.283
        mb.sph((math.cos(a) * 0.42, math.sin(a) * 0.42, 0.08), (0.15, 0.12, 0.11), 'stone', n=6, m=4, smooth=False, jitter=0.25, rz=a)
    for i in range(5):
        a = i / 5 * 6.283
        mb.beam((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.04), (math.cos(a + 2.6) * 0.08, math.sin(a + 2.6) * 0.08, 0.34), 0.04, 'woodD', n=5)
    mb.sph((0, 0, 0.12), (0.16, 0.16, 0.1), 'ember', n=7, m=4, smooth=False, jitter=0.3)
    for a in (0.6, 2.7, 4.6):
        with mb.push((math.cos(a) * 1.25, math.sin(a) * 1.25, 0), rz=a + math.pi / 2):
            mb.cyl((-0.6, 0, 0.14), 0.14, 1.2, 'wood', n=7, ry=math.pi / 2)


def haystack(mb, s=1.0):
    mb.cyl((0, 0, 0), 0.75 * s, 0.7 * s, 'hay', n=10, r2=0.68 * s, smooth=False)
    mb.cyl((0, 0, 0.7 * s), 0.72 * s, 0.75 * s, 'snow' if WINTER else 'hay', n=10, r2=0.05, smooth=False)
    mb.cyl((0, 0, 0), 0.03, 1.65 * s, 'woodD', n=4)


def pen_shelter(mb):
    for sx in (-0.9, 0.9):
        mb.beam((sx, 0.55, 0), (sx, 0.55, 1.15), 0.06, 'woodD')
        mb.beam((sx, -0.55, 0), (sx, -0.55, 0.8), 0.06, 'woodD')
    mb.slab((-1.1, -0.8, 0.72), (1.1, -0.8, 0.72), (1.1, 0.75, 1.22), (-1.1, 0.75, 1.22), 0.12, 'snow' if WINTER else 'thatch')
    for i in range(10):
        mb.box((-0.9 + (i + 0.5) * 0.18, 0.58, 0.55), (0.16, 0.06, 1.1), 'plank' if i % 2 else 'wood')
    mb.box((0, 0, 0.05), (1.7, 1.0, 0.08), 'hay')


def trough(mb):
    mb.box((0, 0, 0.14), (1.1, 0.34, 0.2), 'woodD')
    mb.box((0, 0, 0.22), (0.95, 0.22, 0.06), 'soil2')


def jetty(mb):
    x, y0, y1 = JETTY['x'], JETTY['y0'], JETTY['y1']
    n = int((y0 - y1) / 0.24)
    for i in range(n):
        y = y0 - (i + 0.5) * 0.24
        mb.box((x + mb.rng.uniform(-0.03, 0.03), y, 0.42), (1.3, 0.21, 0.06), 'plank' if i % 3 else 'woodL', rz=mb.rng.uniform(-0.03, 0.03))
    for i in range(int((y0 - y1) / 1.3) + 1):
        y = y0 - i * 1.3
        for s in (-0.6, 0.6):
            mb.cyl((x + s, y, -1.6), 0.08, 2.25 + (0.35 if i % 2 == 0 else 0), 'woodD', n=6)
        mb.beam((x - 0.62, y, 0.34), (x + 0.62, y, 0.34), 0.05, 'woodD')


def rune_stone(mb):
    mb.box((0, 0, 0.9), (0.7, 0.28, 1.9), 'rock', taper=0.72, rz=0.2)
    for i in range(7):
        a = i / 7 * 6.283
        mb.sph((math.cos(a) * 0.9, math.sin(a) * 0.9, 0.08), (0.2, 0.16, 0.14), 'stone', n=6, m=4, smooth=False, jitter=0.25)


def weapon_rack(mb, level):
    """수련장. level이 오를수록 갖춰진다."""
    # 허수아비 과녁
    mb.cyl((0, 0, -0.1), 0.07, 1.5, 'woodD', n=6)
    mb.beam((-0.5, 0, 1.05), (0.5, 0, 1.05), 0.05, 'woodD')
    mb.cyl((0, 0, 0.55), 0.2, 0.62, 'hay', n=8, r2=0.24, smooth=False)
    mb.sph((0, 0, 1.38), 0.17, 'sack', n=8, m=5)
    mb.cyl((0, -0.22, 0.85), 0.3, 0.05, 'red', n=12, rx=math.pi / 2)
    if level >= 1:
        mb.cyl((1.3, 0.5, -0.1), 0.09, 1.25, 'wood', n=7)
        for i in range(4):
            mb.box((1.3, 0.41, 0.5 + i * 0.17), (0.14, 0.03, 0.03), 'woodL', rz=0.3 * (-1) ** i, ry=0.4)
    if level >= 2:
        for s in (-0.5, 0.5):
            mb.beam((-1.4 + s, 0.9, 0), (-1.4 + s, 0.9, 0.95), 0.045, 'woodD')
        mb.beam((-2.0, 0.9, 0.9), (-0.8, 0.9, 0.9), 0.04, 'woodL')
        for i, c in enumerate(['blue', 'yellow']):
            mb.cyl((-1.65 + i * 0.55, 0.82, 0.5), 0.3, 0.05, c, n=12, rx=math.pi / 2 - 0.15)
            mb.sph((-1.65 + i * 0.55, 0.76, 0.5), 0.07, 'iron', n=7, m=4)
    if level >= 3:
        for i in range(3):
            x = -1.75 + i * 0.3
            mb.beam((x, 1.0, 0.0), (x + 0.05, 0.88, 1.75), 0.022, 'woodL', n=4)
            mb.cyl((x + 0.05, 0.88, 1.72), 0.045, 0.24, 'iron', n=4, r2=0.0, rx=-0.07)
        mb.beam((0.55, -0.1, 0.02), (0.75, -0.1, 0.95), 0.02, 'iron', n=4)
        mb.box((0.7, -0.1, 0.72), (0.2, 0.04, 0.04), 'leather', ry=-0.2)


def sacks(mb, level):
    spots = [(0, 0, 0), (0.42, 0.05, 0), (-0.4, 0.1, 0), (0.2, 0.05, 0.26), (-0.2, 0.08, 0.26), (0.85, 0.1, 0), (0.0, 0.5, 0), (0.45, 0.5, 0),
             (0.64, 0.1, 0.26), (0.22, 0.5, 0.26), (-0.82, 0.15, 0), (-0.62, 0.15, 0.26), (0.0, 0.08, 0.5), (0.42, 0.1, 0.5), (1.25, 0.15, 0),
             (1.05, 0.15, 0.26), (-0.42, 0.55, 0), (-0.2, 0.5, 0.26)]
    for i, (x, y, z) in enumerate(spots[:level * 3]):
        mb.sph((x, y, z + 0.17), (0.23, 0.2, 0.17), 'sack', n=8, m=5, jitter=0.08, rz=mb.rng.uniform(0, 3))
        mb.cyl((x, y, z + 0.3), 0.05, 0.08, 'sack', n=5, r2=0.08)


def meat_rack(mb, level):
    if level == 0:
        for s in (-1, 1):
            mb.beam((s * 1.1, 0.25, 0), (s * 1.0, 0, 1.75), 0.05, 'woodD')
            mb.beam((s * 1.1, -0.25, 0), (s * 1.0, 0, 1.75), 0.05, 'woodD')
        mb.beam((-1.15, 0, 1.72), (1.15, 0, 1.72), 0.04, 'woodL')
        return
    for i in range(level * 2):
        x = -0.85 + i * 0.245
        with mb.push((x, 0, 1.68), rx=mb.rng.uniform(-0.08, 0.08), rz=mb.rng.uniform(-0.5, 0.5)):
            mb.beam((0, 0, 0), (0, 0, -0.2), 0.01, 'rope', n=3)
            mb.sph((0, 0, -0.5), (0.13, 0.09, 0.3), 'meat', n=7, m=5, jitter=0.06)
            mb.cyl((0, 0, -0.26), 0.035, 0.1, 'meatF', n=5)


def field_rows():
    """밭의 이삭이 설 자리(밭의 좌표)와 그 줄의 순서."""
    out = []
    nx, ny = 46, 26
    r = random.Random(21)
    for i in range(nx):
        for j in range(ny):
            lx = -FIELD['L'] / 2 + 0.2 + (i + 0.5) * (FIELD['L'] - 0.4) / nx + r.uniform(-0.04, 0.04)
            ly = -FIELD['Wd'] / 2 + 0.2 + (j + 0.5) * (FIELD['Wd'] - 0.4) / ny + r.uniform(-0.05, 0.05)
            out.append((i / nx, lx, ly, r.uniform(0.5, 0.66), r.uniform(-0.12, 0.12), r.uniform(-0.12, 0.12)))
    return out


def field_crop(mb, harvested):
    """harvested는 0에서 1까지, 거둔 비율이다. 거둔 곳에는 그루터기와 볏단이 남는다."""
    r = random.Random(22)
    for t, lx, ly, hgt, rx, ry in field_rows():
        x, y = local_to_world(FIELD, lx, ly)
        z = hz(x, y)
        if t >= harvested:
            mb.cyl((x, y, z - 0.03), 0.014, hgt, 'wheat', n=3, r2=0.01, rx=rx, ry=ry)
            mb.sph((x + ry * hgt, y - rx * hgt, z + hgt), (0.035, 0.035, 0.1), 'wheatH', n=4, m=3, smooth=False, rx=rx, ry=ry)
        elif r.random() < 0.55:
            mb.cyl((x, y, z - 0.02), 0.016, 0.09, 'stubble', n=3)
    n_sheaf = int(harvested * 14)
    for k in range(n_sheaf):
        lx = -FIELD['L'] / 2 + 0.5 + (k + 0.5) / 14 * (FIELD['L'] - 1.0)
        ly = (-1.2 if k % 2 else 1.1) + math.sin(k * 1.7) * 0.7
        x, y = local_to_world(FIELD, lx, ly)
        z = hz(x, y)
        mb.cyl((x, y, z), 0.2, 0.62, 'wheat', n=8, r2=0.07, smooth=False)
        mb.cyl((x, y, z + 0.5), 0.1, 0.2, 'wheatH', n=8, r2=0.2, smooth=False)
        mb.cyl((x, y, z + 0.44), 0.085, 0.05, 'rope', n=8)


def field_sown(mb, stage):
    """봄의 밭. stage 1~3: 이랑이 늘고, 3에서는 싹이 튼다."""
    rows = 13
    for j in range(rows):
        ly = -FIELD['Wd'] / 2 + 0.3 + (j + 0.5) * (FIELD['Wd'] - 0.6) / rows
        length = (FIELD['L'] - 0.5) * min(1.0, stage / 2)
        segs = int(length / 0.5)
        for i in range(segs):
            lx = -FIELD['L'] / 2 + 0.25 + (i + 0.5) * 0.5
            x, y = local_to_world(FIELD, lx, ly)
            mb.sph((x, y, hz(x, y) + 0.01), (0.3, 0.13, 0.07), 'soil2', n=6, m=3, smooth=True, rz=FIELD['rz'])
            if stage >= 3:
                for k in range(3):
                    sx, sy = local_to_world(FIELD, lx - 0.17 + k * 0.17, ly)
                    mb.cyl((sx, sy, hz(sx, sy) + 0.05), 0.02, 0.12, 'sprout', n=3, r2=0.0)
                    mb.sph((sx, sy, hz(sx, sy) + 0.12), (0.05, 0.02, 0.02), 'sprout', n=4, m=2, smooth=False, rz=k)


# ---------------------------------------------------------------- 사람과 돼지
def pig(mb, phase):
    sw = math.sin(phase * math.pi) * 0.35
    mb.sph((0, 0, 0.3), (0.36, 0.21, 0.2), 'pig', n=10, m=7)
    mb.sph((0.36, 0, 0.34), (0.16, 0.15, 0.15), 'pig', n=9, m=6)
    mb.cyl((0.47, 0, 0.31), 0.065, 0.08, 'pigD', n=8, ry=math.pi / 2)
    for s in (-1, 1):
        mb.cyl((0.36, s * 0.1, 0.44), 0.05, 0.09, 'pigD', n=4, r2=0.0, rx=-s * 0.5, ry=0.5)
    for i, (dx, dy) in enumerate([(0.2, 0.11), (0.2, -0.11), (-0.2, 0.11), (-0.2, -0.11)]):
        a = sw * (1 if i in (0, 3) else -1)
        mb.cyl((dx, dy, 0.2), 0.05, 0.22, 'pigD', n=6, ry=math.pi + a)
    mb.beam((-0.35, 0, 0.36), (-0.44, 0.03, 0.44), 0.014, 'pigD', n=4)


def person(mb, pose='walk', phase=0.0):
    """사람. 앞은 +x 방향이다."""
    sw = math.sin(phase * math.pi) * 0.5 if pose == 'walk' else 0.0
    hip = 0.5
    for s in (-1, 1):  # 다리
        a = sw * s
        mb.cyl((0, s * 0.085, hip), 0.062, 0.5, 'trouser', n=6, r2=0.05, ry=math.pi + a)
        mb.sph((-math.sin(a) * 0.47 + 0.04, s * 0.085, hip - math.cos(a) * 0.47 - 0.01), (0.1, 0.06, 0.05), 'leather', n=6, m=4)
    lean = {'field': 0.35, 'pigs': 0.2, 'sword': 0.12 + 0.1 * phase}.get(pose, 0.0)
    with mb.push((0, 0, hip - 0.04), ry=lean):
        mb.cyl((0, 0, -0.06), 0.2, 0.62, 'tunic', n=8, r2=0.15)
        mb.cyl((0, 0, 0.14), 0.19, 0.06, 'leather', n=8)
        mb.sph((0, 0, 0.56), (0.17, 0.2, 0.1), 'tunic', n=8, m=4)
        mb.sph((0.01, 0, 0.75), (0.115, 0.115, 0.13), 'skin', n=9, m=6)
        mb.sph((-0.025, 0, 0.79), (0.125, 0.125, 0.115), 'hair', n=9, m=5)
        mb.sph((0.07, 0, 0.67), (0.07, 0.085, 0.085), 'hair', n=7, m=4)
        # 팔: (어깨의 좌우, 앞으로 든 각도, 옆으로 벌린 각도)
        arms = {'walk': [(-1, -sw * 0.9, 0.0), (1, sw * 0.9, 0.0)],
                'field': [(-1, 1.0 + 0.5 * phase, 0.1), (1, 0.7 + 0.5 * phase, -0.2)],
                'fishing': [(-1, 1.1, 0.0), (1, 0.9 + 0.15 * phase, 0.0)],
                'pigs': [(-1, 0.5 + 0.5 * phase, 0.2), (1, 0.2, 0.0)],
                'sword': [(-1, 1.2, 0.3), (1, 2.6 - 1.9 * phase, -0.1)],
                'idle': [(-1, 0.05, 0.0), (1, 0.05, 0.0)]}[pose]
        hands = {}
        for s, fwd, out in arms:
            with mb.push((0, s * 0.2, 0.55), ry=math.pi - fwd, rx=s * 0.12 + out):
                mb.cyl((0, 0, 0), 0.05, 0.44, 'tunic', n=6, r2=0.042)
                mb.sph((0, 0, 0.47), 0.05, 'skin', n=6, m=4)
                hands[s] = True
                if pose == 'sword' and s == 1:
                    mb.beam((0, 0, 0.47), (0.62, 0, 0.62), 0.018, 'iron', n=4)
                    mb.box((0.06, 0, 0.485), (0.04, 0.16, 0.04), 'leather')
                if pose == 'sword' and s == -1:
                    mb.cyl((0.08, 0, 0.44), 0.3, 0.05, 'blue', n=12, ry=math.pi / 2)
                    mb.sph((0.13, 0, 0.44), 0.07, 'iron', n=7, m=4)
                if pose == 'field' and s == 1:
                    mb.beam((-0.25, 0, 0.3), (0.5, 0, 0.75), 0.018, 'woodL', n=4)
                    mb.box((0.5, 0.14, 0.75), (0.05, 0.36, 0.02), 'iron', rz=0.5)
                if pose == 'pigs' and s == -1:
                    mb.cyl((0, 0, 0.5), 0.1, 0.18, 'wood', n=8, r2=0.12)
        if pose == 'fishing':
            tip = (1.75, 0.1, 1.0 + 0.12 * phase)
            mb.beam((0.2, 0.2, 0.22), tip, 0.014, 'woodL', n=4)
            mb.beam(tip, (1.9, 0.1, -1.1), 0.005, 'rope', n=3)


def hen(mb, pose):
    """닭. pose는 걸음 두 가지('a', 'b')와 모이를 쪼는 모습('peck')이다."""
    mb.sph((0, 0, 0.2), (0.15, 0.1, 0.11), 'hen', n=8, m=6)
    mb.sph((0.05, 0, 0.17), (0.1, 0.085, 0.08), 'henL', n=7, m=5)
    mb.cyl((-0.1, 0, 0.22), 0.07, 0.2, 'hen', n=5, r2=0.01, ry=-0.9)
    head = (0.17, 0, 0.1) if pose == 'peck' else (0.13, 0, 0.36)
    mb.beam((0.08, 0, 0.24), head, 0.04, 'hen', n=5)
    mb.sph(head, 0.055, 'hen', n=7, m=5)
    mb.sph((head[0] - 0.01, 0, head[2] + 0.055), (0.035, 0.012, 0.03), 'red', n=5, m=3, smooth=False)
    mb.cyl((head[0] + 0.04, 0, head[2] - (0.03 if pose == 'peck' else 0)), 0.018, 0.05, 'yellow', n=4, r2=0.0, ry=math.pi * (0.85 if pose == 'peck' else 0.5))
    for s, a in ((-1, 0.5 if pose == 'a' else -0.5 if pose == 'b' else 0), (1, -0.5 if pose == 'a' else 0.5 if pose == 'b' else 0)):
        mb.cyl((0, s * 0.045, 0.12), 0.012, 0.13, 'yellow', n=4, ry=math.pi + a)


def dog(mb, pose):
    """개. pose는 걸음 두 가지('a', 'b')와 앉은 모습('sit')이다."""
    sit = pose == 'sit'
    sw = 0.32 if pose == 'a' else -0.32 if pose == 'b' else 0.0
    if sit:
        mb.sph((-0.06, 0, 0.26), (0.2, 0.14, 0.2), 'dog', n=9, m=6)
        mb.sph((0.08, 0, 0.36), (0.14, 0.13, 0.17), 'dog', n=8, m=6)
        head = (0.17, 0, 0.6)
        for s in (-1, 1):
            mb.cyl((0.17, s * 0.07, 0.3), 0.045, 0.3, 'dog', n=6, ry=math.pi)
            mb.sph((-0.02, s * 0.13, 0.1), (0.13, 0.05, 0.08), 'dogD', n=6, m=4)
        mb.beam((-0.24, 0, 0.14), (-0.4, 0.08, 0.06), 0.035, 'dog', n=5)
    else:
        mb.sph((0, 0, 0.36), (0.3, 0.13, 0.14), 'dog', n=10, m=6)
        mb.sph((0.18, 0, 0.38), (0.15, 0.125, 0.15), 'dog', n=8, m=6)
        head = (0.36, 0, 0.52)
        for i, (dx, dy) in enumerate([(0.2, 0.08), (0.2, -0.08), (-0.2, 0.08), (-0.2, -0.08)]):
            a = sw * (1 if i in (0, 3) else -1)
            mb.cyl((dx, dy, 0.3), 0.048, 0.31, 'dog', n=6, ry=math.pi + a)
        mb.beam((-0.28, 0, 0.42), (-0.36, 0, 0.6), 0.04, 'dog', n=5)
        mb.sph((-0.33, 0, 0.62), 0.06, 'dog', n=6, m=4)
    mb.beam((head[0] - 0.12, 0, head[2] - 0.12), head, 0.075, 'dog', n=6)
    mb.sph(head, (0.12, 0.1, 0.1), 'dog', n=8, m=6)
    mb.cyl((head[0] + 0.1, 0, head[2] - 0.03), 0.05, 0.12, 'dogD', n=6, r2=0.03, ry=math.pi / 2)
    for s in (-1, 1):
        mb.cyl((head[0] - 0.03, s * 0.06, head[2] + 0.07), 0.04, 0.1, 'dogD', n=4, r2=0.0)


def wife(mb, pose='walk', phase=0.0):
    """집안일을 하는 식구. 앞은 +x 방향이다."""
    sw = math.sin(phase * math.pi) * 0.45 if pose == 'walk' else 0.0
    mb.cyl((sw * 0.04, 0, 0), 0.27, 0.68, 'dress', n=10, r2=0.15)
    mb.box((0.13, 0, 0.36), (0.03, 0.2, 0.5), 'apron', ry=-0.18)
    mb.cyl((0, 0, 0.62), 0.155, 0.36, 'dress', n=8, r2=0.14)
    mb.sph((0, 0, 0.98), (0.15, 0.18, 0.09), 'dress', n=8, m=4)
    mb.sph((0.01, 0, 1.16), (0.108, 0.108, 0.125), 'skin', n=9, m=6)
    mb.sph((-0.03, 0, 1.19), (0.118, 0.122, 0.115), 'hairD', n=9, m=5)
    mb.beam((-0.1, 0, 1.12), (-0.15, 0, 0.72), 0.035, 'hairD', n=5)
    for s in (-1, 1):
        with mb.push((0, s * 0.18, 0.97), ry=math.pi + sw * s * 0.9, rx=s * 0.1):
            mb.cyl((0, 0, 0), 0.045, 0.4, 'dress', n=6, r2=0.038)
            mb.sph((0, 0, 0.43), 0.045, 'skin', n=6, m=4)
            if pose == 'idle' and s == 1:
                mb.cyl((0, 0, 0.47), 0.09, 0.16, 'wood', n=8, r2=0.11)


# ---------------------------------------------------------------- 장면 조립
def build_static():
    terrain = build_terrain()
    sea = build_sea()
    n_trees = build_nature()
    mb = MeshBuilder(6)
    with mb.push((HOUSE['x'], HOUSE['y'], hz(HOUSE['x'], HOUSE['y']) - 0.05), rz=HOUSE['rz']):
        longhouse(mb)
    with mb.push((STORE['x'], STORE['y'], hz(STORE['x'], STORE['y'])), rz=STORE['rz']):
        storehouse(mb)
    with mb.push((SMOKE['x'], SMOKE['y'], hz(SMOKE['x'], SMOKE['y']) - 0.05), rz=SMOKE['rz']):
        smokehouse(mb)
    mx, my = SMOKE['x'] + 2.0, SMOKE['y'] - 1.9
    with mb.push((mx, my, hz(mx, my)), rz=0.25):
        meat_rack(mb, 0)
    with mb.push((WELL['x'], WELL['y'], hz(WELL['x'], WELL['y']))):
        well(mb)
    with mb.push((-4.2, 4.6, hz(-4.2, 4.6)), rz=0.5):
        woodpile(mb)
    with mb.push((FIRE['x'], FIRE['y'], hz(FIRE['x'], FIRE['y']))):
        campfire(mb)
    for x, y, s in [(-12.6, 2.4, 1.0), (-13.4, 0.6, 0.85), (9.6, 8.2, 0.9)]:
        with mb.push((x, y, hz(x, y))):
            haystack(mb, s)
    with mb.push((11.4, 9.6, hz(11.4, 9.6)), rz=-0.3):
        rune_stone(mb)
    for r in RACKS:
        with mb.push((r['x'], r['y'], hz(r['x'], r['y'])), rz=r['rz']):
            drying_rack(mb)
    with mb.push((SHIP['x'], SHIP['y'], hz(SHIP['x'], SHIP['y']) + 0.1), rz=SHIP['rz'], rx=0.14):
        longship(mb)
    for i in range(3):
        px, py = SHIP['x'] + 1.1 + i * 0.2, SHIP['y'] + 0.6 + i * 0.9
        mb.beam((px, py, hz(px, py) + 0.05), (px - 0.9, py + 0.35, hz(px - 0.9, py + 0.35) + 0.75), 0.06, 'woodD')
    # 돼지우리: 울타리의 뒤쪽과 옆, 그리고 지붕
    pc = rect_corners(PEN)
    fence(mb, [pc[1], pc[2], pc[3], pc[0]], rails=(0.25, 0.5, 0.75), post_h=0.95, gap=0.8)
    sx, sy = local_to_world(PEN, -1.0, 0.95)
    with mb.push((sx, sy, hz(sx, sy)), rz=PEN['rz']):
        pen_shelter(mb)
    tx, ty = local_to_world(PEN, 1.2, -0.9)
    with mb.push((tx, ty, hz(tx, ty)), rz=PEN['rz'] + 0.2):
        trough(mb)
    # 밭의 울타리 (앞쪽은 낮게)
    fc = rect_corners(FIELD, 0.35)
    fence(mb, [fc[1], fc[2], fc[3], fc[0]], rails=(0.3, 0.55), post_h=0.72, gap=1.0)
    fence(mb, [fc[0], (fc[0][0] * 0.45 + fc[1][0] * 0.55, fc[0][1] * 0.45 + fc[1][1] * 0.55)], rails=(0.3, 0.55), post_h=0.72, gap=1.0)
    # 그물과 통
    for i, (x, y) in enumerate([(2.6, -4.4), (2.95, -4.7), (-0.9, -4.6)]):
        with mb.push((x, y, hz(x, y))):
            barrel(mb, 0, 0, 0.9)
    mb.build('structures', STATIC)

    jm = MeshBuilder(7)
    jetty(jm)
    jo = jm.build('jetty', STATIC)
    return terrain, sea, jo


def camera_and_light():
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = VIEW_W
    cam.clip_end = 300
    co = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(co)
    scene.camera = co
    dist = 80
    co.location = (CX, CY - dist * math.cos(ELEV), CZ + dist * math.sin(ELEV))
    co.rotation_euler = (math.pi / 2 - ELEV, 0, 0)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = P['sunE']
    sun.color = P['sun']
    sun.angle = math.radians(5)
    so = bpy.data.objects.new('sun', sun)
    scene.collection.objects.link(so)
    direction = Vector((0.62, 0.42, -0.58)) if not WINTER else Vector((0.66, 0.42, -0.45))
    so.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    world = bpy.data.worlds.new('world')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*P['sky'], 1)
    bg.inputs[1].default_value = P['skyE']
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.resolution_percentage = 100
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e:  # 이름이 다르면 기본값을 쓴다
        print('view transform:', e)
    scene.render.image_settings.file_format = 'PNG'


def project(x, y, z):
    k = W / VIEW_W
    px = W / 2 + (x - CX) * k
    py = H / 2 - ((y - CY) * math.sin(ELEV) + (z - CZ) * math.cos(ELEV)) * k
    return [round(px, 1), round(py, 1)]


def ground(x, y, dz=0.0):
    return project(x, y, max(hz(x, y), 0.0) + dz)


def render(path, samples, transparent=False, border=None):
    scene.cycles.samples = samples
    scene.render.film_transparent = transparent
    scene.render.use_border = border is not None
    scene.render.use_crop_to_border = border is not None
    if border:
        x0, y0, x1, y1 = border
        scene.render.border_min_x, scene.render.border_max_x = x0 / W, x1 / W
        scene.render.border_min_y, scene.render.border_max_y = 1 - y1 / H, 1 - y0 / H
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def bbox_px(obj, pad=6, shadow=(1.1, 0.75)):
    """물체가 화면에서 차지하는 네모. 그림자가 질 쪽으로 조금 넓힌다."""
    xs, ys = [], []
    hgt = 0.0
    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        q = project(p.x, p.y, p.z)
        xs.append(q[0])
        ys.append(q[1])
        hgt = max(hgt, p.z - hz(p.x, p.y))
    k = W / VIEW_W
    x0, x1 = min(xs) - pad, max(xs) + pad + hgt * shadow[0] * k
    y0, y1 = min(ys) - pad - hgt * shadow[1] * k * math.sin(ELEV), max(ys) + pad
    x0, y0 = max(0, math.floor(x0)), max(0, math.floor(y0))
    x1, y1 = min(W, math.ceil(x1)), min(H, math.ceil(y1))
    return x0, y0, x1, y1


terrain, sea, jetty_obj = build_static()
camera_and_light()
os.makedirs(OUT, exist_ok=True)

if MODE in ('preview', 'bg'):
    if MODE == 'preview':
        # 살림이 어느 정도 찬 모습으로 미리 본다.
        mb = MeshBuilder(8)
        field_crop(mb, 0.4) if AUTUMN else (field_sown(mb, 3) if SPRING else None)
        for r in RACKS:
            with mb.push((r['x'], r['y'], hz(r['x'], r['y'])), rz=r['rz']):
                drying_rack(mb, 18)
        sx, sy = STORE['x'] - 1.6, STORE['y'] - 1.9
        with mb.push((sx, sy, hz(sx, sy)), rz=0.3):
            sacks(mb, 4)
        mx, my = SMOKE['x'] + 2.0, SMOKE['y'] - 1.9
        with mb.push((mx, my, hz(mx, my)), rz=0.25):
            meat_rack(mb, 3)
        with mb.push((YARD['x'], YARD['y'], hz(YARD['x'], YARD['y'])), rz=-0.4):
            weapon_rack(mb, 3)
        for i, (lx, ly, a) in enumerate([(0.6, 0.2, 0.5), (-0.3, -0.8, 2.6), (1.5, 0.6, 4.0)]):
            x, y = local_to_world(PEN, lx, ly)
            with mb.push((x, y, hz(x, y)), rz=a, scale=1.25):
                pig(mb, 0.4)
        with mb.push((YARD['x'] - 0.3, YARD['y'] - 1.0, hz(YARD['x'], YARD['y'] - 1.0)), rz=1.2, scale=1.15):
            person(mb, 'sword', 0.3)
        with mb.push((2.3, -8.6, 0.0), rz=0.4):
            hull(mb, 3.4, 0.5, 0.26, n=10)
        mb.build('demo')
        pc = rect_corners(PEN)
        fm = MeshBuilder(9)
        fence(fm, [pc[0], pc[1]], rails=(0.25, 0.5, 0.75), post_h=0.95, gap=0.8)
        fm.build('penfront')
    render(os.path.join(OUT, f'{"preview" if MODE == "preview" else "bg"}_{SEASON}.png'), 24 if MODE == 'preview' else 64)
    sys.exit(0)

# ---------------------------------------------------------------- 조각 그림
assert MODE in ('sprites', 'actors')
DYN = collection('dyn')
manifest = {'w': W, 'h': H, 'k': W / VIEW_W, 'sprites': {}, 'actors': {}, 'places': {}, 'points': {}}
for o in STATIC.objects:
    o.hide_render = True
terrain.hide_render = False
terrain.is_shadow_catcher = True


def bake_place(name, build, samples=40):
    mb = MeshBuilder(hash(name) % 1000)
    build(mb)
    if not mb.v:
        return
    o = mb.build(name, DYN)
    box = bbox_px(o)
    render(os.path.join(OUT, name + '.png'), samples, transparent=True, border=box)
    manifest['sprites'][name] = {'x': box[0], 'y': box[1], 'w': box[2] - box[0], 'h': box[3] - box[1]}
    bpy.data.objects.remove(o)
    print('baked', name, flush=True)


def placed(spec_xy, rz, fn, *args):
    def run(mb):
        x, y = spec_xy
        with mb.push((x, y, hz(x, y)), rz=rz):
            fn(mb, *args)
    return run


PLACES = MODE == 'sprites'
for k in range(0, 7 if PLACES else 0):
    bake_place(f'field_h{k}', lambda mb, k=k: field_crop(mb, k / 6))
for s in ((1, 2, 3) if PLACES else ()):
    bake_place(f'field_s{s}', lambda mb, s=s: field_sown(mb, s))


def racks(level):
    def run(mb):
        for i, r in enumerate(RACKS):
            n = min(24, max(0, level * 8 - i * 24)) if level <= 3 else (24 if i == 0 else (level - 3) * 8)
            if level <= 3 and i == 1:
                n = 0
            if n:
                with mb.push((r['x'], r['y'], hz(r['x'], r['y'])), rz=r['rz']):
                    drying_rack(mb, n)
    return run


for lv in range(1, 7 if PLACES else 1):
    bake_place(f'fish_{lv}', racks(lv))
SACKS_AT = (STORE['x'] - 1.6, STORE['y'] - 1.9)
for lv in range(1, 7 if PLACES else 1):
    bake_place(f'sacks_{lv}', placed(SACKS_AT, 0.3, sacks, lv))
MEAT_AT = (SMOKE['x'] + 2.0, SMOKE['y'] - 1.9)
for lv in range(1, 5 if PLACES else 1):
    bake_place(f'meat_{lv}', placed(MEAT_AT, 0.25, meat_rack, lv))
for lv in range(0, 4 if PLACES else 0):
    bake_place(f'yard_{lv}', placed((YARD['x'], YARD['y']), -0.4, weapon_rack, lv))
pc = rect_corners(PEN)
if PLACES:
    bake_place('pen_front', lambda mb: fence(mb, [pc[0], pc[1]], rails=(0.25, 0.5, 0.75), post_h=0.95, gap=0.8))
if PLACES:
    jetty_obj.hide_render = False
    box = bbox_px(jetty_obj, shadow=(0.3, 0.2))
    terrain.hide_render = True
    render(os.path.join(OUT, 'jetty.png'), 40, transparent=True, border=box)
    manifest['sprites']['jetty'] = {'x': box[0], 'y': box[1], 'w': box[2] - box[0], 'h': box[3] - box[1]}
    jetty_obj.hide_render = True
terrain.hide_render = True

# 움직이는 것들: 평평한 바닥 위에 세워서 굽고, 발 디딘 자리를 함께 적는다.
plane = bpy.data.meshes.new('stage')
plane.from_pydata([(-4, -1, 0), (4, -1, 0), (4, 7, 0), (-4, 7, 0)], [], [(0, 1, 2, 3)])
stage = bpy.data.objects.new('stage', plane)
scene.collection.objects.link(stage)
stage.is_shadow_catcher = True
STAGE_AT = (0.0, 2.0, 0.0)
k_px = W / VIEW_W


ONLY = os.environ.get('BAKE_ONLY')


def bake_actor(name, build, reach=1.0, tall=1.4, samples=40):
    if ONLY and not name.startswith(ONLY):
        return
    mb = MeshBuilder(1)
    with mb.push(STAGE_AT):
        build(mb)
    o = mb.build(name, DYN)
    ax, ay = project(*STAGE_AT)
    box = (math.floor(ax - reach * k_px), math.floor(ay - tall * k_px), math.ceil(ax + (reach + tall * 1.15) * k_px), math.ceil(ay + reach * 0.6 * k_px))
    render(os.path.join(OUT, name + '.png'), samples, transparent=True, border=box)
    manifest['actors'][name] = {'w': box[2] - box[0], 'h': box[3] - box[1], 'ax': round(ax - box[0], 1), 'ay': round(ay - box[1], 1)}
    bpy.data.objects.remove(o)
    print('baked', name, flush=True)


def turned(fn, angle, scale, *args):
    def run(mb):
        with mb.push((0, 0, 0), rz=angle, scale=scale):
            fn(mb, *args)
    return run


for d in range(8):
    for f in range(2):
        bake_actor(f'pig_{d}_{f}', turned(pig, d * math.pi / 4, 1.25, f * 2 - 1), reach=0.75, tall=0.8)
        bake_actor(f'man_walk_{d}_{f}', turned(person, d * math.pi / 4, 1.15, 'walk', f * 2 - 1), reach=0.6, tall=1.45)
for d in range(8):
    bake_actor(f'man_idle_{d}', turned(person, d * math.pi / 4, 1.15, 'idle', 0), reach=0.6, tall=1.45)
WORK_FACING = {'field': math.radians(200), 'fishing': math.radians(-80), 'pigs': math.radians(20), 'sword': math.radians(-20)}
for pose, facing in WORK_FACING.items():
    for f in range(2):
        bake_actor(f'man_{pose}_{f}', turned(person, facing, 1.15, pose, float(f)), reach=1.9 if pose == 'fishing' else 1.0, tall=2.6 if pose == 'fishing' else 1.75)
bake_actor('boat', lambda mb: hull(mb, 3.4, 0.5, 0.26, n=10), reach=2.0, tall=1.3)

# 닭과 식구
for d in range(8):
    for f, pose in enumerate(('a', 'b', 'peck')):
        bake_actor(f'hen_{d}_{f}', turned(hen, d * math.pi / 4, 1.25, pose), reach=0.42, tall=0.62)
    for f in range(2):
        bake_actor(f'wife_walk_{d}_{f}', turned(wife, d * math.pi / 4, 0.86, 'walk', f * 2 - 1), reach=0.6, tall=1.4)
    bake_actor(f'wife_idle_{d}', turned(wife, d * math.pi / 4, 0.86, 'idle', 0), reach=0.6, tall=1.4)

# 개
for d in range(8):
    for f, pose in enumerate(('a', 'b', 'sit')):
        bake_actor(f'dog_{d}_{f}', turned(dog, d * math.pi / 4, 1.2, pose), reach=0.6, tall=0.85)

# 앞바다를 지나가는 배 (오른쪽으로 가는 모습과 왼쪽으로 가는 모습)
for name, angle in (('ship_0', 0.0), ('ship_4', math.pi)):
    bake_actor(name, turned(sailing_ship, angle, 0.62), reach=3.1, tall=3.3)

# ---------------------------------------------------------------- 게임이 읽는 자리 정보
def poly(points, dz=0.0):
    return [ground(x, y, dz) for x, y in points]


def circle(cx, cy, r, n=10):
    return [(cx + math.cos(i / n * 6.283) * r, cy + math.sin(i / n * 6.283) * r) for i in range(n)]


hx, hy = HOUSE['x'], HOUSE['y']
house_poly = poly(rect_corners(dict(x=hx, y=hy, rz=HOUSE['rz'], L=HOUSE['L'] + 0.8, Wd=HOUSE['Wd'] + 1.0))) \
    + [project(*local_to_world(HOUSE, sx * HOUSE['L'] / 2, 0), hz(hx, hy) + 3.4) for sx in (1, -1)]
rack_pts = [(RACKS[0]['x'] - 2.0, RACKS[0]['y'] - 1.3), (RACKS[1]['x'] + 2.0, RACKS[1]['y'] - 1.3), (RACKS[1]['x'] + 2.0, RACKS[1]['y'] + 1.0), (RACKS[0]['x'] - 2.0, RACKS[0]['y'] + 1.0)]
manifest['places'] = {
    'field': {'poly': poly(rect_corners(FIELD, 0.3)), 'label': ground(FIELD['x'], FIELD['y'], 1.6), 'stand': ground(*local_to_world(FIELD, 2.4, -1.6))},
    'rack': {'poly': poly(rack_pts) + poly(rack_pts[2:], 1.9), 'label': ground((RACKS[0]['x'] + RACKS[1]['x']) / 2, RACKS[0]['y'], 2.6), 'stand': ground(JETTY['x'] + 0.2, -9.6, 0.45)},
    'pigsty': {'poly': poly(rect_corners(PEN, 0.3)) + poly(rect_corners(PEN, 0.3)[2:], 1.3), 'label': ground(PEN['x'], PEN['y'], 2.0), 'stand': ground(*local_to_world(PEN, 1.3, -0.2))},
    'yard': {'poly': poly(circle(YARD['x'], YARD['y'], YARD['r'] + 0.2)) + poly(circle(YARD['x'], YARD['y'], 1.0, 6), 1.6), 'label': ground(YARD['x'], YARD['y'], 2.3), 'stand': ground(YARD['x'] - 0.2, YARD['y'] - 1.1)},
    'house': {'poly': house_poly, 'label': ground(hx, hy, 4.2), 'stand': ground(DOOR[0], DOOR[1] - 0.6)},
}
pen_in = rect_corners(PEN, -0.55)
manifest['points'] = {
    'pen': [ground(x, y) for x, y in pen_in],
    'smoke': [project(*local_to_world(HOUSE, 1.2, 0), hz(hx, hy) + 3.5), project(SMOKE['x'], SMOKE['y'], hz(SMOKE['x'], SMOKE['y']) + 2.0)],
    'fire': ground(FIRE['x'], FIRE['y'], 0.25),
    'boat': project(2.3, -8.6, 0.02),
    'shore': [project(float(x), float(shore(np.float64(x))) - 0.15, 0.02) for x in np.arange(-16, 16.1, 0.5)],
    'door': ground(DOOR[0], DOOR[1] - 0.6),
    'home': ground(0.5, 3.0),
    'coop': [ground(x, y) for x, y in ((-2.4, 2.9), (0.1, 2.9), (0.1, 4.7), (-2.4, 4.7))],
    'rounds': [ground(x, y) for x, y in ((DOOR[0], DOOR[1] - 0.75), (-1.6, 3.6), (0.6, 4.5), (2.8, 5.1), (4.7, 6.9), (2.8, 5.1), (0.6, 4.5))],
}
if MODE == 'actors':
    with open(os.path.join(OUT, 'manifest.json')) as fh:
        old = json.load(fh)
    old['actors'].update(manifest['actors'])
    old['points'] = manifest['points']
    manifest = old
with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
    json.dump(manifest, fh)
print('manifest written')
