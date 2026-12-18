"""Run from frontend with python scripts/map.py 'PHHS map.json' > src/campus.json."""
import json
import sys
from math import dist
from pathlib import Path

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
 0:'D36:-.48 D34:-.94 D35:.56',
 1:'D33:-.38 D32:.82',2:'D31:-.15 D30:-.65 D31A:.84',
 3:'D28:-.52 D29:.6',4:'D27:-.45',
 5:'D25:-.23 D24:-.65 D26A:.5',6:'D23:-.35',
 9:'D17:-.25 D16:-.8',10:'D15:-.36 D14:-.84',
 11:'D11:-.18 D10:-.5',
 13:'N01:.51 N02:.67 N03:.83 N05:-.97 N06:-.83 N07:-.67 N08:-.51',
}
upper_labels = {
 0:'D79:-.39 D77:-.65 D75:-.96',
 1:'D74:-.3 D73:-.59 D72:.52',2:'D70:-.23 D69:-.73 D71:.12 D67:.82',
 3:'D68:-.24 D66:-.78 D65:.74',4:'D64:-.24 D63:-.8 D62:.53',
 5:'D61:-.22 D59:-.67 D60:.52',6:'D58:-.32 D57:-.82',
 7:'D55:-.14 D53:-.54 D52:-.87',8:'D50:-.48 D49:-.84 D51:.26',
 9:'D48:-.19 D46:-.85 D47:.92',10:'D44:-.35 D43:-.85 D45:.39',
 11:'D41:-.08 D39:-.39 D37:-.64 D38:.56',
 13:'N09:.51 N10:.67 N11:.83 N12:-.92 N13:-.54',
}

# Names are from the school PNG. These points identify the printed room
# interiors separately from the door and its projection onto the hallway.
# Some school rooms share a single reconstructed Blender polygon.
ground_centers = {
 'D10':(-8,5),'D11':(-15.6,5),'D14':(-21.6,10),'D15':(-26,17),
 'D16':(-32,28),'D17':(-36,35),'D23':(-6,72.6),'D24':(5.6,72.6),
 'D25':(13.8,72.6),'D26A':(8,60),'D27':(26,61),'D28':(32,51),
 'D29':(21,47),'D30':(36,35),'D31':(32,28),'D31A':(21.8,39),
 'D32':(17,27),'D33':(26,17),'D34':(15.4,5),'D35':(9.6,17),'D36':(8,5)
}
upper_centers = {
 'D37':(-6.3,5.5),'D38':(-9.5,17),'D39':(-10.4,5.5),'D41':(-15.8,5.5),
 'D43':(-21.7,10),'D44':(-26,17),'D45':(-14,21),'D46':(-32,28),
 'D47':(-18,29),'D48':(-36,35),'D49':(-36,44),'D50':(-31,51.7),
 'D51':(-18,43),'D52':(-28.7,56.75),'D53':(-26.4,61),'D55':(-23.1,67),
 'D57':(-14,72.5),'D58':(-6,72.5),'D59':(5.5,72.5),'D60':(8,60),
 'D61':(14,72.5),'D62':(14,58),'D63':(23.1,67),'D64':(27,59),
 'D65':(19.6,46),'D66':(31,52),'D67':(21.8,39),'D68':(36,44),
 'D69':(36,35),'D70':(32,28),'D71':(18,29),'D72':(14,21),
 'D73':(26,17),'D74':(22,10),'D75':(15.8,5.5),'D77':(10.3,5.5),'D79':(6.3,5.5)
}
for code,x,y in [(1,-6,88),(2,-6,95),(3,-6,102),(5,5.6,108),(6,5.6,102),
                 (7,5.6,95),(8,5.6,88),(9,-6,88),(10,-6,95),(11,-6,102),
                 (12,5.6,104.5),(13,5.6,91.7)]:
    (ground_centers if code<9 else upper_centers)[f'N{code:02}']=(x,y)

# Reconcile the numbered shop wing against the school map. Blender divides
# some large shops into multiple spaces. Use the door nearest the main hall.
shop_ids = {'E01':'E01','E03':'E02','E06':'E03','E05':'E04',
            'E08':'E05','E07':'E06','E10':'E07'}
# The kit uses invented object IDs around the gym, cafeteria and auditorium.
# Do not publish a numbered room unless there is a corresponding map label.
# The school map puts A01 above the auditorium, in the kit's A07 footprint.
numbered = {**shop_ids, 'A07':'A01'}
landmarks = {'Gymnasium','Cafeteria','Auditorium','Media center'}

def centroid(ring):
    pairs=list(zip(ring,ring[1:]))
    cross=[x*v-y*u for (x,y),(u,v) in pairs]
    return tuple(round(sum((p[i]+q[i])*w for (p,q),w in zip(pairs,cross))/
                       (3*sum(cross)),2) for i in range(2))

# Check against the revised classroom boundaries, including the new partitions.
floors=json.loads((Path(__file__).resolve().parents[1]/'src/floors.json').read_text())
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
        if room:
            if room not in numbered: continue
            name=numbered[room]
        else:
            if label not in landmarks: continue
            if label == 'Media center' and x != 0: continue
            name = 'Mezzanine' if floor['level']==2 else label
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
    centers = dict(ground_centers if floor['level']==1 else upper_centers)
    for room in floor['rooms']:
        name=numbered.get(room['id'])
        if name in doors and len(name)<=4 and name not in centers:
            ring=room['shape']['coordinates'][0]
            pos=centroid(ring)
            centers[name]=pos if inside(pos,ring) else room['center']
    footprints=[]
    for path in floors[len(data)]['rooms'].split('Z'):
        if not path: continue
        vertices=[(float(x),-float(y)) for x,y in (p.split(',') for p in path[1:].split())]
        footprints.append(vertices+vertices[:1])
    room_indices={}
    for code,center in centers.items():
        assert code in doors
        _,p,d=doors[code][0]
        assert sum((x-y)*(z-y) for x,y,z in zip(center,p,d))>0,code
        matches=[i for i,ring in enumerate(footprints) if inside(center,ring)]
        assert len(matches)==1, (code,matches)
        index=matches[0]
        assert index not in room_indices.values(),code
        room_indices[code]=index
        # A door facing the right way can still point into the next room.
        for depth in [max(2.55,dist(p,d)+.35),4]:
            assert inside(point(p,d,depth/dist(p,d)),footprints[index]),(code,depth)
    data.append(dict(segments=segments,doors=doors,centers=centers,roomIndices=room_indices))
json.dump(data,sys.stdout,separators=(',',':'))
