# Чистка спрайт-листов NPC: убирает «битые» одиночные пиксели и шум, ровняет край и контур.
import sys, collections
from PIL import Image
def lum(c): return 0.299*c[0]+0.587*c[1]+0.114*c[2]
def clean(im, colors=28, outline=True):
    im=im.convert('RGBA'); W,H=im.size
    # 1) альфа: только 0/255
    px=im.load()
    for y in range(H):
        for x in range(W):
            r,g,b,a=px[x,y]; px[x,y]=(r,g,b,255 if a>=128 else 0)
    # 2) общая палитра листа
    rgb=Image.new('RGB',(W,H),(0,0,0)); rgb.paste(im.convert('RGB'))
    q=rgb.quantize(colors=colors,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB')
    qp=q.load()
    for y in range(H):
        for x in range(W):
            if px[x,y][3]: px[x,y]=qp[x,y]+(255,)
    N8=[(-1,-1),(0,-1),(1,-1),(-1,0),(1,0),(-1,1),(0,1),(1,1)]; N4=[(0,-1),(-1,0),(1,0),(0,1)]
    def get(x,y): return px[x,y] if 0<=x<W and 0<=y<H else (0,0,0,0)
    # 3) одиночные «битые» пиксели: цвет, которого нет ни у одного соседа, меняем на самый частый соседний,
    #    если он не сильно отличается по яркости (глаза, блики и контур не трогаем)
    for _ in range(2):
        ch=[]
        for y in range(H):
            for x in range(W):
                c=px[x,y]
                if not c[3]: continue
                nb=[get(x+dx,y+dy) for dx,dy in N8]; op=[n for n in nb if n[3]]
                if len(op)<6 or any(n==c for n in op): continue
                best,cnt=collections.Counter(op).most_common(1)[0]
                if cnt>=3 and abs(lum(best)-lum(c))<70: ch.append((x,y,best))
        for x,y,c in ch: px[x,y]=c
    # 4) край силуэта: торчащие одиночные пиксели убираем, дырки затыкаем
    ch=[]
    for y in range(H):
        for x in range(W):
            n4=[get(x+dx,y+dy) for dx,dy in N4]; op=[n for n in n4 if n[3]]
            if px[x,y][3] and len(op)<=1: ch.append((x,y,(0,0,0,0)))
            elif not px[x,y][3] and len(op)==4: ch.append((x,y,collections.Counter(op).most_common(1)[0][0]))
    for x,y,c in ch: px[x,y]=c
    # 5) ровный тёмный контур по краю силуэта (затемнённый цвет самого пикселя)
    if outline:
        ch=[]
        for y in range(H):
            for x in range(W):
                c=px[x,y]
                if not c[3]: continue
                if any(not get(x+dx,y+dy)[3] for dx,dy in N4):
                    k=0.42 if lum(c)>70 else 0.75
                    ch.append((x,y,(int(c[0]*k*0.9+6),int(c[1]*k*0.85+4),int(c[2]*k+14),255)))
        for x,y,c in ch: px[x,y]=c
    return im
def clean2(im, colors=18, passes=2, tol=55):
    im=im.convert('RGBA'); W,H=im.size; px=im.load()
    for y in range(H):
        for x in range(W):
            r,g,b,a=px[x,y]; px[x,y]=(r,g,b,255 if a>=128 else 0)
    rgb=Image.new('RGB',(W,H)); rgb.paste(im.convert('RGB'))
    q=rgb.quantize(colors=colors,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB').load()
    for y in range(H):
        for x in range(W):
            if px[x,y][3]: px[x,y]=q[x,y]+(255,)
    def get(x,y): return px[x,y] if 0<=x<W and 0<=y<H else (0,0,0,0)
    # модальный фильтр 3×3: пиксель принимает цвет большинства вокруг, если отличие мягкое (фактура «шума»),
    # резкие детали — глаза, контур, блики — остаются
    for _ in range(passes):
        ch=[]
        for y in range(H):
            for x in range(W):
                c=px[x,y]
                if not c[3]: continue
                nb=[get(x+dx,y+dy) for dy in (-1,0,1) for dx in (-1,0,1) if dx or dy]
                op=[n for n in nb if n[3]]
                if len(op)<7: continue
                best,cnt=collections.Counter(op).most_common(1)[0]
                same=sum(1 for n in op if n==c)
                if best!=c and cnt>=4 and same<=2 and abs(lum(best)-lum(c))<tol: ch.append((x,y,best))
        for x,y,c in ch: px[x,y]=c
    N4=[(0,-1),(-1,0),(1,0),(0,1)]
    ch=[]
    for y in range(H):
        for x in range(W):
            op=[n for n in (get(x+dx,y+dy) for dx,dy in N4) if n[3]]
            if px[x,y][3] and len(op)<=1: ch.append((x,y,(0,0,0,0)))
            elif not px[x,y][3] and len(op)==4: ch.append((x,y,collections.Counter(op).most_common(1)[0][0]))
    for x,y,c in ch: px[x,y]=c
    # контур
    ch=[]
    for y in range(H):
        for x in range(W):
            c=px[x,y]
            if c[3] and any(not get(x+dx,y+dy)[3] for dx,dy in N4):
                k=0.4 if lum(c)>60 else 0.7
                ch.append((x,y,(int(c[0]*k*0.85+8),int(c[1]*k*0.8+5),int(c[2]*k+16),255)))
    for x,y,c in ch: px[x,y]=c
    return im



# Запуск: python3 tools/px-art/clean-sprites.py вход.png выход.png [...]
# Используется для листов NPC (colors=40, passes=2, tol=45). Лист Алёны не трогаем: он доведён вручную.
if __name__ == '__main__':
    for src, dst in zip(sys.argv[1::2], sys.argv[2::2]): clean2(Image.open(src), colors=40, passes=2, tol=45).save(dst)
