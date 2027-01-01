"""Foldline physical studies. From the project root use:
blender -b -t 2 -P visuals/workshop.py -- 1400 24 scanner clipboard inbox emblem
Blender 4.3 Cycles. DejaVu Sans (Debian fonts-dejavu-core) for the document lettering.
"""
import os, sys, math, bpy
from math import pi, sin, cos, radians
from mathutils import Vector
from pathlib import Path
out=Path('scratch/brand').resolve()
out.mkdir(parents=True,exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:]
size, samples = map(int,args[:2])
def setup():
    global S,orange,edge,deep,ink,soot,steel,al,lightgrey,muted,paper,white,led,glow,fonts
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S=bpy.context.scene
    S.render.engine='CYCLES'
    S.cycles.samples=samples
    S.cycles.max_bounces=5
    S.cycles.use_denoising=False
    S.cycles.diffuse_bounces=3
    S.cycles.sample_clamp_indirect=4
    S.render.film_transparent=True
    S.render.image_settings.file_format='PNG'
    S.render.image_settings.color_mode='RGBA'
    S.render.resolution_x=S.render.resolution_y=size
    S.render.resolution_percentage=100
    S.render.use_persistent_data=False
    S.view_settings.view_transform='Khronos PBR Neutral'
    S.world=bpy.data.worlds.new("Photographic studio")
    S.world.use_nodes=True
    S.world.node_tree.nodes["Background"].inputs[0].default_value=(.38,.38,.38,1)
    def material(name,color,metal=0,rough=.45,glow=0):
        m=bpy.data.materials.new(name=name)
        m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(*color,1)
        p.inputs['Metallic'].default_value=metal
        p.inputs['Roughness'].default_value=rough
        if glow:
            p.inputs['Emission Color'].default_value=(*color,1)
            p.inputs['Emission Strength'].default_value=glow
        return m
    orange=material("Enamel • Foldline orange",(.99,.087,.004),.21,.32)
    edge=material("Signal orange",(.97,.14,.006),.25,.25)
    deep=material("Burnt orange",(.49,.042,.005),.28,.34)
    ink=material("Toner",(.009,.011,.014),.02,.52)
    soot=material("Graphite",(.024,.029,.035),.32,.37)
    steel=material("Brushed aluminium",(.5,.53,.58),.91,.25)
    al=material("Satin silver",(.69,.7,.69),.65,.3)
    lightgrey=material("Rules",(.44,.46,.49),.0,.62)
    muted=material("Slate grey",(.135,.145,.16),.0,.5)
    paper=material("Uncoated ivory stock",(.78,.765,.71),.0,.73)
    white=material("Lacquered white",(.92,.9,.86),.13,.37)
    led=material("Mint LED",(.08,1,.43),.2,.22,1.8)
    glow=material("White backlight",(.96,.97,1),.1,.33,1.8)
    fonts=[bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans'+n+'.ttf') for n in ('','-Bold','Mono','Mono-Bold')]
    for pos,r,power in [((-5,-6,9),6,690),((1,5,6),4,850),((5,-3,3),4,170),((-7,-3,0),3,80)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        l=bpy.context.object
        l.data.energy=power
        l.data.shape='DISK'
        l.data.size=r
        l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler()
def finish(o,n,m,b=0,rot=None):
    o.name=n
    o.data.materials.append(m)
    if rot: o.rotation_euler=rot
    if b:
        bev=o.modifiers.new('Machined edge','BEVEL')
        bev.segments=8
        bev.width=b
        bev.harden_normals=True
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o
def box(n,pt,d,m,b=0,rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pt)
    o=bpy.context.object
    for v in o.data.vertices:
        v.co.x*=d[0]
        v.co.y*=d[1]
        v.co.z*=d[2]
    return finish(o,n,m,b,rot)
def rod(n,pt,r,h,m,b=.01,rot=None,tip=None):
    bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=r,radius2=r if tip is None else tip,depth=h,location=pt)
    o=bpy.context.object
    for f in o.data.polygons: f.use_smooth=len(f.vertices)==4
    return finish(o,n,m,b,rot)
def profile(n,pts,depth,m,b=0,pt=(0,0,0),rot=None):
    geo=bpy.data.meshes.new(n)
    k=len(pts)
    faces=[tuple(range(k-1,-1,-1)),tuple(range(k,2*k))]
    for i in range(k):
        j=(i+1)%k
        faces.append((i,j,k+j,k+i))
    geo.from_pydata([(x,y,z) for z in (-depth/2,depth/2) for x,y in pts],[],faces)
    geo.update()
    o=bpy.data.objects.new(n,geo)
    bpy.context.collection.objects.link(o)
    o.location=pt
    return finish(o,n,m,b,rot)
def rounded(n,pt,d,m,r,b=.01,rot=None):
    pts=[]
    for j in range(4):
        for i in range(13):
            a=pi*(j+i/12)/2
            pts.append(((d[0]/2-r)*[1,-1,-1,1][j]+r*cos(a),(d[1]/2-r)*[1,1,-1,-1][j]+r*sin(a)))
    return profile(n,pts,d[2],m,b,pt,rot)
front=(pi/2,0,0)
def mark(pt,w,m,rot=None,depth=.009,b=.001):
    result=[]
    for pts in [[(0,0),(10.3,0),(21.2,26.2),(36.9,26.2),(41,36),(15,36)],[(17.3,11),(30.7,11),(34.8,20.8),(21.3,20.8)]]:
        result.append(profile('Foldline monogram',[((x-20.5)*w/41,(y-18)*w/41) for x,y in pts],depth,m,b,pt,rot))
    return result
def lettering(s,pt,w,m=None,rot=None,font=1,depth=.001):
    bpy.ops.object.text_add(location=pt)
    o=bpy.context.object
    o.data.body=s
    o.data.align_x='CENTER'
    o.data.align_y='CENTER'
    o.data.font=fonts[font]
    o.data.space_character=.94 if font<2 else 1
    o.data.resolution_u=6
    o.data.extrude=depth
    bpy.context.view_layer.update()
    o.data.size*=w/o.dimensions.x
    bpy.ops.object.convert(target='MESH')
    return finish(bpy.context.object,s,m or ink,0,rot)
def code(x,y,z,w,h,m):
    i=0
    units=[1,1,2,1,3,1,2,2,1,1,1,3,1,1,2,1,3,1,1,2,1,1,1,2,2,1,1,2,2,2,2,1,1,2,2,1,2,1,3,1,1,3,1,1,1]
    u=w/sum(units)
    for k,j in enumerate(units):
        if not k%2: box('Barcode',(x-w/2+(i+j*.5)*u,y,z),(j*u,h,.002),m)
        i+=j
def check(x,y,z,w,m):
    pts=[(-.47,-.02),(-.13,-.36),(.48,.25),(.35,.38),(-.13,-.1),(-.34,.11)]
    return profile('Tick',[(x1*w,y1*w) for x1,y1 in pts],w*.04,m,w*.014,(x,y,z))
def studio(pos,margin=1.09,roll=0):
    # Frame using the evaluated world-space extents of the hand-built geometry.
    bpy.context.view_layer.update()
    q=(-Vector(pos)).to_track_quat('-Z','Y')
    q.rotate(__import__('mathutils').Quaternion(Vector(pos).normalized(),radians(roll)))
    verts=[q.inverted()@(o.matrix_world@v.co) for o in S.objects if o.type=='MESH' for v in o.data.vertices]
    lo=Vector([min(p[k] for p in verts) for k in range(3)])
    hi=Vector([max(p[k] for p in verts) for k in range(3)])
    bpy.ops.object.camera_add(location=q@((lo+hi)*.5)+Vector(pos))
    c=bpy.context.object
    c.rotation_euler=q.to_euler()
    c.data.type='ORTHO'
    c.data.ortho_scale=max(hi.x-lo.x,hi.y-lo.y)*margin
    S.camera=c
def scanner():
    # A two-stage matching machine. The sample references and amounts follow the online exercise.
    rounded('Rubber base',(0,0,.135),(4.85,2.45,.27),soot,.36,.078)
    rounded('Lower tray',(0,0,.395),(5.16,2.73,.47),orange,.43,.115)
    rounded('Housing seam',(0,0,.664),(5.01,2.59,.23),ink,.38,.02)
    rounded('Enamel housing',(0,0,1.28),(5.16,2.73,1.16),orange,.43,.17)
    rounded('Feed bevel',(0,.55,1.852),(4.36,.6,.095),deep,.16,.03)
    rounded('Paper gate',(0,.55,1.912),(4.22,.49,.102),soot,.13,.033)
    rounded('Input channel',(0,.55,1.965),(3.78,.205,.034),ink,.09,.014)
    for x in [-1,1]:
        rounded('Side guide',(x*1.86,.55,2),( .19,.5,.136),al,.04,.025)
        for i in range(3):
            box('Grip line',(x*1.86,.47+.075*i,2.069),(.113,.023,.013),muted,.005)
    rounded('Outfeed',(0,-1.34,.67),(4.17,.392,.136),deep,.181,.045,front)
    rounded('Outfeed lip',(0,-1.415,.677),(4.07,.338,.076),soot,.162,.026,front)
    rounded('Roller',(0,-1.457,.674),(3.84,.182,.027),ink,.086,.009,front)
    for side in (-1,1):
        for y in [-.94,.94]:
            rod('Recessed fastener',(side*2.581,y,1.035),.057,.012,deep,.005,(0,pi/2,0))
            box('Fastener slot',(side*2.59,y,1.035),(.008,.066,.013),soot,.003)
        for j in range(13):
            rounded('Air vent',(side*2.578,-.66+j*.11,1.25),(.049,.54,.021),deep,.024,.009,(pi/2,0,pi/2))
            rounded('Inlet',(side*2.59,-.661+j*.11,1.25),(.035,.49,.012),ink,.016,.005,(pi/2,0,pi/2))
    mark((-1.785,-1.382,1.293),.408,ink,front,.023)
    lettering('Foldline',(-.922,-1.384,1.295),1.121,ink,front,1,.009)
    rounded('Control bezel',(1.347,-1.383,1.303),(1.43,.42,.074),deep,.143,.025,front)
    rounded('Control panel',(1.347,-1.427,1.303),(1.36,.369,.052),ink,.12,.02,front)
    rod('Indicator',(.889,-1.465,1.303),.052,.017,led,.005,front)
    lettering('10 / 12',(1.493,-1.465,1.309),.78,glow,front,3)
    # Tooling marks and a mechanical switch
    for j in range(15):
        box('Paper width guide',(-1.88+j*.105,-.795,1.862),(.015,.162 if j%5==0 else .077,.006),deep,.001)
    for i in range(3):
        rod('Status lamp',(.806+i*.146,-.711,1.864),.044,.018,ink,.005)
    rod('Start collar',(1.756,-.698,1.874),.315,.048,deep,.02)
    rod('Button bezel',(1.756,-.698,1.917),.256,.079,soot,.025)
    rod('Start key',(1.756,-.698,1.99),.208,.113,white,.041)
    # Curved input stock with typography printed directly on the surface.
    phi=radians(70)
    face=(phi,0,0)
    def pos(x,t,d=.016):
        return (x,.55+t*cos(phi)-d*sin(phi),1.96+t*sin(phi)+d*cos(phi))
    rounded('Delivery docket',pos(0,1.165,0),(3.35,2.5,.025),paper,.054,.007,face)
    mark(pos(-1.28,2.053),.321,orange,face,.004)
    lettering('CK–1042',pos(1.055,2.035),.745,muted,face,3)
    lettering('Delivery docket',pos(-.135,1.548),2.621,ink,face)
    box('Keyline',pos(0,1.244),(2.86,.022,.005),ink,0,face)
    for top,label,val in [(1.02,'Order','PO–4826'),(.694,'Ordered','12 packs'),(.368,'Delivered','10 packs')]:
        lettering(label,pos(-1.416+len(label)*.041,top),len(label)*.083,muted,face,2)
        lettering(val,pos(1.416-len(val)*.047,top),len(val)*.094,ink,face,3)
    # Binding a printed page to a continuous eased bend, exported as real geometry.
    before=set(S.objects)
    box('Draft invoice',(0,-1.145,0),(3.32,2.29,.019),paper)
    lettering('Draft invoice',(-.525,-.57,.013),1.755,ink)
    lettering('€450',(1.039,-.57,.013),.729,ink)
    box('Keyline',(0,-.87,.013),(2.81,.022,.003),lightgrey)
    for y in (-1.132,-1.334):
        box('Item',(-.759,y,.012),(1.25,.064,.003),lightgrey)
        box('Amount',(1.009,y,.012),(.74,.064,.003),lightgrey)
    code(-.652,-1.833,.013,1.467,.375,ink)
    lettering('EX VAT',(.982,-1.863,.013),.72,muted,None,3)
    import bmesh
    for obj in set(S.objects)-before:
        if obj.name=='Draft invoice':
            bm=bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>2.2 and e.calc_length()<2.4],cuts=55,use_grid_fill=True)
            bm.to_mesh(obj.data)
            bm.free()
        for v in obj.data.vertices:
            x,y,z=v.co+obj.location
            t=-y
            v.co=(x,-1.44-t,.682+z-.595*(1-cos(pi*t/2.29))*.5)
        obj.location=(0,0,0)
        obj.data.update()
    studio((6,-10,5.95),1.063)

