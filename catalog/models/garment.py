"""Tailoring tools for Blender. Coordinates are right, up, aft, in meters."""
from math import sin, cos, pi, exp, sqrt, copysign, tau
import bpy
import bmesh
from mathutils import Vector, Matrix

# To Blender coordinates. The camera looks toward the suit from -Y.
TO_BLENDER = Matrix.Diagonal((-1.0, -1.0, 1.0))
TO_BLENDER[1], TO_BLENDER[2] = (0, 0, 1), (0, 1, 0)
FROM_BLENDER = TO_BLENDER.transposed()
CLOTH = (222, 222, 218, 14)
PEARL = (237, 236, 227, 14)
SEAM = (168, 170, 163, 14)
DARK = (69, 76, 79, 15)
SEAL = (42, 47, 54, 15)
WEAR = (151, 151, 145, 14)
CORAL = (208, 61, 37, 14)
LINE = (246, 133, 63, 14)
TRIM = (164, 172, 177, 1)
CASE = (211, 215, 215, 1)
BAND = (54, 63, 76, 1)
BRONZE = (204, 161, 97, 1)
NAVY = (36, 68, 101, 14)
BADGE = (18, 68, 97, 18)
DISPLAY = (22, 66, 77, 17)
TEAL = (81, 233, 207, 19)
BLUE = (50, 110, 162, 1)
LATCH = (221, 66, 28, 1)


def mix(a, b, t):
    return a+(b-a)*t


def ease(x):
    k = max(0, min(1, x))
    return k*k*(3-2*k)


def curve(rows, value):
    for a, b in zip(rows, rows[1:]):
        if value <= b[0]:
            t = max(0, (value-a[0])/(b[0]-a[0]))
            return [mix(lo, hi, t) for lo, hi in zip(a[1:], b[1:])]
    return list(rows[-1][1:])


def arc(v, power):
    return copysign(abs(v)**power, v)


def spun(x, z, angle):
    return x*cos(angle)-z*sin(angle), x*sin(angle)+z*cos(angle)


