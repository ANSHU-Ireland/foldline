import os,sys,bpy,math,bmesh
from math import *
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
S.render.engine="CYCLES"
S.cycles.samples=int(args[1])
S.cycles.max_bounces=5
S.cycles.use_denoising=False
S.render.film_transparent=True
S.render.resolution_x=S.render.resolution_y=int(args[0])
S.render.resolution_percentage=100
S.view_settings.view_transform='Khronos PBR Neutral'
S.world=bpy.data.worlds.new("World")
S.world.use_nodes=True
S.world.node_tree.nodes["Background"].inputs[0].default_value=(.16,.16,.16,1)
def point(o,target=(0,0,0)):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(6,-12,6))
cam=bpy.context.object
point(cam)
cam.data.type='ORTHO'
cam.data.ortho_scale=8.5
S.camera=cam
def light(pos,r,power):
    bpy.ops.object.light_add(type='AREA',location=pos)
    o=bpy.context.object
    o.data.energy=power
    o.data.shape='DISK'
    o.data.size=r
    point(o)
light((-4,-5,8),6,750)
light((1,5,4),4,780)
light((6,-2,2),3,65)
light((-6,-3,1),4,110)
def material(color,metal,rough):
    m=bpy.data.materials.new(name='Satin')
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    return m
m=material((.96,.083,.002),.34,.33)
def mesh(name,verts,faces,mat=m,smooth=True):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.update()
    bm=bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(geo)
    bm.free()
    geo.materials.append(mat)
    obj=bpy.data.objects.new(name,geo)
    bpy.context.collection.objects.link(obj)
    for p in geo.polygons: p.use_smooth=smooth
    return obj
def sweep(name,curve,profile,steps=300,shift=0):
    verts=[]
    faces=[]
    K=len(profile)
    for i in range(steps):
        c,x,y=curve(tau*i/steps)
        for j,(u,v) in enumerate(profile):
            verts.append(c+u*x+v*y)
            k=i*K
            h=((i+1)%steps)*K
            a=shift if not h else 0
            faces.append((k+j,k+(j+1)%K,h+(j+1+a)%K,h+(j+a)%K))
    return mesh(name,verts,faces)
def rr(w,h,r,N=7):
    points=[]
    for j in range(4):
        a=j*pi/2
        for i in range(N+1):
            t=a+i*pi/(2*N)
            points.append(((w-r)*[1,-1,-1,1][j]+r*cos(t),(h-r)*[1,1,-1,-1][j]+r*sin(t)))
    return points
def tor(t):
    return Vector((2.32*cos(t),2.32*sin(t),.27*sin(3*t)))
def knot(t):
    return Vector((1.66*cos(t)+.91*cos(2*t),1.66*sin(t)-.91*sin(2*t),1.05*sin(3*t)))
def basis(curve,turn,offset):
    def f(t):
        c=curve(t)
        n=(curve(t+.0001)-curve(t-.0001)).normalized()
        x=n.cross(Vector((0,0,1))).normalized()
        y=n.cross(x).normalized()
        b=turn*t+offset
        return c,x*cos(b)+y*sin(b),y*cos(b)-x*sin(b)
    return f
def slats(curve,turn,offset,n,w,h):
    f=basis(curve,turn,offset)
    for j in range(n):
        pos=h*(2*j-n+1)/n
        def blade(t):
            c,x,y=f(t)
            return c+pos*y,x,y
        sweep("Blade",blade,rr(w,.62*h/n,.26*h/n,4))
def block(x,y,z,loc,r):
    bpy.ops.mesh.primitive_cube_add(size=2,location=loc)
    o=bpy.context.object
    o.scale=(x,y,z)
    bpy.ops.object.transform_apply(scale=True)
    b=o.modifiers.new('Round','BEVEL')
    b.width=r
    b.segments=7
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    o.data.materials.append(m)
    return o
def build(k):
    def trefoil(t):
        return Vector((1.0*cos(t)+2*cos(2*t),1.0*sin(t)-2*sin(2*t),1.0*sin(3*t)))
    def circ(t):
        return Vector((2.3*cos(t),2.3*sin(t),0))
    if k in [18,19,20,21]:
        cam.location=[(4,-6,9),(3,-6,7),(-5,5,9),(-4,-6,8)][k-18]
        point(cam)
        slats(circ,1,[.28,.0,.76,1.56][k-18],16,1.02,1.09)
    if k==11 or k==12:
        cam.location=[(0,-6,10),(-1,4,10)][k-11]
        point(cam)
        slats(trefoil,0,.2,15,.70,.70)
    if k in [13,14,15]:
        cam.location=[(4,4,11),(-4,-6,9),(-7,1,7)][k-13]
        point(cam)
        f=basis(circ,[.75,.5,.75][k-13],.2)
        count=96 if k!=15 else 72
        for i in range(count):
            c,x,y=f(i*tau/count)
            o=block(1.05,1.05,.034 if k!=15 else .045,c,.019)
            from mathutils import Matrix
            o.rotation_euler=Matrix((x,y,x.cross(y))).transposed().to_euler()
    if k in [16,17]:
        cam.location=[(4,-6,9),(-2,6,9)][k-16]
        point(cam)
        slats(circ,1,.28,24,1.02,1.02)
    if k==5 or k==6:
        cam.location=[(3,-6,9),(-3,4,10)][k-5]
        point(cam)
        slats(tor,[1,.5][k-5],.4,19,1.08,1.08)
    if k==7 or k==8:
        cam.location=[(1,2,12),(1,-6,10)][k-7]
        point(cam)
        slats(knot,0,.25,17,.70,.74)
    if k==9 or k==10:
        cam.location=[(4,-9,5),(10,7,5)][k-9]
        point(cam)
        for i in range(-10,11):
            o=block(2.45,1.62,.08,(0,0,i*.224),.055)
            o.rotation_euler.z=i*.117
            o.rotation_euler.x=.25
            o.location.y=-i*.055
    if k==1:
        slats(tor,1,.4,21,1.14,1.09)
    if k==2:
        slats(knot,0,0,15,.74,.72)
    if k==3:
        for i in range(-10,11):
            o=block(1.95,1.95,.072,(0,0,i*.207),.045)
            o.rotation_euler.z=i*.077
    if k==4:
        f=basis(tor,.75,.22)
        p=[]
        for j in range(4):
            for i in range(19):
                for a,b in [(0,0),(.09,.043),(.22,.063),(.78,.063),(.91,.043)]:
                    x=1.09+b
                    y=2.18*((i+a)/19-.5)
                    p.append([(x,y),(-y,x),(-x,-y),(y,-x)][j])
        sweep("Loom",f,p,300,len(p)*3//4)
for k in args[2:]:
    build(int(k))
    S.render.filepath=os.path.abspath('scratch/sculpt'+k+'.png')
    if S.cycles.samples>=16:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('visuals/Foldline'+k+'.blend'))
    bpy.ops.render.render(write_still=True)
    for o in list(S.objects):
        if o.type=='MESH': bpy.data.objects.remove(o,do_unlink=True)
