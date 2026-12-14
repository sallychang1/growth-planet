"""Generate original pixel landscapes and inventory sprites for the app."""
from PIL import Image, ImageDraw
from random import Random

rng = Random(831)
pick = rng.choice
num = rng.randint
ink = '382c2a'
wood = '88482c'
gold = 'ffc44a'


def canvas(w, h):
    global im, draw
    im = Image.new('RGBA', (w, h))
    draw = ImageDraw.Draw(im)


def box(x, y, w, h, c):
    draw.rectangle((x, y, x+w-1, y+h-1), '#'+c)


def save(file, size=None):
    pic = im.resize((size, size), Image.Resampling.NEAREST) if size else im
    pic.save('public/'+file+'.png', optimize=True)


def tree(x, y, k):
    box(x-k, y-9*k, 2*k, 9*k, '69402e')
    box(x-k, y-6*k, k, 6*k, 'a46538')
    for dx, dy, w, h in [(-5,-10,10,4),(-4,-12,8,4),(-2,-13,5,2)]:
        for i in range(w):
            for j in range(h):
                shade = min(5, j+(i>w*.62)+(dy==-10)+num(0,1))
                box(x+(i+dx)*k,y+(dy+j)*k,k,k,
                    ['c6e85a','92cb3c','72af32','489730','308236','276333'][shade])


def house(x,y,k):
    def b(i,j,w,h,c):
        box(x+i*k,y+j*k,w*k,h*k,c)
    b(13,-16,3,7,'74604d')
    b(12,-16,5,1,'b9ac87')
    for i in range(4):
        b(14+i*2,-19-i*2,i+2,2,'fffce7')
    b(0,-8,19,8,'693524')
    for j in range(7):
        b(1,j-7,17,1,['d5954a','ecaf60'][j%2])
    for i in range(8):
        b(i-2,-8-i,23-2*i,2,'673024')
        b(i-2,-9-i,23-2*i,1,'a2442b')
        b(i-2,-9-i,1,1,'ffab42')
        for n in range(1,22-2*i):
            b(i-2+n,-9-i,1,1,pick(['dd5425','de692a','b84323','ed7430']))
    for i in [0,7,11,18]:
        b(i,-7,1,7,wood)
    b(8,-5,3,5,'7b4428')
    b(8,-2,1,1,gold)
    for i in [2,13]:
        b(i,-6,4,5,wood)
        b(i,-5,4,3,'fff391')
        b(i+2,-5,1,3,'f1b443')
        b(i,-4,4,1,'f1b443')
    b(-1,-1,8,1,'92765b')
    b(12,-1,8,1,'92765b')


