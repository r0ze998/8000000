"""画面の道具：札の枠と裏、題字、呪符の小物、バインダー"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
HERE = os.path.dirname(os.path.abspath(__file__)); GLOOCK = HERE+'/../node_modules/@fontsource/gloock/files/gloock-latin-400-normal.woff'
def rr(w, h, r, n=10, notch=0):
    o = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1): a = rad(a0+90*k/n); o.append((cx+r*cos(a), cy+r*sin(a)))
    return o
def ring(m, w, h, r, t, d, z, bevel=.05): return plate(m, rr(w, h, r), d, (0, 0, z), bevel=bevel, holes=[rr(w-2*t, h-2*t, max(.05, r-t))[::-1]])
def studio(w, h, samples=200, warm=True, catcher=-.02, span=None):
    s = reset(w, h, samples, alpha=True); world_grad('#c8d8f0', '#ffffff', '#ffe8c8', 1, '#eef4ff', .55, refl=('#b8aa9c', '#ffffff', '#7a5a50'), refl_strength=1.05)
    area((-7, 8, 12), (0, 0, 0), 1500, 5, '#fff4e0'); area((9, 3, 7), (0, 0, 0), 420, 3, '#cfe4ff'); area((0, -11, 6), (0, 0, 0), 380, 6, '#ffe0b8', size_y=1)
    if catcher is not None: p = obj(mesh([(-60, -60, catcher), (60, -60, catcher), (60, 60, catcher), (-60, 60, catcher)], [(0, 1, 2, 3)]), mat('#ffffff')); p.is_shadow_catcher = True
RANK = dict(C=('#e08a50', '#16875a', '#2fc486'), B=('#e4eaf2', '#1c50c8', '#4a90ff'), A=('#ffb53c', '#c81c34', '#ff5a5a'), S=('#fff0f8', '#5a22c0', '#c07aff'))
def metal(k): return mat(RANK[k][0], .2, 1, bump=.8, bscale=1.6, bdetail=2, rvary=.08, film=430 if k == 'S' else 0, key='fm'+k)
def enamel(k, i=1): return mat(RANK[k][i], .12, .0, coat=1, sss=.0, vary=None, bump=.05, bscale=2, key=f'en{k}{i}')
def corner(m, g, x, y, s=1):
    """四隅の飾り：巻き蔓と葉と石"""
    sx, sy = (1 if x > 0 else -1), (1 if y > 0 else -1)
    for ax in (0, 1):
        def T(a, b, z): p = (a, b) if ax == 0 else (b, a); return (x-sx*p[0]*s, y-sy*p[1]*s, z)
        tube(m, [T(.1, .12, .3), T(.6, .06, .36), T(1.05, .2, .38), T(1.18, .42, .36), T(1.02, .54, .34), T(.88, .44, .34), T(.95, .34, .33)], [.1, .085, .07, .055, .05, .045, .04])
        for u, v, r_ in ((.62, .22, 25), (1.3, .08, -8)): p = T(u, v, .34); a = math.degrees(math.atan2(-sy*(.25 if ax == 0 else 1), -sx*(1 if ax == 0 else .25))); sphere(m, .2*s, p, (1.15, .42, .32), (0, 0, a), seg=32)
    sphere(g, .26*s, (x-sx*.22*s, y-sy*.22*s, .32), (1, 1, .7), seg=48); torus(m, .27*s, .055*s, (x-sx*.22*s, y-sy*.22*s, .33))
def frame(k, back=False):
    m = metal(k); e = enamel(k); W, Hh = 9.0, 12.6
    ring(m, W-.04, Hh-.04, .62, .50, .34, .12, .07); ring(e, W-.26, Hh-.26, .52, .22, .1, .29, .03)
    ring(m, W-.86, Hh-.86, .34, .07, .3, .2, .03)
    n = 46
    for i in range(n):   # 縁を巡る粒
        for sx in (-1, 1): sphere(m, .042, (sx*(W/2-.24), -Hh/2+.9+(Hh-1.8)*i/(n-1), .35), seg=12)
        if i < 32:
            for sy in (-1, 1): sphere(m, .042, (-W/2+.9+(W-1.8)*i/31, sy*(Hh/2-.24), .35), seg=12)
    g = mat(RANK[k][2], .03, trans=.55, ior=1.7, coat=1, emit=.12, key='gem'+k)
    for x in ((-1, 1)):
        for y in ((-1, 1)): corner(m, g, x*(W/2-.02), y*(Hh/2-.02), .8 if k in 'CB' else .95)
    if back: return
    iv = mat('#fff8e8', .5, coat=.15, vary='#fbeed2', vscale=.8, bump=.12, bscale=14, key='ivory')
    def plaque(w, h, r): o = rr(w, h, r, 8); return o
    plate(m, plaque(7.86, 1.62, .4), .3, (0, -4.88, .22), bevel=.07); plate(iv, plaque(7.56, 1.32, .28), .12, (0, -4.88, .36), bevel=.03); plate(m, rr(7.36, 1.12, .2), .04, (0, -4.88, .43), bevel=.012, holes=[rr(7.29, 1.05, .17)[::-1]])
    for s in (-1, 1): sphere(g, .15, (s*3.93, -4.88, .36), (1, 1, .7), seg=32); torus(m, .17, .045, (s*3.93, -4.88, .36))
    # 番号の円盤
    cyl(m, 1.13, .34, (-3.2, 4.98, .3), bevel=.08, seg=128); cyl(e, .96, .12, (-3.2, 4.98, .44), bevel=.02, seg=128); torus(m, .97, .05, (-3.2, 4.98, .5)); [sphere(m, .045, (-3.2+1.05*cos(a), 4.98+1.05*sin(a), .49), seg=12) for a in [2*pi*i/32 for i in range(32)]]
    # 階級の石
    n = 6; r_ = .98; P = [(3.3+r_*sin(2*pi*i/n)*.92, 5.0+r_*cos(2*pi*i/n)) for i in range(n)]; plate(m, P, .34, (0, 0, .3), bevel=.08)
    q = lambda r, z: [(3.3+r*sin(2*pi*i/n)*.92, 5.0+r*cos(2*pi*i/n), z) for i in range(n)]; v = q(.82, .44)+q(.6, .66); obj(mesh(v, [(i, (i+1) % n, n+(i+1) % n, n+i)[::-1] for i in range(n)]+[tuple(range(n, 2*n))[::-1]]), mat(RANK[k][2], .06, coat=1, key='gemf'+k), smooth=False)
    text(mat('#fffdf4', .25, .0, coat=.6), 'SS' if k == 'S' else k, .92 if k != 'S' else .74, .06, (3.3, 4.98, .68), font=GLOOCK, bevel=.014)
def f_frame(k): studio(900, 1260); camera((0, 0, 40), (0, 0, 0), ortho=12.6); frame(k)
def back():
    studio(900, 1260, catcher=None); camera((0, 0, 40), (0, 0, 0), ortho=12.6); gm = mat('#ffb53c', .22, 1, bump=.8, bscale=1.6, bdetail=2, key='bg'); nv = mat('#123a8c', .3, coat=.6, vary='#0e2f78', vscale=1.5, bump=.25, bscale=20, key='nv'); te = mat('#16a0b4', .15, coat=1, key='te'); cr = mat('#ff6a4c', .15, coat=1, key='cr'); iv = mat('#fff6e0', .3, coat=.6, key='iv2')
    plate(nv, rr(8.9, 12.5, .6), .1, (0, 0, -.05)); RANK['K'] = ('#ffb53c', '#0f86a0', '#3fd8e8'); frame('K', True)
    ring(gm, 7.5, 11.1, .3, .05, .08, .02, .02)
    for s in (-1, 1):   # 波の帯
        for j in range(4):
            y = s*(5.1-.42*j)
            for i in range(9): x = -3.2+.8*i+(.4 if j % 2 else 0); [tube(gm if t < 2 else te, [(x+(.36-.11*t)*cos(a), y-.12+(.36-.11*t)*sin(a), .03) for a in [pi*q/8 for q in range(9)]], .028) for t in range(3)] if abs(x) < 3.35 else None
    for i in range(48): a = 2*pi*i/48; L = 3.25 if i % 2 == 0 else 3.0; tube(gm, [(2.72*cos(a), 2.72*sin(a), .04), (L*cos(a), L*sin(a), .04)], .03, .012)
    cyl(gm, 2.66, .2, (0, 0, .06), bevel=.06, seg=160); cyl(te, 2.42, .1, (0, 0, .16), bevel=.02, seg=160); torus(gm, 1.98, .035, (0, 0, .2))
    for i in range(16):   # 羅針
        a = 90*i/4; L = 2.3 if i % 4 == 0 else 1.75 if i % 2 == 0 else 1.2; w = .34 if i % 4 == 0 else .26 if i % 2 == 0 else .16; z = .24+(.12 if i % 4 == 0 else .06 if i % 2 == 0 else 0)
        with grab((0, 0, z), (0, 0, a)):
            for s, c in ((-1, iv), (1, gm if i % 4 else cr)): obj(mesh([(0, 0, .12), (s*w, w*1.0, 0), (0, L, 0)], [(0, 1, 2) if s < 0 else (0, 2, 1)]), c, smooth=False)
    cyl(gm, .36, .3, (0, 0, .44), bevel=.08, seg=64); sphere(mat('#ff5a4c', .04, coat=1, trans=.3), .26, (0, 0, .58), (1, 1, .6))
def logo():
    studio(2000, 1560, 220, catcher=None); camera((0, -.0, 46), (0, 0, 0), ortho=20); iv = mat('#fffaf0', .4, coat=.3, vary='#fdf0d8', vscale=.7, bump=.1, bscale=16, key='ivl'); gm = mat('#ffb53c', .2, 1, bump=.8, bscale=1.6, bdetail=2, key='gl'); n = 0
    H_ = ['#f0382c', '#f57a12', '#e8a400', '#2fa84a', '#0f9f8c', '#1590d8', '#2a5ae0', '#7a3cd8', '#d8349a', '#e0482c']; q = random.Random(5)
    for row, x0, y, st in (('OUT', -6.6, 4.95, 3.62), ('OF', -4.9, .12, 3.62), ('PRINT', -7.35, -4.7, 3.62)):
        for i, ch in enumerate(row):
            c = mat(H_[n], .16, coat=1, key='lc%d' % n)
            with grab((x0+st*i, y+q.uniform(-.14, .14), .3+.16*n), (q.uniform(-7, 7), q.uniform(-9, 9), q.uniform(-5.5, 5.5))):
                plate(gm, rr(3.56, 4.7, .38), .3, (0, 0, 0), bevel=.1); plate(iv, rr(3.3, 4.44, .3), .1, (0, 0, .13), bevel=.03); plate(gm, rr(2.92, 4.06, .2), .06, (0, 0, .19), bevel=.02); plate(c, rr(2.8, 3.94, .16), .06, (0, 0, .22), bevel=.015)
                for a in range(24): t_ = 2*pi*a/24; tube(mat('#ffffff', .2, alpha=.22, key='ray'), [(.5*cos(t_), .5*sin(t_)-.1, .252), (1.3*cos(t_), 1.75*sin(t_)-.1, .252)], .012, .03)
                sz = 3.9 if ch in 'ON' else 4.35; o = text(gm, ch, sz, .1, (0, -.2, .3), font=GLOOCK, bevel=.03); o.data.offset = .075; text(iv, ch, sz, .22, (0, -.2, .38), font=GLOOCK, bevel=.035)
                text(iv, f'{n+1:03d}', .46, .02, (-.95, 1.66, .27), font=GLOOCK, bevel=.004); plate(gm, [((.2 if k % 2 == 0 else .07)*sin(pi*k/4), (.2 if k % 2 == 0 else .07)*cos(pi*k/4)) for k in range(8)], .03, (1.1, 1.66, .27), bevel=.008)
            n += 1

# ---- 呪符と合図の小物
def item(dist=9.0, at=(0, 0, 0)):
    reset(640, 640, 180, alpha=True); world_grad('#a8c4f0', '#ffffff', '#ffe8c8', 1, '#e4ecff', .6, refl=('#9ab0dc', '#ffffff', '#ffd49a')); area((-4, -4, 6), (0, 0, 0), 460, 3, '#fff2dc'); area((4, 3, 3), (0, 0, 0), 420, 2, '#ffdca8'); area((-4, 4, 1), (0, 0, 0), 320, 2, '#9cd4ff'); area((2, -6, 0), (0, 0, 0), 90, 4); camera((0, -dist, 2.2), at, 85)
def i_LIST():
    item(); pa = mat('#fff2d4', .75, vary='#f4dcae', vscale=3, bump=.3); g = GOLD(); gr = mat('#1f9a5c', .3, coat=.6)
    with grab((0, 0, 0), (0, -14, 0)):
        sheet(pa, lambda u, v: ((u-.5)*1.7, -.05-.1*sin(v*pi*2)*.5, .82-1.64*v), 30, 40, .03)
        for z in (.88, -.88): cyl(pa, .16, 1.72, (0, 0, z), (0, 90, 0)); cyl(gr, .07, 2.2, (0, 0, z), (0, 90, 0)); [sphere(g, .13, (s*1.13, 0, z)) for s in (-1, 1)]; [cyl(g, .185, .08, (s*.8, 0, z), (0, 90, 0)) for s in (-1, 1)]
        for k in range(5):
            z = .52-.26*k; tube(mat('#2a3560', .6), [(-.3, -.11, z), (.62, -.11, z)], .028); sphere(mat(('#e8433c', '#ffb01c', '#2fa84a', '#2a6ae0', '#8a4be0')[k], .2, coat=1), .085, (-.56, -.12, z), (1, .4, 1))
def i_PEEK():
    item(); g = GOLD(); w = mat('#17806a', .35, coat=.5, vary='#0f6a58', bump=.3, bscale=14)
    with grab((-.05, 0, 0), (0, 58, -34)):
        for r, a, b, m in ((.46, .25, 1.1, w), (.37, -.55, .3, g), (.29, -1.25, -.5, w)): cyl(m, r, b-a, (0, 0, (a+b)/2), seg=96)
        for r, z in ((.5, 1.1), (.5, .3), (.42, -.5), (.34, -1.2), (.47, .9)): torus(g, r-.02, .055, (0, 0, z))
        sphere(mat('#9fe8ff', .02, coat=1, film=420, metal=.3), .43, (0, 0, 1.1), (1, 1, .35)); sphere(mat('#0c1a30', .05, coat=1), .24, (0, 0, -1.27), (1, 1, .2))
def i_MAGNET():
    item(); r_ = mat('#7a3ce0', .18, coat=1); s_ = SILVER()
    with grab((0, 0, .12), (0, 24, -12)):
        P = [(.62*cos(a), 0, .62*sin(a)+.1) for a in [pi*k/16 for k in range(17)]]; tube(r_, [(.62, 0, -.42), (.62, 0, -.2)]+P+[(-.62, 0, -.2), (-.62, 0, -.42)], .27)
        for x in (-.62, .62): cyl(s_, .275, .36, (x, 0, -.6), bevel=.04); torus(GOLD(), .27, .035, (x, 0, -.42))
    y = mat('#ffd23c', .3, emit=.5, coat=.5)
    for s in (-1, 1): plate(y, [(0, .3), (.16, .02), (.05, .02), (.12, -.3), (-.14, .04), (-.02, .04), (-.08, .3)], .07, (s*.36-.28, -.2, -1.0), (90, s*-14, 0), bevel=.02)
def i_STEAL():
    item(); s_ = SILVER(); g = GOLD(); rd = mat('#e02a34', .5, sheen=.5)
    with grab((0, 0, .1), (0, 16, 10)):
        cyl(rd, .13, 1.3, (0, 0, .5)); [torus(g, .13, .035, (0, 0, z)) for z in (-.1, .3, .7, 1.1)]; sphere(g, .2, (0, 0, -.2)); torus(g, .16, .045, (0, 0, 1.3), (90, 0, 0))
        for k in range(4): a = 2*pi*k/4+.5; P = [(0, -.25), (.42, -.12), (.82, -.42), (.8, -.86), (.42, -1.12)]; tube(s_, [(r*cos(a), r*sin(a), z) for r, z in P], [.12, .13, .11, .085, .012])
    rope(mat('#f6d8a0', .7, bump=.5, bscale=40), [(-.36, 0, 1.36), (-.6, .1, 1.5), (-1.0, 0, 1.0), (-1.1, -.1, .3), (-.9, -.2, -.3)], .07)
def i_FAKE():
    item(); g = GOLD(); w = WOOD('#b8602c', '#7c3c18'); rd = mat('#e02a34', .3, coat=.6)
    with grab((.12, 0, .1), (0, -22, 0)): lathe(w, [(.001, 1.15), (.2, 1.13), (.27, .95), (.2, .7), (.13, .45), (.16, .2), (.36, .02), (.42, -.1)]); cyl(g, .45, .12, (0, 0, -.16)); cyl(rd, .43, .16, (0, 0, -.3))
    pa = mat('#fff6e4', .7)
    for k in range(2):
        with grab((-.2+.16*k, .1-.35*k, -.95+.06*k), (12, 0, 14-26*k)): plate(pa, rr(1.1, 1.5, .1), .03, bevel=.01); ring(mat('#2a6ae0', .3, coat=.5), .96, 1.36, .07, .05, .02, .03, .006); plate(rd, [((.3 if i % 2 == 0 else .14)*sin(pi*i/6), (.3 if i % 2 == 0 else .14)*cos(pi*i/6)) for i in range(12)], .03, (0, 0, .03), bevel=.008)
def i_DUMP():
    item(); g = GOLD(); w = WOOD('#c07838', '#8a4c1c'); cr = mat('#ff5a3c', .5, sheen=.4)
    with grab((0, 0, -.65), (0, 0, 0)):
        n = 11
        for k in range(n):
            a = rad(-68+136*k/(n-1))
            with grab((0, -.012*(k % 2), 0), (0, math.degrees(a), 0)): box(w, (.075, .035, .95), (0, 0, .47), bevel=.01)
        def f(u, v): a = rad(-70+140*u); r = .72+.95*v; return (r*sin(a), .05*cos(u*pi*20), r*cos(a))
        sheet(cr, f, 160, 10, .02, 0); [sheet(mat('#ffe8b0', .5), lambda u, v, r0=r0: (lambda a, r: (r*sin(a), .05*cos(u*pi*20)-.022, r*cos(a)))(rad(-70+140*u), r0+.05*v), 160, 3, .012, 0) for r0 in (1.55, .85)]; sphere(g, .1, (0, -.06, 0)); tassel(cr, g, (0, -.06, -.12), .5, .08, 50)
    sw = mat('#dff6ff', .1, trans=.3, coat=1)
    for s, z in ((1, -.6), (-1, -.95)): tube(sw, [(s*.5, -.3, z), (s*.95, -.3, z+.1), (s*1.2, -.3, z+.32), (s*1.02, -.3, z+.46), (s*.9, -.3, z+.32)], [.02, .045, .045, .035, .012])
def i_WARD():
    item(at=(0, 0, .05)); g = GOLD(); cyl(WOOD('#7a4020', '#542810'), .86, .16, (0, 0, -1.0), bevel=.05, seg=96); cyl(g, .78, .08, (0, 0, -.88), bevel=.03, seg=96)
    lathe(mat('#ffffff', .0, trans=1, ior=1.12, coat=1), [(.7, -.85), (.7, .2)]+[(.7*cos(a), .2+.72*sin(a)) for a in [pi/2*k/14 for k in range(1, 15)]], solid=.03); sphere(g, .1, (0, 0, 1.0)); st = mat('#ffd03c', .2, emit=.7, coat=1)
    plate(st, [((.42 if k % 2 == 0 else .19)*sin(pi*k/5), (.42 if k % 2 == 0 else .19)*cos(pi*k/5)) for k in range(10)], .2, (0, 0, .08), (84, 0, 12), bevel=.07); torus(mat('#4fc4ff', .1, emit=.5, coat=1), .54, .022, (0, 0, .08), (72, 14, 0)); [sphere(mat('#7fd8ff', .1, emit=.5), .05, (.54*cos(a), .3*sin(a), .08+.14*sin(a*2)), seg=20) for a in (0, 2, 4)]
def i_COUNTER():
    item(); g = GOLD()
    with grab((.0, 0, .28), (0, 24, -8)):
        with grab((0, 0, .22), (90, 0, 0)): lathe(g, [(.7, -.1), (.86, -.08), (.88, .06), (.76, .1), (.7, .06)], seg=128, scale=(1, 1.12, 1)); sphere(mat('#dcefff', .01, 1, film=0), .74, (0, 0, .02), (1, 1.12, .12)); [sphere(mat('#ff4f6a', .05, coat=1, trans=.3), .075, (.82*sin(a), .92*cos(a), .07)) for a in [2*pi*k/12 for k in range(12)]]
        lathe(g, [(.001, -1.5), (.12, -1.46), (.15, -1.34), (.08, -1.2), (.11, -.95), (.09, -.72), (.17, -.66)]); 
    with grab((-.12, -.18, .62), (90, 24, -8)): plate(mat('#ffffff', .1, emit=.8), [((.3 if k % 2 == 0 else .05)*sin(pi*k/4), (.3 if k % 2 == 0 else .05)*cos(pi*k/4)) for k in range(8)], .02, bevel=.005)
def i_shield():
    item(); w = WOOD('#b8703c', '#844a20', (6, 1, 1)); g = SILVER()
    with grab((0, 0, 0), (84, 0, -14)): lathe(w, [(.001, .22), (.5, .17), (.95, .02), (.95, -.06)], seg=128); lathe(g, [(.92, -.08), (1.07, -.06), (1.07, .06), (.92, .1)], seg=128); lathe(g, [(.001, .5), (.16, .47), (.28, .34), (.3, .2), (.36, .18)]); [sphere(g, .05, (.99*cos(a), .99*sin(a), .08)) for a in [2*pi*k/14 for k in range(14)]]
def i_bell():
    item(); g = GOLD(); H_ = lathe(g, [(.001, .72), (.2, .7), (.42, .52), (.5, .1), (.58, -.35), (.8, -.62), (.84, -.72), (.76, -.72)], (0, 0, .15), (0, 16, 0), solid=.04); torus(g, .15, .05, (.24, 0, .98), (90, 16, 0)); sphere(mat('#e8433c', .2, coat=1), .19, (-.24, 0, -.66)); [tube(mat('#ff5a4c', .3, emit=.4), [(s*(1.05+.24*j)*cos(a), -.1, .0+(1.05+.24*j)*sin(a)) for a in [rad(-28+56*k/8) for k in range(9)]], .045) for s in (-1, 1) for j in (0, 1)]
def i_binder():
    item(); le = mat('#d8432c', .5, vary='#c03420', bump=.6, bscale=30, coat=.15); g = GOLD(); pg = mat('#fff4dc', .7)
    with grab((0, 0, 0), (0, 10, 34)): box(le, (1.5, .1, 1.95), (0, -.26, 0), bevel=.05); box(le, (1.5, .1, 1.95), (0, .26, 0), bevel=.05); box(le, (.12, .6, 1.95), (-.74, 0, 0), bevel=.05); box(pg, (1.36, .4, 1.8), (.02, 0, 0), bevel=.01); [plate(g, rr(.34, .34, .05), .05, (x, -.32, z), (90, 0, 0), bevel=.015) for x in (.6, -.6) for z in (.83, -.83)]; cyl(g, .42, .05, (0, -.33, .1), (90, 0, 0)); plate(mat('#fff6e0', .2, coat=1), [((.34 if k % 2 == 0 else .12)*sin(pi*k/4), (.34 if k % 2 == 0 else .12)*cos(pi*k/4)) for k in range(8)], .05, (0, -.38, .1), (90, 0, 0), bevel=.012)
def i_bomb():
    item(); g = GOLD(); sphere(mat('#20243c', .16, coat=1), .8, (0, 0, -.2)); cyl(g, .26, .22, (.3, 0, .58), (0, 24, 0)); rope(mat('#f6d8a0', .7, bump=.5, bscale=40), [(.34, 0, .66), (.5, 0, 1.0), (.8, 0, 1.12), (1.0, -.1, .95)], .06); f = mat('#ffb01c', .3, emit=4, ecolor='#ff9a1c'); plate(f, [((.34 if k % 2 == 0 else .13)*sin(pi*k/7), (.34 if k % 2 == 0 else .13)*cos(pi*k/7)) for k in range(14)], .05, (1.02, -.15, .95), (90, 0, 0), bevel=.012); sphere(mat('#fff6c0', .3, emit=6), .11, (1.02, -.2, .95))
def i_dagger():
    item(); g = GOLD(); s_ = SILVER()
    with grab((.1, 0, .05), (0, 40, 0)): v = [(0, -.07, -.1), (.17, 0, -.1), (0, .07, -.1), (-.17, 0, -.1), (0, -.05, -1.2), (.12, 0, -1.2), (0, .05, -1.2), (-.12, 0, -1.2), (0, 0, -1.65)]; obj(mesh(v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)]), s_, smooth=False); tube(g, [(-.5, 0, .08), (-.3, 0, -.04), (0, 0, 0), (.3, 0, -.04), (.5, 0, .08)], [.07, .08, .1, .08, .07]); rope(mat('#7a1a3c', .5), [(0, 0, .05), (0, 0, .4), (0, 0, .75)], .1); sphere(mat('#e0243c', .05, trans=.4, coat=1), .16, (0, 0, .9)); torus(g, .15, .04, (0, 0, .85))
def i_scissors():
    item(); s_ = SILVER(); g = mat('#e02a34', .2, coat=1)
    for s in (-1, 1):
        with grab((0, -.05*s, 0), (90, 0, 0)):
            with grab((0, 0, 0), (0, 0, s*22)): plate(s_, [(-.1*s, -.25), (.13*s, -.2), (.1*s, .8), (0, 1.35), (-.08*s, .8)], .06, bevel=.015); tube(s_, [(0, -.15, 0), (.1*s, -.4, 0), (.16*s, -.6, 0)], .07); torus(g, .27, .075, (.2*s, -.88, 0), (0, 0, 0), (.85, 1.15, 1))
    sphere(GOLD(), .09, (0, -.14, 0))
def i_candle():
    item(); g = GOLD(); wx = mat('#fff2dc', .5, sss=.6, sscale=.2); lathe(g, [(.001, -1.0), (.7, -1.0), (.8, -.88), (.3, -.84), (.3, -.62), (.36, -.6)]); torus(g, .2, .05, (.86, 0, -.84), (90, 0, 0)); cyl(wx, .28, .9, (0, 0, -.25), bevel=.06); blob(wx, [(.2, -.15, .15, .1), (.24, -.16, -.05, .07), (.25, -.16, -.2, .08), (-.22, -.12, .16, .1), (-.26, -.12, .02, .07)], .02); tube(mat('#2a1a1a', .8), [(0, 0, .2), (.03, 0, .42)], .03); sm = mat('#c8d4f0', .9, trans=.2); tube(sm, [(.03, 0, .45), (-.12, 0, .7), (.14, 0, .95), (-.04, 0, 1.2), (.1, 0, 1.42)], [.02, .05, .06, .045, .01])

def binder():
    studio(2480, 1300, 170, catcher=None); camera((0, 0, 40), (0, 0, 0), ortho=24.8); le = mat('#c8402c', .52, vary='#b23322', vscale=.6, bump=.7, bscale=9, bdetail=9, coat=.12, key='le'); th = mat('#ffe2b0', .7); g = mat('#e8b458', .3, 1, bump=.2, bscale=8, key='brass'); pg = mat('#fffaee', .8, vary='#fdf4e0', vscale=.35, bump=.06, bscale=10, key='pg'); st = mat('#dfe4ec', .16, 1, key='chrome')
    plate(le, rr(24.7, 12.9, .6), .5, (0, 0, -.3), bevel=.16)
    for s in (-1, 1): plate(le, rr(11.7, 12.3, .3), .2, (s*6.2, 0, -.02), bevel=.09)
    W_, H_ = 24.3, 12.5
    for i in range(96): x = -W_/2+.7+(W_-1.4)*i/95; [box(th, (.17, .05, .05), (x, s*H_/2, .06), bevel=.02) for s in (-1, 1)]
    for i in range(48): y = -H_/2+.7+(H_-1.4)*i/47; [box(th, (.05, .17, .05), (s*W_/2, y, .06), bevel=.02) for s in (-1, 1)]
    for s in (-1, 1):
        for k in range(6): plate(pg, rr(11.75-.03*k, 11.72-.03*k, .14), .05, (s*(5.98-.02*k), -.02+.02*k, .1+.05*k), bevel=.012)
        def f(u, v, s=s): x = u*11.7; return (s*(.1+x), (v-.5)*11.66, .42+.24*sin(min(1, x/3.0)*pi/2)-.02*x/11.7-.1*(x/11.7)**6)
        o = sheet(pg, f, 60, 6, .02, 0)
        for sy in (-1, 1): P = [(0, 0), (1.1, 0), (1.0, .16), (.5, .22), (.22, .5), (.16, 1.0), (0, 1.1)]; plate(g, [(-s*x_, -sy*y_) for x_, y_ in P], .12, (s*12.36, sy*6.46, .2), bevel=.04); sphere(g, .09, (s*12.08, sy*6.18, .3), seg=24)
    for y in (-4.3, -1.45, 1.45, 4.3):
        for dy in (-.17, .17): tube(st, [(-.62, y+dy, .5), (-.5, y+dy, .95), (0, y+dy, 1.15), (.5, y+dy, .95), (.62, y+dy, .5)], .085)
        for s in (-1, 1): [cyl(mat('#5a5048', .9), .13, .02, (s*.62, y+dy, .66), bevel=0) for dy in (-.17, .17)]
def icon_paper():
    pass
V = {**{f'frame_{k}': (lambda k=k: f_frame(k)) for k in RANK}, 'back': back, 'logo': logo, 'binder': binder, **{k: v for k, v in globals().items() if k.startswith('i_')}}
if __name__ == '__main__':
    for n in sys.argv[sys.argv.index('--')+1:]: V[n](); render(n)
