"""Escena del Animus. Uso: blender -b --factory-startup -P animus.py -- <salida.png> <ancho> <muestras> [persona]
Cámara nivelada con el horizonte al 62.5% de la altura (--hz en scene.css)."""
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, noise
from mathutils.geometry import delaunay_2d_cdt

out, W, SPP = sys.argv[sys.argv.index('--') + 1:][:3]
W, SPP = int(W), int(SPP)
ONLY = 'persona' in sys.argv
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

HAZE = lin('#e9f1f5')

# ---------- materiales ----------
def mat(name, color, rough=.5, metal=0, fog=0, emit=0, alpha=1, sheen=0, bump=None, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; o = n['Material Output']
    c = lin(color) if isinstance(color, str) else color
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value = coat
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
        b.inputs['Sheen Roughness'].default_value = .45
    if emit:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = emit
    if bump:
        scale, stretch, strength = bump
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 5
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = .01
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], nz.inputs[0])
        l.new(nz.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    if fog:  # la distancia disuelve todo en la neblina del horizonte
        cd = n.new('ShaderNodeCameraData'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = HAZE
        dv = n.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = -fog
        ex = n.new('ShaderNodeMath'); ex.operation = 'EXPONENT'
        mx = n.new('ShaderNodeMixShader')
        l.new(cd.outputs['View Distance'], dv.inputs[0]); l.new(dv.outputs[0], ex.inputs[0])
        l.new(ex.outputs[0], mx.inputs[0]); l.new(e.outputs[0], mx.inputs[1]); l.new(b.outputs[0], mx.inputs[2])
        l.new(mx.outputs[0], o.inputs[0])
    return m

def add(name, verts, faces, m, smooth=False, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new(name, me); (coll or sc.collection).objects.link(ob)
    if m: me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return ob

CUBE_F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def cube_v(c, s, rot=None):
    vs = [Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    if rot: vs = [rot @ v for v in vs]
    return [v + Vector(c) for v in vs]

def cubes(name, items, m, bevel=0, coll=None):
    v, f = [], []
    for it in items:
        k = len(v); v += cube_v(*it); f += [tuple(i + k for i in q) for q in CUBE_F]
    ob = add(name, v, f, m, coll=coll)
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return ob

def lines(name, segs, m, r):
    """segmentos finos como prismas cuadrados orientados"""
    v, f = [], []
    for a, b in segs:
        a, b = Vector(a), Vector(b); d = b - a
        if d.length < 1e-4: continue
        k = len(v)
        v += cube_v((a + b) / 2, (r, r, d.length), d.to_track_quat('Z', 'Y').to_matrix())
        f += [tuple(i + k for i in q) for q in CUBE_F]
    return add(name, v, f, m)

# ---------- persona ----------
P = bpy.data.collections.new('persona'); sc.collection.children.link(P)
PX = Vector((-.13, 0, 0))

def loft(rings, seg=40):
    v, f = [], []
    for z, y, rx, ry in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            v.append((rx * math.cos(a), y + ry * math.sin(a), z))
    for r in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            f.append((r * seg + i, r * seg + j, (r + 1) * seg + j, (r + 1) * seg + i))
    f.append(tuple(reversed(range(seg)))); f.append(tuple(range((len(rings) - 1) * seg, len(rings) * seg)))
    return v, f

def ball(c, r, seg=24):
    v, f = [], []
    r = r if isinstance(r, tuple) else (r, r, r)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    v = [(c[0] + p.co.x * r[0], c[1] + p.co.y * r[1], c[2] + p.co.z * r[2]) for p in bm.verts]
    f = [tuple(q.index for q in p.verts) for p in bm.faces]; bm.free()
    return v, f

def limb(points):
    """cadena de esferas interpoladas: cápsulas con radio variable"""
    parts = []
    for (a, ra), (b, rb) in zip(points, points[1:]):
        a, b = Vector(a), Vector(b); n = max(2, int((b - a).length / min(.012, ra * .35)))
        for i in range(n + 1):
            t = i / n; parts.append(ball(a.lerp(b, t), ra + (rb - ra) * t, 16))
    return parts

def body(name, parts, m, voxel=.011, smooth=8, folds=None):
    v, f = [], []
    for pv, pf in parts:
        k = len(v); v += pv; f += [tuple(i + k for i in q) for q in pf]
    ob = add(name, v, f, m, coll=P)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    s = ob.modifiers.new('s', 'SMOOTH'); s.factor = .6; s.iterations = smooth
    bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s')
    if folds:
        me = ob.data; ns = [Vector(x.normal) for x in me.vertices]
        for x, nn in zip(me.vertices, ns): x.co += nn * folds(x.co)
        me.update()
    ob.select_set(False); ob.location = PX
    return ob

FABRIC = mat('sudadera', '#0b0c0f', .82, sheen=.22, bump=(55, (1, 1, 1), .3))
JEANS = mat('pantalon', '#2b333d', .8, sheen=.2, bump=(70, (1, 1, 1), .2))
SHOE = mat('zapato', '#a9b2b9', .5)
SKIN = mat('piel', '#b98566', .55)

def ridge(p, s, seed):
    q = Vector((p.x * s[0], p.y * s[1], p.z * s[2])) + Vector((seed, seed * 2, 0))
    return 1 - abs(noise.noise(q)) * 2.4

def torso_folds(p):
    g = .013 * ridge(p + Vector((0, 0, abs(p.x) * .9)), (3.2, 3, 9), 3)         # caída en V desde los hombros
    low = max(0, min(1, (.80 - p.z) / .2))
    g += low * .016 * ridge(p, (2.5, 2.5, 17), 9)                                 # pliegues apilados en la cintura
    if abs(p.x) > .24: g += .014 * ridge(p, (6, 8, 13), 5)                        # arrugas de las mangas
    if p.z < .535: g -= .012                                                      # puño elástico de la cintura
    return g

torso = loft([(.47, 0, .205, .16), (.53, -.005, .215, .168), (.62, -.015, .222, .165), (.75, -.022, .212, .155), (.88, -.02, .225, .152),
              (.96, 0, .236, .145), (1.02, .015, .222, .134), (1.07, .03, .182, .118), (1.12, .045, .135, .10), (1.17, .06, .10, .09)])
arms = []
for s, wx in ((-1, -.06), (1, .20)):
    arms += limb([((s * .195, .025, .985), .084), ((s * .272, .045, .89), .078), ((s * .335, .13, .815), .070), ((wx + s * .06, .40, .80), .050)])
body('sudadera', [torso] + arms, FABRIC, folds=torso_folds)

hood = [ball((0, .075, 1.285), (.122, .145, .148)), ball((0, .005, 1.325), (.098, .10, .10)), ball((0, -.03, 1.345), (.058, .06, .058)),
        loft([(1.03, .015, .205, .128), (1.075, .02, .172, .130), (1.12, .03, .138, .125), (1.17, .045, .116, .118), (1.24, .06, .116, .13)])]
def hood_folds(p):
    g = .006 * ridge(p, (5, 4, 7), 2)
    g += .006 * math.exp(-(p.x / .006) ** 2) * (1 if p.y < .06 else 0)             # costura central
    if p.z < 1.21: g += .015 * ridge(p + Vector((0, 0, abs(p.x) * -.7)), (3, 3, 15), 4)
    return g
body('capucha', hood, FABRIC, voxel=.007, smooth=9, folds=hood_folds)
# tela suelta de la capucha sobre la espalda
drape = []
for i in range(41):
    a = 2 * math.pi * i / 40; back = max(0, -math.sin(a))
    drape.append(((.172 * math.cos(a), .03 + .150 * math.sin(a), 1.092 - .062 * back ** 1.5), .015 + .009 * back))
body('caida', limb(drape), FABRIC, voxel=.006, smooth=8, folds=lambda p: .007 * ridge(p, (9, 9, 9), 6))

for s in (-1, 1):
    body('pierna', limb([((s * .11, .02, .53), .092), ((s * .145, .45, .53), .072), ((s * .14, .40, .30), .066), ((s * .135, .36, .11), .058)]), JEANS,
         folds=lambda p: .008 * ridge(p, (5, 5, 15), 8))
    body('zapato', [ball((s * .14, .43, .055), (.052, .135, .05)), ball((s * .14, .36, .07), (.05, .06, .06))], SHOE, voxel=.008, smooth=4)
for x in (-.05, .19):
    body('mano', [ball((x, .45, .795), (.040, .055, .022)), ball((x, .50, .785), (.036, .045, .014))], SKIN, voxel=.006, smooth=3)

# ---------- muebles ----------
WOOD = mat('madera', '#4a3125', .42, bump=(9, (1, 14, 14), .35), coat=.15)
def leg(x, y, h, w=.045): return ((x, y, h / 2), (w, w, h))
chair = [leg(-.235, -.235, .97), leg(.235, -.235, .97), leg(-.225, .20, .45), leg(.225, .20, .45),
         ((0, -.02, .455), (.50, .47, .035)), ((0, -.238, .905), (.43, .022, .105)), ((0, -.238, .70), (.43, .02, .045)),
         ((0, -.235, .40), (.43, .022, .06)), ((-.23, 0, .22), (.022, .42, .03)), ((.23, 0, .22), (.022, .42, .03)), ((0, -.235, .26), (.43, .02, .028))]
cubes('silla', chair, WOOD, .006, P).location = PX
T = [((0, .66, .745), (1.66, .74, .034))] + [leg(x, y, .73, .06) for x in (-.74, .74) for y in (.35, .97)] + \
    [((0, .345, .675), (1.42, .024, .09)), ((0, .975, .675), (1.42, .024, .09)), ((-.74, .66, .675), (.024, .56, .09)), ((.74, .66, .675), (.024, .56, .09))]
cubes('mesa', T, WOOD, .006, P)

ALU = mat('aluminio', '#8f979e', .3, metal=1)
SCREEN = mat('pantalla', '#dff4ff', .4, emit=1.5)
KEYS = mat('teclas', '#1c1f24', .5)
R = Matrix.Rotation(math.radians(10), 4, 'Z'); base = Matrix.Translation((.30, .66, .762)) @ R
lid = base @ Matrix.Translation((0, .135, .012)) @ Matrix.Rotation(math.radians(-14), 4, 'X')
for nm, it, m, mt in (('base', ((0, 0, .008), (.42, .28, .016)), ALU, base), ('teclado', ((0, .03, .0165), (.36, .13, .002)), KEYS, base),
                      ('tapa', ((0, .004, .14), (.42, .009, .28)), KEYS, lid), ('pantalla', ((0, -.002, .143), (.396, .004, .25)), SCREEN, lid)):
    cubes(nm, [it], m, .002, P).matrix_world = mt

# ---------- mate ----------
def lathe(name, prof, m, seg=48):
    v = [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for r, z in prof for i in range(seg)]
    f = [(k * seg + i, k * seg + (i + 1) % seg, (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i) for k in range(len(prof) - 1) for i in range(seg)]
    ob = add(name, v, f, m, True, P); ob.location = MATE; ob.scale = (1.2,) * 3; return ob
MATE = Vector((.645, .52, .762))
GOURD = mat('calabaza', '#6b3a1e', .32, coat=.5, bump=(14, (1, 1, 1), .25))
STEEL = mat('alpaca', '#d5d8da', .16, metal=1)
YERBA = mat('yerba', '#6f7d2c', .95, bump=(120, (1, 1, 1), 1))
lathe('mate', [(.0, 0), (.028, 0), (.034, .006), (.050, .022), (.060, .045), (.061, .062), (.054, .085), (.044, .104), (.041, .116), (.036, .116), (.036, .10)], GOURD)
lathe('virola', [(.0425, .103), (.0455, .106), (.0445, .119), (.041, .122), (.036, .120), (.036, .108)], STEEL)
lathe('pie', [(.030, 0), (.038, .001), (.037, .007), (.031, .010)], STEEL)
lathe('yerba', [(0, .114), (.02, .113), (.0375, .108)], YERBA)
bomb = body('bombilla', limb([((-.012, 0, .09), .0052), ((.050, -.004, .215), .0050), ((.074, -.006, .236), .0062)]), STEEL, voxel=.0022, smooth=2)
bomb.location = MATE; bomb.scale = (1.2,) * 3

# ---------- el Animus ----------
if not ONLY:
    # suelo pulido, infinito
    g = mat('suelo', '#c3d0d8', .16, fog=42)
    add('suelo', [(-900, -40, 0), (900, -40, 0), (900, 1600, 0), (-900, 1600, 0)], [(0, 1, 2, 3)], g)
    INK = mat('trazo', '#6d8fa6', .6, fog=70); INK_F = mat('trazo_suelo', '#89a7ba', .5, fog=20)
    CYAN = mat('cian', '#3fb4d8', .5, fog=90, emit=.5)

    # suelo: malla triangular que se despliega bajo la escena, incompleta
    seg = []
    s, h = 1.5, 1.5 * math.sqrt(3) / 2
    for j in range(-9, 24):
        for i in range(-26, 27):
            p = Vector((i * s + (j % 2) * s / 2, j * h + .6, .002))
            for d in ((s, 0), (s / 2, h), (-s / 2, h)):
                q = p + Vector((d[0], d[1], 0)); mid = (p + q) / 2
                k = noise.noise(Vector((mid.x * .16, mid.y * .16, 4)))
                if k > .02 and random.random() < .85 and min(p.y, q.y) > -2.6: seg.append((p, q))
    lines('malla', seg, INK_F, .010)
    nodes = [((p.x, p.y, .003), (.06, .06, .004)) for p, _ in seg if random.random() < .16]
    cubes('nudos', nodes, INK_F)
    # anillos alrededor de la persona
    ring = []
    for r, gaps in ((2.0, .25), (2.12, .6), (3.3, .45)):
        for i in range(180):
            a = 2 * math.pi * i / 180
            if noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, r * 5))) > gaps - .5:
                b = a + 2 * math.pi / 180
                ring.append(((r * math.cos(a), .4 + r * math.sin(a), .004), (r * math.cos(b), .4 + r * math.sin(b), .004)))
    lines('anillos', ring, mat('anillo', '#5fb9d6', .5, fog=60), .014)

    # ciudad de los recuerdos: se arma y se deshace en bloques
    STONE = [mat('bloque%d' % i, c, .7, fog=95) for i, c in enumerate(('#86a5b8', '#8aa8bb', '#82a1b5', '#3f6079'))]  # el último: huecos en sombra
    random.seed(7); U = .4; vox = {}
    def solid(x0, y0, w, d, fn, hmax):
        for i in range(int(w / U)):
            for j in range(int(d / U)):
                for k in range(int(hmax / U)):
                    u, v, z = (i + .5) * U - w / 2, (j + .5) * U - d / 2, (k + .5) * U
                    q = fn(u, v, z)
                    if q: vox[(round((x0 + u) / U), round((y0 + v) / U), k)] = (hmax, q == 2)
    def tower(w, h, cren=True, win=True):
        def fn(u, v, z):
            a = max(abs(u), abs(v))
            if z > h: return cren and a > w / 2 - U and int((u + v + 100) / U) % 2 == 0 and z < h + 2 * U
            if win and abs(abs(u) - w * .2) < .42 and v < -w / 2 + 3 * U and z % 3.2 > 1.4 and z < h - 1: return 2
            if abs(z - h + .3) < U or abs(z - h * .5) < U * .6: return a < w / 2 + U
            return a < w / 2 - .3
        return fn
    def dome(r, base, lantern):
        def fn(u, v, z):
            q = math.hypot(u, v)
            if z < base: return q < r and (2 if z > base * .5 and z < base * .85 and int(math.atan2(v, u) * 16 / math.pi + 100) % 3 == 0 else 1)
            t = (z - base) / (r * 1.25)
            if abs(z - base) < U: return q < r + .9
            if t < 1: return q < r * math.sqrt(max(0, 1 - t * t)) - (.4 if int(math.atan2(v, u) * 8 / math.pi * 2 + 100) % 4 == 0 else 0)
            return q < 1.0 and z < base + r * 1.25 + lantern
        return fn
    def arcade(w, h, step=3.):
        def fn(u, v, z):
            m = abs((u + 100) % step - step / 2)
            return 2 if m < step * .32 and z < h * .62 + math.sqrt(max(0, (step * .32) ** 2 - m * m)) - .6 else 1
        return fn
    for x, y, w, d, fn, hm in (
        (-34, 62, 16, 16, dome(6.6, 7.5, 3), 19), (-23, 60, 5, 5, tower(4, 17), 19), (-45, 62, 6, 6, tower(5, 12), 14), (-29, 56, 14, 3, arcade(14, 5), 5),
        (-17.5, 70, 7, 5, tower(6, 5), 6.5), (-40, 52, 6, 4, tower(5, 4), 5.5), (-12, 84, 5, 5, tower(5, 8), 10),
        (21.5, 62, 6, 6, tower(4.6, 13), 15), (31, 60, 15, 3, arcade(15, 6), 6), (39, 62, 6, 6, tower(5, 19), 21), (30, 68, 12, 12, dome(5, 8.5, 2.4), 18),
        (45, 58, 7, 5, tower(6, 8), 10), (15, 82, 6, 5, tower(5, 7), 9), (26, 54, 5, 3, tower(4, 3.5), 5)):
        solid(x, y, w, d, fn, hm)
    groups = [[], [], [], []]
    for (i, j, k), (hm, dark) in vox.items():
        if all((i + a, j + b, k + c) in vox for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1))): continue
        z = (k + .5) * U; p = Vector((i * U, j * U, z))
        loss = noise.noise(p * .17 + Vector((3, 0, 9))) * 1.1 + (z / hm) * .75 - .66 + random.uniform(-.08, .08)
        if loss > .30: continue
        sz = U * (1.0 if loss < .02 else random.uniform(.45, .9))
        if loss > .1: p += Vector((random.gauss(0, .5), random.gauss(0, .4), random.expovariate(.8)))
        groups[3 if dark else (i // 9 + j // 9) % 3].append((p, (sz,) * 3))
    for i in range(260):  # fragmentos sueltos que suben
        x = random.choice((-1, 1)) * random.uniform(14, 50)
        groups[i % 3].append((Vector((x, random.uniform(50, 75), 6 + random.expovariate(.16))), (random.uniform(.12, .42),) * 3))
    for i, gr in enumerate(groups): cubes('ciudad%d' % i, gr, STONE[i])

    # constelación de datos en el cielo: red de triángulos con vacíos
    random.seed(21)
    PLATE = mat('faceta', '#9fc4d6', .3, fog=80, alpha=.16)
    for side in (-1, 1):
        D = 34; pts = [Vector((side * abs(random.gauss(21, 7)), random.gauss(13, 4.8))) for _ in range(75)]
        pts = [p for p in pts if p.y > 5.5 and abs(p.x) > 7]
        vs, es, fs, *_ = delaunay_2d_cdt(pts, [], [], 0, .001)
        z3 = [Vector((v.x, D + noise.noise(Vector((v.x * .2, v.y * .2, 0))) * 6, v.y)) for v in vs]
        ok = lambda a, b: (z3[a] - z3[b]).length < 5.2
        sg = [(z3[a], z3[b]) for a, b in es if ok(a, b) and random.random() < .6]
        lines('red', sg, INK, .022)
        cubes('estrellas', [(p, (.13,) * 3, Matrix.Rotation(.8, 3, 'Y')) for p in z3 if random.random() < .7], INK)
        cubes('estrellas_c', [(p, (.2,) * 3, Matrix.Rotation(.8, 3, 'Y')) for p in z3 if random.random() < .12], CYAN)
        tri = [t for t in fs if all(ok(t[a], t[(a + 1) % 3]) for a in range(3)) and random.random() < .22 and max((z3[t[a]] - z3[t[(a + 1) % 3]]).length for a in range(3)) < 2.9]
        add('facetas', z3, tri, PLATE)
    # hilos verticales de datos
    st = []
    for _ in range(80):
        x = random.choice((-1, 1)) * random.uniform(9, 48); y = random.uniform(45, 70); z = random.uniform(0, 26)
        for _ in range(random.randint(2, 7)):
            L = random.expovariate(.9) + .15; st.append(((x, y, z), (x, y, z + L))); z += L + random.uniform(.15, .8)
    lines('hilos', st, INK, .035)
    # esquirlas cercanas flotando alrededor de la mesa
    sh_v, sh_f = [], []
    for i in range(34):
        a = random.uniform(0, 2 * math.pi); r = random.uniform(1.9, 5.5)
        c = Vector((r * math.cos(a) * 1.3, 1.2 + r * abs(math.sin(a)), random.uniform(.15, 2.3)))
        if abs(c.x) < 1.2 and c.z > .6: continue
        k = len(sh_v); q = random.uniform(.03, .10)
        sh_v += [c + Vector((random.uniform(-q, q), random.uniform(-q, q), random.uniform(-q, q))) for _ in range(3)]; sh_f.append((k, k + 1, k + 2))
    add('esquirlas', sh_v, sh_f, mat('esquirla', '#7fa3b8', .15, alpha=.75))

# ---------- luz ----------
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
n, l = w.node_tree.nodes, w.node_tree.links
geo = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB')
l.new(geo.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs[2], rp.inputs[0]); l.new(rp.outputs[0], n['Background'].inputs[0])
e = rp.color_ramp.elements
e[0].position = 0; e[0].color = HAZE
e[1].position = .62; e[1].color = lin('#7f9cb0')
for pos, c in ((.05, '#e3edf2'), (.18, '#c9d9e2'), (.38, '#a3bccb')): rp.color_ramp.elements.new(pos).color = lin(c)
n['Background'].inputs[1].default_value = 1
def area(loc, target, size, power, color):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power; d.color = lin(color)[:3]
    o = bpy.data.objects.new('a', d); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; o.visible_glossy = False
area((-4, 5, 5.5), (0, .3, .8), 2.5, 620, '#ffffff')   # contraluz: dibuja el borde de la capucha y los hombros
area((4.5, 2.5, 3), (0, .3, .9), 2, 170, '#cdeeff')
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 1.1; sun.angle = .1; so = bpy.data.objects.new('s', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(48), 0, math.radians(-52)); so.visible_glossy = False
area((-4, -5, 4), (0, 0, .8), 1.6, 210, '#eef6ff')

# ---------- cámara y render ----------
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -9, 1.22); cam.rotation_euler = (math.pi / 2, 0, 0)
c.lens = 24.9; c.sensor_width = 36; c.shift_y = .125 * 1024 / 1536; c.clip_end = 3000
sc.render.engine = 'CYCLES'; cy = sc.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
cy.device = 'GPU'; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 6; cy.transparent_max_bounces = 24
sc.render.resolution_x = W; sc.render.resolution_y = round(W / 1.5)
sc.render.film_transparent = ONLY
sc.render.image_settings.color_mode = 'RGBA' if ONLY else 'RGB'
sc.view_settings.view_transform = 'Standard'
for a in sys.argv:
    if a.startswith('recorte='):  # x0,x1,y0,y1 en fracciones, y desde arriba
        x0, x1, y0, y1 = map(float, a[8:].split(','))
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