class Garment:
    def __init__(self):
        self.joint = 1
        self.pieces = []

    def make(self, name, pts, faces, paint, uv=None, smooth=True, bevel=0):
        data = bpy.data.meshes.new(name)
        data.from_pydata([TO_BLENDER @ Vector(p) for p in pts], [], faces)
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        obj['joint'] = self.joint
        obj['finish'] = paint[3]
        obj['paint'] = list(paint[:3])
        if bevel:
            bm = bmesh.new()
            bm.from_mesh(data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, profile=.5,
                            affect='EDGES', clamp_overlap=True)
            for edge in bm.edges:
                if edge.is_manifold:
                    edge.smooth = edge.calc_face_angle() < .63
            bm.to_mesh(data)
            bm.free()
        for poly in data.polygons:
            poly.use_smooth = smooth
        data.update()
        self.pieces.append((obj, paint, uv))
        return obj

    def panel(self, name, cols, rows, fn, paint, loop=True):
        points, faces, uvs = [], [], []
        for j in range(rows+1):
            v = j/rows
            for i in range(cols+1):
                u = i/cols
                points.append(fn(u, v))
                uvs.append((u, v))
                if i and j:
                    d = j*(cols+1)+i
                    faces.append((d-cols-2, d-1, d, d-cols-1))
        obj = self.make(name, points, faces, paint, uvs)
        if loop:
            obj['loop'] = cols+1

    def band(self, name, rows, material, n=18, power=1.0):
        def fn(u, v):
            row = rows[round(v*(len(rows)-1))]
            y, rx, rz = row[:3]
            x, z = row[3:] if len(row)>3 else (0, 0)
            return x+rx*arc(sin(tau*u), power), y, z-rz*arc(cos(tau*u), power)
        self.panel(name, n, len(rows)-1, fn, material)

    def strap(self, y, h, r, material, aspect=1.0, taper=0, edge=.002, n=18):
        w = min(.17*h, edge)
        self.band('Rolled binding', [(y, r-edge, r*aspect-edge),
                   (y+w, r, r*aspect), (y+h-w, r+taper, (r+taper)*aspect),
                   (y+h, r+taper-edge, (r+taper)*aspect-edge)], material, n)

    def oval(self, name, p, r, paint, n=14, m=8):
        def point(u, v):
            a, b = tau*u, (v-.5)*(pi-.012)
            return p[0]+r[0]*sin(a)*cos(b), p[1]+r[1]*sin(b), p[2]-r[2]*cos(a)*cos(b)
        self.panel(name, n, m, point, paint)

    def pad(self, name, p, r, paint, angle=0, radius=.004):
        corners = []
        for i in range(8):
            x,y,z = [r[j]*(.5 if i & (1 << j) else -.5) for j in range(3)]
            a,b = spun(x,z,angle)
            corners.append((p[0]+a,p[1]+y,p[2]+b))
        self.make(name,corners,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],
                  paint,smooth=bool(radius),bevel=min(min(r)*.39,radius))

    def pipe(self, path, radius, paint, sides=6):
        points, uvs, faces = [], [], []
        points_in = [Vector(pt) for pt in path]
        side = None
        for i, center in enumerate(points_in):
            axis = (points_in[min(i+1,len(path)-1)]-points_in[max(0,i-1)]).normalized()
            if side is None:
                side = Vector((1,0,0)) if abs(axis.x)<.81 else Vector((0,1,0))
            v = axis.cross(side).normalized()
            side = v.cross(axis)
            for j in range(sides):
                angle = tau*j/sides
                points.append(center+(side*cos(angle)+v*sin(angle))*radius)
                uvs.append((j/sides,i/(len(path)-1)))
                if i:
                    a,b=i*sides+j,i*sides+(j+1)%sides
                    faces.append((a-sides,b-sides,b,a))
        self.make('Seam',points,faces,paint,uvs)

    def sleeve(self, name, rows, count, ridges, seed, material, cols=20, patch=False):
        # Ridges pinch under restraints. Local darts run diagonally into
        # one another at the flexure instead of forming regular bellows.
        lo,hi = rows[0][0],rows[-1][0]
        def point(u,v):
            a,y=tau*u,mix(lo,hi,v)
            rx,rz,amount=curve(rows,y)
            phase=v*tau*ridges+1.8*sin(a*2.0+seed+2.9*v)+1.27*sin(a+v*6.3-seed)
            wave=sin(phase)+.43*cos(2*phase+.21+sin(a*3.0))
            dart=.62*sin(3*a-seed+11*v)+.51*sin(4*a+4*v+.32*seed)
            crease=exp(-((v-.36-.17*sin(a-seed))/.042)**2)
            ease_out=1
            if patch:
                ease_out=1-.8*ease((cos(a-patch*1.16)-.55)/.34)*ease((.09-abs(y+.174))/.03)
            fold=(.0058*wave+.0052*dart-.009*crease)*amount*ease_out
            return (rx+fold)*sin(a),y+.0035*amount*sin(a*3+4.1*v+seed),-(rz+fold)*cos(a)
        self.panel(name,cols,count,point,material)
        return lambda a,y: point(a/tau,(y-lo)/(hi-lo))

    def vest(self):
        self.joint=1
        rows=[
            (.804,.108,.105,.1),(.824,.173,.132,.43),(.869,.228,.167,1),
            (.91,.233,.169,.27),(.967,.22,.161,.1),(1.017,.214,.169,.58),
            (1.068,.223,.173,.72),(1.149,.227,.181,1),(1.27,.243,.186,.82),
            (1.322,.248,.177,.71),(1.381,.23,.16,.47),(1.43,.142,.126,.21)]
        def torso(u,v):
            y=mix(.804,1.43,v)
            rx,rz,t=curve(rows,y)
            a=u*tau
            pleat=.0051*sin(v*48+1.45*cos(a*3)+sin(a*5-9*v))
            pleat+=.0029*cos(6*a+.9*sin(24*v))+.0035*sin(41*v+4*a)
            return ((rx+t*pleat)*arc(sin(a),.82),y,
                    -(rz+t*pleat)*arc(cos(a),.82))
        self.panel('Pressurized torso',32,32,torso,CLOTH)
        for side in (-1,1):
            self.oval('Shoulder bell',(.23*side,1.331,0),(.128,.123,.126),PEARL,17,9)
            # Webbing surrounds the back of the helmet and anchors the
            # breathing pack to the waist. Split buckles catch backlight.
            self.pipe([(.183*side,1.336,-.156),(.191*side,1.395,-.12),
                       (.199*side,1.429,-.062),(.209*side,1.443,.03),
                       (.227*side,1.43,.139)],.016,CLOTH,8)
            self.pad('Harness lock',(.19*side,1.389,-.138),(.047,.049,.033),BAND,side*.26)
            self.pad('Release',(.19*side,1.391,-.157),(.036,.016,.013),LATCH,side*.26)
            self.pad('Hinge',(.237*side,.961,0),(.038,.094,.135),BAND,-side*.09,.012)
            self.pad('Hip keeper',(.258*side,.962,0),(.016,.062,.093),TRIM,-side*.09)
            self.pad('Web loop',(.267*side,.962,0),(.008,.026,.069),NAVY,-side*.09)
            self.pipe([(.217*side,.96,-.091),(.23*side,1.04,-.074),
                       (.234*side,1.192,-.066),(.225*side,1.257,-.074)],.0078,SEAM)
            self.pipe([(.216*side,1.065,.402),(.234*side,1.03,.383),
                       (.239*side,.939,.372),(.226*side,.893,.349)],.0082,BRONZE)
            # Helmet latches, twin temple lights and a port guard.
            self.pad('Sunshade pivot',(.19*side,1.68,-.087),(.03,.027,.046),BAND,side*.32)
            self.pad('Lever',(.206*side,1.68,-.093),(.012,.013,.04),LATCH,side*.32)
            for i in range(3):
                self.pad('Breather',(.207*side,1.58+i*.016,.041),(.006,.007,.06),BAND,-side*.21,0)
            # Raised pack ribs and small mechanical fasteners at the
            # edges where the flexible cover clips to its frame.
            for y in (.915,1.384,1.453):
                self.pad('Back clip',(.193*side,y,.414),(.046,.025,.036),TRIM,radius=.005)
            for y in (1.44,1.176,.924):
                self.pad('Rear seam',(.166*side,y,.425),(.016,.027,.018),BAND,radius=.004)
            for j in (-1,1):
                self.pad('Radio',(.243*side,1.138+.088*j,.304),(.022,.162,.041),BAND,0,.008)
                self.pad('Connector',(.244*side,1.141+.088*j,.326),(.023,.053,.008),TRIM)
            self.pipe([(.214*side,1.416,.339),(.231*side,1.404,.394),
                       (.239*side,1.379,.412),(.24*side,1.316,.427),
                       (.238*side,1.226,.433),(.234*side,1.155,.433),
                       (.231*side,1.133,.422),(.226*side,1.119,.385)],.011,SEAL,8)
            for index in range(5):
                self.oval('Hose ring',(.237*side,1.216+.024*index,.432),
                          (.013,.006,.013),TRIM,8,4)
            self.pad('Cartridge',(.165*side,1.054,.435),(.028,.119,.032),BAND,0,.007)
            self.pad('Latch',(.164*side,1.033,.454),(.023,.038,.01),CORAL,0,.003)
            self.pipe([(.209*side,1.517,.203),(.217*side,1.563,.119),(.211*side,1.595,.084),
                       (.206*side,1.619,.052)],.006,SEAL,7)
            self.pad('Shoulder tape',(.158*side,1.408,-.129),(.031,.021,.03),BRONZE)
        for j in range(4):
            self.pad('Indicator',(-.073+j*.049,1.397,.43),(.033,.009,.004),TEAL if j<2 else BAND,radius=0)
        self.pad('Service flap',(0,1.146,.426),(.266,.035,.018),BAND)
        self.pad('Flap grip',(0,1.146,.438),(.134,.018,.011),TRIM)
        self.pad('Emergency bank',(0,.884,.406),(.312,.051,.027),SEAM,radius=.008)
        for i in range(6):
            self.pad('Latch',(-.094+i*.038,.883,.424),(.018,.013,.012),LATCH if i==0 else BAND,0,0)

    def arms(self,side,link):
        self.joint=link
        shell=self.sleeve('Upper sleeve',[
            (-.321,.065,.069,.19),(-.276,.092,.096,.84),(-.216,.104,.106,.85),
            (-.161,.108,.113,.72),(-.121,.11,.115,.27),(-.071,.107,.107,.14),
            (-.041,.12,.119,.26),(.004,.123,.125,.46),(.058,.105,.111,.34),
            (.098,.064,.064,.26),(.122,.008,.01,.0)],36,6.2,.72+side*.65,PEARL,22,side)
        self.strap(-.058,.032,.121,BAND,taper=.004,edge=.003)
        self.strap(-.074,.014,.117,TRIM,taper=.004)
        self.strap(-.106,.031,.121,CORAL,1.018,taper=-.003)
        self.strap(-.119,.008,.119,CORAL,1.024)
        def emblem(u,v):
            a=side*1.16+1.08*(u-.5)*(1-.083*(2*v-1)**8)
            y=-.179+.103*(v-.5)*(1-.084*(2*u-1)**8)
            r=Vector(shell(a,y))
            rim=.0046-.0029*ease((max(abs(v-.5),abs(u-.5))-.394)/.106)
            return r+Vector((sin(a),0,-cos(a)))*rim
        self.panel('Shoulder insignia',13,11,emblem,BADGE,False)
        self.oval('Elbow gasket',(0,-.276,.012),(.096,.101,.096),SEAM,14,9)
        self.joint+=1
        self.sleeve('Forearm',[
            (-.257,.066,.068,.0),(-.225,.075,.076,.16),(-.19,.082,.086,.94),
            (-.13,.087,.089,.69),(-.069,.095,.094,.89),(-.022,.097,.096,.42),(.017,.08,.077,.28)
        ],25,4.2,1.11+side*.89,CLOTH,18)
        self.strap(-.243,.031,.084,BAND,taper=.001)
        self.strap(-.253,.012,.083,TRIM,taper=.002)
        self.strap(-.264,.013,.078,CORAL if side<0 else BLUE)
        self.strap(-.149,.038,.092,SEAM)
        self.pipe([(side*.069,-.204,.03),(side*.084,-.176,.032),
                   (side*.095,-.13,.039),(side*.096,-.087,.035),
                   (side*.096,-.046,.029)],.006,SEAM,6)
        self.pad('Sleeve unit',(0,-.129,.087),(.128,.117,.035),BAND if side<0 else SEAM,0,.016)
        if side<0:
            self.pad('Instrument surround',(0,-.129,.108),(.113,.103,.015),TRIM)
            self.panel('Wrist display',1,1,lambda u,v:((.5-u)*.097,-.129+.075*(v-.5),.116),DISPLAY,False)
            self.pad('Thumb latch',(.062,-.111,.106),(.017,.031,.014),LATCH)
        else:
            for i in range(3):
                self.pad('Strap',(.0,-.16+.031*i,.107),(.098,.014,.01),CLOTH,radius=.002)
        self.joint+=1
        for j in range(3):
            self.pad('Knuckle reinforcement',((j-1)*.028,-.088,.039),
                     (.023,.032,.014),WEAR,0,.006)

    def legs(self,side,link):
        self.joint=link+3
        self.sleeve('Thigh',[
            (-.46,.079,.076,.19),(-.391,.104,.109,.75),(-.32,.108,.122,1.2),
            (-.242,.119,.121,1),(-.186,.118,.127,.78),(-.143,.118,.126,.46),
            (-.092,.119,.129,.54),(-.02,.125,.134,.92),(.047,.124,.135,.55),
            (.113,.099,.105,.34),(.147,.027,.026,.13)
        ],38,7.2,1.47*side+.32,CLOTH,22)
        self.strap(-.13,.021,.128,SEAM,1.063,taper=.001,edge=.004)
        self.strap(-.148,.014,.129,PEARL,1.064,taper=.001)
        self.oval('Knee gusset',(0,-.394,-.003),(.112,.117,.118),WEAR,16,9)
        # The equipment pouch folds around the outer thigh.
        ang=side*1.132
        def pad(name,x,y,z,w,h,d,mat,r=.008):
            u,v=spun(x,z,ang)
            self.pad(name,(u,y,v),(w,h,d),mat,ang,r)
        pad('Thigh pocket',0,-.246,-.119,.165,.201,.064,SEAM,.028)
        pad('Pocket liner',0,-.256,-.146,.153,.154,.037,PEARL,.021)
        pad('Pocket flap',0,-.196,-.171,.161,.063,.022,CLOTH,.016)
        pad('Keeper',0,-.235,-.184,.034,.062,.014,BAND)
        pad('Tab',0,-.249,-.194,.027,.013,.008,LATCH)
        for i in (-1,1):
            pad('Pocket piping',i*.062,-.273,-.166,.006,.086,.007,SEAM,.002)
        self.pipe([(side*.054,-.108,-.125),(side*.046,-.144,-.132),
                   (side*.039,-.186,-.133),(side*.043,-.265,-.128),
                   (side*.051,-.31,-.113),(side*.056,-.35,-.101)],.0055,SEAM)
        self.joint+=1
        self.sleeve('Lower leg',[
            (-.365,.092,.094,.12),(-.319,.103,.101,.32),(-.294,.104,.112,.23),
            (-.25,.108,.119,.23),(-.234,.109,.121,.46),(-.212,.111,.126,1.0),(-.164,.107,.122,.83),(-.069,.101,.106,.69),
            (.013,.103,.112,.53),(.048,.076,.077,.24)
        ],32,5.8,side*1.263,CLOTH,20)
        self.strap(-.306,.044,.113,CORAL,1.11,taper=.005)
        self.strap(-.254,.011,.117,CORAL,1.114)
        self.strap(-.127,.033,.113,WEAR,1.109)
        self.strap(-.127,.009,.114,BAND,1.11)
        self.oval('Knee cushion',(0,-.004,-.067),(.102,.117,.07),WEAR,17,10)
        def knee(scale, height, paint):
            def panel(u,v):
                x,y=(u-.5)*2,(v-.5)*2
                a,b=x*scale*(1-.199*y**6),y*scale*(1-.27*x**6)
                ribs=.0037*cos(11*b+1.35*a*a)*ease((.943-abs(b))/.15)
                return .092*a,-.005+.099*b,-.145+.047*a*a+.022*b*b-height+ribs
            self.panel('Flexible kneepad',13,16,panel,paint,False)
        knee(1.087,.002,BAND)
        knee(.98,.007,SEAM)
        knee(.848,.011,WEAR)
        self.pad('Shin tape',(side*.088,-.19,-.081),(.031,.082,.019),PEARL,side*.77)
        self.joint+=1
        self.strap(.093,.021,.103,BAND)
        for i in (-1,1):
            self.pad('Buckle',(i*.092,.069,-.015),(.026,.05,.044),TRIM)

    def cut(self):
        self.vest()
        for side,link in ((-1,2),(1,8)):
            self.arms(side,link)
            self.legs(side,link)
        return self.pieces