def clipboard():
    rounded('Clipboard',(0,0,0),(4.32,5.73,.34),orange,.43,.115)
    rounded('Bezel',(0,0,.155),(4.1,5.5,.043),edge,.32,.021)
    for i in range(5):
        rounded('Form copy',(0,-.07,.2+.028*i),(3.68,4.93,.031),paper if i<4 else white,.092,.008,(0,0,(4-i)*(-.014)))
    rounded('Clip bed',(0,2.411,.36),(2.03,.583,.21),soot,.168,.069)
    for x in [-.773,.773]:
        rod('Rivet',(x,2.495,.489),.083,.076,steel,.016)
        box('Slot',(x,2.495,.531),(.103,.018,.006),ink)
    rounded('Spring',(0,2.205,.55),(1.256,.43,.185),steel,.093,.05)
    rounded('Stamped clip',(0,1.975,.52),(1.97,.55,.084),al,.115,.033,(radians(14),0,0))
    rounded('Grip',(0,1.743,.421),(2.1,.195,.162),soot,.078,.045)
    mark((-1.34,1.148,.342),.42,orange)
    lettering('Job sheet',(-.28,1.154,.342),1.376)
    lettering('J–225',(1.152,1.121,.342),.604,muted,None,3)
    box('Rule',(0,.79,.345),(2.94,.027,.005),ink)
    for i,(label,amount) in enumerate([('Call-out','€80'),('Labour','€120'),('Parts','€35')]):
        y=.32-.64*i
        rounded('Tick box',(-1.301,y,.36),(.365,.365,.039),orange if i==0 else soot,.077,.015)
        check(-1.3,y,.384,.286,white)
        lettering(label,(-.87+len(label)*.073,y,.339),len(label)*.146,ink,None,1)
        lettering(amount,(1.422-len(amount)*.081,y,.344),len(amount)*.162,ink,None,3)
        box('Form line',(0,y-.315,.342),(2.94,.017,.007),lightgrey)
    code(-.946,-1.899,.348,1.067,.376,ink)
    lettering('GY–0225',(.936,-1.886,.345),.978,muted,None,3)
    # Construct the accompanying knurled stylus along its own axis.
    before=set(S.objects)
    rod('Nib', (0,0,-2.208),.024,.175,soot,.005,tip=.055)
    rod('Steel tip',(0,0,-1.938),.061,.446,steel,.008,tip=.175)
    rod('Grip',(0,0,-1.056),.18,1.373,soot,.04)
    for i in range(18):
        rod('Knurl',(0,0,-1.647+i*.069),.19,.035,soot,.011)
    rod('Aluminium trim',(0,0,-.34),.191,.096,al,.016)
    rod('Body',(0,0,.701),.191,2.096,orange,.018)
    rod('Trim',(0,0,1.767),.183,.109,steel,.015)
    rod('Push button',(0,0,1.954),.127,.351,soot,.047)
    box('Clip',(0,-.196,1.119),(.122,.095,1.163),steel,.044)
    box('Fastening',(0,-.18,1.65),(.12,.123,.19),steel,.046)
    from mathutils import Euler
    rot=Euler((-pi/2,0,-.208))
    for obj in set(S.objects)-before:
        obj.location=rot.to_matrix()@obj.location+Vector((2.654,-.11,.708))
        obj.rotation_euler=rot
    studio((-4,-7,11),1.055,3)
