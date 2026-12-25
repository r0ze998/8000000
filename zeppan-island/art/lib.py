"""模型作りの道具箱。すべての絵はここの部品から組み立て、Cycles で光を計算して描く。"""
import bpy, math, random, os, sys
from math import pi, sin, cos, radians as rad
from mathutils import Vector, Matrix, noise, Quaternion
import warnings; warnings.filterwarnings('ignore')
OUT = os.environ.get('ART_OUT', '/tmp/art'); Q = float(os.environ.get('ART_Q', '1'))
os.makedirs(OUT, exist_ok=True)
D = bpy.data; C = bpy.context
MATS = {}

def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c) + (a,)

def reset(w=900, h=1260, samples=160, alpha=False, look='Medium High Contrast', exposure=0.0, view='Khronos PBR Neutral'):
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PRIM.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    c = s.cycles; c.device = 'GPU'; c.samples = max(16, int(samples*Q)); c.use_adaptive_sampling = True; c.adaptive_threshold = .015
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 14; c.transmission_bounces = 14; c.transparent_max_bounces = 24
    c.sample_clamp_indirect = 8; c.caustics_reflective = True; c.caustics_refractive = True; c.blur_glossy = .6
    s.render.resolution_x = int(w*(1 if Q >= 1 else .5+.5*Q)); s.render.resolution_y = int(h*(1 if Q >= 1 else .5+.5*Q)); s.render.resolution_percentage = 100
    s.render.film_transparent = alpha; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    s.view_settings.view_transform = view
    if view == 'AgX': s.view_settings.look = 'AgX - ' + look
    s.view_settings.exposure = exposure
    random.seed(7); return s

def camera(loc, at, lens=50, f=None, focus=None, shift=(0, 0), ortho=None):
    cd = D.cameras.new('cam'); o = D.objects.new('cam', cd); link(o); o.location = loc
    o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cd.lens = lens; cd.shift_x, cd.shift_y = shift
    if ortho: cd.type = 'ORTHO'; cd.ortho_scale = ortho
    if f: cd.dof.use_dof = True; cd.dof.aperture_fstop = f; cd.dof.focus_distance = (Vector(focus or at)-Vector(loc)).length
    cd.clip_end = 2000; bpy.context.scene.camera = o; return o

def link(o): bpy.context.scene.collection.objects.link(o); return o

