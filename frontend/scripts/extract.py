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
    elif name not in special: name='rooms'
    floors[level][name]=floors[level].get(name,'')+path
json.dump(floors,sys.stdout,separators=(',',':'))
