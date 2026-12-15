from PIL import Image, ImageDraw
import random, math, os
os.makedirs('public',exist_ok=True)
random.seed(27)
def start(w,h):
 global im,d
 im=Image.new('RGBA',(w,h))
 d=ImageDraw.Draw(im)
def rect(x,y,w,h,c):
 d.rectangle((x,y,x+w-1,y+h-1),fill='#'+c)
def ellipse(x,y,w,h,c):
 d.ellipse((x,y,x+w-1,y+h-1),fill='#'+c)
def poly(p,c):d.polygon(p,fill='#'+c)
def save(name):im.save('public/'+name+'.png')
ink='111c48'
white='fffdf6'
def star(x,y,s,c='fff7b4'):
 rect(x-s,y,s*2+1,1,c);rect(x,y-s,1,s*2+1,c)
 if s>2:rect(x-1,y-1,3,3,c);rect(x,y,1,1,white)
def planet(x,y,r):
 ellipse(x-r,y-r,r*2,r*2,'6060c5')
 ellipse(x-r,y-r,r*2-3,r*2-4,'bf73e6')
 ellipse(x-r+2,y-r+1,r*2-6,r*2-8,'ed95ea')
 for k in range(-r+3,r-3,5):
  a=int(math.sqrt(r*r-k*k))-2
  rect(x-a,y+k,max(2,a),2,'cc75dd')
 for s in range(-2,3):
  for t in range(0,181):
   v=math.pi*t/180
   u=int((r*1.7)*math.cos(v))
   b=int(r*.35*math.sin(v)-u*.33)
   rect(x+u,y+b+s,1,1,'fff6b2' if s<=0 else 'f5aa83')
   if abs(u)>r-1:rect(x+u,y+int(-r*.35*math.sin(v)-u*.33)+s,1,1,'ffcf9b')
start(560,350)
colors=['0b1644','152c70','3057a6','5998da','76d6f6']
for y in range(350):
 v=y/350*4;i=int(v);f=v-i
 c=''.join('%02x'%int(int(colors[i][k:k+2],16)*(1-f)+int(colors[i+1][k:k+2],16)*f) for k in (0,2,4))
 rect(0,y,560,1,c)
for i in range(440):
 x=random.randrange(560);y=random.randrange(288)
 if i%13==0:star(x,y,random.randint(1,3),random.choice(['85bcff','fff8cb','ffffff']))
 else:rect(x,y,1,1,random.choice(['639bee','91ccff','7795e5','fffcdc']))
