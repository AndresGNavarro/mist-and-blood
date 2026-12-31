import {readFileSync as leer, writeFileSync, mkdirSync, existsSync, copyFileSync, mkdtempSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {join, resolve, relative} from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const [modo,id,nombre,inicio,fraccion='0.4',dibujo]=process.argv.slice(2)
const sesion=process.env.LA_SESION || 'modelos-3d'
const valido=s=>s && /^[a-z0-9_-]+$/.test(s)
assert(valido(id)&&valido(sesion)&&['antes','partes','posturas','verificar','visor'].includes(modo),'Uso: node modelo.mjs antes|posturas|verificar clave, partes clave funciones [vistas=… foco=… postura=…], visor clave [título clip fracción lámina]')
const raiz='public/heroes',tmp=join('tmp',sesion,id),base=join(tmp,'antes')
const glb=id+'.glb',tinta=id+'_tinta.webp',piezas=[glb,'sentado_'+glb,'apertura_'+glb]
const ruta=f=>join(raiz,f)
function medir(p){
 const b=leer(p)
 assert(b.toString('ascii',0,4)==='glTF' && b.readUInt32LE(4)===2 && b.readUInt32LE(8)===b.length)
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())
 const clips=Object.fromEntries((j.animations??[]).map(a=>[a.name,Math.max(...a.samplers.map(s=>j.accessors[s.input].max[0]))]))
 const tri=(j.meshes??[]).flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices??p.attributes.POSITION].count/3,0)
 console.log(p,b.length,'bytes,',tri,'triángulos,',Object.keys(clips).length,'clips')
 return {clips,tri}
}
if(modo==='antes'){
 assert(!existsSync(base),'Ya existe la copia. Usa LA_SESION para otra revisión.')
 medir(ruta(glb))
 mkdirSync(base,{recursive:true})
 for(const p of [...piezas.map(ruta),ruta(tinta),'arte3d/figura_'+id+'.py','arte3d/equipo_'+id+'.py','arte3d/habilidades_'+id+'.py','arte3d/apertura.py','arte3d/sentados.py','src/mundo/grupo.ts','src/mundo/tinta.ts','arte3d/'+id+'.py','arte3d/'+id+'.blend','arte3d/pintar.py','arte3d/texturas/zonas_'+id+'.npz']){
  if(existsSync(p))copyFileSync(p,join(base,p.split(/[\\/]/).pop()))
 }
 console.log(base)
}else if(modo==='partes'){
 assert(nombre,'Falta decir qué funciones del generador se arman, separadas por comas, o todo')
 assert(existsSync('arte3d/'+(['bandido','jefe'].includes(id)?'bandidos':id)+'.py'),'No existe el generador arte3d/'+id+'.py')
 const {status,stdout,stderr}=spawnSync(process.execPath,['arte3d/exportar.mjs',relative('arte3d',join(import.meta.dirname,'partes')),id,...process.argv.slice(4)],{encoding:'utf8',maxBuffer:1<<26})
 if(status){console.error(/^FALTA (.*)$/m.exec(stderr)?.[1]??stderr.trim());process.exit(1)}
 console.log(stdout.trim())
}else if(modo==='posturas'){
 assert(existsSync(join(base,glb)),'Guarda primero la copia con antes.')
 const local=mkdtempSync(join(tmp,'posturas-'))
 copyFileSync(join(import.meta.dirname,'posturas.py'),join(local,'posturas.py'))
 execFileSync(process.execPath,['arte3d/exportar.mjs',relative('arte3d',join(local,'posturas')),id],{stdio:'inherit'})
 const nuevos=piezas.slice(1).map(f=>[join(local,raiz,f),ruta(f)])
 for(const [p] of nuevos)assert(Object.keys(medir(p).clips).length>0)
 for(const [p,q] of nuevos)copyFileSync(p,q)
}else{
 const nombres=[]
 for(const f of piezas){
  const antiguo=join(base,f)
  if(!existsSync(ruta(f))&&f!==glb&&!existsSync(antiguo))continue
  const {clips,tri}=medir(ruta(f))
  if(f===glb)assert(tri>0)
  nombres.push(...Object.keys(clips))
  if(existsSync(antiguo)){
   const previo=medir(antiguo)
   for(const [k,t] of Object.entries(previo.clips))assert(Math.abs(clips[k]-t)<.001,'Revisar clip '+k)
  }
 }
 assert.equal(leer(ruta(tinta)).toString('ascii',8,12),'WEBP')
 if(modo==='visor')await visor(nombres)
}
/** La lámina: la que se pida, la que se llame como el personaje o la que nombre su generador («Su lámina: referencias/…»). */
function lamina(){
 if(dibujo){assert(existsSync(dibujo),'No existe la lámina '+dibujo);return dibujo}
 const propia=['arte3d/referencias/heroes/','arte3d/referencias/enemigos/','public/arte/'].flatMap(d=>['webp','png','jpg'].map(x=>d+id+'.'+x)).find(existsSync)
 const generador='arte3d/'+id+'.py',nota=existsSync(generador)&&/lámina:?\s*(?:arte3d\/)?(referencias\/[^\n"]+?\.(?:webp|png|jpe?g))/i.exec(leer(generador,'utf8'))
 const ref=propia??(nota&&'arte3d/'+nota[1])
 assert(ref&&existsSync(ref),'Falta la lámina: ponla al final del comando')
 return ref
}
async function visor(nombres){
 const titulo=nombre||id[0].toUpperCase()+id.slice(1)
 assert(/^[\p{L} 0-9-]+$/u.test(titulo)&&Number(fraccion)>=0&&Number(fraccion)<=1)
 const primer=inicio??(nombres.includes('reposo')?'reposo':nombres[0])
 assert(nombres.includes(primer),nombres.join(', '))
 const local=createRequire(resolve('package.json'))
 const {build}=await import((await import('node:url')).pathToFileURL(local.resolve('vite')).href)
 mkdirSync(tmp,{recursive:true})
 const entrada=join(mkdtempSync(resolve(tmp,'visor-')),'visor.js')
 copyFileSync(join(import.meta.dirname,'visor.js'),entrada)
 const salida='output/'+id[0].toUpperCase()+id.slice(1)
 const b64=p=>leer(p).toString('base64'), texto=p=>leer(p,'utf8')
 const fuente=(familia,peso)=>b64('node_modules/@fontsource/'+familia+'/files/'+familia+'-latin-'+peso+'-normal.woff2')
 const versiones=await build({configFile:false,logLevel:'error',build:{write:false,target:'es2022',minify:true,lib:{entry:entrada,name:'Figura',formats:['iife']},rolldownOptions:{output:{inlineDynamicImports:true}}}})
 const codigo=(Array.isArray(versiones)?versiones[0]:versiones).output.find(o=>o.type==='chunk').code
 const datos={id,inicio:primer,fraccion:Number(fraccion),heroe:b64(ruta(glb)),tinta:b64(ruta(tinta))}
 for(const [i,k] of ['sentado','alerta'].entries())if(existsSync(ruta(piezas[i+1])))datos[k]={archivo:b64(ruta(piezas[i+1])),clips:Object.keys(medir(ruta(piezas[i+1])).clips)}
 const ref=lamina()
 const tipo={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}[ref.split('.').pop().toLowerCase()]
 assert(tipo,'La lámina debe ser WebP, PNG o JPG')
 const info=['alegreya-sans','im-fell-double-pica'].map(n=>texto('node_modules/@fontsource/'+n+'/LICENSE')).concat(texto('node_modules/three/LICENSE')).join('\n')
 const html=texto(join(import.meta.dirname,'visor.html')).replaceAll('__NOMBRE__',titulo).replace('__FELL__',fuente('im-fell-double-pica',400)).replace('__SANS__',fuente('alegreya-sans',500)).replace('__SIMBOLO__',JSON.parse(texto('src/datos/simbolos.json'))[id]??'').replace('__TIPO__',tipo).replace('__LAMINA__',b64(ref)).replace('__DATOS__',()=>JSON.stringify(datos)).replace('__SCRIPT__',()=>codigo.replaceAll('</script>','<\\/script>')).replace('</body>',()=>'<script type="text/plain" id="licencias">'+info+'</script></body>')
 mkdirSync(salida,{recursive:true})
 const p=salida+'/'+salida.split('/')[1]+'-3D.html'
 writeFileSync(p,html)
 console.log(p)
}
