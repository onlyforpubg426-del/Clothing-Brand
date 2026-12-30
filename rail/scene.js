import * as T from 'three'
import binary from './meshes.bin'

const pi=Math.PI, clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
function readGeometry(){
  const data=new DataView(binary.buffer,binary.byteOffset,binary.byteLength)
  let p=0
  const read=()=>{p+=2;return data.getUint16(p-2,true)}
  return Array.from({length:8},()=>{
    const geometry=new T.BufferGeometry(),n=read(),faces=read()
    const vertices=new Float32Array(n*3), normals=new Float32Array(n*3), uv=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      for(const target of [vertices,normals])for(let k=0;k<3;k++){
        target[i*3+k]=data.getInt16(p,true)/20480;p+=2
      }
      uv[i*2]=read()/65535
      uv[i*2+1]=read()/65535
    }
    const index=new Uint16Array(faces*3)
    for(let i=0;i<index.length;i++)index[i]=read()
    geometry.setAttribute('position',new T.BufferAttribute(vertices,3))
    geometry.setAttribute('normal',new T.BufferAttribute(normals,3))
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    geometry.setIndex(new T.BufferAttribute(index,1))
    geometry.computeBoundingBox()
    return geometry
  })
}
// The hook is the pivot. The hem and cuffs trail the shoulder with progressively more twist.
const fabricVertex=`
uniform float lag;
uniform float swing;
varying vec3 N;
varying vec2 U;
void main(){
  vec3 p=position;
  float w=smoothstep(.18,1.18,-p.y);
  float angle=lag*w*(.84+.16*sin(p.x*17.+p.y*4.));
  mat2 twist=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xz=twist*p.xz;
  float sleeve=smoothstep(.23,.42,abs(p.x));
  p.x+=swing*w*w*(.38+.55*sleeve);
  p.z+=w*swing*(.23*sin(20.*p.x+3.*p.y)+.4*sleeve);
  p.y+=w*w*swing*.15*p.x;
  vec3 n=normal;
  n.xz=twist*n.xz;
  N=normalMatrix*n;
  U=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fabricFragment=`
