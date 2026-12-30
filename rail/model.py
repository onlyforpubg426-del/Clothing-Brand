"""Rebuild VANTA's six textured garment meshes and the chrome hanger in Blender.
Run from project root using blender --background --factory-startup --python rail/model.py
"""
import bpy, math, struct
from pathlib import Path
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
from bisect import bisect_right
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
names=['Apex Moto','Club 27','Circuit Track','Dock Jacket','Loft Bomber','Nord Knit']
# Fitted contours in atlas pixels. Torso sections store half width and front depth.
# Arm sections specify inner edge, outer edge and half depth.
patterns=[
 (316, [ (21,46,31),(27,52,42),(54,66,44),(75,104,46),(108,163,50),(136,171,55),(190,158,58),(265,145,60),(413,153,52),(506,156,45),(517,154,44),(550,153,38),(556,149,34)],
 [(96,117,134,17),(120,103,175,32),(163,117,201,43),(205,133,220,48),(305,143,250,54),(395,149,271,52),(463,170,280,49),(520,182,279,50),(573,195,272,42),(581,200,271,36),(607,200,272,34)]),
 (313,[(24,57,36),(32,70,41),(63,133,47),(93,163,51),(148,159,57),(220,157,56),(357,168,51),(476,173,42),(519,165,41),(540,151,36),(574,146,32)],
 [(67,104,140,16),(99,107,168,32),(166,127,204,42),(225,147,229,44),(365,163,276,52),(476,169,295,56),(527,183,289,50),(561,201,281,38),(570,210,276,30),(602,213,271,28)]),
 (315,[(12,52,32),(19,58,43),(69,68,45),(102,135,46),(130,155,49),(184,141,53),(273,136,58),(403,151,53),(489,157,48),(516,140,42),(542,132,37)],
 [(113,100,154,19),(150,105,175,36),(204,128,199,43),(275,133,224,48),(355,139,254,56),(435,152,275,54),(514,173,292,57),(551,186,287,48),(578,209,274,38),(604,215,279,34)]),
 (314,[(17,54,32),(24,60,40),(66,88,43),(99,155,49),(148,164,52),(216,143,56),(325,161,57),(437,171,50),(490,167,44),(519,160,38)],
 [(100,116,155,15),(147,109,182,33),(192,131,208,41),(260,150,238,47),(351,162,266,48),(451,166,294,58),(529,187,300,55),(572,198,294,47),(608,208,294,40)]),
 (314,[(15,42,34),(43,66,47),(78,140,63),(110,162,73),(155,147,76),(219,149,81),(260,143,82),(337,149,81),(401,169,74),(458,170,71),(482,156,60),(496,145,46),(534,144,39)],
 [(78,103,137,17),(114,97,172,47),(164,111,209,59),(240,139,253,72),(307,145,276,72),(367,152,291,77),(451,166,302,74),(500,179,300,66),(545,194,289,53),(563,211,273,31),(601,214,272,28)]),
 (314,[(13,56,34),(28,84,42),(64,145,49),(103,161,50),(192,139,56),(319,161,57),(452,175,41),(506,171,39),(552,153,36),(590,146,34)],
 [(60,92,131,14),(106,94,172,32),(170,124,200,45),(244,138,235,52),(352,147,272,55),(458,171,295,54),(507,170,293,57),(552,187,282,47),(570,196,276,36),(605,204,272,32)])
]
def interp(profile,h):
    n=min(len(profile)-2,max(0,bisect_right([a[0] for a in profile],h)-1))
    a,b=profile[n:n+2]
    f=(h-a[0])/(b[0]-a[0])
    return [x+f*(y-x) for x,y in zip(a[1:],b[1:])]
def material(name,tex=None):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    if tex:
        node=mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.location=(-360,200)
        node.image=tex
        mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value=.72
    else:
        shader.inputs['Metallic'].default_value=1
        shader.inputs['Roughness'].default_value=.22
    return mat
def clamp(x):
    return min(1,max(0,x))
def new_mesh(name,mt,i):
    global verts,uv,faces
    verts=[];uv=[];faces=[]
    mesh=bpy.data.meshes.new(name)
    ob=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    ob.location.x=(i-2.5)*1.23
    ob.data.materials.append(mt)
    return ob
output=bytearray()
def finish(ob,write=True):
    mesh=ob.data
    mesh.from_pydata(verts,[],faces,shade_flat=False)
    mesh.update()
    layer=mesh.uv_layers.new(name="Tailoring")
    for l in mesh.loops: layer.data[l.index].uv=uv[l.vertex_index]
    if not write:return
    mesh.calc_loop_triangles()
    output.extend(struct.pack('<HH',len(verts),len(mesh.loop_triangles)))
    # Compact indexed format, XYZ, normals and UV, 16 bits per field.
    for k,v in enumerate(mesh.vertices):
        x,y,z=v.co
        a,b,c=v.normal
        output.extend(struct.pack('<6h2H',*[round(q*20480) for q in (x,z,-y,a,c,-b)],*[round(clamp(q)*65535) for q in uv[k]]))
    for tri in mesh.loop_triangles:output.extend(struct.pack('<3H',*tri.vertices))
def row_faces(start,cols,reverse=False):
    for n in range(cols):
        a=start+n
        face=(a,a+cols+1,a+cols+2,a+1)
        faces.append(face[::-1] if reverse else face)

