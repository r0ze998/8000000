"""札の絵10枚。1枚ごとに小さな立体の情景を組む"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
FONT = '/System/Library/Fonts/Supplemental/Didot.ttc'

def bell():
    reset(exposure=0); world_grad('#0b62c9', '#6cc6f7', '#fff0c4', 1.0, '#9fd2ff', .5, (.0, .16, .62)); sun((56, 6, 40), 5.5, '#ffdf9e', 2)
    ring = lambda x, y: .2*cos(4.2*math.hypot(x, y+.6))*math.exp(-.3*math.hypot(x, y+.6))
    water(40, 18, .3, 1.1, 3, '#02609f', '#07a6c4', warp=ring, wsize=1, rough=.06)
    g = GOLD(); dk = GOLD_D(); red = mat('#c4121f', .5, sheen=.6, bump=.4, bscale=60, key='cord')
    lap = mat('#0b3fa8', .12, coat=1, vary='#1c6be0', vscale=7, key='enamel')
    with grab((0, 0, 1.3), (5, -8, 0), 1.12):
        prof = smoothp([(1.17, 0, 0), (1.3, .02, 0), (1.33, .1, 0), (1.22, .22, 0), (1.08, .42, 0), (.97, .75, 0), (.9, 1.15, 0), (.85, 1.55, 0), (.75, 1.86, 0), (.55, 2.07, 0), (.3, 2.16, 0), (.01, 2.18, 0)], 14)
        def carve(r, z, a):   # 蓮弁と縦筋を打ち出す
            if 1.62 < z < 2.05: r += .028*abs(math.sin(a*8))**.6
            if .47 < z < .56: r += .016*math.sin(a*60)
            if .1 < z < .24: r += .014*math.sin(a*48)
            return r
        lathe(g, [(p[0], p[1]) for p in prof], solid=.05, seg=720, sub=0, f=carve)
        for z, r, t in ((.3, 1.165, .03), (.42, 1.09, .016), (.6, 1.03, .02), (1.42, .885, .022), (1.5, .872, .034), (1.59, .855, .02)): torus(g, r, t, (0, 0, z))
        R = lambda z: min(((abs(p[1]-z), p[0]) for p in prof[:-4] if p[1] > .2))[1]
        lathe(lap, [(R(z)+.036, z) for z in [.7+.68*k/24 for k in range(25)]], seg=160)   # 七宝の帯
        for i in range(14):   # 波頭の金線と星
            a0 = 2*pi*i/14
            for r_, w in ((.185, .016), (.135, .012), (.085, .01)):
                tube(g, [((R(z)+.044)*cos(a0+dx), (R(z)+.044)*sin(a0+dx), z) for q in range(13) for dx, z in [(r_*cos(pi*q/12)/.93, .74+r_*1.25*sin(pi*q/12))]], w)
            for dx, z, s in ((.224, 1.2, .034), (.224, 1.1, .015), (.13, 1.26, .015), (.318, 1.26, .015), (0, 1.12, .02)): sphere(g, s, ((R(z)+.042)*cos(a0+dx), (R(z)+.042)*sin(a0+dx), z), seg=16)
        for i in range(48): a = 2*pi*i/48; sphere(g, .024, (1.125*cos(a), 1.125*sin(a), .36), seg=14)
        torus(g, .2, .06, (0, 0, 2.36), (90, 0, 0)); sphere(g, .09, (0, 0, 2.2)); cyl(dk, .035, .9, (0, 0, .2)); sphere(dk, .22, (0, 0, -.2))
        rope(red, [(0, 0, 2.5), (.02, 0, 3.2), (-.04, .03, 4.2), (.05, 0, 6)], .085)
        for s in (-1, 1):
            rope(red, [(0, -.12, 2.5), (.42*s, -.26, 2.86), (.8*s, -.3, 2.7), (.62*s, -.3, 2.34), (.08*s, -.14, 2.46)], .055)
            rope(red, [(0, -.14, 2.48), (.2*s, -.42, 2.26), (.36*s, -.86, 1.86), (.42*s, -1.02, 1.5)], .042); tassel(red, g, (.42*s, -1.04, 1.46), .56, .1, rot=(6, 0, 0), seed=s+3)
        sphere(red, .13, (0, -.2, 2.5), (1.1, .8, .9), disp=(.05, .08))
    for x, y, z, s, k in ((-4.2, 12, .1, 2, 2), (4.6, 13, .1, 2.6, 5), (.6, 22, .1, 3.4, 8), (-9, 24, .1, 3.6, 4), (4.1, 14, 6.3, 1.5, 9), (-4.3, 13, 7.0, 1.3, 12), (-2.2, 20, 5, .9, 14)): cloud((x, y, z), s, k)
    area((-5, -3, 6), (0, 0, 2.4), 520, 1.4, '#fff0d0', gloss=False); area((4.5, 2, 2), (0, 0, 2.2), 260, 1.6, '#3cc0ff', gloss=False)
    camera((0, -9.6, 1.95), (0, 0, 2.42), 66, 3, (0, -1.2, 2.4)); render('card0')

def heart_card():
    reset(exposure=-.05); world_grad('#3a0c48', '#7a1a5c', '#d23a68', 1, '#ffb090', .32, (-.02, .1, .4), refl=('#ffd9c0', '#fff4e0', '#ff8a4c')); sun((42, 10, -35), 4.6, '#ffe9c0', 3)
    wax = mat('#ff8c08', .1, trans=.82, ior=1.38, sss=.4, sssr=(1, .4, .05), sscale=.5, coat=.6, bump=.1, bscale=3, key='wax'); honey = mat('#ff9c12', .02, trans=.92, ior=1.42, coat=1, key='honey'); comb = mat('#f2a21a', .34, sss=.5, sssr=(1, .5, .1), sscale=.15, bump=.3, bscale=14, coat=.2, key='comb'); g = GOLD()
    # 巣の床
    q = random.Random(4); hx = [(cos(pi/3*k+pi/6), sin(pi/3*k+pi/6)) for k in range(6)]; s = .3
    for i in range(-9, 10):
        for j in range(-5, 12):
            x = (i+(j % 2)*.5)*s*1.76; y = j*s*1.525; z = -.05*math.hypot(x, y-.5)**1.3*.25+.05*q.random()
            plate(comb, [(a*s*1.02, b*s*1.02) for a, b in hx], .5, (x, y, z-.25), bevel=.035, holes=[[(a*s*.76, b*s*.76) for a, b in hx]])
            if q.random() < .72: plate(honey, [(a*s*.8, b*s*.8) for a, b in hx], .3, (x, y, z-.22+.06*q.random()), bevel=.05)
    with grab((0, .2, 1.72), (0, 6, 0), 1.18):
        heart(wax, 1); point((0, .1, .1), 90, '#ff8a20', .3)
        # 上から垂れた蜜
        drip = [(-.95, .1, .5, .2), (-.7, .0, .82, .27), (-.35, -.05, .82, .3), (0, -.02, .52, .28), (.35, -.05, .84, .3), (.7, 0, .8, .27), (.95, .1, .48, .2)]
        for x, L in ((-.92, .5), (-.62, .95), (-.33, .55), (-.05, .8), (.28, .38), (.56, 1.05), (.86, .62)):
            yy = -.63-.1*(1-abs(x)); n = 7
            for k in range(n): t = k/(n-1); z = .72-L*t; bulge = .125-.045*math.sin(pi*t*.8)+(.05 if k == n-1 else 0); drip.append((x*(1-.18*t), yy*(1-.22*max(0, t-.3))-.06*0, z, bulge))
        drip += [(x, -.5-.14*(1-abs(x))+.0, .74+.05*sin(x*9), .15) for x in [-.98+.09*k for k in range(23)]]
        blob(mat('#ffbe32', .05, sss=.7, sssr=(1, .5, .08), sscale=.3, coat=1, key='glaze'), drip, .028, sm=5)
        cyl(mat('#3a2418', .8), .03, .5, (0, 0, .75), (0, 8, 0)); fl = mat('#ff7a1a', .5, emit=3.2, ecolor='#ff7a10', key='fl1'); f2 = mat('#ffe9a0', .5, emit=7, ecolor='#ffd878', key='fl2')
        P = [(.01, 0), (.13, .1), (.17, .24), (.13, .44), (.06, .66), (.005, .86)]; lathe(fl, P, (.04, 0, .92)); lathe(f2, [(a*.55, b*.55) for a, b in P], (.04, -.09, .97))
    point((.05, -.6, 3.3), 60, '#ffb050', .15)
    def bee(loc, rot, k=1):
        with grab(loc, rot, k*.2):
            dark = mat('#2a1a10', .5, sheen=.5)
            for n, x in enumerate((-.9, -.45, 0, .45, .9)): sphere(g if n % 2 else dark, .72-.12*abs(n-1.6), (x*.8, 0, 0), (.62, 1, 1), seg=32)
            sphere(dark, .5, (1.15, 0, .05)); [sphere(mat('#1a0c06', .05, coat=1), .2, (1.4, a*.28, .16)) for a in (-1, 1)]
            for a in (-1, 1): sphere(mat('#fff6e0', .05, trans=.8, film=380), 1, (-.1, a*.85, .9), (.42, .85, .04), (28*a, 0, 22*a)); tube(dark, [(1.35, a*.15, .4), (1.6, a*.25, .8), (1.9, a*.3, .85)], .035)
    bee((-1.52, -1.0, 2.95), (0, -18, 20)); bee((1.62, -.6, 2.15), (0, -10, 160), .85); bee((1.2, 1.4, 3.9), (0, -25, 200), .7)
    area((-4, -4, 5), (0, 0, 1.8), 420, 1.6, '#fff2dc'); area((4, 3, 3.5), (0, 0, 2), 500, 2, '#ff6fa0')
    camera((0, -9.2, 3.2), (0, 0, 1.62), 62, 2.8, (0, -.6, 1.8)); render('card1')

def purse():
    reset(); world_grad('#0c8f6a', '#5ed39a', '#eafcc0', 1, '#d8ffe8', .5, (.0, .2, .75)); sun((46, 8, 32), 5, '#fff0c8', 3)
    lea = mat('#c81426', .36, vary='#a00a1c', vscale=2, bump=.55, bscale=26, bdetail=3, coat=.25, sheen=.2, key='leather'); g = GOLD(); iv = mat('#fff3d8', .22, sss=.4, coat=.4); mouth = mat('#4a0616', .45, coat=.4, key='mouth'); tong = mat('#ff5f7a', .28, sss=.5, coat=.6, bump=.3, bscale=20)
    q = random.Random(3)
    body = blob(lea, [(0, 0, .95, 1.3, 1.05, .95), (-.55, 0, 1.0, .85, .9, .85), (.55, 0, 1.0, .85, .9, .85), (0, .1, 1.7, 1.0, .75, .6)], .045, sm=8); bake(body)
    cut = sphere(mouth, 1, (0, -.95, 1.12), (.92, .9, .52)); b = body.modifiers.new('b', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cut; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'; cut.hide_render = True
    ring = []
    for k in range(40):   # 口金：体の表面に沿わせる
        a = 2*pi*k/40; x = .93*cos(a); z = 1.12+.53*sin(a); y = -1.05*math.sqrt(max(.02, 1-(x/1.42)**2-((z-1)/1.25)**2)); ring.append((x, y-.02, z))
    tube(g, ring, .085, cyc=True, res=6)
    for k in range(40): p = ring[k]; k % 2 or sphere(g, .035, (p[0]*1.1, p[1]+.0, 1.12+(p[2]-1.12)*1.2), seg=14)
    for i in range(9): x = -.7+1.4*i/8; h = .3-.1*abs(x); cyl(iv, .095, h, (x, -.93+.3*abs(x)**2, 1.58-.25*abs(x)**2.2-h*.42), (188, 0, 0), .008, .02, 24)
    for i in range(8): x = -.62+1.24*i/7; h = .26-.1*abs(x); cyl(iv, .09, h, (x, -.93+.3*abs(x)**2, .66+.25*abs(x)**2.2+h*.42), (-8, 0, 0), .008, .02, 24)
    blob(tong, [(.05, -.55, .85, .4, .3, .14), (.05, -.95, .76, .38, .28, .12), (.08, -1.2, .55, .33, .16, .24), (.1, -1.27, .3, .27, .13, .2)], .03)
    for s, r in ((-1, .3), (1, .34)): eye((.46*s, -.62, 1.98), r, '#2bb673', (-8*s, 8), lid=18 if s < 0 else 8, lidm=lea)
    for s in (-1, 1): cyl(g, .05, .4, (.12*s, 0, 2.4), (0, 20*s, 0)); sphere(g, .19, (.16*s, 0, 2.62)) # がま口の玉
    tube(g, [(-1.02, .02, 1.75), (-.8, .02, 2.15), (0, .02, 2.32), (.8, .02, 2.15), (1.02, .02, 1.75)], .07)
    for k in range(26): a = pi*(1.12+.76*k/25); x, z = 1.36*cos(a), 1.0+1.0*sin(a); y = -.62; tube(mat('#ffc04a', .6), [(x*.93, y-.12, z*.98+.04), (x*.99, y-.05, z)], .018)
    for k in range(230):   # 金貨の山
        a = q.random()*2*pi; d = 1.15+q.random()**.7*1.9; x, y = d*cos(a)*1.1, d*sin(a)*.9; h = max(0, .5-.22*(d-1.1))*q.random()
        if y > 1.6: continue
        coin((x, y, .06+h), (q.uniform(-38, 38), q.uniform(-38, 38), q.uniform(0, 360)), .21)
    for x, z, y, a, b_ in ((-1.55, 3.0, -.3, 70, 20), (1.62, 2.75, -.2, 60, -40), (-1.0, 3.65, .4, 30, 40), (1.05, 3.6, .1, 80, 10), (.1, 3.35, -.5, 75, -25), (-1.75, 1.9, -.5, 50, 60), (1.85, 1.7, -.4, 65, 15), (.15, 1.0, -1.42, 62, 12)): coin((x, y, z), (a, b_, 20), .21)
    cyc('#0e7a5c', '#0a6a52')
    area((-4, -5, 6), (0, 0, 1.4), 520, 1.6, '#fff4dc'); area((4.5, 2, 3), (0, 0, 1.5), 420, 2, '#ffe070')
    camera((0, -10, 3.1), (0, 0, 1.52), 64, 3, (0, -1, 1.4)); render('card2')

def bomb():
    reset(exposure=.05); world_grad('#2c62b8', '#8cc4ea', '#f2f6e4', 1, '#b8dcff', .6, (.0, .25, .8), refl=('#c8dcff', '#ffffff', '#cfe6ff')); sun((38, -20, -40), 3.4, '#fff4d8', 4)
    iron = mat('#1a2c66', .16, vary='#223a80', vscale=2, bump=.22, bscale=10, coat=1, key='iron'); br = GOLD(); drop = GLASS('#f2fbff', 0, 1.33); q = random.Random(8)
    water(40, 17, .1, .4, 5, '#114f8f', '#3da0d0', wsize=.6, rough=.02, warp=lambda x, y: .03*cos(9*math.hypot(x-.6, y+1.7))*math.exp(-.9*math.hypot(x-.6, y+1.7))+.03*cos(9*math.hypot(x+1.3, y+1.1))*math.exp(-.9*math.hypot(x+1.3, y+1.1)))
    with grab((0, 0, 1.22), (0, 10, 0)):
        sphere(iron, 1.25, seg=128); cyl(br, .42, .34, (0, 0, 1.28), bevel=.05); torus(br, .42, .055, (0, 0, 1.12)); torus(br, .4, .045, (0, 0, 1.46)); torus(br, 1.262, .035, (0, 0, 0), (0, 0, 0))
        for k in range(20): a = 2*pi*k/20; sphere(br, .055, (1.27*cos(a), 1.27*sin(a), 0), seg=18)
        for s in (-1, 1):
            eye((.4*s, -1.08, .3), .23, '#3a7bd5', (-6*s, 4), lid=22, lidm=iron); tube(iron, [(.2*s, -1.26, .62), (.42*s, -1.2, .62), (.62*s, -1.06, .5)], [.03, .055, .02])
            blob(drop, [(.44*s, -1.24, -.1, .1, .07, .11), (.46*s, -1.25, -.28, .13, .08, .14), (.44*s, -1.21, .06, .06, .05, .08)], .016, sm=3)
        tube(mat('#0a1230', .3), [(-.17, -1.255, -.33), (-.06, -1.27, -.25), (.06, -1.27, -.25), (.17, -1.255, -.33)], .032)
        cord = mat('#f0dcae', .7, bump=.5, bscale=50, sheen=.3); rope(cord, [(0, 0, 1.4), (.05, 0, 1.85), (.5, -.1, 2.15), (1.0, -.25, 1.95), (1.25, -.35, 1.45), (1.5, -.4, 1.05)], .1)
        for k in range(150):   # 水滴
            v = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized()
            if v.y > .3 or (abs(v.x) < .56 and v.y < -.6 and -.3 < v.z < .55): continue
            r = .018+.05*q.random()**3; sphere(drop, r, v*1.258, (1, 1, .8), seg=16)
    blob(drop, [(1.62, -.4, 2.0, .11), (1.63, -.4, 1.86, .15), (1.62, -.4, 2.16, .06)], .016, sm=3)
    # 蓮の葉の傘
    lf = mat('#2f9e4a', .42, vary='#5cc85a', vscale=1.3, sss=.25, sssr=(.4, 1, .2), sscale=.2, coat=.35, bump=.25, bscale=8, key='lotus')
    def L(u, v):
        a = 2*pi*u+.1; r = 2.15*v; w = 1+.05*sin(a*7)*v; return (r*cos(a)*w, r*sin(a)*w, .5-.28*(r/2.15)**2+.09*sin(a*7)*v**2.2+.035*abs(sin(a*9))*v)
    with grab((-.25, .3, 3.5), (10, -14, 0)):
        sheet(lf, L, 180, 30, .025, 1); [tube(lf, [(.0, 0, .47), (1.0*cos(a), 1.0*sin(a), .405), (2.05*cos(a), 2.05*sin(a), .2)], .03, .01) for a in [2*pi*k/18 for k in range(18)]]
        for k in range(26): a = q.random()*2*pi; r = 1.9*q.random()**.5; sphere(drop, .03+.05*q.random(), (r*cos(a), r*sin(a), .53-.28*(r/2.15)**2), (1, 1, .6), seg=16)
    tube(mat('#4da84e', .5, bump=.3, bscale=30), [(-.3, .4, 3.9), (-.9, 1.5, 2.6), (-1.3, 1.7, 1), (-1.2, 1.7, -.5)], .075)
    for x, y, r, a in ((2.0, 1.0, .75, 0), (-2.3, 2.6, 1.0, 40), (2.7, 3.4, 1.1, 100), (-1.75, -.9, .5, 200)): sheet(lf, lambda u, v: (x+r*v*cos(a+u*5.9), y+r*v*sin(a+u*5.9), .06+.05*v**3), 60, 8, .02, 1)
    flower('#ff9ec4', (2.05, 1.0, .35), .5, (-20, 0, 0), 9, '#ffd23c', 3, 38)
    for k in range(90):
        x, y, z = q.uniform(-4, 4), q.uniform(-2.5, 6), q.uniform(.4, 6.5); L_ = .16+.2*q.random(); tube(drop, [(x, y, z), (x+.03, y, z+L_)], .009, .003)
    for x, y, z, s, k in ((-4.8, 14, 1, 2.4, 2), (5, 15, .5, 2.6, 5), (0, 22, .4, 3.4, 8), (3.6, 12, 6.8, 2.0, 9), (-3.8, 13, 7.4, 2.2, 12)): cloud((x, y, z), s, k)
    area((-4.5, -4, 4), (0, 0, 1.4), 330, 1.3, '#ffffff'); area((4, 2.5, 2.6), (0, 0, 1.4), 330, 2, '#7fd0ff')
    camera((0, -10.6, 2.6), (0, 0, 1.98), 62, 3.2, (0, -1.2, 1.4)); render('card3')

def carved(m, face, paint, moon=False):
    """顔を彫った版木"""
    w = WOOD('#b5713a', '#6b3a18'); box(w, (2.05, .34, 3.0), (0, 0, 1.5), bevel=.06); fr = WOOD('#8a4a22', '#4c2410')
    for x in (-1.0, 1.0): box(fr, (.2, .46, 3.16), (x, 0, 1.5), bevel=.05)
    for z in (.04, 2.98): box(fr, (2.2, .46, .2), (0, 0, z), bevel=.05)
    ink_ = mat(paint, .3, coat=.35, bump=.5, bscale=16, vary=face, vscale=1.6); g = GOLD(); Y = -.18; cz = 1.62
    if not moon:
        for k in range(16):
            a = 2*pi*k/16; L_ = .34 if k % 2 == 0 else .22; plate(ink_, [(-.085, 0), (.085, 0), (.0, L_)], .16, (.6*sin(a), Y-.03, cz+.6*cos(a)), (90, 0, 0) if 0 else (90, -math.degrees(a)*-1, 0), bevel=.02)
        sphere(ink_, .56, (0, Y, cz), (1, .34, 1)); torus(g, .575, .026, (0, Y-.04, cz), (90, 0, 0))
    else:
        P = [(.66*cos(a), .66*sin(a)) for a in [pi*.32+2*pi*.68*0+pi*1.36*k/40 for k in range(41)]]; Qp = [(.3+.62*cos(a), .62*sin(a)*.93) for a in [pi*1.62-pi*1.24*k/40 for k in range(41)]]
        sphere(ink_, .56, (0, Y, cz), (1, .34, 1)); torus(g, .575, .026, (0, Y-.04, cz), (90, 0, 0))
        plate(mat('#f4e6b8', .3, coat=.4, key='mn'), [(.72*cos(a), .72*sin(a)) for a in [rad(100+160*k/30) for k in range(31)]]+[(.17+.74*cos(a), .58*sin(a)) for a in [rad(232-104*k/30) for k in range(31)]], .14, (-.02, Y-.06, cz), (90, 0, 0), bevel=.04)
        for x, z, r in ((-.7, 2.55, .09), (.72, 2.4, .12), (.62, .75, .08), (-.72, .7, .1), (.0, 2.62, .06)): plate(g, [((r if k % 2 == 0 else r*.4)*sin(pi*k/5), (r if k % 2 == 0 else r*.4)*cos(pi*k/5)) for k in range(10)], .07, (x, Y-.03, z), (90, 0, 0), bevel=.012)
    dk = mat('#2a120a', .4); f = Y-.19
    for s in (-1, 1):
        q = 1 if moon else -1; tube(dk, [(.1*s, f+.02, cz+.1), (.2*s, f+.01, cz+.1-.055*q), (.3*s, f+.04, cz+.1-.05*q), (.38*s, f+.08, cz+.12)], [.012, .024, .024, .008]); tube(dk, [(.1*s, f+.02, cz+.27), (.22*s, f+.03, cz+.33), (.36*s, f+.08, cz+.27)], [.01, .022, .006])
        sphere(mat('#ff6a5a' if not moon else '#9a7ae8', .5), .075, (.33*s, f+.07, cz-.1), (1, .35, .8), seg=20)
    blob(ink_, [(0, f, cz+.1, .035), (0, f-.03, cz-.0, .045), (0, f-.05, cz-.07, .06)], .014, sm=3); tube(dk, [(-.17, f+.03, cz-.24), (-.06, f+.005, cz-.29), (.06, f+.005, cz-.29), (.17, f+.03, cz-.24)], [.008, .024, .024, .008])
    for r_ in range(3): tube(ink_, [(x, Y-.0, .34+.13*r_+.045*sin(x*9+r_*1.5)) for x in [-.82+1.64*k/24 for k in range(25)]], .032)
    for sx in (-1, 1):
        for sz in (.3, 2.72): sphere(g, .05, (.99*sx, -.24, sz), (1, .5, 1), seg=20)

def twins():
    reset(); world_grad('#1f8fa8', '#5cc0cc', '#d8f4ec', 1, '#f0ece0', .5, (.0, .2, .8)); cyc('#1f8fa8', '#1a86a0', back=7)
    with grab((-1.06, .25, 0), (0, 0, 26)): carved(None, '#f2a51c', '#e0341c')
    with grab((1.06, .25, 0), (0, 0, -26)): carved(None, '#3b54d8', '#1c2f9c', True)
    q = random.Random(2); paper = mat('#fff6e2', .85, sss=.2, bump=.15, bscale=60)
    for i in range(3): box(paper, (1.9, 2.5, .02), (.1+.1*i, -1.7+.08*i, .02+.024*i), (0, 0, -8+7*i), bevel=.004)
    # 刷り上がった一枚
    with grab((.3, -1.55, .1), (0, 0, 6)):
        ik = mat('#d8341c', .6, key='pr'); ib = mat('#24389c', .6, key='pb'); plate(ik, [(.42*cos(a), .42*sin(a)) for a in [rad(90+180*k/30) for k in range(31)]], .012, (0, .2, .01), bevel=.002); plate(ib, [(.42*cos(a), .42*sin(a)) for a in [rad(-90+180*k/30) for k in range(31)]], .012, (0.02, .2, .01), bevel=.002)
    with grab((-1.55, -2.3, .0), (0, 0, 35)):   # ばれん
        cyl(mat('#1c1a1c', .35, coat=.5), .52, .14, (0, 0, .08), bevel=.05); w = mat('#d9b070', .6, bump=.6, bscale=30, stretch=(1, 12, 1)); sphere(w, .5, (0, 0, .15), (1, 1, .22)); blob(w, [(-.5+.1*k, 0, .2+.2*(1-(k/5-1)**2), .1) for k in range(11)], .025)
    with grab((1.7, -2.5, .16), (90, 0, 62)):   # 刷毛
        cyl(WOOD('#c98a4a', '#8a5226'), .07, 1.3, (0, 0, .1), r2=.11); cyl(GOLD(), .12, .2, (0, 0, -.6)); [tube(mat('#2030a0' if k % 3 else '#3a4ac0', .7), [(.1*cos(k), .1*sin(k)*.8, -.68), (.13*cos(k), .12*sin(k), -.9), (.04*cos(k), .04*sin(k), -1.12)], .016, .004, res=3) for k in range(60)]
    for x, y, c_ in ((-2.05, -.9, '#e0341c'), (2.1, -.75, '#2338b4')):   # 絵の具皿
        lathe(mat('#fdfdf8', .12, coat=1, key='porc'), [(.001, .03), (.3, .03), (.42, .12), (.46, .2), (.42, .2), (.36, .12), (.001, .09)], (x, y, 0), sub=2); sphere(mat(c_, .06, coat=1), .36, (x, y, .13), (1, 1, .12))
    sun((44, -26, -34), 3.4, '#ffe6b8', 3); area((-5, -3, 4), (-1, 0, 1.6), 420, 1.5, '#ffc36a'); area((5, -2, 4), (1, 0, 1.6), 560, 1.5, '#6a8cff')
    camera((0, -10.2, 4.3), (0, -.3, 1.32), 60, 3.2, (0, -.4, 1.6)); render('card4')

def doll_sleep():
    skin = mat('#ffd2b4', .42, sss=.45, sssr=(1, .4, .25), sscale=.08, key='skin'); hair = mat('#ffc23c', .32, sheen=.3, bump=.4, bscale=12, stretch=(8, 8, 1), key='gh'); dk = mat('#5a2a1a', .5)
    dress = mat('#fff0f6', .55, sheen=.7, sss=.2, bump=.3, bscale=14, key='dr'); pk = mat('#ff6fa4', .5, sheen=.5)
    sphere(skin, .34, (0, 1.05, .32), (1, 1.06, .92)); blob(skin, [(0, .98, .64, .035)], .012)
    for s in (-1, 1):
        tube(dk, [(.06*s, 1.06, .628), (.12*s, 1.035, .618), (.19*s, 1.06, .57)], .012); sphere(mat('#ff8c8c', .6), .05, (.19*s, .95, .55), (1, .8, .4), seg=20)
        for k in range(5): tube(hair, [(.1*s, 1.36, .5), (.3*s+.02*k*s, 1.2, .42), (.4*s+.03*k*s, .8, .28), (.36*s+.05*k*s, .3, .22), (.42*s+.05*k*s, -.15-.1*k, .2)], [.06, .1, .09, .075, .012])
    tube(mat('#e0506a', .4), [(-.05, .885, .605), (0, .875, .612), (.05, .885, .605)], [.008, .016, .008])
    for k in range(9): a = (k-4)/4; tube(hair, [(0, 1.42, .42), (.16*a, 1.34, .6), (.3*a, 1.2, .56), (.36*a, 1.06, .42)], [.04, .09, .08, .02])
    blob(dress, [(0, .5, .22, .3, .34, .16), (0, .1, .2, .34, .35, .15), (0, -.4, .2, .46, .45, .16), (0, -.95, .19, .56, .45, .15)], .03, disp=(.05, .14)); torus(pk, .2, .035, (0, .74, .27), (15, 0, 0), (1.05, .7, 1))
    for s in (-1, 1): tube(skin, [(.3*s, .55, .28), (.36*s, .3, .32), (.18*s, .12, .42), (.03*s, .14, .43)], [.075, .065, .055, .05]); sphere(dress, .13, (.3*s, .58, .28))
    with grab((0, .1, .5), (-12, 0, 0)): tube(mat('#3f9a4a', .5), [(0, -.5, -.02), (0, .1, .02)], .018); flower('#e8143c', (0, .22, .04), .13, (0, 0, 0), 6, '#ffd23c', 3, 50)
    lathe(GOLD(), [(.2, 0), (.215, .05), (.205, .09)], (0, 1.32, .42), (-68, 0, 0), solid=.02, sub=1); [cyl(GOLD(), .03, .12, (.2*sin(2*pi*k/7), 1.4, .42+.2*cos(2*pi*k/7)), (-68, 0, 0), .004, .004) for k in range(7)]

def coffin():
    reset(exposure=.05); world_grad('#4a3aa8', '#b08ae0', '#ffd0d8', 1, '#d8c8ff', .5, (.0, .2, .7), refl=('#c0c8ff', '#fff6ff', '#ffc8d0')); q = random.Random(6); g = GOLD()
    ground = sheet(mat('#17603a', .9, vary='#2a7a3c', vscale=1.2), lambda u, v: ((u-.5)*22, (v-.4)*22, .22*math.sin((u-.5)*9)*math.cos(v*8)*min(1, abs((u-.5)*22)/4)-.05), 90, 90, 0, 0)
    pts = [(q.uniform(-7, 7), q.uniform(-4.5, 8), -.05) for _ in range(5200)]; pts = [p for p in pts if abs(p[0]) > 1.05 or abs(p[1]) > 2.1]; grass(mat('#2f8f3e', .6, vary='#0f6a3c', vscale=1.4, sss=.2, sssr=(.3, 1, .1), sscale=.1), pts, .3, 4)
    with grab((0, 0, .35), (0, 0, -24)):
        hexs = [(-.62, 1.95), (.62, 1.95), (1.0, 1.05), (.62, -2.05), (-.62, -2.05), (-1.0, 1.05)]; sc = lambda k: [(x*k, y*(k*.5+.5)) for x, y in hexs]
        plate(g, sc(1.1), .2, (0, 0, -.12), bevel=.05); plate(mat('#fff4fa', .8, sheen=.8, bump=.4, bscale=7), sc(.96), .18, (0, 0, .06), bevel=.07); sphere(mat('#ffffff', .8, sheen=1), .5, (0, 1.12, .16), (1.05, .62, .3)); doll_sleep()
        gl = mat('#eef8ff', .0, trans=1, ior=1.12, key='gl'); H = .95
        top = sc(.8); base = sc(1.0)
        v = [(x, y, .12) for x, y in base]+[(x, y, H) for x, y in top]; obj(mesh(v, [(i, (i+1) % 6, 6+(i+1) % 6, 6+i) for i in range(6)]+[(6, 7, 8, 9, 10, 11)]), gl, smooth=False, solid=.02)
        for i in range(6):
            a, b = v[i], v[(i+1) % 6]; c_, d = v[6+i], v[6+(i+1) % 6]; tube(g, [a, b], .045); tube(g, [c_, d], .035); tube(g, [a, c_], .035); sphere(g, .075, a, seg=24); sphere(g, .06, c_, seg=24)
        for s in (-1, 1): torus(g, .13, .03, (.98*s, -.2, .1), (0, 90, 18*s))
    cols = ['#ff4f7a', '#ff8fb4', '#ffffff', '#ffd44a', '#c48cff', '#ff6a4a']
    for k in range(420):
        x, y = q.uniform(-4.6, 4.6), q.uniform(-4.3, 7.5)
        if (x*.91+y*.41)**2/1.9+(y*.91-x*.41)**2/6.6 < 1: continue
        h = .28+.3*q.random(); tube(mat('#3c9a44', .5), [(x, y, -.1), (x+.03, y, h)], .012); flower(q.choice(cols), (x+.03, y, h), .13+.1*q.random(), (q.uniform(-35, 5), q.uniform(-20, 20), q.uniform(0, 90)), q.choice((5, 6, 8)), layers=q.choice((1, 2, 3)), cup=q.uniform(10, 45))
    sphere(mat('#fff4cc', .9, emit=1.5, ecolor='#ffeeb0', bump=.5, bscale=3), 1.15, (2.5, 17, 7.4)); [cloud((x, y, z), s, k) for x, y, z, s, k in ((-4.6, 15, 3.4, 2.1, 2), (5, 16, 3.2, 2.3, 5), (0, 19, 3.0, 3, 8))]
    fly = mat('#5a8cff', .35, sheen=.5)
    for x, y, z in ((-1.3, -1.2, 1.9), (1.5, .6, 2.3)): [sphere(fly, .2, (x+.13*s, y, z), (.8, 1, .05), (0, -38*s, 20*s), seg=24) for s in (-1, 1)]
    sun((44, 20, 20), 3.8, '#ffe8d8', 3); area((-4, -3, 5), (0, 0, .6), 300, 1.5, '#ffd8f0'); area((4, 3, 4), (0, 0, .6), 420, 1.5, '#a8b0ff')
    camera((0, -7.4, 6.9), (.02, .02, .3), 66, 3.5, (0, 0, .7)); render('card5')

def iou():
    reset(); world_grad('#1c3fa8', '#3f7ae0', '#a8d0ff', 1, '#c8dcff', .4, (.0, .2, .8)); g = GOLD(); q = random.Random(9)
    vel = mat('#1c3cb8', .85, sheen=1, vary='#1830a0', vscale=1, bump=.15, bscale=80, key='vel'); red = mat('#c4122c', .8, sheen=1, bump=.15, bscale=90, key='velr'); pap = mat('#fbe9c0', .75, vary='#f0d49a', vscale=2.5, bump=.25, bscale=20, sss=.15, key='parch')
    sheet(vel, lambda u, v: ((u-.5)*13, 2.4+.34*sin(u*46+.8*sin(v*4))+.16*sin(u*91), v*11-.5), 260, 20, 0, 1); sheet(vel, lambda u, v: ((u-.5)*13, 2.6-v*8, .10*sin(u*30+v*7)*sin(v*9)), 200, 80, 0, 1)
    with grab((0, .5, .0)):   # 座布団
        cu = sheet(red, lambda u, v: (0, 0, 0), 1, 1, 0, 0); D.objects.remove(cu)
        for sg in (1, -1): sheet(red, lambda u, v, sg=sg: ((u-.5)*3.4*(1-.08*(1-(2*v-1)**2)), (v-.5)*2.5*(1-.08*(1-(2*u-1)**2)), .55+sg*.5*(max(0, (1-(2*u-1)**4)*(1-(2*v-1)**4))**.55)), 50, 50, 0, 1)
        for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((-1, -1), (-1, 1))): rope(g, [((a[0]+(b[0]-a[0])*t)*1.7*(1-(.08*(1-(2*t-1)**2) if a[0] == b[0] else 0)), (a[1]+(b[1]-a[1])*t)*1.25*(1-(.08*(1-(2*t-1)**2) if a[1] == b[1] else 0)), .55) for t in [k/8 for k in range(9)]], .05)
        for sx in (-1, 1): tassel(mat('#ffc04a', .5, .6), g, (1.75*sx, -1.3, .5), .5, .12, rot=(-16, 18*sx, 0))
    with grab((0, .5, 1.02), (0, 0, 8), 1.06):   # 王冠
        lathe(g, [(.86, 0), (.9, .04), (.88, .1), (.87, .34), (.9, .4), (.86, .44)], solid=.05); sphere(red, .8, (0, 0, .38), (1, 1, .86)); lathe(mat('#fffaf4', .9, sheen=1, bump=1, bscale=30), [(.88, -.12), (.99, -.04), (.88, .05)], sub=2, solid=.08)
        for k in range(8):
            a = 2*pi*k/8; ca, sa = cos(a), sin(a); tube(g, [(.9*ca, .9*sa, .4), (1.06*ca, 1.06*sa, .8), (.8*ca, .8*sa, 1.14), (.3*ca, .3*sa, 1.2), (0, 0, 1.1)], [.075, .06, .05, .045, .04]); [sphere(mat('#fffaf0', .12, sss=.3, coat=1, key='pearl'), .05, (r*ca, r*sa, z), seg=20) for r, z in ((1.05, .7), (.985, .9), (.76, 1.1))]
            col = ('#e8102c', '#0c9a5a')[k % 2]; sphere(mat(col, .02, trans=.6, ior=1.7, coat=1), .115, (.9*ca, .9*sa, .22), (1, 1, 1.15), seg=10); torus(g, .125, .025, (.9*ca, .9*sa, .22), (90, 0, math.degrees(a)+90)); aa = a+pi/8; sphere(mat('#fffaf0', .12, sss=.3, coat=1, key='pearl'), .055, (.91*cos(aa), .91*sin(aa), .22), seg=20)
        sphere(g, .15, (0, 0, 1.28)); box(g, (.07, .07, .34), (0, 0, 1.56), bevel=.02); box(g, (.24, .07, .07), (0, 0, 1.6), bevel=.02)
    # 証文：クッションの前へ垂れる
    def S(u, v):
        x = (u-.5)*1.9; y = -.55-1.15*min(v, .34)/.34-.5*max(0, v-.34); z = 1.07-.03*v-(max(0, v-.24)**1.25)*1.55
        if v < .06: a = (0.06-v)/.06*4.6; y = -.55+.12*sin(a); z = 1.07+.12-.12*cos(a)
        if v > .93: a = (v-.93)/.07*4.8; y = -.55-1.15-.5*.59-.13*(1-cos(a)); z = 1.07-.03-(.69**1.25)*1.55-.13*sin(a)+.02
        return (x, y, z+.015*sin(u*7+v*5))
    sheet(pap, S, 40, 90, .02, 1); ik = mat('#3a2a5a', .7)
    for r_ in range(6):
        v0 = .37+.075*r_; L_ = (.8, .72, .78, .6, .4, .0)[r_]
        if L_: P = [S(.14+L_*.92*k/60, v0+.008*sin(k*1.9)*q.uniform(.4, 1.5)) for k in range(61)]; tube(ik, [(p[0], p[1]-.022, p[2]+.012) for p in P], .0105, res=2)
    p = S(.76, .76); wx = mat('#c40a1e', .22, sss=.3, coat=.8, key='seal')
    with grab((p[0], p[1]-.06, p[2]+.02), (72, 0, 8)):
        for s in (-1, 1): sheet(mat('#e8b020', .4, sheen=.5), lambda u, v, s=s: (s*.1+(u-.5)*.16+s*.22*v, -.08-.62*v, -.03+.02*sin(v*9)), 6, 20, .01)
        blob(wx, [(.27*cos(a)*q.uniform(.9, 1.12), .27*sin(a)*q.uniform(.9, 1.12), 0, .085) for a in [2*pi*k/18 for k in range(18)]]+[(0, 0, 0, .3, .3, .06)], .016, sm=3); torus(wx, .2, .02, (0, 0, .06)); plate(wx, [(-.12, -.07), (.12, -.07), (.14, .08), (.06, 0), (0, .11), (-.06, 0), (-.14, .08)], .05, (0, 0, .065), bevel=.012)
    for k in range(16): coin((q.uniform(-2.2, 2.2), q.uniform(-2.7, -1.7), .08), (q.uniform(-20, 20), q.uniform(-20, 20), q.uniform(0, 360)), .19)
    sun((42, -14, -30), 2.6, '#fff0d0', 4); area((-4, -5, 6), (0, 0, 1.4), 720, 1.5, '#fff0d8'); area((4.5, -1, 4), (0, 0, 1.4), 420, 1.6, '#7aa8ff')
    camera((0, -10, 4.0), (0, 0, 1.52), 62, 3.5, (0, -.5, 1.4)); render('card6')

def compass_map():
    reset(); world_grad('#1a8aa0', '#7fd4cc', '#fff0c4', 1, '#d8f4f0', .5, (.0, .2, .8)); g = GOLD(); q = random.Random(12)
    cyc('#0f7f8c', '#0c7280', back=8, z=-.35)
    pap = mat('#f4dca2', .8, vary='#e2bd74', vscale=1.6, bump=.35, bscale=16, sss=.12, key='map'); sea_ = mat('#3fb4c4', .5, vary='#2a9ab4', vscale=2); 
    def Z(x, y): 
        f = .16*abs(((x+5.0) % 1.7)/.85-1)-.08; m = 0
        for a, b, h, s in ((-1.35, 1.5, 1.35, .3), (-.75, 1.95, .95, .26), (-1.9, 1.95, .8, .26), (1.4, 1.75, .55, .5), (1.75, -1.0, .3, .5)): m += h*math.exp(-((x-a)**2+(y-b)**2)/s)
        n = noise.noise(Vector((x*2.6, y*2.6, 3)))*.5+noise.noise(Vector((x*6, y*6, 1)))*.22; return f+m*(1+n*.9)
    def M(u, v):
        x, y = (u-.5)*5.1, (v-.5)*6.4; e = min(u, 1-u, v, 1-v); w = .035*noise.noise(Vector((x*3, y*3, 9))) if e < .02 else 0
        return (x+w, y+w, Z(x, y)+(.35*max(0, .1-(v))**1.2*9 if v < .1 else 0))
    sheet(pap, M, 260, 320, .02, 0)
    snow = mat('#fffaf0', .7, sss=.2); rock = mat('#c08a58', .85, vary='#8e6a9a', vscale=1.6, bump=.6, bscale=6)
    def cap(a, b, r, m, up, lo): sheet(m, lambda u, v: (lambda X, Y: (X, Y, Z(X, Y)+up))(a+r*v*cos(2*pi*u), b+r*v*sin(2*pi*u)), 90, 40, 0, 0)
    for a, b, r, s in ((-1.35, 1.5, .62, .2), (-.75, 1.95, .5, .15), (-1.9, 1.95, .5, .13)): cap(a, b, r, rock, .035, 0); cap(a, b, s, snow, .06, 0)
    tr = [mat(x, .7, sss=.2) for x in ('#2f9e58', '#58b848', '#1f8a66')]
    for k in range(120):
        x, y = q.gauss(1.3, .5), q.gauss(1.7, .5)
        if abs(x) < 2.45: z = Z(x, y); h = .16+.14*q.random(); cyl(q.choice(tr), .085, h*1.4, (x, y, z+h*.75), r2=.004, bevel=0, seg=14)
    def river(pts, m, r): P = smoothp(pts, 10); tube(m, [(p.x, p.y, Z(p.x, p.y)+.012) for p in P], r)
    river([(-1.0, 1.0, 0), (-1.7, .4, 0), (-2.0, -.5, 0), (-1.6, -1.4, 0), (-2.1, -2.3, 0), (-1.7, -3.1, 0)], mat('#1f9ac0', .15, coat=1), .05); red = mat('#d2222a', .5)
    P = smoothp([(2.0, .9, 0), (2.1, .1, 0), (1.75, -.9, 0), (1.9, -1.8, 0), (1.1, -2.45, 0), (.2, -2.4, 0)], 9)
    for k in range(0, len(P)-2, 3): tube(red, [(p.x, p.y, Z(p.x, p.y)+.03) for p in P[k:k+3]], .034)
    for a in (45, -45): box(red, (.52, .09, .05), (-.35, -2.4, Z(-.35, -2.4)+.05), (0, 0, a), bevel=.02)
    # 羅針盤：文字盤は眠った眼
    with grab((0, -.35, .42), (13, 0, 0), 1.12):
        lathe(g, [(.001, -.2), (1.1, -.2), (1.3, -.1), (1.34, .06), (1.3, .16), (1.18, .2), (1.12, .16), (1.1, .06)], sub=2)
        for k in range(48): a = 2*pi*k/48; box(g, (.05, .02, .16), (1.335*cos(a), 1.335*sin(a), .02), (0, 0, math.degrees(a)), bevel=.006)
        cyl(mat('#fff6de', .4, vary='#f6e4ba', vscale=3), 1.12, .04, (0, 0, .05), bevel=0); torus(g, .98, .014, (0, 0, .075)); ink_ = mat('#1c2f6a', .4)
        for k in range(72): a = 2*pi*k/72; L_ = .1 if k % 6 == 0 else .045; box(ink_, (L_, .012, .01), ((.95-L_/2)*cos(a), (.95-L_/2)*sin(a), .076), (0, 0, math.degrees(a)), bevel=0)
        for k in range(8):
            L_ = .82 if k % 2 == 0 else .5; mm = (mat('#1c4fb0', .3, coat=.6), mat('#e2a42a', .3, .4, coat=.6))[k % 2]; plate(mm, [(0, 0), (.1, .16), (0, L_), (-.1, .16)], .03, (0, 0, .08), (0, 0, k*45), bevel=.01)
        lid = mat('#f2b27c', .4, sss=.3, coat=.3, vary='#ee9f70', vscale=3, key='lid'); sphere(lid, .52, (0, 0, .12), (1, .64, .55)); lash = mat('#141c44', .35, coat=.4)
        tube(lash, [(.5*cos(a), -.02-.3*sin(a)**1.0, .14+.2*sin(a)) for a in [pi*k/14 for k in range(15)]], [.012+.024*sin(pi*k/14) for k in range(15)])
        for k in range(9): a = pi*(.1+.8*k/8); x, y = .5*cos(a), -.02-.3*sin(a); tube(lash, [(x, y, .13+.2*sin(a)), (x*1.14, y-.1*sin(a)-.02, .13+.12*sin(a)), (x*1.3, y-.24*sin(a)-.03, .2)], .021, .004)
        tube(lash, [(.44*cos(a), .06+.22*sin(a), .16+.24*sin(a)**.8) for a in [pi*(.12+.76*k/12) for k in range(13)]], .012); lathe(GLASS('#ffffff', 0, 1.12), [(1.1*cos(a), .14+.24*sin(a)) for a in [pi/2*k/10 for k in range(11)]], solid=.015, sub=1)
        with grab((0, 0, 0), (0, 0, 0)): cyl(g, .13, .2, (0, 1.42, 0), (90, 0, 0), bevel=.03); torus(g, .24, .045, (0, 1.72, 0), (0, 0, 0))
    for x, y, z, s, k in ((-1.9, 2.6, 1.35, .62, 2), (.6, 2.5, 1.7, .5, 5), (2.0, .4, .95, .42, 8), (-2.2, -1.6, .9, .4, 4), (1.9, -2.6, .75, .36, 11)): cloud((x, y, z), s, k)
    sun((40, -18, -38), 4.4, '#fff0cc', 3); area((-4, -4, 6), (0, 0, .4), 380, 1.5, '#fff2d8'); area((4, 3, 4), (0, 0, .4), 300, 2, '#7ff0ff')
    camera((0, -8.0, 7.2), (0, -.02, .2), 58, 4, (0, -.6, .6)); render('card7')

def gear(m, r, n, h, loc, rot, spokes=5):
    P = []
    for k in range(n):
        for d, rr in ((-.32, r*.87), (-.2, r), (.2, r), (.32, r*.87)): a = 2*pi*(k+d)/n; P.append((rr*cos(a), rr*sin(a)))
    H = []
    for k in range(spokes): a0, a1 = 2*pi*(k+.12)/spokes, 2*pi*(k+.88)/spokes; H.append([(r*.7*cos(a0+(a1-a0)*t/8), r*.7*sin(a0+(a1-a0)*t/8)) for t in range(9)]+[(r*.28*cos(a1-(a1-a0)*t/8), r*.28*sin(a1-(a1-a0)*t/8)) for t in range(9)])
    with grab(loc, rot) as gg: plate(m, P, h, bevel=min(h*.3, r*.05), holes=H); cyl(GOLD(), r*.13, h*1.9, bevel=.01); torus(m, r*.2, r*.03, (0, 0, h*.55))
    return gg.g
def clock():
    reset(); world_grad('#2a1c7a', '#e0567a', '#ffc27a', 1, '#ffc8b0', .42, (-.02, .2, .6), refl=('#c8c0f0', '#fff6ec', '#ff9a5c')); g = GOLD(); q = random.Random(21); navy = mat('#14205c', .25, coat=.7, key='nv'); cop = mat('#e07a4a', .24, 1, rvary=.08)
    water(44, 16, .22, 1, 9, '#5a2a8c', '#e0607a', wsize=.9, rough=.05, loc=(0, 4, -.6))
    with grab((0, 0, 2.1), (80, 0, 10), 1.0):
        inner = grab((0, 0, 0), (0, 0, 166)); inner.__enter__()
        lathe(g, [(.001, -.34), (1.2, -.34), (1.56, -.22), (1.66, 0), (1.56, .2), (1.46, .27), (1.36, .26), (1.32, .18)], sub=2, seg=160, f=lambda r, z, a: r+(.014*sin(a*90) if r > 1.62 else 0))
        cyl(mat('#fffaf0', .25, coat=.6), 1.34, .05, (0, 0, .14), bevel=0, seg=128); torus(g, 1.24, .018, (0, 0, .17)); torus(g, .7, .014, (0, 0, .17))
        for k in range(60): a = 2*pi*k/60; box(navy, (.07 if k % 5 == 0 else .035, .022 if k % 5 == 0 else .01, .012), (1.18*cos(a), 1.18*sin(a), .172), (0, 0, math.degrees(a)), bevel=0)
        for k, s_ in enumerate(('XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')): a = pi/2-2*pi*k/12; text(navy, s_, .25, .012, (.95*cos(a), .95*sin(a), .175), (0, 0, math.degrees(a)-90), font=FONT, bevel=.002)
        cyl(mat('#1c1440', .5), .56, .06, (0, 0, .15), bevel=0); torus(g, .56, .035, (0, 0, .18)); gear(g, .34, 16, .05, (-.14, .1, .2), (0, 0, 0)); gear(cop, .25, 12, .05, (.27, -.14, .22), (0, 0, 9), 4); gear(SILVER(), .19, 12, .04, (-.06, -.34, .23), (0, 0, 0), 4); sphere(mat('#e8143c', .03, trans=.6, ior=1.7, coat=1), .05, (-.14, .1, .26))
        blue = mat('#1546d8', .16, .75, coat=.6)
        for L_, a, w in ((.78, 28, .075), (1.1, -96, .055)):
            with grab((0, 0, .32), (0, 0, a)): plate(blue, [(-w*.4, -.2), (w*.4, -.2), (w*.5, .1), (w*1.5, L_*.52), (w*.5, L_*.66), (0, L_), (-w*.5, L_*.66), (-w*1.5, L_*.52), (-w*.5, .1)], .03, bevel=.01, holes=[[(0, L_*.36), (w*.8, L_*.52), (0, L_*.6), (-w*.8, L_*.52)]])
        sphere(g, .075, (0, 0, .34)); lathe(GLASS('#ffffff', 0, 1.1), [(1.34*cos(a), .24+.2*sin(a)) for a in [pi/2*k/10 for k in range(11)]], solid=.015, sub=1)
        inner.__exit__()
        lathe(g, [(.16, 1.6), (.16, 1.78), (.24, 1.82), (.26, 2.0), (.2, 2.1), (.001, 2.12)], rot=(-90, 0, 0), sub=1, f=lambda r, z, a: r+(.02*sin(a*18) if z > 1.8 else 0)); torus(g, .36, .05, (0, 2.24, 0), (0, 0, 0))
    # 鎖
    P = smoothp([(.32, .1, -.1), (.7, -.4, -.35), (1.7, -.3, .5), (2.15, .4, 2.0), (1.95, .9, 3.6), (1.2, 1.3, 4.9), (.2, 1.6, 5.8), (-1.4, 1.9, 6.6)], 9); d = 0; last = P[0]; n = 0
    for i in range(1, len(P)):
        d += (P[i]-P[i-1]).length
        if d > .165: d = 0; dr = (P[i]-P[i-1]).normalized(); o = torus(g, .1, .026, P[i], scale=(1.35, .85, 1)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = dr.to_track_quat('X', 'Z') @ Quaternion((1, 0, 0), (n % 2)*pi/2); n += 1
    # 巻き戻る渦に乗る歯車と砂
    sand = mat('#ffd878', .35, .6)
    for k in range(900): t = q.random(); a = t*4.6*pi+q.gauss(0, .12); r = 1.95+1.25*t; sphere(sand, .008+.02*q.random()**2, (r*cos(a)+q.gauss(0, .06), .5+q.gauss(0, .3)+t*.6, 2.15+r*sin(a)*.98+q.gauss(0, .06)), seg=8)
    for x, y, z, r, n, m, rot in ((-1.75, .2, 4.35, .42, 18, g, (70, 20, 0)), (1.55, .4, 4.75, .3, 14, cop, (60, -30, 0)), (-2.0, -.2, 1.0, .3, 14, cop, (75, 30, 10)), (-.5, .9, 5.35, .24, 12, SILVER(), (50, 10, 0)), (1.75, -.6, .9, .24, 12, g, (80, -25, 0)), (-2.25, .8, 2.9, .2, 12, SILVER(), (60, 40, 0))): gear(m, r, n, .08, (x, y, z), rot)
    pk = mat('#ffd0c4', .9, sss=.6, sssr=(1, .6, .6), sscale=.35, bump=.3, bscale=9, key='pcl'); [cloud((x, y, z), s, k, pk) for x, y, z, s, k in ((-4.6, 13, -.2, 2.2, 2), (4.8, 14, .1, 2.6, 5), (0, 20, .0, 3.2, 8), (4.2, 14, 7.4, 1.5, 9), (-4.2, 13, 6.6, 1.2, 12))]
    sun((58, -10, -42), 4.6, '#ffc890', 2); area((-4.5, -5, 5), (0, 0, 2), 480, 1.5, '#fff0e0', gloss=True); area((4.5, 1, 2), (0, 0, 2), 420, 2, '#8a7aff', gloss=False)
    camera((0, -11, 2.6), (0, 0, 2.25), 60, 3, (0, -.4, 2)); render('card8')

def leaf():
    reset(exposure=0); world_grad('#3a1c9c', '#a05ae0', '#ffc4d8', 1, '#e0ccff', .5, (-.02, .2, .62), refl=('#c8b8f8', '#fffaf0', '#ffd49a')); q = random.Random(31); g = GOLD(); 
    water(46, 17, .16, .9, 4, '#4a3ad0', '#ff9ad0', wsize=.8, rough=.04, loc=(0, 4, 0), warp=lambda x, y: .05*cos(6*math.hypot(x, y+4))*math.exp(-.45*math.hypot(x, y+4)))
    lf = mat('#ffcb52', .2, 1, bump=.25, bscale=7, rvary=.08, key='leafgold')
    # 葉：縁を波打たせ、葉脈を打ち出す
    def LF(u, v):
        t = v; w = 1.28*sin(pi*min(1, t**.86))**.8*(1-.1*t); s = (u-.5)*2; x = s*w*(1+.03*sin(t*60)*abs(s)**6); y = 3.6*t
        vein = 0
        for k in range(8): d = (t-(.08+.105*k)-abs(s)*.13)*3.6; vein += .055*math.exp(-(d/.035)**2)*(1-abs(s)**3)
        z = .34*abs(s)**1.5-.12*sin(t*5.5)*s-.35*(t-.5)**2*2+.085*math.exp(-(s*w/.045)**2)+vein+.05*sin(t*22+s*3)*abs(s)**3
        return (x, -z, y)
    with grab((0, 0, 1.55), (4, 9, 12)):
        sheet(lf, LF, 160, 420, .025, 0); tube(g, [(0, .12, .06), (0, .1, -.2), (.08, .02, -.55), (.24, -.05, -.85)], [.05, .055, .05, .075])
        for k in range(8):
            for s in (-1, 1): 
                pts = [LF(.5+.5*s*j/10*.92, min(.995, .08+.105*k+.13*j/10*.92)) for j in range(11)]; tube(g, [(a, b-.02, c_) for a, b, c_ in pts], .024, .006)
        tube(g, [(LF(.5, j/30)[0], LF(.5, j/30)[1]-.02, LF(.5, j/30)[2]) for j in range(31)], .045, .008)
        for k in range(26): u, v = q.uniform(.15, .85), q.uniform(.12, .85); a, b, c_ = LF(u, v); r = .03+.05*q.random()**2; sphere(GLASS('#ffffff', 0, 1.33), r, (a, b-r*.5, c_), seg=24)
    # 小島と若い芽
    with grab((0, .1, 0)):
        blob(mat('#5a3f7c', .85, vary='#7a5a9c', vscale=2, bump=.8, bscale=5), [(0, 0, -.1, 1.15, .9, .36), (.5, .1, -.05, .7, .6, .3), (-.6, .1, -.1, .7, .6, .3)], .05, disp=(.12, .3)); blob(mat('#3f9e58', .85, vary='#6cc85c', vscale=3), [(0, 0, .2, 1.02, .78, .17), (.45, .08, .18, .62, .5, .15), (-.52, .06, .16, .6, .5, .15)], .04, disp=(.04, .3))
        pts = [(q.gauss(0, .5), q.gauss(-.05, .33), .32) for _ in range(900)]; grass(mat('#5cc85a', .6, vary='#2f9a50', vscale=3, sss=.2), [p for p in pts if (p[0]/1.05)**2+(p[1]/.7)**2 < 1], .16, 4, w=.008)
        for k in range(26): a = q.random()*2*pi; r = q.random()**.5; flower(q.choice(('#ffffff', '#ff9ad0', '#ffd44a', '#b88cff')), (1.0*r*cos(a), .7*r*sin(a), .42), .065, (-25, 0, 0), layers=1)
    halo = mat('#ffe9a8', .3, 1, emit=.5, ecolor='#ffd878'); torus(halo, 2.15, .014, (0, .7, 3.3), (90, 0, 0)); torus(halo, 2.3, .007, (0, .7, 3.3), (90, 0, 0))
    for k in range(36): a = 2*pi*k/36; L_ = .3 if k % 3 == 0 else .14; r0 = 2.38; tube(halo, [(r0*cos(a), .7, 3.3+r0*sin(a)), ((r0+L_)*cos(a), .7, 3.3+(r0+L_)*sin(a))], .012, .002)
    for k in range(170): x, y, z = q.gauss(0, 1.6), q.uniform(-1.5, 2), q.uniform(.3, 6.8); sphere(mat('#ffe9a0', .3, emit=2.2, ecolor='#ffd870', key='sp'), .008+.024*q.random()**3, (x, y, z), seg=10)
    pk = mat('#ffe0f0', .9, sss=.6, sssr=(1, .7, .9), sscale=.35, bump=.3, bscale=9, key='pcl2'); [cloud((x, y, z), s, k, pk) for x, y, z, s, k in ((-4.6, 13, 0, 2.3, 2), (4.8, 14, 0, 2.6, 5), (0, 20, 0, 3.4, 8), (4.3, 14, 7.2, 1.5, 9), (-4.4, 13, 6.4, 1.4, 12))]
    sun((50, 14, 36), 4.4, '#ffe6c0', 2); area((-4, -5, 5), (0, 0, 3), 520, 1.5, '#fff4e0', gloss=True); area((4.5, 1, 3), (0, 0, 3), 420, 2, '#c08aff', gloss=False); area((0, 4, 4), (0, 0, 3), 300, 2, '#ffd070', gloss=False)
    camera((0, -11.5, 2.7), (0, 0, 2.72), 58, 3.5, (0, -.3, 3)); render('card9')

ALL = [bell, heart_card, purse, bomb, twins, coffin, iou, compass_map, clock, leaf]
if __name__ == '__main__':
    for i, f in enumerate(ALL):
        if want(str(i)): f()