uniform sampler2D printMap;
uniform float sheen;
uniform float haze;
varying vec3 N;
varying vec2 U;
void main(){
  vec3 n=normalize(N);
  vec3 c=texture2D(printMap,U).rgb;
  vec3 key=normalize(vec3(-.58,.8,.62));
  float rim=pow(1.-abs(n.z),3.);
  float light=.86+.14*dot(n,key)+.075*abs(n.z);
  float spec=pow(max(0.,dot(n,normalize(key+vec3(0.,0.,1.)))),21.);
  c=c*light+sheen*(.33*rim+.36*spec);
  gl_FragColor=vec4(mix(c,vec3(1.),haze),1.);
}`
// Broad softbox reflections and a narrow dark horizon give the brushed steel definition.
function chrome(){
  return new T.ShaderMaterial({
    uniforms:{haze:{value:0}},side:T.DoubleSide,
    vertexShader:`varying vec3 N;varying vec3 P;
    void main(){
      N=normalMatrix*normal;
      vec4 p=modelViewMatrix*vec4(position,1.);
      P=p.xyz;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec3 N;varying vec3 P;uniform float haze;
    void main(){
      vec3 r=reflect(normalize(P),normalize(N));
      float y=r.y+.04*r.x;
      float g=.51+.45*smoothstep(-.22,.1,y)-.37*smoothstep(.55,1.,y);
      g+=.35*exp(-pow(abs(y+.64)*3.7,2.))-.31*exp(-pow(abs(y+.2)*5.,2.));
      g+=.11*cos(r.x*13.)-.15*abs(r.x);
      g+=.035*sin(470.*P.y);
      gl_FragColor=vec4(mix(vec3(.97,.985,1.)*g,vec3(1.),haze),1.);
    }`
  })
}

class Spring{
  constructor(value){this.x=this.to=value;this.v=0}
  snap(){this.x=this.to;this.v=0}
  step(dt,hz=15,damping=.88){
    this.v+=((this.to-this.x)*hz*hz-2*damping*hz*this.v)*dt
    this.x+=this.v*dt
    if(Math.abs(this.to-this.x)+Math.abs(this.v)<.0005)this.snap()
  }
}
function buildRail(scene){
  const metal=chrome(), group=new T.Group()
  const rod=new T.Mesh(new T.CylinderGeometry(.019,.019,1,32),metal)
  rod.rotation.z=pi/2
  group.add(rod)
  const caps=[-1,1].map(()=>{
    const end=new T.Group()
    for(const [r,h,x] of [[.042,.02,0],[.026,.04,-.028],[.023,.008,-.061]]){
      const ring=new T.Mesh(new T.CylinderGeometry(r,r,h,32),metal)
      ring.rotation.z=pi/2
      ring.position.x=x
      end.add(ring)
    }
    group.add(end)
    return end
  })
  scene.add(group)
  return (width,y,fade)=>{
    group.visible=fade<.995
    group.position.y=y
    metal.uniforms.haze.value=fade
    rod.scale.y=width
    caps[0].rotation.y=pi
    caps[0].position.x=-width/2
    caps[1].position.x=width/2
  }
}
function itemModel(scene,data,geometry,textures){
  const cloth=new T.ShaderMaterial({
    uniforms:{printMap:{value:textures[data.mesh>>1]},sheen:{value:[.19,.05,.1,.07,.11,.045][data.mesh]},
      swing:{value:0},lag:{value:0},haze:{value:0}},
    vertexShader:fabricVertex,fragmentShader:fabricFragment,side:T.DoubleSide
  })
  const metal=chrome()
  const body=new T.Mesh(geometry[data.mesh],cloth)
  const hook=new T.Mesh(geometry[6],metal)
  const hanger=new T.Mesh(geometry[7],metal)
  const group=new T.Group(),shirt=new T.Group()
  group.add(hook,shirt)
  shirt.add(body,hanger)
  scene.add(group)
  // Leather and suede resist the flick more than a nylon shell.
  const response=[.79,1.06,1.17,.85,.92,1][data.mesh]
  return {group,shirt,hook,body,cloth,metal,response,x:new Spring(0),yaw:new Spring(0),
    swing:new Spring(0),trail:new Spring(0),hem:new Spring(0),focus:new Spring(0),spin:new Spring(0)}
}
window.createRail=async function(stage,items,change,reduced){
  const textures=await Promise.all([0,1,2].map(n=>new T.TextureLoader().loadAsync(window.vantaAsset('assets/rail/cloth'+n+'.png'))))
  const geo=readGeometry()
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
  renderer.setClearColor(0xffffff,0)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(15,1,.1,40)
  camera.position.z=8
  textures.forEach(t=>{t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())})
  const rail=buildRail(scene)
  const rows=items.map(item=>itemModel(scene,item,geo,textures))
  const canvas=renderer.domElement
  canvas.setAttribute('role','img')
  stage.appendChild(canvas)
  let width,height,viewHeight,span,unit,baseline,small,grab,frame,lastTime=0,running=false
  let index=2,detail=false,swipe=0,velocity=0
  let sample=null,hoverTimer,hoverAt=-1,lastPointer=null
  const zoom=new Spring(0),lean=new Spring(0)
  const bodies=rows.map(r=>r.body)
  const pointer=new T.Vector2(),ray=new T.Raycaster()
  function resize(){
    if(!running||!stage.clientWidth)return
    width=stage.clientWidth;height=stage.clientHeight
    small=innerWidth<=800
    viewHeight=small?parseFloat(getComputedStyle(stage,'::before').height)||height:height
    unit=small?Math.min(height*.56,width/1.53):Math.min(width/3.98,height/2.21)
    span=width/unit
    baseline=small?.59-height*.1/unit:.60+.012*height/unit
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2550000/(width*height))))
    renderer.setSize(width,height,false)
    camera.fov=2*Math.atan(height/unit/16)*180/pi
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    layout()
    wake()
  }
  function layout(){
    if(!width)return
    const gap=small?.49:(span*.933-.58-.52)/5
    rows.forEach((r,i)=>{
      // Recycle the farthest, off-screen hanger when passing either end on touch.
      const distance=small?((i-index+9)%6)-3:i-index
      const sign=-Math.sign(distance)
      let x=small?distance*gap-sign*.24:(i-2.5)*gap-sign*.26
      if(small&&Math.abs(x-r.x.to)>2.3 && r.focus.x<.01){r.x.x=x;r.x.v=0}
      r.x.to=x+swipe
      const oblique=small?1.12:clamp(1.34-(gap-.5)*1.4,.91,1.34)
      r.yaw.to=i===index?-.065:sign*(oblique+Math.atan(Math.abs(x)/8))
      r.focus.to=Number(i===index&&detail)
    })
    zoom.to=detail?1:0
  }
  function flick(r,impulse){
    if(!reduced.matches)r.swing.v=clamp(r.swing.v+impulse*r.response,-2.8,2.8)
  }
  // Measure horizontal motion in garment widths per second, independent of screen size.
  function brushSpeed(dx,ms){
    return clamp(dx*1000/(unit*Math.max(8,ms)*4),-1,1)
  }
  function select(i,open){
    const previous=rows[index]
    if(index!==i||detail!==open){
      const spin=previous.spin
      spin.x=Math.atan2(Math.sin(spin.x),Math.cos(spin.x))
      spin.to=velocity=0
      spin.v=clamp(spin.v,-3,3)
      const dir=Math.sign(small?(i-index+9)%6-3:i-index)
      if(dir&&!detail){
        flick(previous,dir*.96)
        flick(rows[i],dir*1.66)
        // A lighter bump travels to the next hanger in the direction of movement.
        const next=rows[small?(i+dir+rows.length)%rows.length:i+dir]
        if(next)flick(next,dir*.53)
      }
    }
    if(open||detail)clearHover()
    index=i;detail=open
    canvas.setAttribute('aria-label',open?items[i].name+'. Drag to rotate.':'Six garments on chrome hangers. '+items[i].name+' selected.')
    layout()
    wake()
  }
  function advance(dt){
    zoom.step(dt,9.6,.97)
    lean.step(dt,14,.72)
    const spin=rows[index].spin
    if(!grab&&Math.abs(velocity)>.001){
      spin.to+=velocity*dt
      velocity*=Math.exp(-8*dt)
    }else velocity=0
    for(const r of rows){
      const active=r===rows[index]
      r.spin.step(dt,Math.abs(r.spin.to-r.spin.x)>2?6:13,.96)
      r.x.step(dt,15,.94)
      r.yaw.step(dt,11.6*r.response,.78)
      r.focus.step(dt,9.6,.97)
      const touch=active?lean.x:0
      // Let the cloth trail the sliding hook, then swing through equilibrium.
      r.swing.to=clamp(-r.x.v*.052+(grab?.drag?0:touch*.057),-.15,.15)
      r.swing.step(dt,9.1*r.response,.32)
      r.hem.to=clamp(-r.swing.v*.05,-.09,.09)
      r.hem.step(dt,12.5*r.response,.51)
      const turning=active&&grab?.drag&&detail?grab.speed:r.spin.v
      r.trail.to=clamp((r.yaw.v+r.focus.x*turning)*.023,-.26,.26)
      r.trail.step(dt,12*r.response,.55)
    }
  }
  function draw(){
    const z=clamp(zoom.x,0,1)
    rail(small?span+.2:span*.933,baseline,smooth(z))
    const targetSize=small?Math.min(viewHeight/1.36,width/1.1):Math.min(height*.578,width*.486)
    const scale=targetSize/unit
    const targetX=small?0:-.202*span
    const targetY=small ? .59*scale+(height/2-46-viewHeight/2)/unit : .60*scale
    rows.forEach((r,i)=>{
      const f=clamp(r.focus.x,0,1)
      const travel=mix(f,smooth(f),.46)
      const fade=smooth(clamp(z-f,0,1))
      const depth=1.52*f-1.35*fade
      const perspective=1-depth/8
      const x=r.x.x+Math.sign(r.x.x-rows[index].x.x)*fade*.48
      // Lift off the rod, then glide toward the viewer. Follow the same arc back.
      const lift=.084*Math.sin(pi*travel)*(1-travel)
      r.group.position.set(mix(x,targetX,travel)*perspective,
        (mix(baseline,targetY,travel)+lift)*perspective,depth)
      r.group.scale.setScalar(Math.pow(scale,travel)*perspective)
      r.shirt.rotation.order='ZXY'
      // Ease into the available clearance on repeated, fast passes.
      r.shirt.rotation.z=.27*Math.tanh(r.swing.x/.27)*(1-.8*f)
      const tilt=i===index?lean.x:0
      r.shirt.rotation.y=mix(r.yaw.x+tilt*.19,r.spin.x,travel)
      r.hook.rotation.y=Math.sin(r.spin.x)*f*.25
      r.cloth.uniforms.lag.value=r.trail.x
      r.cloth.uniforms.swing.value=r.hem.x*(1-.8*f)
      r.cloth.uniforms.haze.value=r.metal.uniforms.haze.value=fade
      r.group.visible=fade<.997
    })
    renderer.render(scene,camera)
  }
  const springs=[lean,zoom,...rows.flatMap(r=>[r.spin,r.x,r.yaw,r.focus,r.swing,r.trail,r.hem])]
  function tick(now){
    frame=0
    if(sample)readHover()
    let dt=lastTime?Math.min(.05,(now-lastTime)/1000):1/120
    lastTime=now
    if(reduced.matches){
      velocity=0
      for(const s of springs)s.snap()
    }else while(dt>0){
      const slice=Math.min(1/120,dt)
      advance(slice)
      dt-=slice
    }
    draw()
    if(springs.some(s=>s.x!==s.to||s.v)||velocity)wake()
    else lastTime=0
  }
  function wake(){if(!frame&&running)frame=requestAnimationFrame(tick)}
  function hit(e){
    const rect=canvas.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
    ray.setFromCamera(pointer,camera)
    const nearest=ray.intersectObjects(bodies,false)[0]
    return nearest?rows.findIndex(r=>r.body===nearest.object):-1
  }
  function clearHover(){
    clearTimeout(hoverTimer)
    sample=lastPointer=null
    hoverAt=-1
    lean.to=0
    canvas.style.cursor=''
    wake()
  }
  // Coalesce pointer samples and let a fast pass brush a sleeve without
  // repeatedly rebuilding the product panel as the pointer crosses the rail.
  function readHover(){
    const e=sample
    sample=null
    const i=hit(e)
    const dx=lastPointer?e.clientX-lastPointer.clientX:0
    const speed=lastPointer?brushSpeed(dx,e.timeStamp-lastPointer.timeStamp):0
    lastPointer=e
    canvas.style.cursor=i<0?'grab':'pointer'
    lean.to=i===index&&!reduced.matches?clamp((pointer.x*span/2-rows[i].x.x)*2,-1,1):0
    if(i===hoverAt){
      // A pass across the selected piece also moves it. Ignore tiny pointer jitter.
      if(i===index&&Math.abs(speed)>.045)flick(rows[i],clamp(dx/unit*2.5,-.55,.55))
      return
    }
    clearTimeout(hoverTimer)
    hoverAt=i
    if(i<0)return
    const dir=Math.abs(speed)>.06?Math.sign(speed):Math.sign(i-index)||-Math.sign(lean.to)||1
    flick(rows[i],dir*((i===index?1.06:.46)+Math.abs(speed)*.65))
    if(i===index)return
    hoverTimer=setTimeout(()=>{
      if(hoverAt===i&&!grab&&!detail&&running&&!document.querySelector('dialog[open]'))change(i)
    },55)
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||zoom.x>.5&&!detail)return
    clearHover()
    velocity=0
    const spin=rows[index].spin
    if(detail){spin.to=spin.x;spin.v=0}
    grab={x:e.clientX,last:e.clientX,t:e.timeStamp,spin:spin.x,hit:detail?index:hit(e),id:e.pointerId}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!grab){
      if(detail||small||e.pointerType!=='mouse'||zoom.x>.18)return
      sample=e
      wake()
      return
    }
    if(grab.id!==e.pointerId)return
    const dx=e.clientX-grab.x
    if(!grab.drag&&Math.abs(dx)<5)return
    if(detail){
      const spin=rows[index].spin
      const k=2*pi/Math.min(width*.97,height*.98)
      const speed=clamp((e.clientX-grab.last)*k*1000/Math.max(8,e.timeStamp-grab.t),-9,9)
      grab.speed=(grab.speed||0)*.45+speed*.55
      spin.x=spin.to=grab.spin+dx*k
      spin.v=0
      rows[index].trail.to=grab.speed*.018
    }else{
      const speed=brushSpeed(e.clientX-grab.last,e.timeStamp-grab.t)
      grab.speed=grab.drag?mix(grab.speed,speed,.55):speed
      if(!grab.drag)flick(rows[index],-Math.sign(dx)*(1.04+.64*Math.abs(speed)))
      lean.to=clamp(dx/unit*2,-1,1)
      swipe=clamp(dx/unit,-.56,.56)*(small?1:.42)
      layout()
    }
    grab.drag=true;grab.last=e.clientX;grab.t=e.timeStamp
    wake()
  }
  function release(e){
    if(!grab||grab.id!==e.pointerId)return
    const g=grab;grab=null;swipe=lean.to=0
    if(e.type==='pointerup'){
      if(detail)velocity=e.timeStamp-g.t<90?(g.speed||0)*.64:0
      else if(g.drag && Math.abs(e.clientX-g.x)>25){
        const dir=e.clientX<g.x?1:-1
        const next=(index+dir+rows.length)%rows.length
        const momentum=Math.max(0,-dir*g.speed)*Math.exp(-(e.timeStamp-g.t)/90)
        flick(rows[next],dir*.88*momentum)
        change(next)
      }
      else if(!g.drag&&g.hit>=0)change(g.hit,true)
    }
    layout();wake()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release
  canvas.onpointerleave=()=>{if(!grab)clearHover()}
  new ResizeObserver(resize).observe(stage)
  return {
    select,
    turn(angle){velocity=0;rows[index].spin.to+=angle;wake()},
    resume(){
      running=true;resize()
      for(const s of springs)s.snap()
      for(const r of rows)r.swing.v=.47*Math.cos(r.x.x*4)
      wake()
    },
    pause(){
      running=false;clearHover();cancelAnimationFrame(frame);frame=lastTime=0;grab=null;swipe=0
    }
  }
}