def scene(w,h,close):
    canvas(w,h)
    floor=h*3//4
    for y in range(h):
        t=min(1,y/floor)
        box(0,y,w,1,'%02x%02x%02x'%(int(91+133*t),int(182+68*t),int(247-9*t)))
    box(w//3,7,16,16,'fffdd3')
    box(w//3+2,9,12,12,'fff6a0')
    for x in range(-16,w,55):
        y=num(3,floor//3)
        for i in range(5):
            a=x+i*8
            box(a,y-num(1,4) - (4 if i in [1,2] else 0),8,9,'fbffff')
            box(a,y+3,8,4,'fbffff')
            box(a,y+7,8,2,'d9f4ff')
    for n, colors in enumerate([['86c7ce','9ed5d9'],['68b89b','77c6a6'],['55a55a','65b663']]):
        for x in range(-15,w+50,34):
            height=num(4,9)-n*2
            for i in range(-7,8):
                a=(height-max(0,abs(i)-1))*5
                if a>0: box(x+i*5,floor-a,5,a,colors[i<0])
    box(0,floor,w,h-floor,'87c53e')
    for i in range(w//2):
        box(num(0,w),num(floor,h),num(1,7),2,pick(['b1d845','76b238','9dd345']))
    for i in range(0,w,20):
        if abs(i-w//2)>24: tree(i,floor+num(0,6),num(1,2))
    for i in range(h-floor):
        box(w//2-5-i//2,floor+i,10+i,1,pick(['f7c96a','fadd8e','efbb60']))
    house(w//2-19,floor+1,2)
    if close:
        house(32,floor,1)
        house(w-50,floor,1)
        for x in range(0,w,7):
            if abs(x-w//2)>18:
                box(x,floor+6,2,8,wood)
                box(x,floor+6,2,6,'edab50')
                box(x,floor+9,7,2,'b37232')
    for x in [6, w-7, w//2-41,w//2+41]:
        tree(x,floor+15,3 if close else 5)
    for i in range(w//4):
        x=num(0,w)
        if abs(x-w//2)<22: continue
        y=num(floor+11,h)
        box(x,y,1,4,'3d9132')
        box(x-1,y+1,3,1,'53942e')
        if num(0,2)==0:
            box(x-1,y-1,3,2,pick(['fff27b','fffef0','f75044']))
    if not close:
        for x in range(0,w,6):
            y=h-8-num(0,1)*2
            box(x,y,6,10,pick(['8f532e','ab6742','79482c']))
            box(x,y,6,4,'417529')
            box(x,y-2,6,4,pick(['689d21','75ba32']))
            box(x,y-2,6,1,'b4df47')


scene(320,200,False)
save('sky')
scene(240,80,True)
save('base')
canvas(16,16)
box(0,0,16,16,ink)
for x in range(1,15):
    for y in range(1,15):
        box(x,y,1,1,pick(['ae6635','945028','d79357']) if y>5+x%3 else pick(['6faa24','548a28','99c835']))
box(1,1,14,2,'bded4f')
box(1,13,14,2,'754125')
save('icon',192)
save('icon512',512)

for i,color in enumerate(['fcf2d6','a7d3de','ffb043','83c84c']):
    canvas(20,20)
    def frame(x,y,w,h,c):
        box(x,y,w,h,ink)
        box(x+1,y+1,w-2,h-2,c)
    frame(2,4,16,14,color)
    if i==0:
        frame(4,2,12,5,'fff8d9')
        frame(3,6,14,9,'28567e')
        box(4,7,10,1,'56b6de')
        box(4,15,12,2,'adbcc5')
    if i==1:
        frame(0,8,3,6,'ed903f')
        frame(17,8,3,6,'ed903f')
        box(9,1,2,4,ink)
        frame(8,0,4,4,'ff9052')
        frame(4,7,12,8,'2a485e')
    if i==2:
        for x in [2,13]:
            frame(x,1,5,6,color)
            box(x+1,3,3,3,'fa8161')
        box(3,6,14,4,color)
        box(7,12,6,5,'fff0bb')
        box(9,12,2,2,ink)
    if i==3:
        for x in [4,8,12]:
            frame(x,1,3,4,'ff9147')
        frame(3,12,14,6,'d2ed84')
        box(6,13,2,2,ink)
        box(12,13,2,2,ink)
    for x in [6,12]:
        box(x,9,2,3,'9cfaff' if i<2 else ink)
        box(x,9,1,1,'ffffff')
    save('face'+str(i))

# Inventory art, one character per pixel
colors=dict(k=ink,b='855333',o='e99138',y='ffd65b',w='fffeed',r='d74c35',p='ff9174',d='354453',a='6195ba',c='9ce5ff',g='399544',l='9cdb48',s='d8ceb6',t='00986f',e='3ce08e',f='89ffcf',v='9166bf')
def sprite(name, rows):
    canvas(16,16)
    rows=rows.split()
    x=(16-max(map(len,rows)))//2
    for j,row in enumerate(rows):
        for i,char in enumerate(row):
            if char in colors:
                box(x+i,(16-len(rows))//2+j,1,1,colors[char])
    save(name)

sprite('gem','..kkkkkk.. .kffffffk. kffeeeeefk kfewweeeek kfeweeeetk kteeeeettk .kteettkt. ..kttttk.. ...kttk... ....kk....')
items=[
'.kkkkkkkk.. krrrrrrrkk. kprwwwwkrk. kprrrrrkrk. kprrrrrkrk. kprrrrrkrk. kprrrrrkrk. kkkkkkkkrk. kwwwwwwskk. krrrrrrrk.. .kkkkkkk...',
'.........kk. ........kppk .......kprrk ......ksbrk. .....kyysk.. ....kyyok... ...kyyok.... ..kyyok..... .kwyok...... .kssk....... .kdk........ kk..........',
'...kkkkk... ..kb...bk.. .kkkkkkkkk. koccccccaak kocwccccaak koccccccaak kaddddddddk kacyyyyycak kacyoooycak kacyyyyoaak .kkkkkkkkk.',
'k.k.k....kk k.k.k...kwk kkkkk..kwwk .kkk...kwwk ..k....kwwk ..k....kkkk ..k......kk ..k......kk ..k......kk ..k......kk',
'...ddddd... .ddwwwwwdd. .ddwwwwwdd. dwwdwwwdwwd dwwwdddwwwd dwwwdddwwwd dwwdddddwwd .ddwwwwwdd. .ddwwwwwdd. ...ddddd...',
'...yoy... .oyyyyyo. .yykkkyy. oyykbkyyo .yykkkyy. .oyyyyyo. ...ygy... ggg.g.... .glgg.ggg ...ggglg. ....g....',
'..kkk...... .krrk...... krrrk..kk.. krprrkkrrk. krprrdwwrk. krrrwwrrrkk krrwrrrroork kkkkkkkkkkkk kwwwwwwwwwwk .kkkkkkkkkk.',
'...kkk..... ..kyyk..... .kyyok..... kyyok...... kywok...... kyyok.....k kyyook...ky .kyyoookkyk .kyyyyyyyk. ..koyyyyk.. ...kkkkk...',
'.........kk ........kbk .......kbk. ......kbk.. .....kbk... ...kkbk.... ..krrk..... .kyyrk..... kyyoyyk.... kyoyyk..... .kkkk......',
'.......kkk.. ..kkk..k.... ...k..krk... ...krk..k... .kkkrkk.kkk. kwwkkrkkwwwk kwkwwkkkwkwk kwwwk..kwwwk .kkk....kkk.',
'...kkkkk... .kkwwwwwkk. kwrrwwllwwk kwrrwwllwwk kwwwwwwwwwk kwyywwkkwwk kwyywk..kwk .kwwak..kk. ..kkk......',
'..kkkkkkkk.. .kccwwwwaak. kccddwwwwaak kcdDDDwwrgak kccddwwywaak kcaakkkkaack kcak....kack kkk......kkk'.replace('D','d'),
'..k.....k.. ...k...k... kkkkkkkkkkk kdddddddddk kdcwccccdak kdccccccdrk kdccccccdyk kdaaaaaadak kdddddddddk kkkkkkkkkkk ..kk...kk..',
'...kkkkk... ..kyyyyok.. .kyywwyyok. kywyoooyyok kywyoyooyok kyyyooooyok kyyyoyooyok koyyoooyook .koyyyyook. ..koooook.. ...kkkkk...',
'...kkkkk... .kkyoyyykk. .kyybyyyok. kyoyyyybyyk kybyybyyyok kooyyyyybok kyybyoyyyok .koyyyyook. .kkoobooak. ...kkkkk...',
'..kkk..kkk.. ..krk..krk.. kkkkkkkkkkkk kpppppppprrk krrrrrrrrbbk kkkkkkkkkkkk .kcck..kcck. kkkkkkkkkkkk kccccccccaak kaaaaaaaaddk kkkkkkkkkkkk',
'.....kk..... ....krrk.... ...krpprk... ...kwwwwk... ...kwccwk... ..rkwccwkr.. .rrkwwwwkrr. .r.kkkkkk.r. ....oyyo.... .....oo.....',
'.....k..... ....kyk.... ....kyk.... kkkkyyykkkk kywyyyyyyok .koyyyyyok. ..kyyyyyk.. ..kyyyyok.. .kyykkyo ok.'.replace('yo ok','yook'),
'..kkk.kkk.. .krprkrprk. ..kkkrkkk.. kkkkkkkkkkk kyyyrrryyyk kkkkkkkkkkk .koyrrryok. .koyrrryok. .koyrrryok. .kkkkkkkkk.'
]
for i, rows in enumerate(items):
    sprite('item'+str(i),rows)
sprite('nav0','...kkkkk... .kkboookkk. kyykkkkkyyk kywwwwwwwok kywrwdddwok kywwwwwwwok kywrwdddwok kywwwwwwwok kywrwdddwok kywwwwwwwok kyyyyyyyyok kkkkkkkkkkk')
sprite('nav1','..kkkkkkkk.. .koyyyyyyok. koooobbbooook kkkkkkkkkkkk kyyyyyyyyyyk kbbbkyykbbbk koookkkkoook kooobbbboook kbbbbbbbbbbk kkkkkkkkkkkk')
sprite('nav2','.....k..... ....krk.... ...krrrk... ..krroork.. .krrooorrk. krryyyyyrrk .kwoowwwok. .kwwkkwcok. .kwwkbwwok. .kwwkbwwok. .kkkkkkkkk.')