def world_sky(elev=35, rot=0, strength=.35, air=1.0, dust=.6, disc=True, sun_size=1.2, sun_int=1.0):
    w = D.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
    n = t.nodes.new('ShaderNodeTexSky'); n.sky_type = 'MULTIPLE_SCATTERING'; n.sun_elevation = rad(elev); n.sun_rotation = rad(rot); n.air_density = air; n.aerosol_density = dust; n.sun_disc = disc; n.sun_size = rad(sun_size); n.sun_intensity = sun_int
    t.links.new(n.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; return w

def _ramp(t, vec, cols, stops):
    sx = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(vec, sx.inputs[0]); t.links.new(sx.outputs[2], r.inputs[0])
    e = r.color_ramp.elements; top, mid, low = cols; e[0].position = stops[0]; e[0].color = hexc(low); e[1].position = stops[2]; e[1].color = hexc(top); m = e.new(stops[1]); m.color = hexc(mid); r.color_ramp.interpolation = 'EASE'; return r.outputs[0]
def world_grad(top, mid, low, strength=1.0, light=None, light_strength=1.0, stops=(.0, .08, .55), refl=('#b9c6e8', '#fffaf0', '#ffcf86'), refl_strength=1.0):
    """見える空・映り込む空・照らす空を別々に決める。金が青空を拾って濁るのを防ぐ"""
    w = D.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; L = t.links; co = t.nodes.new('ShaderNodeTexCoord').outputs['Generated']; lp = t.nodes.new('ShaderNodeLightPath')
    L.new(_ramp(t, co, (top, mid, low), stops), bg.inputs[0]); bg.inputs[1].default_value = strength
    b2 = t.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value = hexc(light or mid); b2.inputs[1].default_value = light_strength
    b3 = t.nodes.new('ShaderNodeBackground'); L.new(_ramp(t, co, refl, (-.1, .25, .8)), b3.inputs[0]); b3.inputs[1].default_value = refl_strength
    a = t.nodes.new('ShaderNodeMixShader'); L.new(lp.outputs['Is Glossy Ray'], a.inputs[0]); L.new(b2.outputs[0], a.inputs[1]); L.new(b3.outputs[0], a.inputs[2])
    m = t.nodes.new('ShaderNodeMixShader'); mt = t.nodes.new('ShaderNodeMath'); mt.operation = 'MAXIMUM'; L.new(lp.outputs['Is Camera Ray'], mt.inputs[0]); L.new(lp.outputs['Is Transmission Ray'], mt.inputs[1]); L.new(mt.outputs[0], m.inputs[0]); L.new(a.outputs[0], m.inputs[1]); L.new(bg.outputs[0], m.inputs[2]); L.new(m.outputs[0], t.nodes['World Output'].inputs[0]); return w

def sun(rot=(50, 0, 30), power=4, color='#fff0d8', angle=2):
    l = D.lights.new('sun', 'SUN'); l.energy = power; l.color = hexc(color)[:3]; l.angle = rad(angle); o = link(D.objects.new('sun', l)); o.rotation_euler = [rad(a) for a in rot]; return o
def area(loc, at, power=200, size=2, color='#ffffff', size_y=None, gloss=True):
    l = D.lights.new('area', 'AREA'); l.energy = power; l.color = hexc(color)[:3]; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = link(D.objects.new('area', l)); o.visible_glossy = gloss; o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def point(loc, power=50, color='#ffb060', r=.1):
    l = D.lights.new('pt', 'POINT'); l.energy = power; l.color = hexc(color)[:3]; l.shadow_soft_size = r; o = link(D.objects.new('pt', l)); o.location = loc; return o

def mat(color='#ffffff', rough=.45, metal=0, sss=0, sssr=(1, .35, .2), sscale=.1, coat=0, trans=0, ior=1.45, emit=0, ecolor=None, bump=0, bscale=8, bdetail=6, vary=None, vscale=3, film=0, sheen=0, wear=0, alpha=1, coord='Object', tint=None, key=None, spec=.5, stretch=(1, 1, 1), rvary=0):
    """基本の素材。vary=混ぜる色, bump=表面の凹凸, film=薄膜の虹(nm), wear=縁の擦れ"""
    k = key or repr((color, rough, metal, sss, coat, trans, emit, bump, bscale, vary, vscale, film, sheen, wear, alpha, stretch, rvary, sscale, ior))
    if k in MATS: return MATS[k]
    m = D.materials.new('m'); m.use_nodes = True; t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = hexc(color); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = sssr; I['Subsurface Scale'].default_value = sscale
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .06; I['Transmission Weight'].default_value = trans; I['IOR'].default_value = ior; I['Emission Strength'].default_value = emit; I['Emission Color'].default_value = hexc(ecolor or color); I['Sheen Weight'].default_value = sheen; I['Alpha'].default_value = alpha; I['Specular IOR Level'].default_value = spec
    if film: I['Thin Film Thickness'].default_value = film; I['Thin Film IOR'].default_value = 1.6
    co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(co.outputs[coord], mp.inputs[0])
    def nz(scale, detail=6, rough_=.6):
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough_; L.new(mp.outputs[0], n.inputs['Vector']); return n
    col = None
    if vary:
        n = nz(vscale); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .64
        r.color_ramp.elements[0].color = hexc(color); r.color_ramp.elements[1].color = hexc(vary); L.new(n.outputs[0], r.inputs[0]); col = r.outputs[0]
    if wear:
        g = t.nodes.new('ShaderNodeNewGeometry'); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .5; r.color_ramp.elements[1].position = .56; L.new(g.outputs['Pointiness'], r.inputs[0])
        mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0]); mx.inputs[7].default_value = hexc(tint or '#fff0c8')
        if col: L.new(col, mx.inputs[6])
        else: mx.inputs[6].default_value = hexc(color)
        col = mx.outputs[2]
    if col: L.new(col, I['Base Color'])
    if rvary:
        n = nz(vscale*3); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = max(0, rough-rvary); mr.inputs[4].default_value = min(1, rough+rvary); L.new(n.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], I['Roughness'])
    if bump:
        n = nz(bscale, bdetail); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, bump); bp.inputs['Distance'].default_value = .02*max(1, bump); L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], I['Normal'])
    MATS[k] = m; return m

