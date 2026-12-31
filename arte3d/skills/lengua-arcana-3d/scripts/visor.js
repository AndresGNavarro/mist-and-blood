import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {Heroe} from '/src/mundo/heroe.ts'
import {dibujarConTinta,entintar} from '/src/mundo/tinta.ts'
import {BANDA,GRUPO,NIEBLA} from '/src/mundo/grupo.ts'
const el=id=>document.getElementById(id)
async function iniciar(){
 const datos=JSON.parse(el('datos').textContent)
 const glb=nombre=>'data:model/gltf-binary;base64,'+(datos[nombre].archivo??datos[nombre])
 const deGrupo=GRUPO.find(p=>p.marca===datos.id),ficha=deGrupo??BANDA[datos.id]??NIEBLA[datos.id]
 dibujarConTinta()
 const r=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 r.setPixelRatio(Math.min(2,window.devicePixelRatio))
 r.toneMapping=T.NeutralToneMapping
 r.toneMappingExposure=1.32
 el('modelo').appendChild(r.domElement)
 const [h,tex]=await Promise.all([Heroe.cargar(glb('heroe'),ficha?.proporcion??{}),new T.TextureLoader().loadAsync('data:image/webp;base64,'+datos.tinta)])
 for(const n of ['sentado','alerta'])if(datos[n])for(const gesto of datos[n].clips)await h.aprender(gesto,glb(n))
 tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=8
 entintar(h.modelo,tex,true)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(22,1,.02,50)
 h.modelo.scale.multiplyScalar(ficha?.tam??1)
 scene.add(h.modelo)
 // Los héroes ya tienen su encuadre; a los demás se les mide, porque cambian mucho de tamaño
 const mide=deGrupo?null:medir()
 const control=new OrbitControls(cam,r.domElement)
 control.minDistance=.74;control.maxDistance=12;control.maxPolarAngle=Math.PI*.53;control.autoRotateSpeed=1.65
 control.enableDamping=true;control.dampingFactor=.12
 const sol=(x,y,z,color,f)=>{let l=new T.DirectionalLight(color,f);l.position.set(x,y,z);scene.add(l)}
 sol(-4,6,4,0xffdfa9,2.1);sol(4,2,1,0xb8d7ff,.70);sol(-4,6,-5,0xffdfa3,2.8)
 scene.add(new T.HemisphereLight(0xe6f1ff,0xd8b5a8,.82))
 const sombra=document.createElement('canvas');sombra.width=sombra.height=256
 const ctx=sombra.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
 g.addColorStop(0,'#07050be0');g.addColorStop(.45,'#0b0a1290');g.addColorStop(1,'#0b0a1200')
 ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 const contacto=new T.Mesh(new T.PlaneGeometry(1.72,1.28),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(sombra),depthWrite:false}))
 contacto.scale.setScalar(mide?mide.alto/1.85:1)
 contacto.rotation.x=-Math.PI/2;contacto.position.set(.055,0,-.09);scene.add(contacto)
 const clip=el('clip'),barra=el('progreso'),boton=el('play'),tiempo=el('tiempo')
 const rotulo=n=>n==='golpe'?(deGrupo?.accion??'Golpe'):n[0].toUpperCase()+n.slice(1).replaceAll('_',' ').replace(' debil',' débil').replace('Senuelo','Señuelo')
 for(const n of h.acciones.keys())clip.append(new Option(rotulo(n),n))
 clip.value=datos.inicio
 let accion,activo=false,duracion=0,angulo=-5,detalle=false,dirty=true
 function medir(){
  h.mezclador.stopAllAction();h.acciones.get('reposo')?.reset().play();h.mezclador.update(0);h.modelo.updateMatrixWorld(true)
  const caja=new T.Box3(),p=new T.Vector3()
  h.modelo.traverse(o=>{if(!o.isSkinnedMesh)return;const n=o.geometry.attributes.position.count;for(let i=0;i<n;i+=7)caja.expandByPoint(o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld))})
  const cabeza=h.modelo.getObjectByName('cabeza')?.getWorldPosition(new T.Vector3())
  return {caja,cabeza,alto:caja.max.y-caja.min.y}
 }
 function vista(){
  if(mide){
   const quieto=['reposo','caminar'].includes(clip.value),fr=mide.alto*(detalle?.42:quieto?1.26:1.7)
   const foco=detalle&&mide.cabeza?mide.cabeza.clone():mide.caja.getCenter(new T.Vector3()).setY(mide.caja.min.y+mide.alto/2)
   control.maxDistance=mide.alto*7;control.target.copy(foco)
   cam.position.setFromSphericalCoords(fr*Math.max(1,.79/cam.aspect)/2/Math.tan(11*Math.PI/180),Math.PI*.479,angulo*Math.PI/180).add(foco)
   control.update();dirty=true;return
  }
  const sent=['sentado','alerta'].includes(clip.value)
  const alto=['circulo','librazo'].some(n=>clip.value.startsWith(n))
  const fr=detalle?.827:sent?1.62:alto?2.39:clip.value==='golpe'?2.11:2.15
  const foco=new T.Vector3(clip.value==='golpe'?-.045:0,detalle?(sent?1.015:1.398):sent?.695:alto?1.087:.895,.025)
  control.target.copy(foco)
  const altura=fr*Math.max(1,(detalle?1.22:.79)/cam.aspect)
  cam.position.setFromSphericalCoords(altura/2/Math.tan(11*Math.PI/180),Math.PI*.479,angulo*Math.PI/180).add(foco)
  control.update();dirty=true
 }
 function dimensionar(){
  const {clientWidth:w,clientHeight:h}=el('modelo')
  r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();vista()
 }
 new ResizeObserver(dimensionar).observe(el('modelo'))
 control.addEventListener('change',()=>dirty=true)
 function play(si){
  activo=si;boton.title=activo?'Pausar':'Reproducir'
  boton.setAttribute('aria-label',boton.title)
  boton.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(si?'M5 3h5v18H5zM14 3h5v18h-5z':'M5 2l17 10L5 22z')+'"/></svg>'
 }
 function mostrar(t){
  accion.time=t;h.mezclador.update(0)
  barra.value=Math.round(1000*t/duracion);tiempo.textContent=t.toFixed(2)+' s';dirty=true
 }
 function cambiar(inicio=false){
  h.mezclador.stopAllAction()
  accion=h.acciones.get(clip.value);accion.reset().play();duracion=accion.getClip().duration
  mostrar(inicio?datos.fraccion*duracion:0);play(!inicio);vista()
 }
 function giro(si){control.autoRotate=si;el('giro').setAttribute('aria-pressed',si)}
 clip.onchange=()=>cambiar()
 boton.onclick=()=>play(!activo)
 barra.oninput=()=>{play(false);mostrar(duracion*barra.value/1000)}
 for(const [id,a,d] of [['frente',0,false],['espalda',180,false],['detalle',-9,true]])el(id).onclick=()=>{giro(false);detalle=d;angulo=a;vista()}
 el('giro').onclick=()=>giro(!control.autoRotate)
 el('ref').onclick=()=>{
  const si=el('lamina').hidden
  el('lamina').hidden=!si;document.querySelector('main').classList.toggle('comparando',si);el('ref').setAttribute('aria-pressed',si);el('ref').textContent=si?'Solo modelo':'Comparar con la lámina'
 }
 document.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target===document.body){e.preventDefault();play(!activo)}})
 let previo=performance.now()
 function cuadro(t){
  const dt=Math.min(.064,Math.max(0,(t-previo)/1000));previo=t
  if(activo)mostrar((accion.time+dt)%duracion)
  control.update(dt)
  if(dirty){r.render(scene,cam);dirty=false}
  requestAnimationFrame(cuadro)
 }
 cambiar(true);dimensionar();el('estado').hidden=true;cuadro(performance.now())
}
iniciar().catch(e=>{el('estado').textContent='No se pudo abrir la escena. Activa WebGL en tu navegador.';console.error(e)})