def inbox():
    # Open, folded envelope with a message, reply key and order reference.
    rounded('Envelope lining',(0,.125,1.755),(5.27,3.546,.463),deep,.282,.122,front)
    profile('Open flap',[(-2.565,3.34),(2.565,3.34),(.21,5.077),(-.21,5.077)],.225,orange,.098,(0,.132,0),front)
    for i in range(2):
        rounded('Correspondence',(0,-.225-i*.183,2.79+i*.065),(4.604,3.735,.186),white if i else paper,.219,.069,(pi/2,(-.088 if not i else .0),0))
    mark((-1.626,-.513,4.083),.524,orange,front,.015)
    lettering('Order email',(-.194,-.519,4.117),2.011,ink,front)
    lettering('DL–0239',(1.519,-.521,4.076),.751,muted,front,3)
    box('Rule',(0,-.524,3.616),(3.75,.016,.026),soot)
    lettering('Thursday delivery',(-.727,-.537,3.274),2.29,ink,front,1)
    for j in range(3):
        w=[3.232,3.476,2.513][j]
        box('Email body',(-1.864+w/2,-.516,2.864-.254*j),(w,.024,.083),lightgrey,.01)
    profile('Fold L',[(-2.62,.254),(-2.42,.046),(.19,1.42),(-2.45,3.45),(-2.62,3.45)],.269,orange,.08,(0,-.731,0),front)
    profile('Fold R',[(2.42,.046),(2.62,.254),(2.62,3.45),(2.45,3.45),(-.19,1.42)],.269,orange,.08,(0,-.723,0),front)
    profile('Pocket',[(-2.46,.013),(2.46,.013),(2.62,.198),(2.62,.343),(.279,2.052),(-.279,2.052),(-2.62,.343),(-2.62,.198)],.286,edge,.092,(0,-.887,0),front)
    mark((-.041,-1.043,1.004),.842,white,front,.072,.019)
    rod('Reply key',(2.147,-1.124,.622),.842,.476,soot,.115,front)
    rod('Reply key face',(2.147,-1.361,.622),.697,.047,ink,.02,front)
    lettering('?',(2.147,-1.393,.652),.49,white,front,1,.022)
    studio((5,-11,5),1.087,-7)