GOLD = lambda: mat('#ffb43c', .17, 1, bump=.12, bscale=5, rvary=.09, key='gold')
GOLD_D = lambda: mat('#c97f22', .34, 1, bump=.25, bscale=12, rvary=.1, key='goldd')
SILVER = lambda: mat('#e6ebf2', .2, 1, rvary=.08, key='silver')
def GLASS(c='#ffffff', rough=.02, ior=1.45): return mat(c, rough, 0, trans=1, ior=ior)
def WOOD(c='#9a5a2c', d='#5e3216', s=(1, 1, 9)): return mat(c, .5, vary=d, vscale=2.2, bump=.35, bscale=5, stretch=s, coat=.15)

def obj(me, m=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, sub=0, bevel=0, solid=0, disp=None):
    o = link(D.objects.new('o', me)); o.location = loc; o.rotation_euler = [rad(a) for a in rot]; o.scale = scale if hasattr(scale, '__len__') else (scale,)*3
    if m: me.materials.clear(); me.materials.append(m)
    if smooth and hasattr(me, 'polygons'):
        for p in me.polygons: p.use_smooth = True
    if solid: d = o.modifiers.new('s', 'SOLIDIFY'); d.thickness = solid; d.offset = 0
    if bevel: d = o.modifiers.new('b', 'BEVEL'); d.width = bevel; d.segments = 4; d.limit_method = 'ANGLE'; d.angle_limit = rad(35); d.harden_normals = True
    if sub: d = o.modifiers.new('u', 'SUBSURF'); d.levels = d.render_levels = sub
    if disp:
        tx = D.textures.new('t', 'CLOUDS'); tx.noise_scale = disp[1]; tx.noise_depth = disp[2] if len(disp) > 2 else 2; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = disp[0]; d.mid_level = .5; d.texture_coords = 'GLOBAL' if len(disp) > 3 else 'LOCAL'
    return o
def mesh(v, f): me = D.meshes.new('me'); me.from_pydata(v, [], f); me.update(); return me
PRIM = {}
def op(fn, **k):
    """同じ形は一度だけ作り、あとは写して使う"""
    q = (fn.idname(), *sorted(k.items()))
    if q not in PRIM: fn(**k); o = bpy.context.object; PRIM[q] = o.data; o.data.use_fake_user = True; D.objects.remove(o)
    return PRIM[q].copy()
def sphere(m, r=1, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=64, disp=None, sub=0): return obj(op(bpy.ops.mesh.primitive_uv_sphere_add, segments=seg, ring_count=seg//2, radius=r), m, loc, rot, scale, disp=disp, sub=sub)
def ico(m, r=1, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), n=4, disp=None, smooth=True): return obj(op(bpy.ops.mesh.primitive_ico_sphere_add, subdivisions=n, radius=r), m, loc, rot, scale, smooth=smooth, disp=disp)
def box(m, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), bevel=.04):
    x, y, z = [a/2 for a in size]; v = [(i*x, j*y, k*z) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    return obj(mesh(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]), m, loc, rot, bevel=bevel)
def cyl(m, r=1, h=1, loc=(0, 0, 0), rot=(0, 0, 0), r2=None, bevel=.03, seg=64): return obj(op(bpy.ops.mesh.primitive_cone_add, vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h), m, loc, rot, bevel=bevel)
def torus(m, R=1, r=.1, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)): return obj(op(bpy.ops.mesh.primitive_torus_add, major_segments=96, minor_segments=24, major_radius=R, minor_radius=r), m, loc, rot, scale)
def lathe(m, prof, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), seg=128, sub=1, f=None, solid=0):
    """(半径,高さ) の輪郭を回して作る。f(半径,高さ,角度)->半径 で模様を彫れる"""
    v = []; n = len(prof)
    for i in range(seg):
        a = 2*pi*i/seg
        for r, z in prof: q = f(r, z, a) if f else r; v.append((q*cos(a), q*sin(a), z))
    fs = [(i*n+j, ((i+1) % seg)*n+j, ((i+1) % seg)*n+j+1, i*n+j+1) for i in range(seg) for j in range(n-1)]
    return obj(mesh(v, fs), m, loc, rot, scale, sub=sub, solid=solid)
