"""Extract floor polygons from the supplied Blender 5.3 file without executing its scripts.
Run python scripts/extract.py file.blend > src/floors.json (requires libzstd).
"""
import collections
import ctypes
import json
import struct
import sys

compressed = open(sys.argv[1], 'rb').read()
buf = ctypes.create_string_buffer(64*1024*1024)
lib = ctypes.CDLL('libzstd.so.1')
lib.ZSTD_decompress.restype = ctypes.c_size_t
size = lib.ZSTD_decompress(buf, len(buf), compressed, len(compressed))
assert size <= len(buf) and buf.raw.startswith(b'BLENDER17-01v0503')
data = buf.raw[:size]
blocks = []
i = 17
while i < size:
    code, typ, address, length, count = struct.unpack_from('<4sIQQQ',data,i)
    blocks.append((code,data[i+32:i+32+length]))
    i += 32+length

def outline(verts, corners):
    # Interior edges occur twice in the triangulated surface.
    edges = collections.Counter()
    for j in range(0,len(corners),3):
        a,b,c = corners[j:j+3]
        edges.update(tuple(sorted(pair)) for pair in [(a,b),(b,c),(c,a)])
    border = {e for e,n in edges.items() if n==1}
    result = ''
    while border:
        start,end = min(border)
        border.remove((start,end))
        indices=[start]
        while end!=start:
            indices.append(end)
            edge=next(e for e in border if end in e)
            border.remove(edge)
            end=sum(edge)-end
        result+='M'+' '.join(f'{verts[k][0]:.2f},{-verts[k][1]:.2f}' for k in indices)+'Z'
    return result

def polygon(points):
    return 'M'+' '.join(f'{x:.2f},{-y:.2f}' for x,y in points)+'Z'

def clip(points, signed):
    out=[]
    for a,b in zip(points,points[1:]+points[:1]):
        u,v=signed(*a),signed(*b)
        if u>=0: out.append(a)
        if (u>=0)!=(v>=0):
            out.append(tuple(x+(y-x)*u/(u-v) for x,y in zip(a,b)))
    return polygon(out)

def revised(code,path):
    # Remove the kit's diagonal stair cutouts. In the school PNG the
    # stair bays sit on the left and right vertices of the central loop.
    pts=[(float(x),-float(y)) for x,y in (s.split(',') for s in path[1:-1].split())]
    if code[0] in 'DB':
        n=int(code[1:])
        if n in (10,11,40,41):
            pts=[(x,y) for x,y in pts if not 18.3<y<26.3]
            sign=1 if n<20 else -1
            pts.extend([(sign*32.38,20.37),(sign*25.68,24.24)])
            from math import atan2
            cx=sum(x for x,y in pts)/len(pts)
            cy=sum(y for x,y in pts)/len(pts)
            return polygon(sorted(pts,key=lambda p:atan2(p[1]-cy,p[0]-cx)))
        # The PNG shows one classroom opposite the east stairs on each
        # level (D31A and D67). Remove the reconstruction's center seam.
        if n == 15:
            return polygon([(26.04,33.26),(29.39,39.06),(25.45,45.87),
                            (13.97,39.24),(14.08,39.06),(12.69,36.66),(24.17,30.03)])
        if n == 20: return ''
        if n in (12,39): return clip(pts,lambda x,y:36.86-y)
        if n in (16,34): return clip(pts,lambda x,y:y-41.26)
        if code in ('B02','B03'):
            return clip(pts,lambda x,y:abs(x)-8.3)+clip(pts,lambda x,y:8.3-abs(x))
        if code=='B32':
            return clip(pts,lambda x,y:y-58.4)+clip(pts,lambda x,y:58.4-y)
    if code in ('M07','H07'): return ''
    if code=='H02':return polygon([(1.36,84.89),(9.86,84.85),(9.82,98.54),(1.36,98.54)])
    if code=='H06':return polygon([(1.36,98.54),(9.82,98.54),(9.78,110.58),(1.36,110.62)])
    if code in ('H04','H08'):return ''
    return path

floors=[{},{}]
special={'Auditorium','Cafeteria','Gymnasium','Media center','Mezzanine'}
for k,(code,p) in enumerate(blocks):
    if not code.startswith(b'ME'): continue
    name=p[42:].split(b'\0')[0].decode()
    if not (' | ' in name or name in special or name.startswith('Footprint shadow')): continue
    attrs={}
    for j in range(k+1,k+35):
        if blocks[j][0]!=b'DATA': break
        if blocks[j][1] in (b'position\0',b'.corner_vert\0'):
            attrs[blocks[j][1]]=blocks[j+1][1]
    verts=list(struct.iter_unpack('<fff',attrs[b'position\0']))
    corners=[c[0] for c in struct.iter_unpack('<I',attrs[b'.corner_vert\0'])]
    path=outline(verts,corners)
    level=int(verts[0][2]>3)
    if name.startswith('Footprint shadow'): name='base'
    elif name not in special:
        path=revised(name.split(' | ')[0],path)
        name='rooms'
    floors[level][name]=floors[level].get(name,'')+path
json.dump(floors,sys.stdout,separators=(',',':'))
