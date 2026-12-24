"""札合わせのための絵：円座の中の景色、闘技場の相手3人、型を表す小物2つ"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import lib, chars, ui
from chars import skin, hairm, cloth, head, face, brow, mouth, lock, scalp, torso, lapels, crown, base
GOLD = chars.GOLD if hasattr(chars, 'GOLD') else ui.GOLD

def ring():
    """砂の上に立ち、向かいの客席を見上げる"""
    reset(3200, 2000, 150); world_grad('#2f8ff0', '#9fdcff', '#fff2d4', 1, '#cfe6ff', .75, stops=(.0, .12, .6), refl=('#2f8ff0', '#9fdcff', '#fff6e0')); sun((46, 10, 38), 4.6, '#fff0d2', 1.2)
    camera((0, -9.2, 2.5), (0, 3, 2.35), 30, 7, (0, 2, 1.5)); g = GOLD(); q = random.Random(11)
    st = mat('#f2a562', .85, vary='#dc8242', vscale=2, bump=.5, bscale=5, key='st'); wh = mat('#fff0d6', .75, vary='#f4dcb4', vscale=2, bump=.3, bscale=5, key='wh'); dk = mat('#8a4524', .9, vary='#743618', vscale=2)
    sd = mat('#f8d292', .95, vary='#ffe6b4', vscale=1.4, bump=.9, bscale=9, key='sd'); cyl(sd, 30, .1, (0, 0, -.05), bevel=0, seg=200)
    red = mat('#e2303c', .75, sheen=.5, key='red'); sea_ = mat('#0f8ea6', .75, sheen=.5, key='teal'); yel = mat('#ffc21c', .75, sheen=.5, key='yel'); R0 = 8.2
    lathe(dk, [(R0, -.1), (R0, 1.15)], sub=0, seg=200, solid=.05); lathe(wh, [(R0-.06, 1.1), (R0-.06, 1.3), (R0+.32, 1.3), (R0+.32, 1.1)], sub=0, seg=200, solid=.04); lathe(wh, [(R0-.05, 0), (R0-.05, .16)], sub=0, seg=200, solid=.05)
    for k in range(5): z = .95+.52*k; r = R0+.35+.72*k; lathe(st if k % 2 else wh, [(r, z-.4), (r, z+.06), (r+.74, z+.06)], sub=0, seg=200, solid=.03)
    top = R0+.35+.72*5; lathe(st, [(top, 3), (top, 5.3), (top-.18, 5.3), (top-.18, 5.55), (top+.4, 5.55)], sub=0, seg=200, solid=.05)
    for k in range(34):   # 回廊の窓
        a = pi*(-.12+1.24*k/33); x, y = top*cos(a), top*sin(a)
        with grab((x*.985, y*.985, 3.35), (0, 0, math.degrees(a)-90)): box(dk, (.62, .1, 1.1), (0, 0, .5), bevel=.03); cyl(dk, .31, .1, (0, 0, 1.05), (90, 0, 0), bevel=.01)
        if k % 2 == 0:
            with grab((x, y, 5.5), (0, 0, math.degrees(a)-90)): cyl(g, .04, 1.5, (0, 0, .7), seg=16); sphere(g, .1, (0, 0, 1.5), seg=24); m = (red, yel, sea_)[k//2 % 3]; sheet(m, lambda u, v: (.05+1.15*u, .1*sin(u*7)*u, 1.38-.6*v*(1-.75*u)-.3*u*.6), 24, 8, .015)
    # 円座の名の由来。鯨のあばら骨が客席を跨いで立つ
    bone = mat('#fff6e2', .55, sss=.3, vary='#f0dcb8', vscale=2.5, bump=.35, bscale=6, coat=.15, key='bone')
    for k in range(6):
        a = pi*(.1+.8*k/5); c, s = cos(a), sin(a); tube(bone, [((R0-.15)*c, (R0-.15)*s, .0), ((R0+.0)*c, (R0+.0)*s, 1.9), ((R0-.1)*c, (R0-.1)*s, 4.2), ((R0-1.0)*c, (R0-1.0)*s, 6.1), ((R0-2.5)*c, (R0-2.5)*s, 7.4)], [.36, .27, .24, .19, .05])
        sphere(bone, .44, ((R0-.15)*c, (R0-.15)*s, .1), (1, 1, .7), seg=40)
    # 客席。丸い人形が、思い思いに体を傾けて見ている
    cs = [cloth(c) for c in ('#e8404a', '#ffb51e', '#1f86dc', '#17a27c', '#8a4ad0', '#ff7fae', '#fff4e0')]; sk = [mat(c, .5, sss=.3, key='sk'+c) for c in ('#ffd0ac', '#f0b080', '#c98458', '#ffdcc4')]; hr = [mat(c, .55, key='hr'+c) for c in ('#3a2418', '#1c2038', '#c8642a', '#f0c050', '#eef0f4', '#d84a4a')]
    for row in range(5):
        z = 1.04+.52*row; r = R0+.68+.72*row; n = 38+4*row
        for k in range(n):
            if q.random() < .1: continue
            a = pi*(-.06+1.12*(k+q.uniform(-.2, .2))/n); h = q.uniform(.85, 1.15); up = q.random() < .22
            with grab((r*cos(a), r*sin(a), z), (q.uniform(-6, 6), q.uniform(-8, 8), math.degrees(a)-90), h):
                b = q.choice(cs); sphere(b, .2, (0, 0, .17), (1, .8, 1.15), seg=20); sphere(q.choice(sk), .15, (0, .0, .5), seg=20); sphere(q.choice(hr), .162, (0, .03, .535), (1, 1, .92), seg=20)
                if up: [tube(b, [(.16*s, 0, .26), (.3*s, 0, .48), (.27*s, 0, .72)], .05, res=3) for s in (-1, 1)]
    for s in (-1, 1):   # 手前の篝火
        with grab((s*5.0, 1.2, 0)): lathe(g, [(.001, 0), (.5, 0), (.42, .1), (.16, .25), (.12, 1.5), (.2, 1.62), (.55, 1.85), (.58, 2.0), (.5, 2.0)], sub=1, seg=64); blob(mat('#ff7a10', .5, emit=.9, ecolor='#ff6a08', key='fire'), [(0, 0, 2.1, .32), (.05, 0, 2.45, .24), (-.03, 0, 2.75, .15), (.02, 0, 3.0, .08)], .04, sm=6); blob(mat('#ffd23c', .5, emit=1.1, ecolor='#ffc020', key='fire2'), [(0, -.24, 2.08, .2), (.03, -.2, 2.34, .13), (0, -.16, 2.55, .06)], .03, sm=5)
    plate(cloth('#2c3aa8', '#22309a'), [(-1.0, 0), (1.0, 0), (1.0, -2.0), (0, -2.55), (-1.0, -2.0)], .05, (0, top-.35, 5.5), (90, 0, 0), bevel=.02); plate(g, [((.62 if k % 2 == 0 else .27)*sin(pi*k/5), (.62 if k % 2 == 0 else .27)*cos(pi*k/5)) for k in range(10)], .06, (0, top-.42, 4.4), (90, 0, 0), bevel=.02)
    for i in range(9): cloud((-26+6.4*i, 34+q.uniform(-3, 6), q.uniform(8, 17)), q.uniform(2.6, 4.6), 60+i, res=.07)
    lib.render('ring')

def yohei():
    """前座：藁で編んだ大きな人形。木の釦の目と、赤い糸の口"""
    base(.02, 78); g = GOLD(); straw = mat('#f2cb74', .75, vary='#dba543', vscale=7, bump=1.0, bscale=30, stretch=(1, 1, .18), key='straw'); dark = mat('#c08a34', .8, bump=.9, bscale=30, stretch=(1, 1, .2), key='strawd')
    blob(straw, [(0, .02, .1, 1.04, .94, .98), (-.4, -.2, -.38, .55, .55, .48), (.4, -.2, -.38, .55, .55, .48)], .035, sm=12)
    for z, r, k in ((.62, .86, 0), (.24, 1.05, 1), (-.62, .9, 2)): rope(dark, [(r*.99*cos(a), .02+r*.92*sin(a), z+.02*sin(3*a+k)) for a in [2*pi*j/40 for j in range(41)]], .05, twist=22, strands=3, n=3)
    red = mat('#e02c36', .6, sheen=.5, bump=.3, bscale=40, key='thread'); wood = mat('#8a4a22', .35, vary='#6a3414', vscale=5, bump=.2, coat=.6, key='btn')
    for s in (-1, 1):   # 釦の目
        with grab((.4*s, -.98, .02), (84, 0, 14*s)): lathe(wood, [(.001, .03), (.17, .03), (.2, .07), (.26, .07), (.27, .0), (.24, -.05), (.001, -.05)], sub=2, seg=64); [sphere(mat('#2a1208', .8), .036, (x, y, .035), (1, 1, .4), seg=16) for x in (-.06, .06) for y in (-.06, .06)]; tube(red, [(-.06, -.06, .05), (.06, .06, .07)], .017); tube(red, [(-.06, .06, .05), (.06, -.06, .07)], .017)
        sphere(mat('#ff8a6a', .8, sheen=.6), .17, (.66*s, -.82, -.3), (1, .35, .75), (0, 0, 30*s), seg=32)
    P = [(x, -1.05+.34*x*x, -.44+.55*x*x) for x in [-.42+.84*k/10 for k in range(11)]]; tube(red, P, .026); [tube(red, [(x, y-.02, z-.075), (x, y-.02, z+.075)], .017) for x, y, z in P[1:-1:2]]
    q = random.Random(3)
    for k in range(46):   # 束ねた藁の髷
        a = 2*pi*q.random(); r = q.uniform(.02, .2); sp = q.uniform(.3, .8); tube(straw, [(r*cos(a), .05+r*sin(a), .95), (r*cos(a)*.8, .05+r*sin(a)*.8, 1.3), ((r+sp)*cos(a), .05+(r+sp)*.8*sin(a), 1.62+.35*q.random())], [.035, .03, .008], res=3)
    torus(red, .2, .07, (0, .05, 1.24))
    for k in range(26): a = pi+pi*(k+.5)/26; x = 1.0*cos(a); y = .05+.9*sin(a); tube(straw, [(x*.82, y*.86, -.72), (x*1.02, y*1.04, -.98), (x*1.2, y*1.2, -1.2-.1*q.random())], [.045, .04, .012], res=3)
    torso(cloth('#2a6fc0', '#1f5aa6'), 1.0); wh = cloth('#fff6e4')
    for s in (-1, 1): rope(dark, [(.72*s, -.3, -1.2), (.4*s, -.62, -1.7), (0, -.74, -2.3)], .09, twist=10, strands=3)
    plate(wh, [(-.3, .3), (.3, .3), (.3, -.3), (-.3, -.3)], .05, (.0, -.72, -2.1), (82, 0, 0), bevel=.03); render('yohei')

def ocho():
    """中堅：左右で顔の違う役者。片側だけ白い蝶の面をかぶる"""
    base(.02, 72); sk = skin('#ffd8bc', 'oc', '#ff6f7a', .55); h = hairm('#1c1838', '#100c26', 'oc'); g = GOLD(); head(sk, .03, .95, nose=.8); face('#8a3ae0', (2, 0), 30, 40, sk, only=1); brow(h, .0, .06, .032, arc=.07); scalp(h, front=.32)
    mk = mat('#fffaf4', .12, coat=1, sss=.1, key='omote'); blk = mat('#181024', .3, coat=.5, key='sumi'); red = mat('#e01c3c', .25, coat=.8, key='beni')
    # 顔の丸みに沿わせた、右半分だけの面
    def M(u, v): x = -.94*u-.0; zt = .52-.18*u*u; zb = -.78+.62*u**2.2; z = zt+(zb-zt)*v; y = -1.0+.02+.42*x*x+.34*max(0, -z-.12)**1.6+.16*max(0, z)**2; return (x, y-.05, z)
    sheet(mk, M, 40, 40, .05, 1); tube(g, [M(0, k/20) for k in range(21)], .024); tube(g, [M(k/20, 0) for k in range(21)], .02); tube(g, [M(k/20, 1) for k in range(21)], .02)
    f = lambda x, z: -1.10+.42*x*x+.34*max(0, -z-.12)**1.6
    tube(blk, [(x, f(x, .0), .0+.9*(x+.4)**2-.05) for x in [-.64+.48*k/10 for k in range(11)]], [.012+.036*sin(pi*(k+.5)/11) for k in range(11)]); tube(red, [(x, f(x, .3)+.02, .3-.5*(x+.4)**2*1.6+.03) for x in [-.62+.4*k/8 for k in range(9)]], [.01+.03*sin(pi*(k+.5)/9) for k in range(9)])
    for dx, dz, r in ((-.62, -.24, .055), (-.56, -.36, .04), (-.7, -.36, .035)): sphere(red, r, (dx, f(dx, dz), dz), (1, .3, 1), seg=24)
    tube(mat('#d01838', .25, coat=.8), [(.2*t, -.79+.12*t*t, -.49+.03*abs(t)*(1 if t < 0 else 2.2)) for t in [-1+2*k/10 for k in range(11)]], [.012+.036*sin(pi*(k+.5)/11) for k in range(11)])
    for k in range(7): x = -.84+1.68*k/6; lock(h, [(x*.1, .1, 1.17), (x*.72, -.55, 1.04), (x*1.02, -.93+.4*x*x, .72), (x*1.08, -.96+.5*x*x, .42-.16*abs(x))], .19, .45, tip=.2)
    for s in (-1, 1): lock(h, [(.7*s, -.2, .95), (1.02*s, -.36, .35), (1.0*s, -.5, -.35), (.86*s, -.62, -1.0)], .17, .5, tip=.1)
    crown(h, 14, [(.2, 1.15), (.85, .9), (1.12, .3), (1.1, -.4), (1.02, -1.1)], .3, .1, 3, -.1, pi+.1, flat=.45, tip=.4)
    blob(h, [(-.3, .15, 1.35, .42, .36, .34), (.3, .15, 1.35, .42, .36, .34), (0, .15, 1.58, .36, .32, .3)], .035, sm=8)
    wing = mat('#6a2ad8', .22, vary='#b04af0', vscale=1.6, coat=1, film=380, metal=.25, key='wing'); w2 = mat('#ff6ab4', .25, coat=1, film=300, key='wing2')
    for s in (-1, 1):   # 大きな蝶の髪飾り
        with grab((.0, -.22, 1.42), (6, -14*s, -8*s)):
            for m_, P_, sc, dy in ((wing, [(.1, .0), (.35, .55), (.85, .95), (1.35, .9), (1.42, .45), (1.0, .08), (.5, -.08)], 1, 0), (wing, [(.1, -.02), (.6, -.12), (1.0, -.38), (.95, -.75), (.6, -.72), (.25, -.35)], 1, .03), (w2, [(.42, .32), (.8, .66), (1.12, .64), (1.12, .42), (.8, .22)], 1, -.06), (w2, [(.45, -.22), (.75, -.36), (.72, -.56), (.5, -.48)], 1, -.04)):
                p = smoothp([Vector((x, z, 0)) for x, z in P_]+[Vector((P_[0][0], P_[0][1], 0))], 6); o = [(v.x*s, v.y) for v in p][:-1]; plate(m_, o if s > 0 else o[::-1], .05, (0, dy, 0), (90, 0, 0), bevel=.02)
            tube(g, [(.12*s, -.05, .05), (.7*s, -.06, .55), (1.3*s, -.04, .8)], .022); tube(g, [(.12*s, -.05, 0), (.6*s, -.05, -.3), (.8*s, -.04, -.62)], .02); [sphere(g, .06, (a*s, -.08, b), seg=20) for a, b in ((1.24, .78), (.8, -.6))]
    sphere(g, .13, (0, -.32, 1.42), (.8, .9, 1.7)); [tube(g, [(.03*s, -.35, 1.6), (.16*s, -.42, 1.86), (.3*s, -.44, 1.96)], .02) for s in (-1, 1)]
    torso(cloth('#7a1f9c', '#5e1480'), .84); 
    for w_, m_ in ((0, cloth('#fff4ec')), (.13, cloth('#ff7fb4')), (.27, cloth('#2a1450'))):
        for s in (-1, 1): sheet(m_, lambda u, v, s=s, w_=w_: (s*(.4+w_-(.46+w_*.5)*u*1.2)+(v-.5)*.2*s, -.16-.62*sin(min(1, u*1.35)*pi/2)+.03*(w_ == 0), -1.12-1.7*u+(v-.5)*.1), 30, 8, .06)
    for s in (-1, 1): 
        for k in range(3): flower(('#ff8ac0', '#ffd24a', '#ff8ac0')[k], (s*(.62+.14*k), -.5+.1*k, -1.85-.34*k), .17, (74, 0, 16*s), 5, '#ffffff', 1)
    render('ocho')

def nushi():
    """主：鯨の頭骨を兜にした、大きな番人"""
    base(.12, 70); sk = skin('#c88a5e', 'nu', '#b0502c', .3); g = GOLD(); h = hairm('#e8e2d8', '#bfb6a8', 'nu'); head(sk, .0, 1.06, nose=1.5); face('#ff9a10', (0, -2), 12, 30, sk, r=.2)
    bone = mat('#fff4dc', .5, sss=.35, vary='#e6cb9c', vscale=2, bump=.55, bscale=5, coat=.2, key='bone'); dk = mat('#2a1a18', .8)
    def H(u, v):   # 頭骨の兜。額の前へ鼻先が張り出す
        a = -.98*pi+1.96*pi*u; t = v*pi/2; c = cos(a); R = 1.26*cos(t)**.55; beak = .62*max(0, c)**5*(1-v)**.8; return (R*sin(a), .06-R*c*.98-beak, .36+1.12*sin(t)+.12*max(0, c)*(1-v)-.1*(1-v)*(1-max(0, c)))
    sheet(bone, H, 90, 40, .1, 1); E = [H(k/60, 0) for k in range(61)]; tube(bone, E, .1)
    for s in (-1, 1):   # 眼窩・歯・角
        sphere(dk, .23, (.55*s, -.98, .86), (1, .5, .8), (0, 0, 28*s), seg=32); torus(bone, .235, .06, (.55*s, -1.04, .86), (72, 0, 28*s), (1, .8, 1))
        for k in range(5): x = .14+.2*k; y = -1.76+.42*k**1.15*.72; cyl(bone, .075, .3, (x*s, max(y, -1.8)+.03, .28+.02*k), (180, 0, 0), r2=.015, bevel=.01, seg=20)
        tube(bone, [(.95*s, .1, .95), (1.45*s, .05, 1.1), (1.75*s, -.05, 1.55), (1.62*s, -.15, 2.05)], [.26, .22, .14, .02]); torus(g, .25, .05, (1.13*s, .09, 1.0), (0, 80, 0))
    tube(bone, [(0, -1.55, .72), (0, -1.0, 1.36), (0, 0, 1.6), (0, .8, 1.3)], [.05, .1, .1, .06])
    brow(h, -.1, .13, .08, arc=.0, L=.28); q = random.Random(2)
    for row, (n, y, z, L_) in enumerate(((11, -.5, -.42, 1.3), (9, -.78, -.52, 1.15), (7, -.92, -.62, .9))):   # 房の髭
        for k in range(n): t = -1+2*k/(n-1); x = t*(.86-.14*row); lock(h, [(x, y+.3*x*x, z+.32*t*t), (x*1.1, y-.12+.3*x*x, z-.35+.2*t*t), (x*.9+.05*q.uniform(-1, 1), y-.08+.2*x*x, z-L_*(1-.45*t*t))], .19, .6, tip=.06, cen=(0, 0, -.5))
    for s in (-1, 1): lock(h, [(0, -1.06, -.34), (.26*s, -1.12, -.38), (.56*s, -1.02, -.56), (.7*s, -.92, -.84)], .16, .7, root=.8, cen=(0, 0, -.4))
    torus(g, .1, .035, (0, -1.06, -1.32), (90, 0, 0))
    torso(cloth('#3a2458', '#2a1844'), 1.12); fur = cloth('#f4e6cc', '#dcc49c'); [blob(fur, [(s*(.35+.17*k), -.38+.12*k, -1.42-.05*k, .3, .3, .26) for k in range(5)], .04, sm=5, disp=None) for s in (-1, 1)]
    red = cloth('#b81c2c', '#94121f'); [blob(red, [(s*.95, .1, -1.95, .5, .5, .5), (s*1.1, .08, -2.6, .5, .55, .8)], .04, sm=6) for s in (-1, 1)]; sphere(g, .16, (0, -.8, -1.75), (1, .5, 1)); torus(g, .22, .04, (0, -.78, -1.75), (90, 0, 0)); render('nushi')

def i_hammer():
    ui.item(14); g = GOLD(); w = WOOD('#a8602c', '#6a3416'); st = mat('#c23a34', .35, vary='#a02420', vscale=3, bump=.15, coat=.7, key='hm')
    with grab((0, 0, .1), (0, 32, 0)):
        cyl(w, .15, 3.7, (0, 0, -.55), bevel=.05); [torus(mat('#fff0d0', .7), .165, .045, (0, 0, -1.4+.13*k)) for k in range(5)]; sphere(g, .24, (0, 0, -2.4), (1, 1, .8))
        with grab((0, 0, 1.25), (0, 90, 0)): lathe(st, [(.001, -1.1), (.78, -1.1), (.88, -1.0), (.8, -.6), (.74, 0), (.8, .6), (.88, 1.0), (.78, 1.1), (.001, 1.1)], sub=2); [torus(g, .86, .1, (0, 0, z)) for z in (-.86, .86)]; [cyl(mat('#ffe2a8', .4, coat=.5), .62, .06, (0, 0, z), bevel=.02) for z in (-1.12, 1.12)]
        plate(g, [((.4 if k % 2 == 0 else .17)*sin(pi*k/5), (.4 if k % 2 == 0 else .17)*cos(pi*k/5)) for k in range(10)], .08, (0, -.78, 1.25), (90, 0, 0), bevel=.025)
def i_hook():
    ui.item(12.5, (0, 0, .1)); g = GOLD(); sv = mat('#dfe8f4', .18, 1, bump=.05, key='sv'); r = mat('#1f9a74', .7, bump=.5, bscale=30, key='rp')
    with grab((.1, 0, .2), (0, -18, 0)):
        for a in (-1, 1): tube(sv, [(0, -.1, .9), (.05*a, -.1, -.5), (.35*a, -.1, -1.15), (.95*a, -.1, -1.2), (1.35*a, -.1, -.6), (1.3*a, -.1, -.1)], [.15, .17, .19, .18, .13, .01]); plate(sv, [(.0, .5), (.24*a, -.12), (-.18*a, -.05)] if a < 0 else [(.0, .5), (-.18, -.05), (.24, -.12)], .12, (1.31*a, -.1, -.35), (90, 0, 0), bevel=.03)
        tube(sv, [(0, -.35, .5), (0, -.5, -.6), (0, -.8, -.95), (0, -1.0, -.4)], [.12, .16, .13, .01]); cyl(g, .24, .4, (0, -.1, .85), bevel=.06); torus(g, .3, .09, (0, -.1, 1.35), (90, 0, 0))
    rope(r, [(-.3, -.05, 1.75), (.5, .15, 2.2), (1.4, .2, 1.7), (1.35, .3, .7), (.4, .5, .3), (-1.2, .5, .6), (-1.9, .3, -.2), (-1.7, .1, -1.4), (-1.1, 0, -2.0)], .13, twist=16, strands=3)

if __name__ == '__main__':
    for n in sys.argv[sys.argv.index('--')+1:]:
        globals()[n]()
        if n.startswith('i_'): lib.render(n)