def tailor(i,part,profile,center):
    # Ring lofts, front and back arcs unwrapped separately. Rounding under the
    # cuffs/hem and overlapping the shoulder heads keep the silhouettes continuous.
    arm=abs(part)
    cols=20 if arm else 32
    h0,h1=profile[0][0],profile[-1][0]
    heights=sorted(set([p[0] for p in profile]+list(range(h0,h1,8))))
    sections=[(h0,.06,-2),(h0,.8,-1)]+[(h,1,0) for h in heights]+[(h1,.96,2),(h1,.68,3),(h1,.03,1)]
    for side in (1,-1):
        for j,(h,cap,delta) in enumerate(sections):
            start=len(verts)
            f=(h-h0)/(h1-h0)
            if arm:
                inner,outer,d=interp(profile,h)
                middle=part*(inner+outer)/2
                r=(outer-inner)*.5
            else:
                r,d=interp(profile,h)
                middle=0
            for k in range(cols+1):
                angle=pi*(k/cols-.5)
                u=sin(angle);v=max(0,cos(angle))
                # Reduce the mannequin stance into the drape of a garment at rest.
                gather=arm*part*f**1.55*[34,28,31,26,32,30][i]
                xp=middle+r*u*cap
                x=xp-gather
                if arm:x+=part*3*sin(11*f+i)*f
                seam=h+delta
                if not arm:seam+=f**3*(3*cos(u*4)+2*sin(7*u+i))
                if arm:seam+=f**4*(part*u*[0,1,-6,-4,0,2][i])
                strength=(.45+.55*f)*sin(pi*f)**.4
                if arm:
                    drape=4+f*17*sin(i+part)+sin(5*f)*7+f**3*26
                    wrinkles=(4*sin(20*f+u*2)+3*sin(34*f-2*u+i)+2*sin(60*f+u*4))*strength
                else:
                    drape=sin(6*f)*4+f*f*(6*sin(x/24+i)+3*cos(x/12+f))
                    wrinkles=(4.5*sin(14*u+f*3+i)+3*sin(26*u-2*f)+3*sin(h/21+u*6))*strength
                if i==4:
                    period=114
                    wrinkles+=clamp((h-72)/40)*clamp(((552 if arm else 485)-h)/30)*(7-17*exp(-((sin((h-17)*pi/period)/.26)**2)))
                if not arm and i in (0,2,4):wrinkles+=3*exp(-(x/7)**2)
                z=drape+side*cap*(d+wrinkles)*v**(.93 if arm else .73)
                # Leave texture gutters at silhouettes to prevent white bleed at grazing angles.
                q=.66*u+.34*angle*2/pi
                tx=middle+q*(r-(7 if arm else 6))
                texY=h+min(13,(1-f)*30)-min(12,f*30)
                if not arm and h<130:
                    texY+=max(0,1-(h-h0)/100)*abs(u)*6
                if arm and h>560:texY-=4
                cx=center if side==1 else [314,314,313,313,314,314][i]
                uv.append(((cx+side*tx+(627 if side==-1 else 0))/1254,1-(texY+627*(i%2))/1254))
                verts.append((x/570,-z/570,-.158-(seam-patterns[i][1][0][0])/570))
            if j:row_faces(start-cols-1,cols,side<0)
for a in range(3):
    img=bpy.data.images.load(str(root/'assets'/'rail'/('cloth%d.png'%a)))
    img.pack()
    mat=material('Collection %d'%(a+1),img)
    for i in (2*a,2*a+1):
        center,body,arm=patterns[i]
        ob=new_mesh(names[i],mat,i)
        tailor(i,0,body,center)
        for part in (-1,1):tailor(i,part,arm,center)
        finish(ob)
chrome=material('Brushed chrome')
def wire(points,r,n=12):
    points=[Vector((x,-z,y)) for x,y,z in points]
    prev=None
    for i,p in enumerate(points):
        tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        a=tangent.cross(prev or Vector((0,1,0))).normalized()
        b=tangent.cross(a).normalized()
        prev=-b
        start=len(verts)
        for k in range(n+1):
            t=2*pi*k/n
            verts.append(tuple(p+r*(a*cos(t)+b*sin(t))))
            uv.append((k/n,i/len(points)))
        if i:row_faces(start-n-1,n,True)
hanger=new_mesh('Swivel hook',chrome,0)
arc=[]
for k in range(37):
    t=pi*1.17-k*pi*1.48/36
    a=.059*cos(t)
    arc.append((a*.79,.059*sin(t)-.032,a*.613))
wire(arc+[(.012,-.097,.01),(0,-.115,0),(0,-.224,0)],.0067,16)
wire([(0,-.137,0),(0,-.176,0)],.011)
finish(hanger)
shoulder=new_mesh('Wishbone',chrome,0)
wire([(-.256,-.397,0),(-.19,-.328,0),(-.064,-.224,0),(0,-.211,0),(.064,-.224,0),(.19,-.328,0),(.256,-.397,0)],.012)
finish(shoulder)
for i in range(1,6):
    for obj in (hanger,shoulder):
        clone=obj.copy();clone.location.x+=i*1.23
        bpy.context.collection.objects.link(clone)
pole=new_mesh('Rail',chrome,0)
pole.location.x=0
wire([(-3.8,0,0),(3.8,0,0)],.019,32)
finish(pole,False)
(root/'rail'/'meshes.bin').write_bytes(output)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'rail'/'VANTA.blend'),compress=True)
print('Finished',len(output))