def emblem():
    # The monogram is built from the same two polygons as public/mark.svg.
    for j,(m,z,d) in enumerate([(soot,-1,.44),(al,-.35,.41),(paper,.07,.155),(orange,.592,.687)]):
        mark((.024*j-.07,0,z),4.61,m,None,d,.054 if j!=2 else .025)
    studio((4,-6,9),1.09,-14)
def dispatch():
    rounded('Pallet base',(0,0,0),(6,5,.3),soot,.25,.07)
    rounded('Inventory tray',(0,0,.2),(5.94,4.94,.20),paper,.23,.055)
    for i in range(12):
        x=(i%4-1.5)*1.38
        y=(1-i//4)*1.35+.25
        if i>=10:
            rounded('Unfilled position',(x,y,.318),(1.29,1.26,.032),orange,.08,.008)
            rounded('Open',(x,y,.34),(1.18,1.15,.026),paper,.06,.008)
            lettering('?',(x,y,.36),.37,deep)
            continue
        rounded('Pack '+str(i+1),(x,y,.82),(1.27,1.24,1.01),orange,.065,.038)
        box('Paper seal',(x,y,1.334),(1.22,.215,.014),white,.005)
        box('Front seal',(x,y-.621,1.12),(.25,.02,.4),white,.003)
        mark((x-.365,y+.35,1.34),.245,white)
        lettering(str(i+1).zfill(2),(x+.34,y-.34,1.34),.28,ink,None,3)
    lettering('CORK   /   10 OF 12',(-1.22,-2.14,.31),2.71,ink,None,3)
    code(1.86,-2.14,.315,1.45,.31,ink)
    studio((4,-9,13),1.04,-6)

for name in args[2:]:
    setup()
    globals()[name]()
    S.render.filepath=str(out/(name+'.png'))
    if samples>=12:
        for f in fonts:
            if not f.users: bpy.data.fonts.remove(f)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(Path('visuals', name+'.blend').resolve()),compress=True)
    bpy.ops.render.render(write_still=True)
    if samples>=12:
        S.render.image_settings.file_format='WEBP'
        S.render.image_settings.quality=86
        bpy.data.images['Render Result'].save_render(str(Path('public/art',name+'.webp').resolve()),scene=S)