def smoothp(pts, n=8):
    """通る点の間を滑らかに補う"""
    P = [Vector(p) for p in pts]; P = [P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; o = []
    for i in range(1, len(P)-2):
        a, b, c, d = P[i-1:i+3]
        for k in range(n): t = k/n; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t))
    return o+[P[-2]]
def tube(m, pts, r=.05, r2=None, prof=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), flat=1, cyc=False, res=8):
    """曲線に沿う管。r は一定か、点ごとの太さのリスト"""
    cu = D.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 8; cu.use_fill_caps = True; cu.resolution_u = res
    s = cu.splines.new('NURBS' if len(pts) > 3 else 'POLY'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 4; s.use_cyclic_u = cyc
    for i, p in enumerate(pts):
        t = i/(len(pts)-1); s.points[i].co = (*p, 1); s.points[i].radius = r[i] if hasattr(r, '__len__') else (r+(r2-r)*t if r2 is not None else r)
    o = link(D.objects.new('tube', cu)); o.location = loc; o.rotation_euler = [rad(a) for a in rot]; o.scale = scale; cu.materials.append(m); s.use_smooth = True; return o
def plate(m, pts, h=.1, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.03, scale=(1, 1, 1), holes=()):
    """平らな形を厚くして角を丸める"""
    cu = D.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(0, h/2-bevel); cu.bevel_depth = bevel; cu.bevel_resolution = 4
    for ring in (pts, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(ring)-1); s.use_cyclic_u = True
        for i, p in enumerate(ring): s.points[i].co = (p[0], p[1], 0, 1)
    o = link(D.objects.new('plate', cu)); o.location = loc; o.rotation_euler = [rad(a) for a in rot]; o.scale = scale; cu.materials.append(m); return o
def text(m, s, size=1, h=.1, loc=(0, 0, 0), rot=(0, 0, 0), font=None, bevel=.015, align='CENTER'):
    cu = D.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = h/2; cu.bevel_depth = bevel; cu.bevel_resolution = 3; cu.align_x = align; cu.align_y = 'CENTER'
    if font: cu.font = D.fonts.load(font, check_existing=True)
    o = link(D.objects.new('text', cu)); o.location = loc; o.rotation_euler = [rad(a) for a in rot]; cu.materials.append(m); return o
def blob(m, balls, res=.05, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), disp=None, sm=6):
    """球の集まりを1つの滑らかな塊に溶かす。balls: (x,y,z,r) か (x,y,z,rx,ry,rz)"""
    import bmesh
    obs = []
    for b in balls:
        r = b[3:] if len(b) == 6 else (b[3],)*3; o = obj(op(bpy.ops.mesh.primitive_ico_sphere_add, subdivisions=4, radius=1)); o.location = b[:3]; o.scale = r; obs.append(o)
    bpy.context.view_layer.update(); bm = bmesh.new()
    for o in obs: t = o.data.copy(); t.transform(o.matrix_world); bm.from_mesh(t); D.meshes.remove(t)
    me = D.meshes.new('blob'); bm.to_mesh(me); bm.free()
    for o in obs: D.objects.remove(o)
    o = obj(me, m, loc, rot, scale); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = res; r.use_smooth_shade = True
    if sm: k = o.modifiers.new('k', 'SMOOTH'); k.iterations = sm*3; k.factor = .6
    if disp: tx = D.textures.new('t', 'CLOUDS'); tx.noise_scale = disp[1]; tx.noise_depth = 3; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = disp[0]
    return o