for x,y in [(156,34),(504,130),(51,172)]:
 for t in range(26):rect(x+t,y-t//2,2,1,'547adb' if t>9 else '94cfff')
 star(x,y,2)
planet(52,49,16)
ellipse(514,29,21,21,'669ef4');ellipse(514,29,18,18,'8de9f4')
rect(515,36,9,2,'46b4e6');rect(523,41,7,2,'46b4e6')
for i in range(28):
 x=random.randrange(560);y=random.randint(227,335)
 for j in range(6):
  h=random.randint(2,10)
  rect(x+j*6,y-h,random.randint(7,26),h,'77b5eb')
for y,c,hi in [(307,'477ec4','5695d5'),(324,'285195','3871b6'),(350,'132d68','205396')]:
 for x in range(0,560,8):
  h=int(18+13*math.sin(x/24+y)+10*math.sin(x/10)+random.randint(0,7))
  rect(x,y-h,8,100,c);rect(x,y-h,8,2,hi)
save('sky')
def sprite(rows,pal):
 for y,row in enumerate(rows):
  for x,k in enumerate(row):
   if k in pal:rect(x,y,1,1,pal[k])
p={'#':ink,'w':white,'b':'b0d4ee','g':'5e80b2','o':'ff963d','y':'ffda67','n':'183264','c':'49dbff','s':'2871b4','r':'f16a45','p':'fc9faa','a':'54ce71','l':'aff679','d':'239781'}
faces=[
['......##########......','....##wwwwwwwwww##....','...#wwwwwwwwwwwwbb#...','..#wwwwwwwwwwwwwwbb#..','..#www##########wbb#..','.#ww##yyyyyyyyyy##bb#.','.#w#yo##########oy#b#.','##w#o#ssccsnnnnn#o#b##','#bw#o#swwsnnnnnn#o#bg#','#bw#o#swsnnnnnnn#o#bg#','#gw#o#nnnnnnnnnn#o#gg#','##b#o#nnnccnnccn#o#g##','.#b#o#nnnccnnccn#o#g#.','..#b#o##########o#g#..','..#bb#oooooooooo#gg#..','...#bb##########gg#...','....##bbbbbbbbgg##....','......##########......'],
['.........####.........','.........#yy#.........','.........#oo#.........','..........##..........','...################...','..#ccccccccccccccss#..','..#cwwwwwwwwwwwwbbs#..','.##ww###########wbb##.','#s#w#nnnnnnnnnnn#wb#s#','#c#w#nnccnnnccnn#wb#c#','#c#w#nnccnnnccnn#wb#c#','#s#w#nnccnnnccnn#wb#s#','.##w#nnnnncnnnnn#wb##.','..#bw###########wbb#..','..#bbwwwrrrrwwwbbbg#..','...##bbbbbbbbbbgg##...','.....############.....'],
['..##..............##..','..#o##..........##o#..','..#oyo##########oyo#..','..#opoyyoyyoyyoyopo#..','..#ooyyyoyyoyyoyyoo#..','.#oyyyyyoyyoyyyyyyoo#.','.#oyyyyyyyyyyyyyyyoo#.','#oyyyyyyyyyyyyyyyyyoo#','#oyyy##yyyyyyyy##yyoo#','#oyyy##yyyywwyy##yyoo#','#oyyy##yywwwwww##yyoo#','#oyppyywwwrwwrwwwppoo#','.#ooowwwww####wwwwwo#.','..#oowwwwwwwwwwwwwb#..','...##bbbbbbbbbbbg##...','.....############.....'],
['...........###........','.......###.#o#..###...','.......#ro#######o#...','....####llllllllll##..','....#o#lllaaaaaaall#..','...###lllaaaaaaaaaa##.','...#lllaaaaaaaaaaaaa#.','..##llaa###aaaaa###a#.','..#llaaa###aaaaa###a#.','..#laaaa###aaaaa###a#.','..#laaaaaaaaaaaaaaaa#.','..#daaaaayyyyyyyyyyy#.','..#ddaaayy#yyyyyy#yy#.','...#ddayyyyyyyyyyyyy#.','....##dyyyyyyyyyyyy#..','......#############...']]
for i,rows in enumerate(faces):
 start(22,18);sprite(rows,p);save('face'+str(i))
start(192,192);rect(0,0,192,192,'2464dc')
im.alpha_composite(Image.open('public/face0.png').resize((154,126),0),(19,33));save('icon')
im.resize((512,512),0).save('public/icon512.png')
start(222,151)
# terraced floating island
for x in range(12,210,6):
 top=91+int(abs(x-110)*.16)//3*3
 depth=int((101-abs(x-110))*.33)+random.choice([3,7,12,17])
 rect(x,top,6,depth,ink)
 for j in range(0,depth-4,4):
  rect(x+1,top+j,5,4,random.choice(['404374','343265','483960','574269'] if j>11 else ['99614f','874850','b46a48']))
for x,y,w in [(9,91,46),(31,81,51),(62,87,113),(159,84,38),(185,92,27),(19,99,57),(65,103,104),(151,98,48)]:
 rect(x-1,y-1,w+2,12,ink);rect(x,y,w,10,'277d67');rect(x,y,w,7,'41b84e');rect(x,y,w,4,'8de84e');rect(x,y,w,1,'d3ff84')
 for k in range(0,w-3,4):
  rect(x+k,y+4,3,random.randint(1,6),'4ac748');rect(x+k,y+1,2,1,'c2ff69')
for x,y in [(35,121),(173,125),(10,114),(191,113),(74,132)]:
 rect(x,y,6,6,ink);rect(x,y,5,4,'886359');rect(x,y,5,2,'a67762')
def tree(x,y,s):
 rect(x-3,y-19,7,20,ink);rect(x-2,y-19,5,19,'73463e');rect(x-2,y-14,2,14,'d28b45')
 for r,b in [(s,12),(s-3,21),(s-6,28)]:
  rect(x-r-1,y-b-10,2*r+3,13,ink);rect(x-r,y-b-9,2*r+1,11,'148866');rect(x-r,y-b-9,2*r-3,8,'38c452');rect(x-r,y-b-9,2*r-5,3,'9bf455')
  for k in range(6):rect(x+random.randint(-r,r-3),y-b-random.randint(0,7),2,2,'259f55')
tree(40,82,13);tree(188,88,11)
# rocket
for side in [-1,1]:
 x=148+side*14
 poly([(x,59),(x+side*10,74),(x+side*10,90),(x,85)],ink)
 poly([(x,62),(x+side*8,75),(x+side*8,87),(x,82)],'ed4d47')
 rect(x+(3 if side==1 else -5),75,2,8,'ff9870')
rect(138,82,21,9,ink);rect(140,84,17,5,'6a82a5')
for y in range(15,84):
 r=min(15,(y-15)//2+1,12+(84-y)//3)
 rect(148-r,y,2*r+1,1,ink)
 if y>17:
  rect(150-r,y,2*r-3,1,'ff594d' if y<39 or y>76 else 'f7fbff')
  rect(148+r-4,y,4,1,'c63149' if y<39 or y>76 else '91b7e0')
  if r>6:rect(152-r,y,2,1,'ffafa1' if y<39 or y>76 else 'd5edff')
for r,c in [(10,ink),(8,'ffb736'),(7,ink),(6,'2567b8'),(5,'4bd9fa')]:ellipse(148-r,53-r,r*2+1,r*2+1,c)
rect(145,50,3,2,white);rect(143,53,2,2,white)
rect(134,72,28,2,'42669e')
# flag
rect(60,46,2,43,ink);rect(60,46,1,43,white);rect(60,46,18,12,'ff873c');rect(60,46,19,10,'ffcb37');star(69,51,3,white)
# space explorer
ellipse(65,95,64,6,'279759')
def box(x,y,w,h,c,b):
 rect(x,y,w,h,ink);rect(x+2,y+2,w-4,h-4,b);rect(x+2,y+2,w-6,h-7,c)
box(78,62,36,24,'6482ab','435485')
for x in (82,100):
 box(x,81,14,16,white,'89b5df');box(x-2,91,17,8,white,'89b5df')
box(71,68,14,18,white,'85a7d8')
box(68,79,14,11,'f5a336','e67938')
box(108,66,15,14,white,'9bb7da');box(117,59,13,15,white,'9bb7da')
box(117,52,14,12,'ffca46','fb8c38');rect(120,50,3,6,'ffbd32');rect(125,49,3,6,'ffbd32')
box(80,60,33,27,white,'a4c7ec');box(87,69,19,12,'4864a3','354879');rect(90,72,7,3,'5debff');rect(100,72,3,3,'ff7755')
im.alpha_composite(Image.open('public/face0.png').resize((66,54),0),(62,15))
for x,y in [(27,96),(51,94),(174,96),(59,100),(200,92),(105,108)]:
 rect(x,y-4,2,5,'239663');rect(x-2,y-6,5,3,'ff923d');rect(x,y-7,2,4,'ffe45d')
for x,y in [(32,30),(109,7),(175,29),(204,55),(8,78),(129,25),(58,137),(156,140)]:star(x,y,3)
save('base')