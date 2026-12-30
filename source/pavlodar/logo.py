import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
f=TTFont(sys.argv[1]);gs=f.getGlyphSet();cm=f.getBestCmap()
def linea(t,x,y,w,h):
    adv=0;b=[1e9,1e9,-1e9,-1e9];pos=[]
    for c in t:
        g=gs[cm[ord(c)]];p=BoundsPen(gs);g.draw(p);pos.append((g,adv))
        if p.bounds:q=p.bounds;b=[min(b[0],q[0]+adv),min(b[1],q[1]),max(b[2],q[2]+adv),max(b[3],q[3])]
        adv+=g.width+30
    sx,sy=w/(b[2]-b[0]),h/(b[3]-b[1]);pen=SVGPathPen(gs,lambda v:('%.1f'%v).rstrip('0').rstrip('.'))
    for g,a in pos:g.draw(TransformPen(pen,(sx,0,0,-sy,x+(a-b[0])*sx,y+b[3]*sy)))
    return pen.getCommands()
def svg(n,W,H,lineas):
    d=''.join(linea(*l) for l in lineas)
    capas=''.join(f'<use href="#l" x="{i}" y="{i*.6:.1f}"/>' for i in range(16,0,-2))
    open('dist/'+n,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 {W} {H}" role="img" aria-label="Pavlodar Life"><defs><linearGradient id="c" x2="0" y2="1"><stop stop-color="#fffdf7"/><stop offset="1" stop-color="#dcd5c9"/></linearGradient><path id="l" d="{d}"/></defs><g fill="#2b3338">{capas}</g><use href="#l" fill="url(#c)"/></svg>\n')
svg('logo-pavlodar.svg',1075,414,[('PAVLODAR',0,0,1050,270),('LIFE',415,300,290,98)])
svg('logo-pavlodar-alto.svg',718,544,[('PAVLODAR',62,20,574,290),('LIFE',192,345,314,160)])
