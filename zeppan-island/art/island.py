"""舞台となる島。ひとつの模型を、時刻・潮位・視点を変えて撮る。座標：x=東, y=北, z=高さ"""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import numpy as np
GOLD = lambda: mat('#ffa826', .3, .8, bump=.1, bscale=5, coat=.4, key='gold')
GOLD_D = lambda: mat('#d98a28', .4, .7, bump=.2, bscale=12, key='goldd')
P_ = lambda x, y: ((x-345)/62, -(y-236)/62)
SPOT = dict(spellshop=P_(190, 178), ruins=P_(182, 318), market=P_(340, 256), casino=P_(506, 178), arena=P_(506, 318), inn=P_(344, 376))
PATHS = [[(96, 236)], (-30, -70, 24, -126, 92, -130), (40, -46, 120, -62, 178, -34), (70, -22, 164, 8, 184, 74), (44, 40, 40, 116, -10, 150), (-12, 62, -92, 98, -156, 74), (-54, 44, -150, 38, -186, -8), (-60, 0, -98, -60, -102, -126)]
def shore():
    p = np.array([96., 236.]); o = []
    for c in PATHS[1:]:
        a, b, e = [p+np.array(c[i:i+2]) for i in (0, 2, 4)]
        for k in range(24): t = k/24; o.append(P_(*((1-t)**3*p+3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3*e)))
        p = e
    return np.array(o)
SH = shore(); TOP = .74
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def vn(x, y, s=0):
    """値ノイズ"""
    xi, yi = np.floor(x), np.floor(y); fx, fy = x-xi, y-yi; fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
    h = lambda a, b: np.modf(np.abs(np.sin(a*127.1+b*311.7+s*74.7)*43758.5453))[0]
    return (h(xi, yi)*(1-fx)+h(xi+1, yi)*fx)*(1-fy)+(h(xi, yi+1)*(1-fx)+h(xi+1, yi+1)*fx)*fy
def fbm(x, y, o=5, s=0): return sum(vn(x*2**i, y*2**i, s+i)*.5**i for i in range(o))/(2-.5**(o-1))
def sdf(x, y):
    """海岸線までの距離（島の内側が正）"""
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool); n = len(SH)
    for i in range(n):
        a, b = SH[i], SH[(i+1) % n]; e = b-a; t = np.clip(((x-a[0])*e[0]+(y-a[1])*e[1])/(e@e), 0, 1); d = np.minimum(d, (x-a[0]-t*e[0])**2+(y-a[1]-t*e[1])**2)
        c = (a[1] > y) != (b[1] > y); ins ^= c & (x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1]+1e-12)+a[0])
    return np.where(ins, 1, -1)*np.sqrt(d)
ISLETS = [(6.4, 2.3, .55, .62), (-6.3, -2.6, .7, .55), (5.9, -4.0, .42, .4), (-5.9, 3.4, .45, .7), (1.8, -5.6, .35, .32), (-7.6, .6, .3, .3)]
def H(x, y, full=False):
    x, y = np.asarray(x, float), np.asarray(y, float); far = np.hypot(x, y) > 14
    d = np.where(far, -9.0, sdf(np.where(far, 0, x), np.where(far, 0, y))) + (fbm(x*1.4, y*1.4, 4, 3)-.5)*.42
    h = np.where(d < 0, .1+np.maximum(d, -1.5)*.36-ss(1.3, 4.5, -d)*3.2, .1+.36*ss(0, .75, d)+.28*ss(.34, .62, d+(fbm(x*3, y*3, 3, 9)-.5)*.25))
    h = np.where(d < 0, h+(fbm(x*.9, y*.9, 4, 5)-.5)*.5*ss(0, 1.5, -d), h)
    for ix, iy, r, t in ISLETS: q = np.hypot(x-ix, (y-iy)*1.2)+(fbm(x*3, y*3, 3, 2)-.5)*.35; h = np.maximum(h, -1.3+(1.4+t)*ss(r*2.6, r*.3, q))
    # 山。中央の北に、主峰と肩
    mt = 0
    for mx, my, r, t in ((.05, 1.45, 1.25, 2.5), (-.75, 1.62, .85, 1.35), (.95, 1.62, .8, 1.15)):
        q = np.hypot(x-mx, (y-my)*1.15)/r; a = np.arctan2(y-my, x-mx); rd = .16*np.sin(a*5+mx*9)+.1*np.sin(a*11+2+mx)+.4*(fbm(x*2.6, y*2.6, 5, 11)-.5); mt = np.maximum(mt, t*np.clip(1-q*(1+rd*np.clip(q*1.6, 0, 1)), 0, 1)**1.25)
    h = h+mt*ss(.1, .7, d); h = h+(fbm(x*.8, y*.8, 3, 21)-.5)*.22*ss(.9, 1.8, d)
    for sx, sy in SPOT.values(): w = ss(1.05, .72, np.hypot(x-sx, (y-sy)*1.1)); h = h*(1-w)+TOP*w
    return (h, d, mt) if full else h
Hz = lambda x, y: float(H(np.array([x]), np.array([y]))[0])

LINKS = [('market', 'spellshop'), ('market', 'ruins'), ('market', 'casino'), ('market', 'arena'), ('market', 'inn'), ('spellshop', 'ruins'), ('casino', 'arena'), ('ruins', 'inn'), ('inn', 'arena')]
def road(a, b, n=40):
    A, B = np.array(SPOT[a]), np.array(SPOT[b]); m = (A+B)/2; nrm = np.array([-(B-A)[1], (B-A)[0]]); q = .13*(1 if (a+b).__len__() % 2 else -1); return [tuple(A+(B-A)*t+nrm*q*sin(pi*t)+nrm*.03*sin(t*9)) for t in [k/n for k in range(n+1)]]
def grid(xs, ys, z):
    X, Y = np.meshgrid(xs, ys); n, m = len(xs), len(ys); me = D.meshes.new('g'); v = np.stack([X, Y, z], -1).reshape(-1, 3); i = (np.arange(m-1)[:, None]*n+np.arange(n-1)[None]).reshape(-1); f = np.stack([i, i+1, i+n+1, i+n], -1)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f))*4); me.polygons.foreach_set('loop_total', np.full(len(f), 4)); me.update(); return me
def paint(me, name, rgb):
    a = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); c = np.ones((rgb.reshape(-1, rgb.shape[-1]).shape[0], 4), 'f'); r = rgb.reshape(-1, rgb.shape[-1]); c[:, :r.shape[1]] = r; a.data.foreach_set('color', c.ravel())
