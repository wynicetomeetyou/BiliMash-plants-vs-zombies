import math
import random
import re
from pathlib import Path

from PIL import Image

from art import canvas, gradient, icons, save, tune

EXT=Path(__file__).resolve().parents[1]/'extension'
ASSETS=EXT/'pvz/assets'
INK='#142d4b'
MINT='#71e4d4'
GLOW='#ddfff0'
FOAM='#cbf1e8'
LILAC='#ad9be6'
CORAL='#ef897e'
GOLD='#f6d483'
NAVY='#1e536d'
CORAL_TYPES={
    'sunflower':('Lantern',GOLD), 'peashooter':('Spire',MINT), 'wallnut':('Barrier',LILAC),
    'repeater':('Twin','#80d4f2'), 'cherrybomb':('Pulse',CORAL),
    'gatlingpea':('Array','#a9eaa2'), 'chomper':('Sink','#b8a0e1'),
}


def put(file, image): save(image,ASSETS/file)


def panel(w,h,inside=FOAM,edge=NAVY):
    image,d=canvas(w,h)
    d.rounded_rectangle((1,1,w-2,h-2),max(3,min(w,h)//5),fill=edge)
    margin=max(2,min(w,h)//10)
    d.rounded_rectangle((margin,margin,w-margin-1,h-margin-1),max(2,min(w,h)//7),fill=inside,outline=INK,width=1)
    return image,d


def diamond(d,x,y,r,color,outline=INK):
    d.polygon([(x,y-r),(x+r,y),(x,y+r),(x-r,y)],fill=color,outline=outline,width=max(1,r//6))


def diver(frame, length, state, part):
    image,d=canvas(118,96)
    phase=frame/max(1,length-1)
    y=41+round(4*math.sin(math.tau*phase*(2 if state=='run' else 1)))
    x=47+(round(9*math.sin(math.pi*phase)) if state=='attack' else 0)
    if state in ('dieboom','die','dying'):
        y+=round(12*phase)
    if part=='head':
        image,d=canvas(40,39)
        diamond(d,19,19,13,LILAC)
        d.ellipse((14,14,24,24),fill=MINT,outline=INK,width=2)
        image.putalpha(image.getchannel('A').point(lambda a: round(a*(1-phase*.68))))
        return image
    d.ellipse((x-32,73,x+35,84),fill=(10,29,50,65))
    if state=='dieboom':
        r=11+round(31*phase)
        for j in range(8):
            a=math.tau*j/8+phase
            diamond(d,x+math.cos(a)*r,y+math.sin(a)*r,5,GOLD if j%2 else CORAL)
    d.rounded_rectangle((x-20,y-13,x+32,y+15),12,fill=NAVY,outline=INK,width=3)
    d.polygon([(x-18,y-11),(x-32,y-18),(x-35,y-6),(x-24,y+1),(x-34,y+11),(x-29,y+20),(x-14,y+12)],fill=CORAL,outline=INK,width=3)
    d.rounded_rectangle((x+21,y-16,x+42,y+17),8,fill=LILAC,outline=INK,width=3)
    d.line((x-6,y+14,x+6,y+22,x+25,y+22),fill=INK,width=4)
    if part!='body':
        d.ellipse((x-9,y-17,x+31,y+13),fill='#26405e',outline=INK,width=3)
        diamond(d,x+8,y-3,10,MINT)
        d.line((x+4,y-3,x+11,y-3),fill=GLOW,width=2)
    d.line((x+27,y-15,x+32,y-24,x+44,y-24),fill=INK,width=3)
    d.ellipse((x+40,y-28,x+49,y-20),fill=GOLD,outline=INK,width=2)
    if state in ('dieboom','die','dying'):
        image.putalpha(image.getchannel('A').point(lambda a: round(a*(1-phase*.86))))
    return image


def module(name, state='idle', frame=0, length=1):
    kind,color=CORAL_TYPES[name]
    phase=frame/max(1,length-1)
    large=name=='cherrybomb' and state=='attack'
    if large:
        image,d=canvas(170,155)
        radius=17+55*phase
        d.ellipse((84-radius,77-radius,84+radius,77+radius),outline=(*bytes.fromhex('ffae82'),round(255*(1-phase*.88))),width=6)
        for i in range(10):
            t=math.tau*i/10+phase*.4
            diamond(d,84+radius*math.sin(t),77+radius*math.cos(t),6,GOLD if i%2 else CORAL)
        return image
    image,d=canvas(84,82)
    sway=round(3*math.sin(math.tau*phase))
    y=37+sway-(round(6*math.sin(math.pi*phase)) if state=='attack' else 0)
    d.ellipse((7,63,74,78),fill=(11,34,56,80))
    d.polygon([(11,57),(23,51),(61,52),(75,59),(64,72),(23,72)],fill=NAVY,outline=INK,width=3)
    d.line((21,66,65,66),fill=MINT,width=2)
    if kind=='Barrier':
        d.polygon([(18,55),(18,24),(30,11),(61,11),(70,27),(68,59),(50,68),(34,64)],fill=LILAC if state=='idleH' else '#8c7ea7',outline=INK,width=3)
        d.polygon([(25,28),(33,18),(49,18),(49,59),(26,53)],fill='#ece9f7',outline=INK,width=2)
        diamond(d,52,38,11,MINT)
        if state!='idleH': d.line([(33,24),(42,31),(34,41),(42,47),(39,60)],fill=INK,width=3)
        if state=='idleL': d.line([(60,19),(57,26),(65,37),(59,51)],fill=INK,width=2)
    elif kind=='Lantern':
        d.line([(39,60),(40,y),(23,y-11),(15,y-23)],fill=INK,width=8,joint='curve')
        d.line([(40,y+9),(52,y-5),(66,y-21)],fill=INK,width=8,joint='curve')
        for x,dy,r in [(17,-20,9),(41,-15,14),(65,-17,10)]:
            diamond(d,x,y+dy,r,GOLD);diamond(d,x,y+dy,max(4,r-5),GLOW)
        d.line((40,56,40,y+1),fill=CORAL,width=3)
    elif kind=='Pulse':
        d.polygon([(17,47),(32,19+sway),(54,18+sway),(69,43),(59,62),(29,61)],fill=CORAL,outline=INK,width=4)
        diamond(d,43,y+3,15,GOLD)
        d.arc((24,y-20,65,y+22),8,175,fill=GLOW,width=2)
        d.ellipse((39,9+sway,47,17+sway),fill=MINT,outline=INK,width=2)
    elif kind=='Sink':
        d.polygon([(21,y+14),(29,y-16),(43,y-24),(65,y-10),(68,y+16),(47,65),(30,62)],fill=LILAC,outline=INK,width=4)
        opening=11+round(12*math.sin(math.pi*phase)) if state=='attack' else 8
        d.ellipse((37,y-opening,71,y+opening),fill=INK,outline=GLOW,width=3)
        for i in range(3):
            d.polygon([(46+i*7,y-opening+2),(48+i*7,y-1),(51+i*7,y-opening+2)],fill=MINT)
        d.arc((17,y+4,58,70),0,125,fill=CORAL,width=3)
    else:
        count={'Spire':1,'Twin':2,'Array':4}[kind]
        d.polygon([(19,y+17),(23,y-7),(35,y-19),(59,y-14),(64,y+9),(51,y+23),(27,y+25)],fill=color,outline=INK,width=3)
        for i in range(count):
            offset=(i-(count-1)/2)*9
            d.rounded_rectangle((43,y-5+offset,77,y+4+offset),4,fill=color,outline=INK,width=2)
            d.line((67,y-2+offset,74,y-2+offset),fill=GLOW,width=2)
        diamond(d,31,y+7,7,GLOW)
        if state=='attack': diamond(d,77,y,5,GOLD)
    return image


def ocean(w,h):
    image,d=gradient(w,h,(15,76,109,255),(15,35,67,255));rng=random.Random(99)
    for i in range(5):
        x=w*(i+.2)/5
        d.polygon([(x,0),(x+w*.085,0),(x+w*.31,h),(x+w*.12,h)],fill=tuple((22+i*2,87+i*2,117+i*2)))
    d.polygon([(0,h*.76),(w*.21,h*.71),(w*.42,h*.79),(w*.69,h*.72),(w,h*.79),(w,h),(0,h)],fill='#23476b')
    d.polygon([(0,h*.88),(w*.15,h*.81),(w*.42,h*.88),(w*.74,h*.82),(w,h*.89),(w,h),(0,h)],fill='#3e6080')
    for _ in range(160):
        x=rng.randrange(w);y=rng.randrange(h);r=rng.randint(1,4)
        d.ellipse((x-r,y-r,x+r,y+r),outline='#77aabc' if y<h*.8 else '#648aa9',width=1)
    for x in (24,w-26,61,w-80):
        y=h-6
        for sign,dx in [(-1,31),(1,34),(1,8)]:
            d.line([(x,y),(x+sign*dx*.5,y-54),(x+sign*dx,y-95)],fill=CORAL if x%2 else '#6fb7ae',width=9,joint='curve')
            d.ellipse((x+sign*dx-5,y-102,x+sign*dx+5,y-92),fill=GOLD)
    return image


def decorate():
    put('background1.jpg',ocean(1040,650));put('coverBg.jpg',ocean(980,600))
    image,d=canvas(220,60);d.rounded_rectangle((3,3,217,56),20,fill=NAVY,outline=INK,width=4);diamond(d,44,30,18,MINT);diamond(d,112,30,19,GOLD);diamond(d,179,30,18,LILAC);put('LogoLine.png',image)
    put('button.png',panel(168,55)[0]);put('sunback.png',panel(122,56)[0]);put('ui/seed-bank.png',panel(630,123,'#b9ddd8')[0]);put('ui/wood-sign.png',panel(260,64)[0]);
    image,d=canvas(270,54);image.alpha_composite(panel(134,54,FOAM)[0],(0,0));image.alpha_composite(panel(134,54,'#f0e9d0')[0],(135,0));put('ui/stone-button.png',image)
    image,d=canvas(180,44)
    for i in range(12):
        x=i*17-8;d.polygon([(x,43),(x+10,18),(x+15,38),(x+19,11),(x+21,43)],fill=(MINT if i%3 else CORAL),outline=INK,width=1)
    put('ui/grass.png',image);put('ui/leaves.png',image)
    image,d=panel(114,114,FOAM)
    for row,r in [('top',0),('center',1),('bottom',2)]:
        for col,c in [('left',0),('middle',1),('right',2)]:
            put(f'ui/dialog_{row}{col}.png',image.crop((c*38,r*38,(c+1)*38,(r+1)*38)))
    pearl,d=canvas(58,58);d.ellipse((3,3,54,54),fill=GOLD,outline=INK,width=3)
    d.ellipse((10,10,47,47),fill='#fff5ce',outline=CORAL,width=2);diamond(d,28,28,12,'#ef9777')
    put('sun.gif',pearl)
    unit,d=canvas(65,55);d.rounded_rectangle((3,16,61,41),12,fill=MINT,outline=INK,width=3);d.ellipse((11,32,24,48),fill=INK);d.ellipse((42,32,55,48),fill=INK);diamond(d,32,25,10,CORAL);put('car.png',unit)
    shot,d=canvas(24,18);d.rounded_rectangle((2,5,21,12),3,fill=MINT,outline=INK,width=2);put('bullet.png',shot)
    effect,d=canvas(34,34);diamond(d,17,17,13,GOLD);diamond(d,17,17,7,GLOW);put('bullet_hit.png',effect)
    for name,color in [('lastWave',GOLD),('zombieWon',CORAL)]:
        image,d=panel(244,70,FOAM)
        for x in [45,120,192]:diamond(d,x,35,17+(x==120)*5,color)
        put(name+'.png',image)
    icon,d=canvas();d.rounded_rectangle((13,17,84,76),22,fill=NAVY,outline=INK,width=4);diamond(d,49,46,23,MINT);diamond(d,49,46,12,GOLD)
    icons(EXT/'icons',icon,INK,MINT,NAVY)


def figures():
    # Read only this project's runtime registry so frame count stays in sync.
    registry=(EXT/'pvz/js/common.js').read_text(encoding='utf-8')
    for prefix,path_length in re.findall(r"path:\s*'([^']+)\*\.png'\s*,\s*len:\s*(\d+)",registry):
        folder=prefix.split('/')
        for frame in range(int(path_length)):
            if folder[0]=='plants':image=module(folder[1],folder[2],frame,int(path_length))
            elif folder[0]=='zombies':image=diver(frame,int(path_length),folder[1],folder[2] if len(folder)==4 else '')
            else:
                image,d=canvas(118,60)
                for i in range(3):diamond(d,30+i*27,29,10+(frame==i)*4,GOLD if frame==i else MINT)
            put(prefix+f'{frame:02}.png',image)
    sections=re.findall(r"img:\s*'(cards/plants/[^']+)'\s*,\s*imgG:\s*'(cards/plants/[^']+)'",registry)
    for active,disabled in sections:
        name=Path(active).stem.lower()
        art=module(name,'idleH' if name=='wallnut' else 'idle').resize((61,58),Image.Resampling.LANCZOS)
        for is_disabled,file in enumerate((active,disabled)):
            image,d=panel(100,72,'#a9becb' if is_disabled else '#c1efe9')
            image.alpha_composite(art,(8,6));d.rounded_rectangle((65,13,89,24),4,fill=CORAL_TYPES[name][1],outline=INK,width=2)
            d.rounded_rectangle((65,48,91,61),3,fill=FOAM,outline=INK,width=1)
            put(file,image)


if __name__=='__main__':
    decorate();figures()
    tune(EXT/'pvz/audio/reef-tide.wav',[74,None,77,79,None,72,74,None,69,72,None,77,76,None,74,72,74,None,79,81,None,77,74,None,72,74,77,None,69,None,72,None],[(38,45,53),(36,43,52),(41,48,57),(43,50,60)],beat=.46)