def cloud(loc, s=1, seed=1, m=None, flat=.6, n=11, res=.05):
    r = random.Random(seed); b = []
    for i in range(n):
        u = (i+.5)/n*2-1; h = (1-u*u)**.7; q = .22+.34*h*(.6+.5*r.random()); b.append((u*1.35, (r.random()-.5)*.5, q*.75*flat+r.random()*.2*h, q))
    for i in range(n): u = r.random()*1.6-.8; h = 1-abs(u); b.append((u, (r.random()-.5)*.6, .3+h*.45*r.random()+.15*h, .16+.22*h*r.random()))
    return blob(m or CLOUD(), b, res, loc, (0, 0, r.random()*20-10), (s, s, s*.85), disp=(.16, .22), sm=3)
CLOUD = lambda: mat('#ffffff', .9, sss=.6, sssr=(1, .95, .9), sscale=.35, bump=.3, bscale=9, key='cloud')

def water(size=30, res=11, scale=.5, chop=.8, seed=1, deep='#0a6f9c', shallow='#35d0d8', loc=(0, 0, 0), rough=.03, wsize=1.0, clear=False, warp=None, depth=60):
    """波の計算をした海。warp(x,y)->高さ を足せる"""
    o = obj(op(bpy.ops.mesh.primitive_plane_add, size=1), None, loc)
    d = o.modifiers.new('o', 'OCEAN'); d.geometry_mode = 'GENERATE'; d.resolution = res; d.spatial_size = int(size); d.size = wsize; d.wave_scale = scale; d.choppiness = chop; d.random_seed = seed; d.wind_velocity = 7; d.wave_scale_min = .02; d.depth = depth
    me = bake(o); 
    if warp:
        for v in me.vertices: v.co.z += warp(v.co.x, v.co.y)
    for p in me.polygons: p.use_smooth = True
    k = 'water'+deep+shallow+str(clear); m = MATS.get(k)
    if not m:
        m = D.materials.new('w'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; I = b.inputs; L = t.links
        lw = t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = hexc(shallow); r.color_ramp.elements[1].color = hexc(deep); r.color_ramp.elements[1].position = .75; L.new(lw.outputs['Facing'], r.inputs[0]); L.new(r.outputs[0], I['Base Color'])
        I['Roughness'].default_value = rough; I['IOR'].default_value = 1.33; I['Transmission Weight'].default_value = .85 if clear else .0; I['Subsurface Weight'].default_value = 0 if clear else .3; I['Subsurface Radius'].default_value = (.2, .8, 1); I['Subsurface Scale'].default_value = .4
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 5; co = t.nodes.new('ShaderNodeTexCoord'); L.new(co.outputs['Object'], n.inputs['Vector']); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .03; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], I['Normal']); MATS[k] = m
    me.materials.clear(); me.materials.append(m); return o
def bake(o):
    """変形を確定してメッシュにする"""
    dg = bpy.context.evaluated_depsgraph_get(); me = D.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); 
    if o.type == 'MESH': o.data = me
    return me
def inst(o, loc, rot=(0, 0, 0), scale=1):
    n = D.objects.new('i', o.data)
    for md in o.modifiers:
        q = n.modifiers.new(md.name, md.type)
        for p in md.bl_rna.properties:
            if not p.is_readonly and p.identifier not in ('name', 'type'):
                try: setattr(q, p.identifier, getattr(md, p.identifier))
                except Exception: pass
    link(n); n.location = loc; n.rotation_euler = [rad(a) for a in rot]; n.scale = scale if hasattr(scale, '__len__') else (scale,)*3; return n
def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = link(D.objects.new('g', None))
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = [rad(a) for a in rot]; e.scale = scale if hasattr(scale, '__len__') else (scale,)*3; return e
class grab:
    """with の中で作った物をまとめて動かす"""
    def __init__(s, loc=(0, 0, 0), rot=(0, 0, 0), scale=1): s.a = (loc, rot, scale)
    def __enter__(s): s.b = set(D.objects); return s
    def __exit__(s, *_): s.g = group([o for o in D.objects if o not in s.b and o.parent is None], *s.a)
