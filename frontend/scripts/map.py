"""Run from frontend with python scripts/map.py 'PHHS map.json' > src/campus.json."""
import json
import sys
from math import dist

campus = json.load(open(sys.argv[1]))
# Hall centerlines traced in the kit's XY coordinates, with junctions shared.
front = (0,11.51)
back = (0,66.6)
common = [
 [front,(15.91,11.51),(24.52,26.42),(31.81,39.06),(23.86,52.84),(15.91,66.6),back,
  (-15.91,66.6),(-23.86,52.84),(-31.81,39.06),(-24.52,26.42),(-15.91,11.51),front],
 [front,(0,26)], [back,(-.35,109)],
 [(23.86,52.84),(11,45.41)], [(-23.86,52.84),(-11,45.41)]
]
ground = [
 [(-23.86,52.84),(-31.9,57.8),(-38.7,53.8),(-46.6,58),(-56.6,58),(-66.5,58),(-74,51.5),(-78.2,43),(-81,43)],
 [(-81.8,20),(-81,43),(-81.8,56),(-106,56.5)], [(-81.8,20),(-106,20)],
 [(-56.6,58),(-56.6,71),(-80.4,93.3),(-56.9,117.4),(-32.8,94),(-56.6,71)],
 [(23.86,52.84),(40,63.6),(46.5,65.5)], [(44.8,59.2),(46.5,65.5),(49,74.7),(54.4,95.6)],
 [(49,74.7),(62.85,71),(76.9,67.5)], [(57.3,50.8),(62.85,71),(68.4,92)]
]
def inside(p, ring):
    x,y = p
    return sum((b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a for (a,b),(c,d) in zip(ring,ring[1:]))%2

def point(a,b,t):
    return tuple(round(x+(y-x)*t,3) for x,y in zip(a,b))

# The printed school map uses D on both levels, and N for the rear wing.
# Transcribe legible doors in hallway order. Each tuple is a segment index,
# a fraction along it and a side (+ for left, - for right when traversing).
ground_labels = {
 0:'D36:-.3 D34:-.8 D35:.56',
 1:'D33:-.38 D32:.66',2:'D31:-.15 D30:-.65 D31A:.88',
 3:'D28:-.52 D29:.6',4:'D27:-.45 D26A:.55',
 5:'D25:-.38 D24:-.8',6:'D23:-.35',
 9:'D17:-.25 D16:-.8',10:'D15:-.36 D14:-.84',
 11:'D11:-.42 D10:-.78',
 13:'N01:.41 N02:.58 N03:.75 N05:-.95 N06:-.78 N07:-.61 N08:-.44',
}
upper_labels = {
 0:'D79:-.25 D77:-.62 D75:-.94',
 1:'D74:-.3 D73:-.85 D72:.52',2:'D70:-.23 D69:-.73 D71:.55 D67:.86',
 3:'D66:-.18 D65:.52',4:'D64:-.14 D63:-.8 D62:.53',
 5:'D61:-.3 D59:-.76 D60:.42',6:'D58:-.3 D57:-.8',
 7:'D55:-.14 D53:-.83',8:'D52:-.1 D50:-.48 D49:-.84 D51:.71',
 9:'D48:-.19 D46:-.85 D47:.43',10:'D44:-.35 D43:-.85 D45:.24',
 11:'D41:-.13 D39:-.47 D37:-.77 D38:.56',
 13:'N09:.44 N10:.65 N11:.88 N12:-.9 N13:-.48',
}

data=[]
for floor in campus['floors']:
    segments = [(a,b) for line in common+(ground if floor['level']==1 else []) for a,b in zip(line,line[1:])]
    rings = floor['halls']['coordinates']
    def clear(a,b):
        return all(sum(inside(point(a,b,i/100),ring) for ring in rings)==1 for i in range(1,100))
    for a,b in segments:
        assert clear(a,b), (a,b)
    doors={}
    for x,y,_,_,label,room,_ in floor['doors']:
        if label in ['Stair','Backstage'] or room.startswith(('D','B','H','M')): continue
        if label == 'Media center' and x != 0: continue
        name = room or ('Mezzanine' if floor['level']==2 else label)
        door = (round(x,3),round(y,3))
        options=[]
        for i,(a,b) in enumerate(segments):
            t=sum((v-u)*(w-u) for u,v,w in zip(a,b,door))/dist(a,b)**2
            p=point(a,b,max(0,min(t,1)))
            options.append((dist(p,door),i,p))
        length,i,p=min(options)
        if length>4 or not clear(point(door,p,.025),p):
            print('omitting',name,door,p,file=sys.stderr)
            continue
        doors.setdefault(name,[]).append([i,p,door])
    labels = ground_labels if floor['level']==1 else upper_labels
    for i,entries in labels.items():
        a,b=segments[i]
        for item in entries.split():
            name,value=item.split(':')
            t=float(value)
            p=point(a,b,abs(t))
            side=(1 if t>0 else -1)/dist(a,b)
            door=(round(p[0]-(b[1]-a[1])*side,3),round(p[1]+(b[0]-a[0])*side,3))
            doors[name]=[[i,p,door]]
    data.append(dict(segments=segments,doors=doors))
json.dump(data,sys.stdout,separators=(',',':'))
