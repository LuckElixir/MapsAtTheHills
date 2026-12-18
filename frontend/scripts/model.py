"""Build an editable two-level campus study from the revised Blender footprints.
From frontend run blender -b -t 4 --factory-startup -P scripts/model.py -- /absolute/output/directory
"""
import bpy, json, math, sys
from mathutils import Vector
from pathlib import Path

destination=Path(sys.argv[sys.argv.index('--')+1])
destination.mkdir(parents=True, exist_ok=True)
def read(name):
    return json.loads((Path(__file__).resolve().parents[1]/'src'/(name+'.json')).read_text())
floors,campus,stairs=map(read,('floors','campus','stairs'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='01   PHHS   /   Floor plans'
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.cycles.samples=3
sc.cycles.use_denoising=False
sc.view_settings.view_transform='Standard'
sc.render.resolution_x=3400
sc.render.resolution_y=1840
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(.89,.93,.98)
materials={}
def color(code):
    return tuple((int(code[n:n+2],16)/255)**2.2 for n in (0,2,4))+(1,)
def mat(key):
    if key in materials:return materials[key]
    m=bpy.data.materials.new(key)
    m.diffuse_color=color(key)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    e=nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value=m.diffuse_color
    m.node_tree.links.new(e.outputs[0],nodes['Material Output'].inputs[0])
    materials[key]=m
    return m

ink='1B3450'
line='91AAC0'
blue='175ADA'
violet='6641BC'
def group(name,parent=None):
    g=bpy.data.collections.new(name)
    (parent or sc.collection).children.link(g)
    return g

def obj(name,data,material):
    ob=bpy.data.objects.new(name,data)
    layer.objects.link(ob)
    ob.parent=root
    if material:data.materials.append(mat(material))
    return ob

def solid(name,points,z,height,material):
    pts=[tuple(v) for i,v in enumerate(points) if v!=points[i-1]]
    if len(pts)<3:return
    if sum(x*v-u*y for (x,y),(u,v) in zip(pts,pts[1:]+pts[:1]))<0:pts.reverse()
    n=len(pts)
    mesh=bpy.data.meshes.new(name)
    verts=[(x,y,h) for h in (z,z+height) for x,y in pts]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    return obj(name,mesh,material)
def rect(name,x,y,z,w,h,t,c):
    return solid(name,[(x+i*w/2,y+j*h/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],z,t,c)
def edge(name,pts,z,c,width=.14):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'
    data.bevel_depth=width
    data.bevel_resolution=1
    s=data.splines.new('POLY')
    s.points.add(len(pts)-1)
    for p,(x,y) in zip(s.points,pts):p.co=(x,y,z,1)
    s.use_cyclic_u=True
    return obj(name,data,c)
def label(name,x,y,z,size,c=ink):
    d=bpy.data.curves.new(name,'FONT')
    d.body=name
    d.size=size
    d.align_x='CENTER'
    d.align_y='CENTER'
    d.extrude=.015
    o=obj(name,d,c)
    o.location=(x,y,z)
    return o
def rings(d):
    return [[(float(x),-float(y)) for x,y in (s.split(',') for s in path[1:].split())] for path in d.split('Z') if path]
def inside(point,ring):
    x,y=point
    return sum((b>y)!=(v>y) and x<(u-a)*(y-b)/(v-b)+a for (a,b),(u,v) in zip(ring,ring[1:]+ring[:1]))%2
def flight(s,level):
    global root
    old=root
    root=obj(s['name']+' staircase',None,None)
    root.parent=old
    root.location=(*s['center'],0)
    root.rotation_euler.z=math.radians(s['heading'])
    root['landing_xy']=s['landing']
    root['level']=level+1
    # Two flights of ten risers, connected at a half landing.
    rect('Stair bay',0,0,.01,7.1,4,.08,'D7CCF4')
    rect('Half landing',-2.8,0,.09,1.45,3.95,1.8,violet)
    for i in range(10):
        for sign in (1,-1):
            t=(i+1 if sign==1 else 20-i)*.18
            x=2.3-i*.46
            rect('Tread',x,sign,.09,.46,1.9,t,'9877D9' if sign==1 else '7551C4')
            rect('Nosing',x+.19,sign,.09+t,.065,1.88,.025,'FFFFFF')
    rect('Landing',3.05,0,.09,1,3.95,.12,violet)
    root=old

special={'Auditorium':'D8CCF1','Cafeteria':'FFE2A7','Gymnasium':'ACE5CC','Media center':'A1DEDF','Mezzanine':'A1DEDF'}
roots=[]
for level,(f,c) in enumerate(zip(floors,campus)):
    name=['01   Ground','02   Upper'][level]
    layer=g=group(name)
    root=None
    root=obj(name,None,None)
    root.location=(level*143,0,level*3.6)
    root['floor']=level+1
    roots.append(root)
    layer=group(name+'   /   Hallways',g)
    base=[(x-.44,y+.48) for x,y in rings(f['base'])[0]]
    solid('Plinth',[(x+.35,y-1.3) for x,y in base],-1.3,.4,'A4BBD1')
    solid('Hall floor',base,-.9,.9,'FFFFFF')
    edge('Footprint',base,.02,'7795B2',.19)
    layer=group(name+'   /   Rooms',g)
    for k,pts in enumerate(rings(f['rooms'])):
        codes=[code for code,p in c['centers'].items() if inside(p,pts)]
        room=' + '.join(codes) or 'Unassigned'
        tint='DDE8F5' if codes else 'E9EFF4'
        if room.startswith('N'):tint='D0E4FD'
        o=solid(room,pts,0,.58,tint)
        o['room_id']=' '.join(codes)
        o['level']=level+1
        edge('Walls '+room,pts,.61,line)
    for key,col in special.items():
        if key not in f:continue
        for j,pts in enumerate(sorted(rings(f[key]),key=lambda p:max(x for x,y in p),reverse=True)):
            solid(key,pts,0,.58+j*.1,col if not j else 'F6FAFF')
            edge(key+' walls',pts,.62+j*.1,'659EA8')
    layer=group(name+'   /   Editable labels',g)
    for code,(x,y) in c['centers'].items():
        label(code,x,y,.85,1.66 if code[0] in 'DN' else 1.34)
    if level==0:
        for txt,x,y,size in [('Gymnasium',-56.6,93,3.5),('Cafeteria',-56.2,46,3),('Auditorium',-98,38,3),('Media center',0,46,2.5)]:
            label(txt,x,y,1,size)
        label('MAIN ENTRANCE',0,-4,1,2.25,blue)
    else:label('Mezzanine',0,46,1,2.2)
    layer=group(name+'   /   Stairs',g)
    for stair in stairs:flight(stair,level)
    label('Optional',-7.5,34,4.1,1.38,violet)

root=None
layer=group('03   Sheet and cameras')
rect('Paper',31,57,-2,460,250,.05,'F2F6FA')
label('PHHS    /    Campus guide',-79,141,1,6)
label('Floor plans     +     N-wing revision',126,141,1,3.65,blue)
rect('Top rule',31,133,-1.8,315,.28,.08,'B6CCDF')
for x,title in [(-23,'01   Ground floor'),(143,'02   Upper floor')]:
    label(title,x,-10,1,4.5)
label('Violet steps   /   Main entrance, west, east and N wing    +    Optional media stairs',-51,-21,1,2.85,violet)
label('Schematic   /   Confirm access and room locations on site',114,-21,1,2.8,ink)
def camera(title,x,y,width):
    data=bpy.data.cameras.new(title)
    data.type='ORTHO'
    data.ortho_scale=width
    ob=obj(title,data,None)
    ob.location=(x,y,180)
    data.clip_end=500
    return ob
sc.camera=camera('Both levels',31,60,342)
camera('Ground plan',-20,59,248)
camera('Upper plan',143,55,220)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.region_3d.view_perspective='CAMERA'
        v.region_3d.view_camera_zoom=9
        v.overlay.show_overlays=False
        v.shading.type='SOLID'
        v.shading.color_type='MATERIAL'
        v.shading.light='FLAT'
        v.clip_end=1000
sc.render.filepath=str(destination/'PHHS-Campus.png')
bpy.ops.wm.save_as_mainfile(filepath=str(destination/'PHHS-Revised.blend'))
bpy.ops.render.render(write_still=True)