C3 = lambda h: np.array(hexc(h)[:3])
def lerp(a, b, t): return a*(1-t[..., None])+b*t[..., None]
def attrmat(name, rough=.85, bump=.4, bscale=30, sheen=0):
    m = mat('#ffffff', rough, bump=bump, bscale=bscale, sheen=sheen, key='attr'+name); t = m.node_tree; n = t.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; t.links.new(n.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color']); return m

def terrain(res=760):
    xs = np.concatenate([np.linspace(-24, -8.7, 30), np.linspace(-8.6, 8.6, res), np.linspace(8.7, 24, 30)]); ys = np.concatenate([np.linspace(-7.4, 6.4, int(res*.8)), np.linspace(6.6, 24, 40)]); X, Y = np.meshgrid(xs, ys); h, d, mt = H(X, Y, True); gy, gx = np.gradient(h, ys, xs); sl = np.hypot(gx, gy); n1 = fbm(X*1.6, Y*1.6, 4, 31); n2 = fbm(X*7, Y*7, 3, 41)
    sand = lerp(C3('#ffe2a0'), C3('#fff0cc'), n2); grass = lerp(C3('#58c03c'), C3('#a4dc48'), ss(.3, .7, n1)); grass = lerp(grass, C3('#3aa348'), ss(.55, .75, n2)*.45); rock = lerp(C3('#d8a27c'), C3('#a8748c'), ss(.3, .7, fbm(X*2, h*7+Y, 3, 51)))
    c = lerp(sand, C3('#e2c07c'), ss(.12, -.6, h)*.7); g = ss(.5, .62, h+(n2-.5)*.12); c = lerp(c, grass, g); c = lerp(c, lerp(C3('#d9a066'), C3('#c4844e'), n2), ss(.7, 1.3, sl)*ss(.3, .5, h)*(mt < .05)); c = lerp(c, rock, ss(.22, .5, mt+(n2-.5)*.25)); c = lerp(c, C3('#ffffff'), ss(1.55, 1.8, h+(n1-.5)*.7+(n2-.5)*.3)*ss(4.2, 2.2, sl))
    r = np.full(X.shape, 9.)
    for a, b in LINKS:
        for px, py in road(a, b): r = np.minimum(r, np.hypot(X-px, Y-py))
    for sx, sy in SPOT.values(): r = np.minimum(r, np.maximum(0, np.hypot(X-sx, (Y-sy)*1.1)-.52))
    c = lerp(c, lerp(C3('#ffe6b4'), C3('#f0c888'), n2), ss(.15, .09, r+(n2-.5)*.09)*(mt < .3)*ss(.4, .55, h)); me = grid(xs, ys, h); paint(me, 'c', c); return obj(me, attrmat('c'))

def sea(level, wave=1.0, tone=('#0b56b8', '#0f93d6', '#5fe6dc'), foam=1.0, rough=.05):
    n = 900; t = np.linspace(-1, 1, n); a = np.sign(t)*(np.abs(t)*13+np.abs(t)**9*260); X, Y = np.meshgrid(a, a); near = np.exp(-(np.hypot(X, Y)/15)**2)+.25*np.exp(-(np.hypot(X, Y)/70)**2)*fbm(X*.2, Y*.2, 3, 7); h = H(X, Y); dep = level-h
    z = level+wave*near*(.030*np.sin(X*2.1+Y*1.3+2*fbm(X*.5, Y*.5, 3))+.022*np.sin(-X*1.2+Y*3.1+3*fbm(X*.6+9, Y*.6, 3))+.05*(fbm(X*2.2, Y*2.2, 4, 61)-.5))*ss(-.05, .6, dep)
    c = lerp(C3(tone[2]), C3(tone[1]), ss(.1, .95, dep+(fbm(X, Y, 3, 71)-.5)*.3)); c = lerp(c, C3(tone[0]), ss(.9, 3.3, dep+(fbm(X*.35, Y*.35, 4, 72)-.5)*3.4)*.9); n2 = fbm(X*5, Y*5, 4, 81)
    f = ss(.13, .02, dep+(n2-.5)*.12)+.7*ss(.035, .0, np.abs(dep-.2+(fbm(X*2, Y*2, 3, 82)-.5)*.16))*ss(.42, .6, n2); f = np.clip(f*foam, 0, 1); al = np.clip(.16+.84*ss(.0, .9, dep), 0, 1); al = np.maximum(al, f*.95)
    me = grid(a, a, z); paint(me, 'w', lerp(c, C3('#ffffff'), f)); paint(me, 'al', np.stack([al, f, f], -1))
    m = attrmat('w', rough, .35, 6); tr = m.node_tree; b = tr.nodes['Principled BSDF']; b.inputs['IOR'].default_value = 1.33; q = tr.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'al'; sp = tr.nodes.new('ShaderNodeSeparateColor'); tr.links.new(q.outputs['Color'], sp.inputs[0]); tr.links.new(sp.outputs[0], b.inputs['Alpha']); mr = tr.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = rough; mr.inputs[4].default_value = .8; tr.links.new(sp.outputs[1], mr.inputs[0]); tr.links.new(mr.outputs[0], b.inputs['Roughness'])
    return obj(me, m)

# ---------------------------------------------------------------- 建物
LIT = [.6]
def lamp(c='#ffd070'): return mat(c, .4, emit=LIT[0], ecolor=c, key='lamp'+c)
def lantern(loc, r=.035, c='#ffb347'): sphere(lamp(c), r, loc, (1, 1, 1.2), seg=20); cyl(GOLD(), r*.5, r*.3, (loc[0], loc[1], loc[2]+r*1.2), bevel=0, seg=16)
def string(a, b, n=9, sag=.12, cols=('#ffd070', '#ff8a5c', '#8fe8ff')):
    A, B = Vector(a), Vector(b); f = lambda t: A.lerp(B, t)-Vector((0, 0, sag*4*t*(1-t))); tube(mat('#4a3a5a', .6), [f(k/12) for k in range(13)], .005)
    for k in range(n): sphere(lamp(cols[k % len(cols)]), .022, f((k+.5)/n)-Vector((0, 0, .025)), seg=14)
def gable(m, w, d, h, loc, rot=(0, 0, 0), over=.08, rows=7, curve=.25):
    """瓦を葺いた切妻屋根"""
    with grab(loc, rot):
        for s in (-1, 1):
            def f(u, v, s=s): t = v; y = s*(d/2+over)*t; z = h*(1-t)-curve*h*sin(pi*t)*.5+.018*(((1-v)*rows) % 1); return ((u-.5)*(w+2*over), y, z+.012*abs(sin(u*pi*w*9)))
            sheet(m, f, int(w*56), rows*6, .035, 0)
        tube(m, [(-(w/2+over), 0, h+.02), (0, 0, h+.02), ((w/2+over), 0, h+.02)], .035)
def cone(m, r, h, loc, flare=.16, rows=8, bend=0, seg=96):
    P = []
    for k in range(rows*4+1): t = k/(rows*4); q = r*((1-t)**1.0+flare*(1-t)**5); P.append((max(.004, q+.02*r*((-t*rows) % 1)), h*t))
    o = lathe(m, P, loc, seg=seg, sub=0, f=lambda r_, z, a: r_*(1+.018*abs(sin(a*12))))
    if bend: [setattr(v.co, 'x', v.co.x+bend*(v.co.z/h)**2.2) for v in o.data.vertices]
    return o
def arch(m, w, h, t, loc, rot=(0, 0, 0), d=.1):
    n = 14; o = [(-w/2-t, 0), (-w/2-t, h)]+[(-(w/2+t)*cos(pi*k/n), h+(w/2+t)*sin(pi*k/n)) for k in range(1, n)]+[(w/2+t, h), (w/2+t, 0), (w/2, 0), (w/2, h)]+[((w/2)*cos(pi*k/n), h+(w/2)*sin(pi*k/n)) for k in range(1, n)]+[(-w/2, h), (-w/2, 0)]
    return plate(m, o, d, loc, (90+rot[0], rot[1], rot[2]), bevel=.012)
def window(loc, rot=0, w=.12, h=.16, c='#ffd070', fr=None):
    with grab(loc, (0, 0, rot)):
        arch(fr or GOLD_D(), w, h*.6, .018, (0, -.005, 0), d=.035); n = 10; plate(lamp(c), [(-w/2, 0), (-w/2, h*.6)]+[(-(w/2)*cos(pi*k/n), h*.6+(w/2)*sin(pi*k/n)) for k in range(1, n)]+[(w/2, h*.6), (w/2, 0)], .02, (0, 0, 0), (90, 0, 0), bevel=.004); box(fr or GOLD_D(), (.012, .03, h), (0, -.01, h*.45), bevel=0); box(fr or GOLD_D(), (w, .03, .012), (0, -.01, h*.4), bevel=0)
def flag(c, loc, h=.5, w=.2, a=0):
    g = GOLD(); tube(g, [loc, (loc[0], loc[1], loc[2]+h)], .01); sphere(g, .022, (loc[0], loc[1], loc[2]+h), seg=16)
    with grab((loc[0], loc[1], loc[2]+h-.02), (0, 0, a)): sheet(mat(c, .7, sheen=.4), lambda u, v: (w*u, .025*sin(u*7)*u, -(.02+v*.13)*(1-.75*u)-.06*u), 18, 5, .008)
def crate(loc, s=.1, r=0, fruit=None):
    w = WOOD('#c98a4a', '#9a5a28'); box(w, (s, s, s*.7), (loc[0], loc[1], loc[2]+s*.35), (0, 0, r), bevel=.008)
    if fruit: q = random.Random(int(loc[0]*999)); [sphere(mat(fruit, .3, coat=.5), s*.17, (loc[0]+q.uniform(-.33, .33)*s, loc[1]+q.uniform(-.33, .33)*s, loc[2]+s*(.72+q.random()*.12)), seg=14) for _ in range(9)]
def barrel(loc, r=.05, rot=(0, 0, 0)): lathe(WOOD('#a8622e', '#7a401a'), [(.001, 0), (r*.8, 0), (r*.98, r*.7), (r, r*1.2), (r*.98, r*1.7), (r*.8, r*2.4), (.001, r*2.4)], loc, rot, seg=28); torus(GOLD_D(), r*.98, r*.07, (loc[0], loc[1], loc[2]+r*.6), rot); torus(GOLD_D(), r*.98, r*.07, (loc[0], loc[1], loc[2]+r*1.8), rot)

def market():
    wd = WOOD('#b06a34', '#7c4420'); wh = mat('#fffaf0', .8, sheen=.3); st = mat('#f4dcb4', .85, vary='#e6c08c', vscale=5, bump=.5, bscale=12)
    lathe(st, [(.001, .0), (.27, .0), (.27, .07), (.23, .08), (.21, .04), (.05, .04), (.05, .2), (.14, .23), (.14, .25), (.03, .24), (.03, .33), (.07, .35), (.001, .36)], (0, -.05, 0), seg=64); cyl(mat('#4fd8e8', .02, coat=1), .22, .02, (0, -.05, .055), bevel=0); [tube(mat('#d8fbff', .05, trans=.6), [(.02*cos(a), -.05+.02*sin(a), .36), (.09*cos(a), -.05+.09*sin(a), .43), (.16*cos(a), -.05+.16*sin(a), .3), (.19*cos(a), -.05+.19*sin(a), .06)], .008) for a in [2*pi*k/8 for k in range(8)]]
    for i, (x, y, a, c, fr) in enumerate(((-.6, .2, 24, '#f0343c', '#ff5a3c'), (-.18, .5, 6, '#1f9ae0', '#ffd23c'), (.3, .5, -8, '#ffb01c', '#a03cff'), (.66, .16, -26, '#17b48a', '#ff7ab0'), (-.62, -.34, 62, '#8a4be0', '#7ad83c'), (.6, -.36, -62, '#ff6a3c', '#fff0b0'))):
        with grab((x, y, 0), (0, 0, a)):
            box(wd, (.38, .16, .15), (0, -.02, .075), bevel=.012); box(wh, (.4, .19, .02), (0, -.02, .16), bevel=.006)
            for px in (-.19, .19): [tube(wd, [(px, py, 0), (px, py, .42 if py > 0 else .34)], .012) for py in (-.13, .13)]
            cm = mat(c, .75, sheen=.4)
            for k in range(8): sheet(cm if k % 2 == 0 else wh, lambda u, v, k=k: (-.23+(k+u)*.0575, .17-.36*v, .45-.1*v-.03*sin(pi*v)-(.045*sin(pi*u) if v > .98 else 0)), 5, 10, .012, 0); plate(cm if k % 2 == 0 else wh, [(-.0287, 0), (.0287, 0), (.0287, -.03), (0, -.055), (-.0287, -.03)], .012, (-.23+(k+.5)*.0575, -.19, .35), (90, 0, 0), bevel=.003)
            q = random.Random(i); [sphere(mat(fr if j % 3 else '#fff2c0', .3, coat=.5), .024, (-.15+.043*(j % 8), -.06+.05*(j//8), .185+.0*q.random()), seg=14) for j in range(24)]; lantern((-.2, -.19, .27), .026); lantern((.2, -.19, .27), .026)
    for a, b in (((-.75, .1, .62), (-.05, .62, .7)), ((-.05, .62, .7), (.8, .1, .62)), ((-.75, .1, .62), (-.45, -.62, .55)), ((.8, .1, .62), (.45, -.62, .55))): string(a, b)
    for p in ((-.75, .1), (.8, .1), (-.05, .62), (-.45, -.62), (.45, -.62)): tube(wd, [(*p, 0), (*p, .72 if p[1] > .5 else .63)], .016); flag('#ff5a78', (*p, .6), .2, .12, 10)
    for x, y, f in ((-.3, .2, '#ff4a3c'), (.36, .2, '#ffc21c'), (.45, -.08, '#7ad83c'), (-.42, -.08, None), (.28, -.42, '#ff8a1c'), (-.26, -.46, None)): crate((x, y, 0), .1, x*90, f)
    [barrel((x, y, 0), .045) for x, y in ((-.36, .3), (.48, .3), (-.3, -.36), (.4, -.3))]

def ruins():
    st = mat('#f4efe2', .7, vary='#cfe4dc', vscale=3, bump=.9, bscale=9, sss=.1, sssr=(1, .9, .7), key='marble'); teal = mat('#3fb8a8', .6, vary='#2a9080', vscale=4, bump=.5); iv = mat('#4cae3a', .6, vary='#7ed04a', vscale=9); q = random.Random(3)
    for k in range(4): box(st, (1.35-.16*k, .95-.14*k, .07), (0, .06, .035+.065*k), bevel=.012)
    z = .27
    def col(x, y, h, cap=True, r=.052):
        lathe(st, [(r*1.5, 0), (r*1.5, .03), (r*1.1, .045), (r, .06), (r*.86, h-.05), (r*1.0, h-.03)]+([(r*1.55, h), (r*1.55, h+.03), (.001, h+.03)] if cap else [(r*.5, h+.03), (.001, h-.01)]), (x, y, z), sub=0, seg=72, f=lambda R, zz, a: R*(1-.07*abs(sin(a*8))) if .06 <= zz <= h-.04 else R)
    for x, h, c in ((-.4, .62, 1), (-.2, .62, 1), (.0, .62, 1), (.2, .34, 0), (.4, .62, 1)): col(x, -.16, h, c)
    for x, h, c in ((-.4, .62, 1), (.4, .5, 0)): col(x, .1, h, c); 
    for x, h, c in ((-.4, .62, 1), (-.13, .62, 1), (.13, .62, 1), (.4, .62, 1)): col(x, .34, h, c)
    box(st, (.6, .14, .09), (-.2, -.16, z+.7), (0, 0, 0), bevel=.012); box(st, (1.0, .14, .09), (0, .34, z+.7), bevel=.012); box(st, (.13, .62, .09), (-.4, .09, z+.7), bevel=.012); box(st, (.34, .13, .09), (.56, -.42, .08), (8, 14, 30), bevel=.012)
    plate(st, [(-.56, 0), (.3, 0), (.18, .1), (-.1, .24)], .1, (-.0, .34, z+.75), (90, 0, 0), bevel=.012); torus(teal, .07, .018, (-.1, .28, z+.84), (90, 0, 0))
    arch(teal, .2, .26, .05, (0, .2, z), d=.1); plate(mat('#8ffff0', .3, emit=1.2+LIT[0]*1.5, ecolor='#5ff0e0', key='portal'), [(-.1, 0), (-.1, .26)]+[(-.1*cos(pi*k/10), .26+.1*sin(pi*k/10)) for k in range(1, 10)]+[(.1, .26), (.1, 0)], .02, (0, .2, z), (90, 0, 0), bevel=.003)
    cyl(st, .055, .5, (.62, -.12, .1), (90, 0, 34), seg=40); cyl(st, .055, .2, (.7, .2, .06), (90, 0, 80), seg=40)
    for k in range(34):   # 梁から垂れる蔦
        x, y = (q.uniform(-.45, .1), -.235) if k < 16 else (q.uniform(-.48, .48), .265); n = q.choice((2, 3, 4, 5, 8)); L = [(x+.012*sin(j*1.7+k), y-.004, z+.75-.034*j) for j in range(n+1)]; tube(iv, L, .005)
        for j, p in enumerate(L):
            for s in (-1, 1): sphere(iv, .021, (p[0]+s*.017, p[1]-.008, p[2]+q.uniform(-.01, .01)), (1.15, .3, .8), (q.uniform(-20, 20), s*28, q.uniform(-25, 25)), seg=10)
    for s in (-1, 1):
        cyl(teal, .05, .2, (s*.55, -.5, .1), seg=8); ico(lamp('#7ff6e8'), .055, (s*.55, -.5, .28), (1, 1, 1.4), n=1, smooth=False)

def arena():
    st = mat('#f6b070', .8, vary='#e88e4a', vscale=4, bump=.6, bscale=10, key='sandstone'); wh = mat('#fff0d4', .75, bump=.3); sd = mat('#ffe2a4', .95, bump=.8, bscale=20); red = mat('#e8303c', .7, sheen=.4); n = 20
    cyl(st, .74, .06, (0, 0, .03), bevel=.012); cyl(sd, .46, .05, (0, 0, .055), bevel=0)
    for k in range(5): lathe(wh if k % 2 else st, [(.44+.05*k, .06), (.44+.05*k, .1+.055*k), (.5+.05*k, .1+.055*k)], sub=0, solid=.01)
    for tier, (R, z0, h) in enumerate(((.72, .06, .24), (.70, .33, .2))):
        lathe(st, [(R+.02, z0+h+.0), (R+.045, z0+h+.012), (R+.045, z0+h+.035), (R-.06, z0+h+.035)], sub=0, solid=.01)
        lathe(mat('#7a3820', .9), [(R-.07, z0), (R-.07, z0+h)], sub=0)
        for k in range(n):
            a = 2*pi*(k+.5)/n
            if tier == 1 and 13 <= k <= 16: continue
            arch(st, .11, h*.52, .055, (R*cos(a), R*sin(a), z0), (0, 0, math.degrees(a)+90), d=.08)
    for k in range(n):
        a = 2*pi*k/n
        if 13 <= k <= 17: continue
        cyl(wh, .018, .5, (.755*cos(a), .755*sin(a), .3), seg=16)
        if k % 2 == 0: flag('#e8303c' if k % 4 == 0 else '#ffc21c', (.72*cos(a), .72*sin(a), .56), .26, .13, 15)
    with grab((0, -.76, .06)): arch(wh, .22, .22, .07, (0, 0, 0), d=.16); plate(red, [(-.09, 0), (.09, 0), (.09, -.2), (0, -.26), (-.09, -.2)], .012, (0, -.09, .5), (90, 0, 0), bevel=.004); plate(GOLD(), [((.05 if k % 2 == 0 else .022)*sin(pi*k/5), (.05 if k % 2 == 0 else .022)*cos(pi*k/5)) for k in range(10)], .012, (0, -.1, .4), (90, 0, 0), bevel=.003)
    for s in (-1, 1):
        lathe(GOLD(), [(.001, 0), (.05, 0), (.02, .03), (.02, .22), (.07, .27), (.07, .29)], (s*.26, -.84, .02), sub=0, seg=32); sphere(mat('#ff7a1c', .4, emit=1.5+LIT[0]*2, ecolor='#ff8a1c', key='fire'), .05, (s*.26, -.84, .36), (1, 1, 1.7), seg=20)
    for s in (-1, 1): tube(SILVER(), [(-.2*s, -.16, .09), (.2*s, .16, .11)], .016); tube(GOLD(), [(-.17*s-.05, -.13+.05*s, .1), (-.17*s+.05, -.13-.05*s, .1)], .014)

def casino():
    vi = mat('#8a3fe0', .55, vary='#7430c8', vscale=3, coat=.3, key='violet'); wh = mat('#fff4e8', .7, bump=.2); g = GOLD(); pk = mat('#ff4f9c', .4, coat=.5); dome = mat('#3a28b0', .3, coat=.7, vary='#4c34d0')
    cyl(wh, .72, .06, (0, 0, .03), bevel=.012, seg=8); cyl(wh, .64, .06, (0, 0, .09), bevel=.012, seg=8); lathe(vi, [(.52, .1), (.52, .5), (.5, .52)], sub=0, seg=8); lathe(g, [(.5, .5), (.57, .51), (.57, .55), (.5, .56)], sub=0, seg=8, solid=.01); lathe(wh, [(.55, .1), (.55, .16)], sub=0, seg=8, solid=.02)
    for k in range(8):
        a = 2*pi*(k+.5)/8; window((.485*cos(a)*1.0, .485*sin(a), .2), math.degrees(a)+90, .17, .24, '#ffc850'); b = 2*pi*k/8; cyl(g, .025, .42, (.54*cos(b), .54*sin(b), .31), seg=20); lathe(g, [(.03, 0), (.04, .02), (.01, .05), (.001, .1)], (.54*cos(b), .54*sin(b), .55), sub=0, seg=20)
    for k in range(40): a = 2*pi*k/40; r = .52/max(cos((a % (pi/4))-pi/8), .1)*cos(pi/8)*1.02+.02; sphere(lamp('#fff0a0'), .014, (r*cos(a), r*sin(a), .53), seg=10)
    lathe(vi, [(.36, .54), (.36, .76)], sub=0, seg=48); lathe(g, [(.35, .75), (.41, .76), (.41, .79), (.36, .8)], sub=0, solid=.01); lathe(dome, [(.36*cos(t)*(1+.16*sin(2*t)), .8+.44*sin(t)) for t in [pi/2*k/20 for k in range(21)]], sub=0, f=lambda r, z, a: r*(1+.03*abs(sin(a*8)))); [window((.34*cos(a), .34*sin(a), .58), math.degrees(a)+90, .1, .14, '#ff9ad0') for a in [2*pi*(k+.5)/8 for k in range(8)]]
    # 頂の賽
    with grab((0, 0, 1.44), (28, 34, 20)):
        box(mat('#fffdf6', .12, coat=1), (.3, .3, .3), bevel=.045); r_ = mat('#e8203c', .2, coat=.8)
        for p in ((-.07, .07), (.07, -.07), (0, 0)): sphere(r_, .032, (p[0], -.15, p[1]), (1, .35, 1), seg=16)
        for p in ((-.07, -.07), (.07, .07), (-.07, .07), (.07, -.07)): sphere(r_, .03, (-.15, p[0], p[1]), (.35, 1, 1), seg=16); sphere(r_, .03, (p[0], p[1], .15), (1, 1, .35), seg=16)
    torus(g, .27, .018, (0, 0, 1.44), (70, 10, 0)); cyl(g, .03, .1, (0, 0, 1.23), seg=20)
    for s in (-1, 1):
        cyl(vi, .13, .7, (s*.62, .12, .4), seg=32); lathe(g, [(.13, 0), (.17, .01), (.17, .04), (.13, .05)], (s*.62, .12, .72), sub=0, solid=.01); lathe(pk, [(.15*cos(t)*(1+.35*sin(2*t)), .3*sin(t)**1.2) for t in [pi/2*k/16 for k in range(17)]], (s*.62, .12, .77), sub=0, f=lambda r, z, a: r*(1+.05*abs(sin(a*5)))); flag('#ffc21c', (s*.62, .12, 1.05), .22, .12); window((s*.62, -.01, .4), 0, .09, .16)
    [box(pk, (.2, l, t), (0, y, z), bevel=.004) for l, t, y, z in ((.16, .014, -.555, .127), (.014, .07, -.632, .1), (.09, .014, -.672, .067), (.014, .06, -.712, .04), (.3, .014, -.86, .012))]; arch(g, .2, .22, .03, (0, -.5, .1), d=.05)

def spellshop():
    bl = mat('#2458d8', .45, vary='#1a40b0', vscale=5, coat=.3, key='slate'); wall = mat('#fff0d8', .85, vary='#f4d8b0', vscale=4, bump=.5, bscale=14); wd = WOOD('#8a4a24', '#5a2c14'); g = GOLD(); st = mat('#b8b4d0', .8, vary='#9a94bc', vscale=6, bump=.7)
    cyl(st, .52, .08, (0, 0, .04), seg=40); lathe(wall, [(.34, .06), (.33, .3), (.31, .56), (.36, .6), (.36, .64), (.3, .66), (.27, 1.0), (.29, 1.04)], sub=0)
    for k in range(9): a = 2*pi*k/9; tube(wd, [(.345*cos(a), .345*sin(a), .06), (.315*cos(a), .315*sin(a), .56)], .018)
    torus(wd, .36, .024, (0, 0, .62)); torus(wd, .29, .02, (0, 0, 1.03)); cone(bl, .43, 1.0, (0, 0, 1.02), bend=.16); lathe(g, [(.001, 0), (.02, .02), (.001, .05)], (.16, 0, 2.0), sub=0, seg=16)
    with grab((.17, 0, 2.13), (90, 0, 20)): plate(g, [(.1*cos(t), .1*sin(t)) for t in [rad(50+260*k/24) for k in range(25)]]+[(.035+.08*cos(t), .08*sin(t)) for t in [rad(290-220*k/20) for k in range(21)]], .03, bevel=.008)
    with grab((.36, -.05, .0)): lathe(wall, [(.17, .06), (.16, .5), (.18, .53)], sub=0, seg=48); cone(bl, .24, .5, (0, 0, .52), rows=5, bend=-.05); window((.02, -.165, .3), 8, .09, .14); sphere(g, .02, (-.05, 0, 1.03), seg=12)
    with grab((0, -.33, .06)): arch(wd, .16, .18, .035, (0, 0, 0), d=.06); plate(mat('#17a0a0', .5, coat=.4), [(-.08, 0), (-.08, .18)]+[(-.08*cos(pi*k/10), .18+.08*sin(pi*k/10)) for k in range(1, 10)]+[(.08, .18), (.08, 0)], .03, (0, .0, 0), (90, 0, 0), bevel=.005); sphere(g, .012, (.05, -.03, .12), seg=10); [box(st, (.24+.08*k, .08, .035), (0, -.06-.06*k, .02-.022*k), bevel=.008) for k in range(3)]
    for a, z in ((-140, .3), (-40-14, .74), (-128, .74), (180, .4), (-90, .74)): r = .335 if z < .6 else .3; window((r*cos(rad(a)), r*sin(rad(a)), z), a+90, .1, .16, '#ffd070' if z < .6 else '#9ae8ff')
    q = random.Random(2)
    for k in range(9): a = 2*pi*k/9+.3; R = .56+.08*(k % 2); z = .9+.5*q.random(); ico(mat(('#5fe0ff', '#c08cff', '#ffd23c', '#ff7ab8')[k % 4], .06, trans=.4, coat=1, emit=.35+LIT[0]*.5), .045, (R*cos(a), R*sin(a), z), (1, 1, 1.6), (q.uniform(-20, 20), 0, 0), n=1, smooth=False)
    with grab((-.42, -.3, .05), (0, 0, 20)):   # 店先の釜
        lathe(mat('#2a2a48', .4, .6), [(.001, .02), (.08, .03), (.11, .09), (.09, .15), (.1, .165)], sub=1, seg=40); cyl(mat('#7dff9a', .2, emit=.5+LIT[0], key='brew'), .085, .01, (0, 0, .14), bevel=0); [sphere(mat('#b0ffc0', .1, emit=.4, coat=1), .012+.008*k, (.03*sin(k*2), .02*cos(k), .17+.05*k), seg=12) for k in range(4)]
    tube(wd, [(.6, -.3, 0), (.6, -.3, .4), (.46, -.32, .44)], .014); lantern((.47, -.32, .38), .035, '#9ae8ff')

def inn():
    bone = mat('#fff6e2', .55, sss=.3, sssr=(1, .8, .6), sscale=.05, vary='#f2e0c0', vscale=4, bump=.3, key='bone'); wd = WOOD('#b8683a', '#8a4420'); rf = mat('#ff7a4c', .6, vary='#ee5c34', vscale=6, coat=.15); wall = mat('#fff3dc', .85, bump=.3); g = GOLD()
    box(WOOD('#c98a4a', '#9a5a28', (9, 1, 1)), (1.5, .9, .06), (0, -.02, .03), bevel=.012); box(wall, (1.02, .46, .36), (-.02, .1, .24), bevel=.02); [box(wd, (.03, .02, .36), (x, -.135, .24), bevel=.004) for x in (-.52, -.27, .23, .48)]; box(wd, (1.04, .02, .03), (-.02, -.135, .4), bevel=.004)
    gable(rf, 1.02, .46, .3, (-.02, .1, .41)); box(wall, (.12, .12, .34), (-.36, .22, .68), bevel=.01); box(wd, (.15, .15, .03), (-.36, .22, .86), bevel=.006)
    for k in range(6): u = -.62+.22*k; R = .44*(1-.35*((k-2.2)/4)**2)*1.18; tube(bone, [(u, .1-R*1.05, .03), (u+.02, .1-R*1.12, .32), (u+.03, .1-R*.72, R*1.55), (u+.03, .1, R*1.88), (u+.03, .1+R*.72, R*1.55), (u+.02, .1+R*1.12, .32), (u, .1+R*1.05, .03)], [.022, .036, .038, .042, .038, .036, .022])
    for k in range(9): u = -.8+.17*k; z = .9-.42*((k-3.4)/5)**2; blob(bone, [(u, .1, z, .07), (u, .1, z+.07, .035), (u-.06, .1, z, .045), (u+.06, .1, z, .045)], .014, sm=3)
    for k in range(4): sphere(bone, .05-.009*k, (-.92-.1*k, .1, .62-.12*k+.05*k*k), (1.3, .9, .9), seg=24)
    [blob(bone, [(-1.28-.03*j, .1+s*(.03+.045*j), .72+.035*j, .05-.007*j) for j in range(5)], .014, sm=3) for s in (-1, 1)]
    # 頭の骨が玄関
    with grab((.86, .06, .0), (0, 0, -6)):
        blob(bone, [(0, 0, .55, .27, .26, .22), (.18, 0, .5, .24, .2, .14), (.38, -.0, .44, .2, .13, .08), (.52, 0, .4, .13, .08, .05), (-.05, -.2, .36, .1, .06, .2), (-.05, .2, .36, .1, .06, .2)], .022, sm=6)
        for s in (-1, 1): sphere(mat('#3a2030', .8), .06, (.09, s*.205, .56), (1.3, .5, .9), (0, 20, 0), seg=24); tube(bone, [(-.1, s*.22, .1), (.1, s*.24, .06), (.36, s*.15, .06), (.56, s*.03, .1)], [.03, .045, .04, .02])
    window((-.4, -.14, .14), 0, .12, .18); window((-.14, -.14, .14), 0, .12, .18); window((.36, -.14, .14), 0, .1, .18)
    with grab((.1, -.15, .06)): arch(wd, .14, .17, .03, (0, 0, 0), d=.04); plate(mat('#1f9a8a', .5, coat=.4), [(-.07, 0), (-.07, .17)]+[(-.07*cos(pi*k/10), .17+.07*sin(pi*k/10)) for k in range(1, 10)]+[(.07, .17), (.07, 0)], .02, (0, 0, 0), (90, 0, 0), bevel=.004)
    string((-.62, -.4, .5), (.5, -.4, .5), 11, .1); [barrel((x, -.38, .06), .045) for x in (-.6, -.5, .5)]; box(wd, (.3, .1, .02), (-.2, -.36, .15), bevel=.005); [tube(wd, [(-.32+.24*k, -.36, .06), (-.32+.24*k, -.36, .15)], .01) for k in (0, 1)]
    for k in range(9): box(wd, (.32, .075, .02), (.1, -.52-.085*k, -.0-.012*k), (0, 0, (k*37 % 5)-2), bevel=.005)

def boat(loc, rot=0, s=1, c='#ff5a4c', sail='#fffaf0'):
    with grab(loc, (0, 0, rot), s):
        hu = WOOD('#b8683a', '#8a4420')
        def f(u, v): t = u*2-1; w = .13*(1-t**4)**.8*(1 if t < 0 else 1)*(1-.35*max(0, t)**2); a = (v-.5)*pi; return (t*.38+(.05*t if t > 0 else 0), w*sin(a)*1.15, .09-.13*cos(a)*(1-t**6)**.5+.07*t*t)
        sheet(hu, f, 30, 16, .015); tube(mat(c, .5), [f(k/20, 0) for k in range(21)], .014); tube(mat(c, .5), [f(k/20, 1) for k in range(21)], .014); tube(hu, [(.02, 0, .0), (.02, 0, .78)], .013)
        sheet(mat(sail, .8, sheen=.3), lambda u, v: (.03-.3*u*(1-v), .12*sin(pi*u)*(1-v)*.8, .16+.58*v), 14, 14, .008); sheet(mat(c, .7, sheen=.3), lambda u, v: (.05+.3*u*(1-v), .09*sin(pi*u)*(1-v)*.8, .16+.48*v), 14, 14, .008); flag(c, (.02, 0, .72), .12, .12, 160)

def merged(fn):
    """部品をひとつのメッシュに溶接して、写しをたくさん置けるようにする"""
    import bmesh
    before = set(D.objects); fn(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); ms = []; new = [o for o in D.objects if o not in before]
    for o in new:
        if o.type == 'EMPTY': continue
        me = D.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); base = len(ms); ms += list(me.materials); [setattr(p, 'material_index', p.material_index+base) for p in me.polygons]; bm.from_mesh(me)
    me = D.meshes.new('mg'); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in ms]; [D.objects.remove(o) for o in new]; [setattr(p, 'use_smooth', True) for p in me.polygons]; return me
def place(me, x, y, z, s=1, r=0, tilt=0): o = link(D.objects.new('p', me)); o.location = (x, y, z); o.scale = (s, s, s); o.rotation_euler = (rad(tilt), 0, rad(r)); return o

def plants(level):
    q = random.Random(11); tr = WOOD('#9a5a30', '#6a381a')
    def pine(c, d):
        def f():
            tube(tr, [(0, 0, -.03), (0, 0, .1)], .02); m = mat(c, .75, vary=d, vscale=8, bump=.6, bscale=16)
            for k in range(4): r = .15-.03*k; lathe(m, [(.001, .0), (r*.8, -.01), (r, -.02), (r*.55, .07), (.001, .15)], (0, 0, .08+.075*k), sub=1, seg=26, f=lambda R, z, a, k=k: R*(1+.1*sin(a*9+k*2)))
        return f
    def puff(c, d):
        def f(): tube(tr, [(0, 0, -.03), (.01, 0, .14)], .02); blob(mat(c, .75, vary=d, vscale=9, bump=.9, bscale=18, sss=.15, sssr=(.5, 1, .3)), [(0, 0, .22, .11), (.08, .02, .19, .075), (-.08, .0, .2, .08), (.02, -.07, .2, .075), (0, .03, .3, .075)], .016, sm=2, disp=(.05, .06))
        return f
    def palm():
        L = [(0, 0, -.05), (.02, 0, .15), (.07, 0, .32), (.14, 0, .46)]; tube(tr, L, [.028, .022, .019, .018]); gr = mat('#3fae4a', .5, vary='#86d44a', vscale=5)
        for k in range(9): a = 2*pi*k/9; sheet(gr, lambda u, v, a=a, k=k: (.14+cos(a)*.3*u-sin(a)*(v-.5)*.11*sin(pi*min(1, u*.9+.08)), sin(a)*.3*u+cos(a)*(v-.5)*.11*sin(pi*min(1, u*.9+.08)), .46+.12*u-.3*u*u-.05*abs(v-.5)*2+.012*sin(u*40)*abs(v-.5)), 18, 4, .006, 0)
        [sphere(mat('#8a4a20', .5), .025, (.14+.03*cos(a), .03*sin(a), .43), seg=12) for a in (0, 2, 4)]
    def rockf(): ico(mat('#c8a890', .85, vary='#a88898', vscale=4, bump=.8), .1, (0, 0, .02), (1.2, 1, .75), n=3, disp=(.09, .09))
    def bush(c):
        def f(): blob(mat('#4cb040', .75, vary='#86d04a', vscale=12, bump=.8, bscale=20), [(0, 0, .03, .07), (.06, .01, .02, .05), (-.06, 0, .02, .05)], .014, sm=2, disp=(.03, .04)); [sphere(mat(c, .5), .014, (.08*cos(k*2.4)*(.4+.1*(k % 5)), .08*sin(k*2.4)*(.4+.1*(k % 5))-.01, .085-.01*(k % 4)), seg=8) for k in range(12)]
        return f
    M = [merged(f) for f in (pine('#1f9a5a', '#157a50'), pine('#2fb060', '#1f8f58'), puff('#58b83c', '#92d84a'), puff('#ff9ec4', '#ffc4dc'), puff('#ffb83c', '#ffd86a'))]; PM = merged(palm); RK = merged(rockf); BU = [merged(bush(c)) for c in ('#ff6a9c', '#ffd23c', '#ffffff', '#a070ff')]
    n = 5200; X = np.array([q.uniform(-5, 5) for _ in range(n)]); Y = np.array([q.uniform(-4, 3) for _ in range(n)]); h, d, mt = H(X, Y, True); fo = fbm(X*.7, Y*.7, 3, 91); rd = np.full(n, 9.)
    for a, b in LINKS:
        for p in road(a, b): rd = np.minimum(rd, np.hypot(X-p[0], Y-p[1]))
    for sx, sy in SPOT.values(): rd = np.minimum(rd, np.where(Y > sy, np.hypot(X-sx, Y-sy)-.92, np.hypot(X-sx, (Y-sy)*.75)-.9))
    put = []; nt = 0
    for i in range(n):
        x, y, z = X[i], Y[i], h[i]
        if rd[i] < .13 or z < level+.05: continue
        if d[i] > .62 and mt[i] < .95 and z > .62:
            dense = fo[i] > .5 or mt[i] > .06; gap = .17 if dense else .5
            if any((x-a)**2+(y-b)**2 < gap*gap for a, b in put): continue
            put.append((x, y)); k = q.choice((0, 0, 1)) if mt[i] > .12 or fo[i] > .58 else q.choice((2, 2, 2, 1, 3, 4)); place(M[k], x, y, z, q.uniform(.75, 1.25)*(.9 if mt[i] > .3 else 1), q.uniform(0, 360), q.uniform(-4, 4)); nt += 1
        elif .12 < d[i] < .55 and q.random() < .1:
            if any((x-a)**2+(y-b)**2 < .12 for a, b in put): continue
            put.append((x, y)); place(PM if q.random() < .72 else RK, x, y, z, q.uniform(.8, 1.25), q.uniform(0, 360))
    for ix, iy, r, t in ISLETS:
        z = Hz(ix, iy)
        if z > level+.08: place(PM, ix, iy, z, 1.1, 40); place(RK, ix+.2, iy-.12, Hz(ix+.2, iy-.12), 1.2, 20)
    for _ in range(420):
        x, y = q.uniform(-4.6, 4.6), q.uniform(-3.5, 2.6); z, dd, m_ = [float(a[0]) for a in H(np.array([x]), np.array([y]), True)]
        if dd > .6 and m_ < .15 and all(math.hypot(x-a, y-b) > .8 for a, b in SPOT.values()): place(q.choice(BU), x, y, z, q.uniform(.6, 1.1), q.uniform(0, 360))
    pts = []
    N = 26000; X = np.array([q.uniform(-4.9, 4.9) for _ in range(N)]); Y = np.array([q.uniform(-3.7, 2.9) for _ in range(N)]); h, d, mt = H(X, Y, True); pts = [(X[i], Y[i], h[i]) for i in range(N) if d[i] > .6 and mt[i] < .25 and h[i] > .66 and all((X[i]-a)**2+(Y[i]-b)**2 > .42 for a, b in SPOT.values())]
    grass(mat('#6cc83c', .7, vary='#b4e050', vscale=2), pts, .05, 3, 5, .006)

SKY = {   # 上・中・下・照らす色・強さ・太陽(向き,強さ,色)・海の色・灯り
 'day': dict(sky=('#2f8ff0', '#9fdcff', '#e8f8ff'), light=('#cfe6ff', .75), sun=((38, 14, 30), 4.6, '#fff0d2'), sea=('#0b5cc4', '#0f9ade', '#62ecdc'), lit=.5),
 'dusk': dict(sky=('#5a5ad0', '#ff9a7a', '#ffd88a'), light=('#b8a8f0', .62), sun=((58, 8, 62), 4.4, '#ffb060'), sea=('#3a48b8', '#6a78dc', '#ffb8a0'), lit=2.4),
 'night': dict(sky=('#0a1250', '#24409c', '#5a86d8'), light=('#3a5cc8', .5), sun=((52, -10, -40), 1.1, '#9cc0ff'), sea=('#0a1c68', '#163c98', '#3a86c8'), lit=5.),
 'escape': dict(sky=('#3f9cf4', '#ffe0a8', '#fff6d0'), light=('#e4ecff', .8), sun=((56, 0, -48), 5.2, '#ffd890'), sea=('#1070d0', '#30b4e4', '#a0fce8'), lit=.8),
 'timeout': dict(sky=('#28508c', '#7fb4d8', '#cfe8f0'), light=('#a8c8e8', .7), sun=((40, 10, 20), 1.8, '#dff0ff'), sea=('#0c4478', '#1a6ca4', '#4cb0c0'), lit=1.6),
 'dead': dict(sky=('#2a1050', '#a8366c', '#ff8a5a'), light=('#7850a8', .5), sun=((66, 0, 70), 2.8, '#ff7a5a'), sea=('#2a1460', '#5a2c88', '#c05a88'), lit=3.),
 'rival': dict(sky=('#4a3cb0', '#ff8ac0', '#ffd8c0'), light=('#c8b0f0', .65), sun=((56, 6, -56), 3.6, '#ffb8a0'), sea=('#3440a8', '#6a6cd4', '#ffb0d0'), lit=2.)}
def scene(w, h, sky, level, samples=160, only=None):
    reset(w, h, samples); k = SKY[sky]; LIT[0] = k['lit']; world_grad(*k['sky'], 1, k['light'][0], k['light'][1], stops=(.0, .1, .6), refl=(k['sky'][0], k['sky'][1], '#fff6e0' if sky == 'day' else k['sky'][2])); r, p, c = k['sun']; sun(r, p, c, 1.2)
    terrain(); sea(level, 1, k['sea'], 1 if sky != 'night' else .7)
    for n, fn in (('market', market), ('ruins', ruins), ('arena', arena), ('casino', casino), ('spellshop', spellshop), ('inn', inn)):
        if only and n != only and SPOT[n][1] < SPOT[only][1]+.3: continue
        with grab((*SPOT[n], TOP-.01), (0, 0, 0), 1.06): fn()
        if LIT[0] > 2: point((SPOT[n][0], SPOT[n][1]-.75, TOP+.4), 6*LIT[0], '#ffb060', .15)
    plants(level); boat((1.05, -4.25, level-.02), 24, 1.15); boat((-4.6, -4.4, level-.02), 160, 1.3, '#1f9ae0'); boat((6.6, -1.2, level-.02), 60, 1.2, '#ffb01c'); boat((-6.9, 2.2, level-.02), -20, 1., '#17b48a')
def cam_look(at, dir_, dist, lens, shift=(0, 0), f=None, focus=None):
    d = Vector(dir_).normalized()*dist; return camera(Vector(at)+d, at, lens, f, focus, shift)
def anchors(name, cam):
    from bpy_extras.object_utils import world_to_camera_view as W
    bpy.context.view_layer.update(); s = bpy.context.scene; o = {}
    for n, (x, y) in SPOT.items(): p = W(s, cam, Vector((x, y-.95, TOP))); t = W(s, cam, Vector((x, y, TOP+.5))); o[n] = [round(p.x, 5), round(1-p.y, 5), round(t.x, 5), round(1-t.y, 5)]
    e = [W(s, cam, Vector((sx, 0, .5))).x for sx in (-5, 5)]; o['_w'] = round(e[1]-e[0], 5); json.dump(o, open(f'{OUT}/{name}.json', 'w'))

LEVEL = lambda day: .1+.5*min(day, 12)/12
def v_map(day, sky):
    scene(3840, 3840, sky, LEVEL(day), 110); c = cam_look((0, -.1, .4), (0, -.92, 1.05), 40, 77); anchors('map', c)
    for i, (x, y, z, s) in enumerate(((-7.8, 5.6, 2.2, 1.3), (7.9, 6.2, 2.4, 1.5), (-8.6, -4.9, 2.2, 1.2), (8.4, -5.8, 2.2, 1.4), (1.8, 8.3, 2.4, 1.4), (-3.3, 9.6, 2.2, 1.5), (-9.0, .9, 2.6, .8), (3.9, -8.6, 2.2, 1.2), (-4.6, -8.9, 2.0, 1.3))): cloud((x, y, z), s, i+3, res=.06)
def sky_clouds(seed=1, y=26, n=13, spread=30, z=(1.5, 8), s=(2.2, 4.6)):
    q = random.Random(seed)
    for i in range(n): cloud((-spread+2*spread*(i+.5)/n+q.uniform(-1.5, 1.5), y+q.uniform(-5, 14), q.uniform(*z)), q.uniform(*s), seed*20+i, res=.05)
def gulls(P):
    m = mat('#ffffff', .7)
    for x, y, z, s, a in P:
        with grab((x, y, z), (0, 12, a), s): blob(m, [(0, 0, 0, .1, .03, .03), (.09, 0, .02, .035)], .01, sm=2); [sheet(m, lambda u, v, sd=sd: (-.03+(v-.5)*.09*(1-u*.7)-.06*u, sd*.32*u, .09*sin(u*pi*.8)), 10, 4, .008) for sd in (-1, 1)]
def v_wide(name, sky, day, w=3200, h=2000, at=(0, 0, 1.6), dir_=(-.12, -1, .22), dist=17, lens=42, shift=(0, 0), seed=1, cz=(1.5, 8)):
    scene(w, h, sky, LEVEL(day) if day < 13 else 1.04, 140); cam_look(at, dir_, dist, lens, shift, 9, (0, -1.5, .8)); sky_clouds(seed, z=cz); gulls([(-2.6, -3, 3.4, 1.1, 20), (-1.7, -2.6, 3.9, .9, -30), (3.4, -2, 3.0, 1.0, 150)])
def v_spot(n):
    x, y = SPOT[n]; scene(1600, 1200, 'day', .1, 150, n); a = dict(market=(0, .34), ruins=(-.2, .42), arena=(.05, .3), casino=(.12, .72), spellshop=(-.1, .85), inn=(.1, .42))[n]; k = dict(casino=6.2, spellshop=6.6).get(n, 5.0)
    cam_look((x+a[0]*.3, y, TOP+a[1]), dict(inn=(-.35, -1, .42)).get(n, (.42, -1, .42 if n != 'arena' else .62)), k, 74, f=5.6, focus=(x, y-.4, TOP+.3)); sky_clouds(4, 22, 9, 22, (2, 6), (1.8, 3.2))

VIEWS = {f'map{d}_{s}': (lambda d=d, s=s: v_map(d, s)) for d in (0, 3, 6, 9, 12) for s in ('day', 'dusk')}
VIEWS.update({f'spot_{n}': (lambda n=n: v_spot(n)) for n in SPOT})
VIEWS.update(title=lambda: v_wide('title', 'day', 1, shift=(-.12, .1), lens=40), title_p=lambda: v_wide('title', 'day', 1, 1500, 2600, dist=21, lens=40, shift=(0, .02), cz=(2, 14)), night=lambda: v_wide('night', 'night', 5, seed=2, shift=(0, .08)),
    escape=lambda: v_wide('escape', 'escape', 8, dir_=(.3, -1, .26), seed=3, shift=(0, .08)), timeout=lambda: v_wide('timeout', 'timeout', 13.4, dir_=(.1, -1, .34), seed=4, shift=(0, .08)), dead=lambda: v_wide('dead', 'dead', 9, dir_=(-.3, -1, .24), seed=5, shift=(0, .08)), rival=lambda: v_wide('rival', 'rival', 9, dir_=(.2, -1, .28), seed=6, shift=(0, .08)))
if __name__ == '__main__':
    for n in sys.argv[sys.argv.index('--')+1:]: VIEWS[n](); render(n)