def glow(threshold=1.0, strength=.35, size=.6):
    """強い光のにじみ"""
    s = bpy.context.scene
    try:
        ng = D.node_groups.new('comp', 'CompositorNodeTree'); s.compositing_node_group = ng; ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl = ng.nodes.new('CompositorNodeRLayers'); gl = ng.nodes.new('CompositorNodeGlare'); out = ng.nodes.new('NodeGroupOutput')
        gl.inputs['Type'].default_value = 'Bloom'; gl.inputs['Threshold'].default_value = threshold; gl.inputs['Strength'].default_value = strength; gl.inputs['Size'].default_value = size
        ng.links.new(rl.outputs[0], gl.inputs[0]); ng.links.new(gl.outputs[0], out.inputs[0]); s.render.use_compositing = True
    except Exception as e: print('GLOW', e)
def render(name): s = bpy.context.scene; s.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('DONE', name, flush=True)
def want(name): a = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; return not a or name in a

def rope(m, pts, r=.05, twist=9, strands=3, n=10):
    """撚り合わせた紐"""
    P = smoothp(pts, n); up = Vector((.3, 1, .2)).normalized(); L = 0; rows = [[] for _ in range(strands)]
    for i, p in enumerate(P):
        d = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized(); a = d.cross(up).normalized(); b = d.cross(a).normalized(); up = (up-d*up.dot(d)).normalized(); a = up; b = d.cross(a)
        if i: L += (p-P[i-1]).length
        for k in range(strands): q = L*twist*.09/r+2*pi*k/strands; rows[k].append(p+(a*cos(q)+b*sin(q))*r*.52)
    return [tube(m, x, r*.6, res=2) for x in rows]
def tassel(m, g, loc, L=.5, r=.1, n=70, rot=(0, 0, 0), seed=1):
    q = random.Random(seed)
    with grab(loc, rot) as gr:
        sphere(g, r*.62, (0, 0, .02), seg=32); cyl(g, r*.72, r*.35, (0, 0, -r*.55), bevel=.01); sphere(m, r*.8, (0, 0, -r*.5), (1, 1, .8), seg=32)
        for i in range(n):
            a = q.random()*2*pi; d = r*.75*q.random()**.5; w = 1.5+q.random()*.5
            tube(m, [(d*cos(a), d*sin(a), -r*.6), (d*cos(a)*1.25, d*sin(a)*1.25, -L*.5), (d*cos(a)*w+q.uniform(-.02, .02), d*sin(a)*w, -L*(.94+q.random()*.1))], r*.085, r*.05, res=3)
    return gr.g
def coin(loc, rot=(0, 0, 0), r=.2):
    if 'coin' not in MATS or 'coinme' not in COIN or COIN['s'] is not bpy.context.scene:
        g = GOLD(); a = cyl(g, 1, .2, bevel=.04, seg=48); b = torus(g, .84, .05, (0, 0, .1)); b2 = torus(g, .84, .05, (0, 0, -.1)); st = [((.55 if k % 2 == 0 else .24)*sin(pi*k/5), (.55 if k % 2 == 0 else .24)*cos(pi*k/5)) for k in range(10)]
        s = plate(g, st, .1, (0, 0, .1), bevel=.03); ms = []
        import bmesh; bm = bmesh.new(); bpy.context.view_layer.update()
        for o in (a, b, b2, s): e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = D.meshes.new_from_object(e); me.transform(o.matrix_world); bm.from_mesh(me)
        me = D.meshes.new('coin'); bm.to_mesh(me); [D.objects.remove(o) for o in (a, b, b2, s)]; me.materials.append(g); COIN.update(coinme=me, s=bpy.context.scene); MATS['coin'] = g
        for p in me.polygons: p.use_smooth = True
    o = link(D.objects.new('coin', COIN['coinme'])); o.location = loc; o.rotation_euler = [rad(a) for a in rot]; o.scale = (r,)*3; return o
COIN = {}
def heart(m, r=1, loc=(0, 0, 0), rot=(0, 0, 0), res=.04, d=.62, disp=None):
    b = []
    for s in (-1, 1):
        for i in range(9): t_ = i/8; b.append((s*(.52*(1-t_)**.8+.0), 0, .34-1.34*t_**1.05, (.6*(1-t_)**.85+.09), d*(.6*(1-t_)**.7+.1)/.6, (.6*(1-t_)**.85+.1)))
    return blob(m, b, res, loc, rot, (r, r, r), sm=10, disp=disp)
