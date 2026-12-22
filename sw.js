'use strict'
// 仅处理当前小站内列明的静态文件。第三方播放器、站外链接和个人主页一概直通。
const base=self.registration.scope,tag='sesame:'+base+':',edition='5248aa35bdbb',vault=tag+edition
const shell=['index.html','manifest.json','sesame-180.png','sesame-192.png','sesame-512.png','media/icon.svg','media/great-vibes.woff2','media/manrope.woff2','media/cormorant-garamond.woff2','media/winter.webp','media/summer.webp']
const rest=["media/dance.mp4","media/dance.webm","media/g1.mp4","media/g1.webm","media/g2.mp4","media/g2.webm","media/g3.mp4","media/g3.webm","media/k1.mp4","media/k1.webm","media/k2.mp4","media/k2.webm","media/k3.mp4","media/k3.webm","media/purr.mp3","media/bells.mp3","media/boogie.mp3","media/halls.mp3","media/joy.mp3","media/lake.mp3","media/pine.mp3","media/silent.mp3","media/snow.mp3","media/summer.mp3","media/window.mp3","media/winter.mp3","media/wish.mp3","media/atmos.webp","media/gift.mp4","media/gift.webm","media/gift.webp","media/kitty.mp4","media/kitty.webm","media/kitty.webp","media/m1.mp4","media/m1.webm","media/m1.webp","media/m2.mp4","media/m2.webm","media/m2.webp","media/m3.mp4","media/m3.webm","media/m3.webp","media/m4.mp4","media/m4.webm","media/m4.webp","media/m5.mp4","media/m5.webm","media/m5.webp","media/m6.mp4","media/m6.webm","media/m6.webp"]
const paths=new Set([...shell,...rest])
const absolute=f=>new URL(f,base).href
const inProgress=new Map()
async function fill(cache,key){
 const address=absolute(key)
 const saved=await cache.match(address)
 if(saved)return true
 let response=await fetch(address,{cache:'reload',credentials:'omit'})
 if(!response.ok||response.status!==200||response.redirected)return false
 if(!key.endsWith('.html')&&(response.headers.get('Content-Type')||'').includes('text/html'))return false
 await cache.put(address,response)
 return true
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(vault)
 for(const name of shell)if(!await fill(cache,name))throw Error('离线资源未就绪')
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(tag)&&name!==vault)await caches.delete(name)
 await self.clients.claim()
})()))
async function mediaPart(request,copy){
 if(!request.headers.has('range'))return copy
 let range=request.headers.get('range').match(/^bytes=(\d*)-(\d*)$/i)
 if(!range||!(range[1]||range[2]))return copy
 const blob=await copy.blob(),total=blob.size,
       start=range[1]?Number(range[1]):Math.max(0,total-Number(range[2])),
       last=range[1]&&range[2]?Math.min(total-1,Number(range[2])):total-1
 if(start>last||start>=total)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}})
 return new Response(blob.slice(start,last+1),{status:206,statusText:'Partial Content',headers:{
  'Content-Type':copy.headers.get('Content-Type')||blob.type,'Content-Length':String(last+1-start),
  'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+last+'/'+total
 }})
}
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(base))return
 const key=req.url.slice(base.length).split('?')[0]||'index.html'
 if(!paths.has(key))return
 event.respondWith((async()=>{
  const cache=await caches.open(vault)
  let saved=await cache.match(absolute(key))
  if(saved)return mediaPart(req,saved)
  return fetch(req)
 })())
})
async function report(n,failed,done,total,useVP9){
 const sessions=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 for(const tab of sessions)if(tab.url.startsWith(base))tab.postMessage({type:'sesame-saved',n,total,failed,done,useVP9})
}
async function preload(mode,useVP9){
 const store=await caches.open(vault)
 // 只缓存本机所用的动作和相册编码。待机视频带有独立透明层探测。
 const todo=rest.filter(name=>useVP9?!name.endsWith('.mp4'):!(/\/(?:[kgm][1-6]|dance)\.webm$/.test(name)))
 todo.sort((a,b)=>Number(b.startsWith('media/'+mode))-Number(a.startsWith('media/'+mode)))
 const total=todo.length
 let n=0,failed=0
 async function consumer(){
  while(todo.length){
   const name=todo.shift()
   let ok=false
   try{ok=await fill(store,name)}catch(e){}
   if(ok)n++;else failed++
   if((n+failed)%3===0)await report(n,failed,false,total,useVP9)
  }
 }
 await Promise.all([consumer(),consumer()])
 await report(n,failed,true,total,useVP9)
}
self.addEventListener('message',event=>{
 if(!event.source||!event.source.url.startsWith(base)||!event.data||event.data.type!=='sesame-save')return
 const useVP9=event.data.useVP9===true
 if(!inProgress.has(useVP9))inProgress.set(useVP9,preload(event.data.mode==='k'?'k':'g',useVP9).finally(()=>inProgress.delete(useVP9)))
 event.waitUntil(inProgress.get(useVP9))
})
