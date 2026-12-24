"""人物8人の胸像。大きな塊で髪と服を彫った人形として作り、背景を抜いて描く"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *

SK = {}
def skin(c='#ffc9a4', k='s1', blush='#ff6f5a', amt=.5):
    """頬・鼻先に血の色が差す肌"""
    m = mat(c, .36, sss=.45, sssr=(1, .36, .2), sscale=.07, coat=.1, bump=.04, bscale=60, key='skin'+k)
    if 'bl' in m: return m
    m['bl'] = 1; t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; g = t.nodes.new('ShaderNodeNewGeometry'); last = None
    for p, r, a in (((.53, -.72, -.3), .4, amt), ((-.53, -.72, -.3), .4, amt), ((0, -1.0, -.2), .2, amt*.7), ((1.0, 0, -.1), .3, .5), ((-1.0, 0, -.1), .3, .5)):
        d = t.nodes.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; L.new(g.outputs['Position'], d.inputs[0]); d.inputs[1].default_value = p
        mr = t.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHERSTEP'; mr.inputs[1].default_value = 0; mr.inputs[2].default_value = r; mr.inputs[3].default_value = a; mr.inputs[4].default_value = 0; L.new(d.outputs['Value'], mr.inputs[0])
        mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mr.outputs[0], mx.inputs[0]); mx.inputs[7].default_value = hexc(blush)
        if last: L.new(last, mx.inputs[6])
        else: mx.inputs[6].default_value = hexc(c)
        last = mx.outputs[2]
    L.new(last, b.inputs['Base Color']); return m
def hairm(c, d, k): return mat(c, .36, vary=d, vscale=1.6, bump=.25, bscale=7, coat=.3, key='hair'+k)
def cloth(c, d=None, k=''): return mat(c, .8, vary=d or c, vscale=2, sheen=.8, bump=.35, bscale=70, bdetail=2, key='cloth'+c+k)

def head(m, chin=.0, wide=1.0, ears=True, nose=1.0):
    """頭：額は丸く、頬はふっくら、顎はすぼまる。中心は原点、正面は -Y"""
    b = [(0, .02, .16, .98*wide, .93, .9), (-.3, -.2, -.3, .52*wide, .56, .48), (.3, -.2, -.3, .52*wide, .56, .48), (0, -.24, -.62-chin, .36*wide, .4, .3), (0, .1, -.3, .7*wide, .66, .6)]
    o = blob(m, b, .032, sm=14)
    blob(m, [(0, -.93, -.2, .085*nose), (0, -.88, -.1, .06*nose), (0, -.83, .02, .045)], .018, sm=4)
    if ears:
        for s in (-1, 1): blob(m, [(.95*s*wide, .02, -.1, .09, .15, .2), (.92*s*wide, .02, -.25, .08, .11, .12)], .022, sm=4); sphere(mat('#e88a6a', .5, sss=.4), .08, (1.02*s*wide, -.06, -.12), (.4, .8, 1.2), seg=20)
    cyl(m, .3, .7, (0, .1, -1.05), bevel=.02); return o
def face(iris, look=(0, 0), lid=34, low=44, lidc=None, r=.235, x=.38, z=.0, only=None, liner='#1c1218'):
    """lid=上まぶたの開き(度), low=下まぶたの開き(度)"""
    for s in (-1, 1):
        if only and s != only: continue
        eye((x*s, -.7, z), r, iris, look, (0, 0, 9*s), lid=-lid, lidm=lidc or skin(), low=-low)
        la = mat(liner, .4, key='lash'+liner); e = rad(lid); R = r*1.17; P = [(x*s+R*cos(q), -.7-R*sin(q)*cos(e)-.01, z+R*sin(q)*sin(e)+.004) for q in [pi*(.05+.9*k/14) for k in range(15)]]
        if s > 0: P = P[::-1]
        tube(la, P, [.010+.022*sin(pi*(k+1)/18) for k in range(15)]); a = P[-1]; tube(la, [a, (a[0]+.05*s, a[1]+.02, a[2]+.035)], .02, .004)
def brow(m, dz=0, tilt=0, w=.05, x=.38, z=.4, L=.24, arc=.06):
    for s in (-1, 1):
        P = []
        for k in range(7): t = k/6*2-1; X = x+L*t; P.append((X*s, -.93+.42*(X**2)*.95-.02, z+dz+arc*(1-t*t)+tilt*t))
        tube(m, P, [w*(.35+.65*sin(pi*(k+.6)/7.2)) for k in range(7)])
def base_night(z, lens):
    reset(1000, 1200, 160, alpha=True); world_grad('#101a50', '#1c2c78', '#2a3a90', 1, '#2a3c90', .3, refl=('#24357c', '#5a78d8', '#24306a'))
    area((-2.5, -4.5, -2.2), (0, 0, -.2), 150, 1.8, '#ff9a50'); area((4, 2.5, 2.5), (0, 0, 0), 900, 1.4, '#ff5a78'); area((-4, 2.5, 2), (0, 0, 0), 900, 1.4, '#5a9cff'); area((0, -6, 4), (0, 0, 0), 60, 3, '#8aa8ff')
    camera((0, -11, .15), (0, 0, z), lens)
def mouth(kind, z=-.5, w=.2, c='#8a2230', open_=.1, y=-.62):
    cv = .13 if kind == 'grin' else .05
    if kind == 'line' or kind == 'smile':
        k_ = .07 if kind == 'smile' else .0; tube(mat(c, .4), [(w*t, y-.075+.2*(w*t)**2*3, z+k_*(t*t)*1.2-k_*.4) for t in [-1+2*k/8 for k in range(9)]], [.006+.017*sin(pi*(k+.5)/9) for k in range(9)])
    else:   # 開いた口：暗い内側・歯・舌
        n = 24; up = [(w*t, z+cv*t*t) for t in [-1+2*k/n for k in range(n+1)]]; lo = [(w*t, z+cv*t*t-open_*2*(1-t*t)**.6) for t in [1-2*k/n for k in range(n+1)]]
        f = lambda x: y-.03+.9*x*x; Y = lambda P, d: [(x, f(x)+d, zz) for x, zz in P]
        inner = Y(up+lo[1:-1], -.045); cx = (0, f(0)-.03, z-open_*.7); N = len(inner); obj(mesh(inner+[cx], [(i, (i+1) % N, N) for i in range(N)]), mat('#5a0f1e', .5, key='mi'), solid=.02)
        tube(mat('#c8584c', .4, sss=.3), inner, .019, cyc=True); iv = mat('#fffaf0', .18, coat=.6, sss=.2, key='tooth')
        if kind == 'grin':
            m_ = 10
            for row in (0, 1):
                for k in range(m_): t = -.86+1.72*(k+.5)/m_; h = open_*(1-t*t)**.6*.98; X = w*t; zc = z+cv*t*t-(h*.5 if row == 0 else h*1.45); box(iv, (w*1.72/m_*.96, .05, h*.95), (X, f(X)-.07, zc), (0, 0, math.degrees(math.atan(1.8*X))), bevel=.012)
        else:
            for k in range(6): t = -.6+1.2*(k+.5)/6; X = w*t; box(iv, (w*.2, .05, .075), (X, f(X)-.045, z+cv*t*t-.045), (0, 0, math.degrees(math.atan(1.8*X))), bevel=.014)
            sphere(mat('#ff7a86', .3, sss=.4, coat=.4), .12, (0, f(0)-.03, z-open_*1.45), (1.1, .5, .6), seg=24)
def cheeks(c='#ff7a6a', a=.0):
    pass
def lock(m, pts, r, flat=.5, tip=.0, grooves=5, cen=(0, .1, 0), root=.35, n=7, twist=0):
    """ひと房の髪。平たい断面に筋を彫り、先を尖らせる"""
    P = smoothp(pts, n); N = len(P); v = []; f = []; M = 28; C_ = Vector(cen)
    for i, p in enumerate(P):
        T = (P[min(i+1, N-1)]-P[max(i-1, 0)]).normalized(); nn = p-C_; nn = (nn-T*nn.dot(T)).normalized(); B = T.cross(nn); t = i/(N-1)
        w = r*((root+(1-root)*sin(min(1, t/.42)*pi/2)) if t < .42 else (tip+(1-tip)*(1-((t-.42)/.58)**1.9))); w = max(w, .002)
        for k in range(M): a = 2*pi*k/M+twist*t; g_ = 1-.09*(1-cos(a*grooves*2))/2*(1 if sin(a) > -.2 else 0); v.append(p+B*cos(a)*w*g_+nn*sin(a)*w*flat*g_)
    for i in range(N-1):
        for k in range(M): f.append((i*M+k, i*M+(k+1) % M, (i+1)*M+(k+1) % M, (i+1)*M+k))
    f += [tuple(range(M))[::-1], tuple(range((N-1)*M, N*M))]; return obj(mesh(v, f), m, sub=1)
def scalp(m, z0=-.05, d=.07, back=-.7, front=.34):
    """髪の土台。額の生え際だけ残して頭を包む"""
    o = sphere(m, 1, (0, .1, .16), (1.03, .97, .97), seg=96); me = o.data; import bmesh; bm = bmesh.new(); bm.from_mesh(me)
    dl = [v for v in bm.verts if (v.co.z < front+(-v.co.y-.55)*.35 and v.co.y < -.22) or v.co.z < back]; bmesh.ops.delete(bm, geom=dl, context='VERTS'); bm.to_mesh(me); bm.free(); o.modifiers.new('s', 'SOLIDIFY').thickness = .06; return o
def torso(m, w=.86, z=-2.3):
    return blob(m, [(0, .12, z+.5, .82*w, .56, .8), (-.62*w, .12, z+.62, .42, .42, .42), (.62*w, .12, z+.62, .42, .42, .42), (0, .12, z-.3, .95*w, .62, .8), (0, .12, z+1.06, .4, .38, .22), (-.88*w, .08, z+.0, .32, .36, .75), (.88*w, .08, z+.0, .32, .36, .75)], .04, sm=8)
def lapels(m, y=-.52, z=-1.42, sc=1.0):
    for s in (-1, 1): plate(m, [(x*s*sc, q*sc) for x, q in ((0.02, -.02), (.5, .3), (.66, -.05), (.4, -.2), (.1, -.95))], .09, (0, y, z), (76, 0, 0), bevel=.035)
NIGHT = [False]
def base(z=-.2, lens=84):
    if NIGHT[0]: return base_night(z, lens)
    s = reset(1000, 1200, 160, alpha=True); world_grad('#8ab8f0', '#d8ecff', '#fff0d8', 1, '#dce8ff', .62, refl=('#dfe8ff', '#ffffff', '#ffe6c0'))
    sun((52, 6, 34), 3.6, '#fff0d4', 6); area((-3.5, -5, 3), (0, 0, -.3), 260, 2.5, '#fff6ea'); area((4, 3.5, 2.5), (0, 0, 0), 520, 1.6, '#ffd9a0'); area((-4, 3.5, 1.5), (0, 0, 0), 420, 1.6, '#8fd0ff')
    camera((0, -11, .15), (0, 0, z), lens)

def crown(h, n, pts, r, rnd=0, seed=1, a0=0, a1=2*pi, **k):
    """頭のてっぺんから放射状に房を並べる"""
    q = random.Random(seed)
    for i in range(n):
        a = a0+(a1-a0)*i/max(1, n-1 if a1-a0 < 6.2 else n)+q.uniform(-rnd, rnd)*.2; ca, sa = cos(a), sin(a); u = 1+q.uniform(-rnd, rnd)*.25
        lock(h, [(R*ca*1.04+.0, .1+R*sa*.98, z*1.0*(u if j else 1)) for j, (R, z) in enumerate(pts)], r*(1+q.uniform(-rnd, rnd)*.3), **k)

def bomber():
    base(.12, 72); sk = skin('#ffc6a0', 'bo'); h = hairm('#f23a18', '#d42410', 'bo'); g = GOLD(); head(sk, .04); face('#ff7a1a', (0, 0), 14, 30, sk); brow(h, -.06, .15, .062, arc=.0, L=.27); mouth('grin', -.44, .4, open_=.14); scalp(h, front=.36); q = random.Random(5)
    for row, (n, y0, L_, r) in enumerate(((13, .55, .75, .34), (12, .2, .85, .33), (9, -.15, .75, .28))):   # 逆立つ炎の髪を三列
        for k in range(n):
            a = pi*(-.1+1.2*k/(n-1))+q.uniform(-.05, .05); x, z = cos(a), sin(a); l = L_*(.8+.45*q.random()); b = .25*q.uniform(-1, 1)
            lock(h, [(.55*x, y0*.8, .15+.6*z), (1.0*x, y0, .18+1.0*z), ((1.0+l*.55)*x+b*.2*z, y0+.02, .3+(1.0+l*.5)*z), ((1.0+l)*x*.96+b*.5*z, y0-.05, .55+(1.0+l)*z)], r, .55)
    for x, dx, l in ((-.72, -.12, .42), (-.44, -.18, .3), (-.14, .1, .36), (.18, -.1, .26), (.48, .18, .34), (.74, .1, .44)): lock(h, [(x*.5, -.1, 1.16), (x*.95, -.68, .98), (x+dx*.5, -.97, .7), (x+dx, -.98, l)], .23, .5)
    for s in (-1, 1): lock(h, [(.8*s, -.1, .75), (1.0*s, -.24, .3), (.97*s, -.36, -.2), (.9*s, -.5, -.42)], .19)
    torso(cloth('#4c2a96', '#3c1f80')); lapels(cloth('#ffb21c', '#f59c0c')); cord = mat('#f6e0b0', .7, bump=.5, bscale=40)
    rope(cord, [(-.98, -.1, -.25), (-1.08, -.25, -.7), (-1.0, -.42, -1.1), (-1.06, -.55, -1.42)], .055); tassel(mat('#ff6a1c', .5, emit=.5), g, (-1.06, -.55, -1.46), .34, .08, 50)
    for s in (-1, 1): sphere(g, .075, (.3*s, -.62, -2.25))
    render('bomber')

def collector():
    base(-.28); sk = skin('#ffdac4', 'co', '#ff7f86', .55); h = hairm('#2a41c0', '#1c2c92', 'co'); g = GOLD(); head(sk, .0, .95, nose=.75); lash = mat('#1a1838', .4)
    for s in (-1, 1):
        f = lambda X: -.955+.42*X*X
        tube(lash, [(.38*s+.23*t, f(.38*s+.23*t), -.02-.1*(1-t*t)) for t in [-1+2*k/12 for k in range(13)]], [.008+.022*sin(pi*(k+.5)/13) for k in range(13)])
        for k in range(5): t = -.75+.4*k; X = .38*s+.23*t; dx = .05*t+.03*s; z = -.02-.1*(1-t*t); tube(lash, [(X, f(X), z), (X+dx*.6, f(X)-.05, z-.05), (X+dx, f(X)-.09, z-.06)], .012, .003, res=3)
    brow(h, -.04, .02, .026, arc=.07); mouth('smile', -.47, .15, '#d8485c'); scalp(h, front=.3)
    for k in range(9): x = -.8+1.6*k/8; lock(h, [(x*.12, .1, 1.17), (x*.7, -.55, 1.06), (x*1.0, -.95+.4*x*x, .68), (x*1.02, -1.04+.5*x*x, .27+.05*abs(x))], .17, .4, tip=.55, grooves=4)
    crown(h, 22, [(.05, 1.16), (.75, .98), (1.08, .35), (1.1, -.6), (1.12, -1.6), (1.02, -2.9)], .25, .15, 3, -.32, pi+.32, flat=.4, tip=.3)
    for s in (-1, 1): lock(h, [(.62*s, -.35, 1.0), (.95*s, -.55, .5), (.93*s, -.68, -.2), (.78*s, -.72, -.92)], .17, .45, tip=.12)
    torso(cloth('#2f86dc', '#2474c8'), .8); wh = cloth('#fffaf4'); sheet(wh, lambda u, v: ((.38+.5*v)*cos(2*pi*u)*1.1, .1+(.34+.36*v)*sin(2*pi*u), -1.22-.38*v**1.3+.04*sin(u*2*pi*14)*v), 200, 12, .04); red = mat('#ff4f8c', .4, sheen=.6, coat=.15, bump=.1, bscale=20, key='rib')
    def bow(loc, sc, rot):
        with grab(loc, rot, sc):
            for s in (-1, 1): blob(red, [(s*(.12+.09*k), -.02*k, 0, .1, .1+.012*k, .09+.036*k) for k in range(6)], .025, sm=5); tube(red, [(0, -.02, 0), (.16*s, -.06, -.28), (.34*s, -.04, -.62)], [.07, .1, .12]); 
            sphere(red, .13, (0, -.1, 0), (1, .8, 1.15))
    bow((.7, -.62, .98), .8, (0, 24, 30)); bow((0, -.62, -1.5), .62, (-10, 0, 0)); sphere(g, .07, (0, -.74, -1.5)); render('collector')

def you():
    base(-.05, 80); sk = skin('#ffc79e', 'yo'); h = hairm('#a4542a', '#7c3a1a', 'yo'); g = GOLD(); head(sk); face('#1f9e5c', (4, 0), 46, 52, sk); brow(h, .06, .02, .045, arc=.08); mouth('open', -.46, .22, open_=.1); scalp(h, front=.32); q = random.Random(8)
    crown(h, 17, [(.05, 1.14), (.72, 1.08), (1.12, .6), (1.22, .1), (1.3, -.3)], .33, .8, 6, -.2, pi+.2, flat=.5)
    crown(h, 11, [(.1, 1.2), (.7, 1.3), (1.12, 1.05), (1.36, .75)], .3, .9, 9, 0, 2*pi, flat=.5)
    for x, dx, l in ((-.8, -.1, .2), (-.52, -.2, .28), (-.2, -.2, .42), (.1, -.2, .34), (.42, .1, .44), (.7, .22, .3), (.84, .1, .14)): lock(h, [(x*.3, .0, 1.2), (x*.9, -.62, 1.06), (x+dx*.4, -.96+.25*x*x, .74), (x+dx, -1.0+.3*x*x, l)], .23, .45)
    lea = mat('#8a4a24', .5, bump=.5, bscale=26, coat=.15); band = [(1.09*cos(a), .08+1.1*sin(a), .84-.1*sin(a)) for a in [pi*2*k/40 for k in range(40)]]; tube(lea, band, .055, cyc=True)   # 額の飛行眼鏡
    for s in (-1, 1):
        with grab((.35*s, -1.15, .94), (98, 0, 14*s)): lathe(g, [(.2, -.1), (.29, -.08), (.3, .06), (.27, .09), (.23, .08)], sub=2, seg=64); sphere(mat('#3fb8e8', .02, coat=1, film=420, metal=.4), .235, (0, 0, .03), (1, 1, .28)); torus(lea, .27, .04, (0, 0, -.1))
    box(g, (.16, .06, .06), (0, -1.14, .92), bevel=.02)
    torso(cloth('#1f6fd8', '#185cbc')); sc = cloth('#ffc81e', '#f5b408', 'sc'); rope(sc, [(.62*cos(a), .08+.55*sin(a), -1.2-.12*sin(a)*-1) for a in [2*pi*k/16 for k in range(17)]], .26, twist=4, strands=2); rope(sc, [(.3, -.58, -1.25), (.46, -.74, -1.6), (.42, -.78, -2.1), (.5, -.74, -2.5)], .19, twist=3, strands=2); sphere(sc, .2, (.28, -.6, -1.26), (1.1, .8, 1)); render('you')

def reseller():
    base(.1, 78); sk = skin('#ffcf9c', 're'); h = hairm('#e8b23a', '#c98e1c', 're'); g = GOLD(); head(sk, .1); mouth('grin', -.47, .38, open_=.12); sphere(g, .05, (.18, -1.06, -.545), (1, .5, 1.3), seg=20); brow(h, .2, .06, .045, arc=.08); blk = mat('#0c1230', .04, coat=1, key='shade')
    for s in (-1, 1):   # 丸い色眼鏡
        with grab((.4*s, -.98, .0), (90, 0, 12*s)): torus(g, .31, .032); sphere(blk, .3, (0, 0, 0), (1, 1, .22)); 
        tube(g, [(.7*s, -.9, .06), (.92*s, -.5, .08), (1.02*s, 0, .04)], .025)
        for k in range(5): lock(h, [(.8*s, -.35+.17*k, .7), (1.02*s, -.32+.18*k, .25), (1.06*s, -.32+.2*k, -.25-.05*k)], .16, .5)
    tube(g, [(-.12, -1.03, .04), (0, -1.06, .09), (.12, -1.03, .04)], .026)
    straw = mat('#f6d68a', .7, vary='#e8bd62', vscale=5, bump=.9, bscale=26, stretch=(1, 1, 6), key='straw')
    with grab((0, .1, .5), (-7, 5, 0)):
        wob = lambda r, z, a: r*(1+(.035*sin(a*2+.4) if r > 1.2 else 0)); H = lathe(straw, [(1.02, .02), (1.35, .0), (1.72, .03), (1.86, .09), (1.72, .1), (1.35, .07), (1.06, .1), (1.0, .4), (.96, .78), (.88, .95), (.6, 1.0), (.3, .92), (.001, .88)], sub=2, f=wob, seg=128); red = cloth('#d8222e'); lathe(red, [(1.06, .1), (1.075, .2), (1.045, .36), (1.01, .37)], sub=1, solid=.03)
        for k in range(9): torus(straw, 1.12+.085*k, .012, (0, 0, .085+.004*k)); 
        blob(red, [(.98, -.4, .24, .1), (1.06, -.45, .32, .08), (1.06, -.45, .14, .08)], .02)
    torso(cloth('#1f8f5a', '#177a4a'), .88); wh = cloth('#fffdf6'); 
    for s in (-1, 1): plate(wh, [(x*s, y) for x, y in ((.02, .1), (.36, .2), (.3, -.24))], .06, (0, -.5, -1.34), (74, 0, 0), bevel=.02)
    lapels(cloth('#28a86a', '#1f9a5e'), z=-1.5); plate(cloth('#e02a34'), [(-.1, .1), (.1, .1), (.075, -.02), (.17, -.7), (0, -.95), (-.17, -.7), (-.075, -.02)], .09, (0, -.6, -1.5), (80, 0, 0), bevel=.03); render('reseller')

def allier():
    base(-.08, 82); sk = skin('#ffd6b8', 'al', '#ff7a6a', .6); h = hairm('#7fe0c0', '#4cc4a4', 'al'); g = GOLD(); head(sk, .02, .97); dk = mat('#1f3a3a', .4)
    f = lambda X: -.955+.42*X*X
    for s in (-1, 1): tube(dk, [(.38*s+.22*t, f(.38*s+.22*t), -.06+.15*(1-t*t)) for t in [-1+2*k/12 for k in range(13)]], [.01+.026*sin(pi*(k+.5)/13) for k in range(13)])
    brow(h, .04, .04, .036, arc=.09); mouth('open', -.4, .32, open_=.15); scalp(h, front=.34)
    crown(h, 16, [(.05, 1.16), (.75, 1.1), (1.16, .62), (1.1, .1), (1.22, -.35)], .34, .5, 4, -.15, pi+.15, flat=.55)
    for x, dx, l in ((-.86, -.06, .0), (-.6, -.24, .3), (-.3, -.34, .42), (.02, -.3, .5), (.34, .24, .5), (.64, .3, .32), (.88, .1, .0)): lock(h, [(.2+x*.3, .0, 1.22), (.12+x*.85, -.6, 1.16), (x+dx*.2, -.98+.25*x*x, .84), (x+dx, -1.0+.3*x*x, l)], .27, .5)
    lock(h, [(.1, 0, 1.2), (.0, -.1, 1.5), (.25, -.15, 1.62), (.42, -.12, 1.5)], .13, .6)
    torso(cloth('#fffdf6', '#f4f0e6'), .84); grn = cloth('#1f9a74', '#178460'); wh = cloth('#fffdf6')
    with grab((0, .0, .0)): 
        for s in (-1, 1): blob(grn, [(s*.55, .12, -1.75, .42, .5, .42), (s*.72, .1, -2.4, .42, .56, .8), (s*.4, -.1, -2.4, .24, .48, .9)], .04, sm=6); plate(wh, [(x*s, y) for x, y in ((.03, .06), (.4, .22), (.34, -.3))], .07, (0, -.5, -1.32), (74, 0, 0), bevel=.025)
    rope(g, [(-.34, -.62, -1.62), (0, -.72, -1.78), (.34, -.62, -1.62)], .025); sphere(mat('#18b488', .03, trans=.6, ior=1.6, coat=1), .1, (0, -.72, -1.42)); torus(g, .11, .025, (0, -.72, -1.42), (90, 0, 0)); render('allier')

def tycoon():
    base(.08, 78); sk = skin('#f7bd8c', 'ty', '#f0644a', .5); h = hairm('#231f3c', '#15122a', 'ty'); g = GOLD(); head(sk, -.02, 1.08, nose=1.7); face('#6a3a1a', (0, 0), 10, 40, sk, r=.2); brow(h, .02, .06, .085, arc=.06, L=.27); scalp(h, front=.42)
    crown(h, 20, [(1.05, -.1), (1.12, .4), (.8, .95), (.2, 1.2)], .25, .1, 2, -.55, pi+.55, flat=.4, tip=.4, root=.7); crown(h, 9, [(.98, .5), (.86, .86), (.5, 1.12), (.12, 1.22)], .22, .05, 2, pi+.62, 2*pi-.62, flat=.4, tip=.4, root=.8)
    blob(h, [(0, .1, 1.42, .3, .3, .2), (0, .05, 1.6, .24, .26, .18)], .03); torus(mat('#d8222e', .5, sheen=.5), .25, .07, (0, .1, 1.28)); tube(g, [(-.62, 0, 1.5), (.62, -.05, 1.62)], .035); [sphere(g, .085, (x, y, z)) for x, y, z in ((-.62, 0, 1.5), (.62, -.05, 1.62))]
    for s in (-1, 1): lock(h, [(.0, -1.04, -.36), (.22*s, -1.1, -.4), (.52*s, -1.0, -.46), (.74*s, -.86, -.3), (.82*s, -.82, -.1)], .15, .7, root=.8, cen=(0, 0, -.4))
    lock(h, [(0, -.94, -.72), (0, -.98, -.9), (0, -.9, -1.15)], .12, .7); mouth('line', -.55, .16)
    torso(cloth('#b81f2c', '#a01522'), 1.02); br = mat('#e8ab34', .38, .55, vary='#f7d272', vscale=9, bump=.4, bscale=22, key='brocade')
    for s in (-1, 1): 
        for w_, m_, dy in ((.0, cloth('#fffaf0'), .04), (.12, br, .0), (.36, br, -.02)): sheet(m_, lambda u, v, s=s, w_=w_, dy=dy: (s*(.44+w_-(.5+w_*.4)*u*1.25)+(v-.5)*.24*s, -.18+dy-.62*sin(min(1, u*1.35)*pi/2)-.0, -1.1-1.75*u+(v-.5)*.1), 30, 8, .07)
        blob(br, [(s*.84, .1, -1.7, .4, .44, .4), (s*1.0, .06, -2.4, .42, .5, .8)], .04, sm=6)
        with grab((s*.95, -.42, -1.95), (84, 0, 18*s)): flower('#fffaf0', (0, 0, .0), .24, (0, 0, 0), 5, '#e0202c', 2, 8)
    render('tycoon')

def gambler():
    base(.02, 82); sk = skin('#ffcba4', 'ga'); h = hairm('#7a34c0', '#5a1f9c', 'ga'); g = GOLD(); head(sk, .05, .97); face('#e0289a', (0, 0), 24, 36, sk, only=-1); brow(h, .02, .09, .048, arc=.05); mouth('grin', -.44, .32, open_=.1); q = random.Random(4)
    with grab((.42, -1.0, -.0), (0, 8, 16)):   # 賽の眼帯
        box(mat('#fffdf4', .15, coat=1), (.5, .24, .5), bevel=.07); [sphere(mat('#e0202c', .2, coat=.6), .062, (x, -.12, z), (1, .4, 1), seg=24) for x, z in ((-.13, .13), (0, 0), (.13, -.13))]
    st = mat('#3a1030', .5); tube(st, [(.62, -.94, .14), (.9, -.5, .45), (1.04, 0, .55)], .03); tube(st, [(.22, -1.06, .16), (-.2, -1.02, .42), (-.6, -.82, .56)], .03); scalp(h, front=.42)
    crown(h, 15, [(.5, 1.05), (1.02, .62), (1.12, .0), (1.2, -.5), (1.34, -.85)], .3, .6, 5, -.12, pi+.12, flat=.5)
    ban = mat('#ff3f86', .7, sheen=.6, key='ban'); lathe(ban, [(1.035, .5), (1.09, .6), (1.075, .82), (.98, .94)], (0, .1, 0), (6, 0, 0), sub=2, solid=.05)
    for k in range(22): a = 2*pi*k/22; z = .66+.13*(k % 2); R = 1.135-.03*(k % 2); sphere(mat('#fffaf4', .6), .05, (R*cos(a), .1+R*sin(a)*.99-.07, z-.1*sin(a)*-1*1.0-.0), (.5+.5*abs(sin(a)), .5+.5*abs(cos(a)), 1), seg=14)
    crown(h, 12, [(.05, 1.4), (.55, 1.36), (.95, 1.02)], .34, .4, 6, 0, 2*pi, flat=.5, tip=.3)
    for sg in (0, 1): sheet(ban, lambda u, v, sg=sg: (1.0+.5*u, .1+.1*sin(u*6), .74+(.28-.5*sg)*u+(v-.5)*(.12+.3*u)), 24, 8, .04)
    sphere(ban, .15, (1.08, .02, .72)); lock(h, [(-.7, -.4, .66), (-.98, -.5, .2), (-.92, -.62, -.35), (-.78, -.7, -.6)], .15); lock(h, [(.8, -.3, .6), (1.02, -.38, .1), (.95, -.45, -.45)], .15)
    torso(cloth('#ff4f8f', '#f03a7c'), .84); nv = cloth('#1c2458', '#141a44'); [blob(nv, [(s*.56, .1, -1.72, .3, .5, .42), (s*.6, .06, -2.4, .4, .62, .85)], .04, sm=6) for s in (-1, 1)]; lapels(cloth('#ff7fae', '#ff6a9e'), z=-1.38, sc=.86); [sphere(g, .06, (0, -.6-.02*k, -1.95-.25*k)) for k in range(3)]; torus(g, .1, .022, (-1.06, -.05, -.42), (0, 90, 0)); render('gambler')

def hunter():
    base(-.08, 82); sk = skin('#e6a87a', 'hu', '#d8603c', .4); h = hairm('#eef2f8', '#cfd8e8', 'hu'); g = GOLD(); head(sk, .02, .97); face('#ffae12', (0, 2), 26, 40, sk); brow(h, -.02, .09, .045, arc=.02); scalp(h, front=.36)
    for x, dx, l in ((-.84, .02, -.1), (-.62, -.1, .12), (-.36, -.12, .3), (-.08, -.16, .2), (.2, -.12, .34), (.46, .12, .22), (.7, .1, .1), (.86, .0, -.12)): lock(h, [(x*.4, .0, 1.12), (x*.92, -.6, 1.0), (x+dx*.4, -.96+.25*x*x, .7), (x+dx, -.99+.32*x*x, l)], .2, .48)
    hd = cloth('#1a7f96', '#136a80'); inn = cloth('#0f4c60')
    def H(u, v):   # フード
        a = -.62*pi+1.24*pi*u; t = v; R = 1.2+.1*sin(t*pi); y = -.62+1.95*t; w = (1-max(0, t-.35)**2*1.9); return (R*sin(a)*w, y, .22+R*1.1*cos(a)*w+.12*(1-t)**3*(1 if cos(a) > 0 else 0)-.18*t)
    sheet(hd, H, 70, 40, .09, 1); E = [H(k/40, 0) for k in range(41)]; tube(cloth('#f0b428', '#e0a018'), E, .062)
    blob(hd, [(0, .6, 1.25, .3, .5, .22), (0, 1.1, 1.1, .2, .4, .16)], .04, sm=6)
    torso(hd, .92); sc = cloth('#e02a30', '#c81c24', 'hs')
    for k, (R, z, r) in enumerate(((.86, -.66, .3), (.92, -.98, .32), (.84, -1.28, .28))): rope(sc, [(R*cos(a), .06+R*.94*sin(a), z+.1*sin(a+k)*.6) for a in [2*pi*j/18 for j in range(19)]], r, twist=2.4, strands=2)
    rope(sc, [(-.55, -.78, -1.2), (-.72, -.9, -1.7), (-.66, -.9, -2.5)], .24, twist=2, strands=2); sphere(g, .13, (0.62, -.78, -1.62), (1, .5, 1)); torus(g, .16, .03, (.62, -.78, -1.62), (90, 0, 0)); render('hunter')

if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--')+1:]
    import lib
    for n in A:
        NIGHT[0] = n.endswith('_n'); base_n = n[:-2] if NIGHT[0] else n
        if NIGHT[0]: render = lambda _, n=n: lib.render(n)
        else: render = lib.render
        globals()[base_n]()