def leafshape(L=1, W=.4, n=40, p=1.0):
    P = []
    for i in range(n+1): t_ = i/n; P.append((W*sin(pi*t_**p)**.85, L*t_))
    return P+[(-x, y) for x, y in reversed(P[1:-1])]
def sheet(m, f, nx=60, ny=60, solid=.02, sub=1):
    """u,v(0..1) から位置を返す関数で布や紙を作る"""
    v = [f(i/nx, j/ny) for j in range(ny+1) for i in range(nx+1)]; w = nx+1
    return obj(mesh(v, [(j*w+i, j*w+i+1, (j+1)*w+i+1, (j+1)*w+i) for j in range(ny) for i in range(nx)]), m, solid=solid, sub=sub)
def flower(c, loc, r=.15, rot=(0, 0, 0), petals=5, center='#ffd23c', layers=1, cup=25):
    m = mat(c, .55, sss=.3, sssr=(1, .5, .5), sscale=.05, sheen=.3)
    with grab(loc, rot, r) as g:
        for l in range(layers):
            for i in range(petals):
                a = 2*pi*(i+l*.5)/petals; k = 1-.27*l; sphere(m, 1, (.55*k*cos(a), .55*k*sin(a), .1*l+.08), (.5*k, .36*k, .09), (0, -cup-l*14, math.degrees(a)), seg=20)
        sphere(mat(center, .7, bump=1, bscale=30), .24, (0, 0, .1+.1*layers), (1, 1, .7), seg=20)
    return g.g
def grass(m, pts, h=.2, n=5, seed=1, w=.012):
    q = random.Random(seed); v = []; f = []
    for x, y, z in pts:
        for _ in range(n):
            a = q.random()*2*pi; H = h*(.6+q.random()*.7); bx = q.uniform(-.5, .5)*h; by = q.uniform(-.5, .5)*h; X, Y = x+q.uniform(-.06, .06), y+q.uniform(-.06, .06); c, s = cos(a)*w, sin(a)*w; k = len(v)
            v += [(X-c, Y-s, z), (X+c, Y+s, z), (X+bx*.4+c*.7, Y+by*.4+s*.7, z+H*.55), (X+bx*.4-c*.7, Y+by*.4-s*.7, z+H*.55), (X+bx, Y+by, z+H)]; f += [(k, k+1, k+2, k+3), (k+3, k+2, k+4)]
    return obj(mesh(v, f), m)
def eye(loc, r=.2, iris='#e8a01c', look=(0, 0), rot=(0, 0, 0), lid=None, lidm=None, low=None):
    """ガラスの眼。look は瞳の向き(度)、lid はまぶたの下がり(度)"""
    with grab(loc, rot, r) as g:
        sphere(mat('#fffdf6', .08, coat=1, key='eyew'), 1, seg=48)
        with grab((0, 0, 0), (look[1], 0, look[0])):
            sphere(mat(iris, .15, coat=1), .62, (0, -.56, 0), (1, .8, 1), seg=40); sphere(mat('#0a0a12', .05, coat=1, key='pup'), .36, (0, -.86, 0), (1, .6, 1), seg=32)
        sphere(mat('#ffffff', .2, emit=1.4, key='hi'), .13, (-.28, -1.0, .32), seg=16)
        for a, sg in ((lid, 1), (low, -1)):
            if a is not None:
                L_ = lathe(lidm, [(1.13*cos(q*pi/2/12), 1.13*sin(q*pi/2/12)) for q in range(13)], rot=(a if sg > 0 else 180-a, 0, 0), sub=1, seg=48, solid=.06)
    return g.g

def cyc(c1, c2=None, size=30, back=9, r=5, z=0):
    """床と背景がつながった撮影用のホリゾント"""
    m = mat(c1, .75, vary=c2 or c1, vscale=.25, sheen=.2); P = [(-size, z)]+[(back-r+r*sin(a*pi/2/16), z+r-r*cos(a*pi/2/16)) for a in range(17)]+[(back, 60)]
    n = len(P); v = [(x, y, h) for x in (-60, 60) for y, h in P]; return obj(mesh(v, [(i, i+1, n+i+1, n+i) for i in range(n-1)]), m)
